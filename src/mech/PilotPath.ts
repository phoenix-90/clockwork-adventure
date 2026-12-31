import { MathUtils, Vector3 } from 'three';
import type { Triple } from '../world/roomData';
import type { MechTuning } from './tuning';

/** How the pilot holds themself on the way in and out. See src/player/stunts.ts. */
export type StuntPose = 'run' | 'stand' | 'ready' | 'reach' | 'tuck' | 'spread' | 'seat' | 'hero';

/** The pilot at one moment on the way into the mech or out of it. */
export interface Stunt {
  /** Where the feet are, or would be without the somersault. */
  position: Vector3;
  yaw: number;
  /** Radians of a somersault around the middle of the body. Negative is forwards. */
  flip: number;
  /** In m/s, while running. */
  speed: number;
  from: StuntPose;
  to: StuntPose;
  /** From 0 (`from`) to 1 (`to`). */
  share: number;
}

/** Something that is heard and seen when the pilot gets there. */
export type PilotMoment = 'jumps' | 'clanks' | 'lands';

/** What the way in and out has to know about the place where the mech kneels. */
export interface KneelingMech {
  position: Vector3;
  yaw: number;
}

const { clamp, lerp, smoothstep } = MathUtils;
const UP = new Vector3(0, 1, 0);

/** Places on the kneeling mech, which looks towards -Z: on its knee, on the edge of the open chest, and inside. */
export const KNEE: Triple = [1.85, 7.75, -5.6];
const EDGE_OF_CHEST: Triple = [0, 9.95, -3.75];
export const INSIDE: Triple = [0, 9.9, -3.38];
/** The mech bends over while it kneels, and the pilot in its chest leans along. In radians. */
const LEANS_ALONG = -0.27;
/** You run to here before you hop on the knee, and jump out to there. The first that has a floor. */
export const STARTS: Triple[] = [[2.5, 0, -10.4], [2.5, 0, -8.4], [-1.5, 0, -9.4]];
export const LANDINGS: Triple[] = [[0, 0, -12.6], [-4, 0, -11.6], [4.5, 0, -11.6], [0, 0, -9.6], [-7.5, 0, -8], [8, 0, -8], [0, 0, -7.6]];
/** You run around its feet this far from its middle. */
const AROUND = 8.6;
const CROUCH_SECONDS = 0.16;
/** How much higher than a straight line each jump goes, in metres. */
const HOP_HEIGHT = 4;
const FLIP_HEIGHT = 1.75;
const LEAP_HEIGHT = 5.2;
const HATCH_SECONDS = 0.45;

/** The way in: you run to its knee, hop on it, and somersault into its open chest. */
export class WayIn {
  /** Seconds from the start. */
  readonly runs: number;
  readonly hops: number;
  readonly onKnee: number;
  readonly flips: number;
  readonly inside: number;
  readonly closes: number;
  readonly hidden: number;
  readonly done: number;
  private readonly from: { angle: number; radius: number; y: number };
  private readonly to: { angle: number; radius: number; y: number };
  private readonly distance: number;

  constructor(
    tuning: MechTuning['boarding'],
    private readonly mech: KneelingMech,
    start: Vector3,
    /** The place next to the knee, in the world. */
    beside: Vector3,
  ) {
    this.from = this.around(start);
    this.to = this.around(beside);
    this.distance = Math.abs(this.to.angle - this.from.angle) * AROUND + Math.abs(this.to.radius - this.from.radius);
    this.runs = this.distance / tuning.runSpeed;
    this.hops = this.runs + CROUCH_SECONDS;
    this.onKnee = this.hops + tuning.hop;
    this.flips = this.onKnee + tuning.knee;
    this.inside = this.flips + tuning.flip;
    this.closes = this.inside + tuning.settle;
    this.hidden = this.closes + HATCH_SECONDS;
    this.done = this.hidden + tuning.rise;
  }

  open(age: number): number {
    return smoothstep(age, 0.05, 0.75) * (1 - smoothstep(age, this.closes, this.hidden));
  }

  /** What happened after `before` and until `age`. */
  moments(before: number, age: number): PilotMoment[] {
    return happened(before, age, [[this.hops, 'jumps'], [this.onKnee, 'clanks'], [this.flips, 'jumps'], [this.inside, 'clanks']]);
  }

  at(age: number): Stunt {
    const { mech, runs, hops, onKnee, flips, inside } = this;
    const beside = this.onTheWay(1);
    const knee = placeAt(mech, KNEE);
    const seat = placeAt(mech, INSIDE);
    const towardsKnee = yawTo(beside, knee);
    const towardsChest = yawTo(knee, seat);
    if (age < runs) {
      const share = age / runs;
      const position = this.onTheWay(share);
      const yaw = yawTo(this.onTheWay(Math.max(0, share - 0.02)), this.onTheWay(share + 0.02));
      return { position, yaw, flip: 0, speed: this.distance / runs, from: 'run', to: 'run', share: 0 };
    }
    const still = { flip: 0, speed: 0 };
    if (age < hops) {
      const share = smoothstep(age, runs, hops);
      return { ...still, position: beside, yaw: towardsKnee, from: 'stand', to: 'ready', share: 0.4 + 0.6 * share };
    }
    if (age < onKnee) {
      const share = (age - hops) / (onKnee - hops);
      const pose = inAir(share, [[0, 'ready'], [0.22, 'reach'], [0.55, 'reach'], [0.78, 'tuck'], [1, 'ready']]);
      return { ...still, ...pose, position: arc(beside, knee, share, HOP_HEIGHT), yaw: turn(towardsKnee, towardsChest, share) };
    }
    if (age < flips) {
      // It lands low, comes up a little, and goes down again for the next jump.
      const share = (age - onKnee) / (flips - onKnee);
      return { ...still, position: knee, yaw: towardsChest, from: 'ready', to: 'stand', share: 0.4 * Math.sin(Math.PI * share) };
    }
    if (age < inside) {
      const share = (age - flips) / (inside - flips);
      const pose = inAir(share, [[0, 'ready'], [0.16, 'reach'], [0.36, 'tuck'], [0.72, 'tuck'], [1, 'seat']]);
      // A half twist after the somersault, so that you look out.
      const twist = smoothstep(share, 0.5, 1);
      return {
        ...pose,
        speed: 0,
        position: this.somersault(share),
        yaw: turn(towardsChest, mech.yaw, twist),
        flip: -Math.PI * 2 * smoothstep(share, 0.08, 0.86) + LEANS_ALONG * twist,
      };
    }
    return { ...still, position: seat, yaw: mech.yaw, flip: -Math.PI * 2 + LEANS_ALONG, from: 'seat', to: 'stand', share: 0 };
  }

  /** First in front of the open chest, and then into it, or you would bump into its edge. */
  private somersault(share: number): Vector3 {
    const [x, , z] = KNEE.map((from, i) => lerp(from, INSIDE[i], i === 0 ? smoothstep(share, 0, 0.72) : share ** 1.7));
    const y = lerp(KNEE[1], INSIDE[1], share) + 4 * FLIP_HEIGHT * share * (1 - share);
    return placeAt(this.mech, [x, y, z]);
  }

  /** Around the middle of the mech, and never through its feet. */
  private onTheWay(share: number): Vector3 {
    const { from, to, mech } = this;
    const outwards = Math.min(1, share * 5) * smoothstep(Math.abs(from.angle - to.angle), 0.4, 1);
    const radius = Math.max(lerp(from.radius, to.radius, share), lerp(Math.min(from.radius, AROUND), AROUND, outwards) * outwards);
    const angle = lerp(from.angle, to.angle, share);
    const place = new Vector3(Math.sin(angle) * radius, 0, -Math.cos(angle) * radius);
    return place.applyAxisAngle(UP, mech.yaw).add(mech.position).setY(lerp(from.y, to.y, share));
  }

  /** The angle is 0 in front of the mech and grows to its right. */
  private around(place: Vector3): { angle: number; radius: number; y: number } {
    const { position, yaw } = this.mech;
    const { x, z } = place.clone().sub(position).applyAxisAngle(UP, -yaw);
    return { angle: Math.atan2(x, -z), radius: Math.hypot(x, z), y: place.y };
  }
}

/** The way out: it kneels, its chest opens, and you leap down and land low, with one hand on the ground. */
export class WayOut {
  readonly shown: number;
  readonly leaps: number;
  readonly lands: number;
  readonly rises: number;
  readonly done: number;

  constructor(
    tuning: MechTuning['leaving'],
    private readonly mech: KneelingMech,
    /** The place where you land, in the world. */
    readonly landing: Vector3,
  ) {
    this.shown = tuning.kneel;
    this.leaps = this.shown + tuning.ready;
    this.lands = this.leaps + tuning.leap;
    this.rises = this.lands + tuning.pose;
    this.done = this.rises + tuning.stand;
  }

  open(age: number): number {
    return smoothstep(age, this.shown - 0.45, this.shown + 0.15) * (1 - smoothstep(age, this.lands + 0.3, this.lands + 0.9));
  }

  moments(before: number, age: number): PilotMoment[] {
    return happened(before, age, [[this.leaps, 'jumps'], [this.lands, 'lands']]);
  }

  at(age: number): Stunt {
    const { mech, landing, shown, leaps, lands, rises, done } = this;
    const inside = placeAt(mech, INSIDE);
    const edge = placeAt(mech, EDGE_OF_CHEST);
    const outwards = yawTo(edge, landing);
    const still = { flip: 0, speed: 0 };
    if (age < leaps) {
      const share = smoothstep(age, shown + 0.1, leaps);
      return { ...still, position: inside.lerp(edge, share), yaw: turn(mech.yaw, outwards, share), flip: LEANS_ALONG * (1 - share), from: 'seat', to: 'ready', share };
    }
    if (age < lands) {
      const share = (age - leaps) / (lands - leaps);
      const pose = inAir(share, [[0, 'ready'], [0.12, 'reach'], [0.3, 'tuck'], [0.52, 'tuck'], [0.68, 'spread'], [0.9, 'spread'], [1, 'hero']]);
      return { ...pose, speed: 0, position: arc(edge, landing, share, LEAP_HEIGHT), yaw: outwards, flip: -Math.PI * 2 * smoothstep(share, 0.12, 0.66) };
    }
    if (age < rises) {
      // The blow pushes you a bit lower for a moment.
      const since = age - lands;
      return { ...still, position: landing.clone(), yaw: outwards, from: 'hero', to: 'stand', share: -0.09 * Math.exp(-since * 9) * Math.cos(since * 14) };
    }
    return { ...still, position: landing.clone(), yaw: outwards, from: 'hero', to: 'stand', share: smoothstep(age, rises, done) };
  }
}

/** A place that is given as seen from the mech, in the world. */
export function placeAt({ position, yaw }: KneelingMech, seen: Triple): Vector3 {
  return new Vector3(...seen).applyAxisAngle(UP, yaw).add(position);
}

function arc(from: Vector3, to: Vector3, share: number, height: number): Vector3 {
  const place = from.clone().lerp(to, share);
  place.y += 4 * height * share * (1 - share);
  return place;
}

function yawTo(from: Vector3, to: Vector3): number {
  return Math.atan2(from.x - to.x, from.z - to.z);
}

function turn(from: number, to: number, share: number): number {
  return from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * share;
}

/** The two poses around this moment, and how far you are between them. */
function inAir(share: number, keys: [at: number, pose: StuntPose][]): Pick<Stunt, 'from' | 'to' | 'share'> {
  const next = Math.max(1, keys.findIndex(([at]) => at >= share));
  const [[start, from], [end, to]] = [keys[next - 1], keys[next]];
  return { from, to, share: smoothstep(clamp(share, start, end), start, end) };
}

function happened(before: number, age: number, list: [at: number, moment: PilotMoment][]): PilotMoment[] {
  return list.filter(([at]) => before < at && age >= at).map(([, moment]) => moment);
}
