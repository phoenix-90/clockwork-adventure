import { MathUtils, Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';
import { randomIn, type Range } from '../core/range';
import { hurtNear } from './hurtNear';

export interface EruptionTuning {
  damage: number;
  /** Speed in m/s. */
  push: number;
  /** How many gobs of lava fly, and how wide each one lands. */
  count: number;
  radius: number;
  /** How far from you and from the boss they land. */
  spread: Range;
  flightTime: Range;
  /** What a gob leaves on the floor. It burns whoever stands in it every `every` seconds. */
  puddle: { time: number; damage: number; every: number };
}

export interface GeyserTuning {
  damage: number;
  push: number;
  /** How many there are, and the seconds between two of them. */
  count: number;
  every: number;
  /** Seconds from the circle on the floor to the jet, and how long that lasts. */
  delay: number;
  time: number;
  radius: number;
  height: number;
  /** After one of them hit you, the others do no damage for this many seconds. */
  mercy: number;
}

/** Something that flies in an arc to the place where it lands: a burning coal, or a gob of lava. */
export interface Coal {
  from: Vector3;
  to: Vector3;
  age: number;
  flightTime: number;
}

export interface Puddle {
  at: Vector3;
  age: number;
}

export interface Geyser {
  at: Vector3;
  age: number;
}

/** A thing in an arc flies this much higher than its ends. */
const ARC = 7;
/** Jump higher than this over a puddle. */
const PUDDLE_HEIGHT = 0.35;
/** Players higher than this above the floor are missed by gobs that land. */
const GOB_HEIGHT = 2;
/** So many of the gobs land around you. The others land around the boss. */
const SHARE_AT_PREY = 0.5;
const UP = new Vector3(0, 1, 0);

/** The lava that the boss brings out in its second stage: gobs in the air, puddles on the floor, and geysers. */
export class LavaField {
  gobs: Coal[] = [];
  puddles: Puddle[] = [];
  geysers: Geyser[] = [];
  private untilBurn = 0;
  private spared = 0;

  constructor(
    private readonly eruption: EruptionTuning,
    private readonly geyser: GeyserTuning,
    private readonly battlefield: Battlefield,
  ) {}

  /** Throws gobs out of the cracks. One of them is meant for you. `floorAt` finds where they can land. */
  erupt(vents: readonly Vector3[], prey: Vector3, boss: Vector3, floorAt: (place: Vector3) => Vector3 | null): void {
    const { count, spread, flightTime } = this.eruption;
    const [nearest, furthest] = spread;
    const atPrey = Math.ceil(count * SHARE_AT_PREY);
    for (let i = 0; i < count; i++) {
      const near = i < atPrey;
      const [index, among] = near ? [i - 1, atPrey - 1] : [i - atPrey, count - atPrey];
      const angle = ((index + 0.6 * Math.random()) / among) * 2 * Math.PI;
      // Those around the boss have to clear its body.
      const reach = i === 0 ? 0 : near ? randomIn([nearest, nearest * 2.2]) : randomIn([furthest * 0.5, furthest]);
      const wanted = (near ? prey : boss).clone().add(new Vector3(Math.cos(angle) * reach, 0, Math.sin(angle) * reach));
      const to = floorAt(wanted);
      if (!to || this.battlefield.safeZones.contains(to)) continue;
      this.gobs.push({ from: vents[i % vents.length].clone(), to, age: 0, flightTime: randomIn(flightTime) });
    }
  }

  /** A circle on the floor, and then a jet of lava. */
  open(at: Vector3): void {
    this.geysers.push({ at, age: 0 });
  }

  blows({ age }: Geyser): boolean {
    return age >= this.geyser.delay;
  }

  step(dt: number): void {
    this.spared -= dt;
    this.untilBurn -= dt;
    this.moveGobs(dt);
    this.burn(dt);
    this.blowGeysers(dt);
  }

  clear(): void {
    this.gobs = [];
    this.puddles = [];
    this.geysers = [];
    this.untilBurn = 0;
    this.spared = 0;
  }

  private moveGobs(dt: number): void {
    const { damage, push, radius } = this.eruption;
    for (const gob of this.gobs) {
      gob.age += dt;
      if (gob.age < gob.flightTime) continue;
      this.battlefield.events.emit({ type: 'coalLands', point: gob.to.clone() });
      const hit = hurtNear(this.battlefield, gob.to, { radius, height: GOB_HEIGHT, damage, push }, UP);
      // The puddle does not burn you in the same moment.
      if (hit) this.untilBurn = Math.max(this.untilBurn, this.eruption.puddle.every);
      this.puddles.push({ at: gob.to, age: 0 });
    }
    this.gobs = this.gobs.filter(({ age, flightTime }) => age < flightTime);
  }

  /** However many puddles you stand in, they burn you like one. */
  private burn(dt: number): void {
    const { radius, puddle } = this.eruption;
    for (const each of this.puddles) {
      each.age += dt;
      const blow = { radius, height: PUDDLE_HEIGHT, damage: puddle.damage, push: 0 };
      if (this.untilBurn <= 0 && hurtNear(this.battlefield, each.at, blow, UP)) this.untilBurn = puddle.every;
    }
    this.puddles = this.puddles.filter(({ age }) => age < puddle.time);
  }

  private blowGeysers(dt: number): void {
    const { delay, time, radius, height, damage, push, mercy } = this.geyser;
    for (const geyser of this.geysers) {
      const blewBefore = this.blows(geyser);
      geyser.age += dt;
      if (!this.blows(geyser)) continue;
      if (!blewBefore) this.battlefield.events.emit({ type: 'geyserBlows', point: geyser.at.clone() });
      if (this.spared <= 0 && hurtNear(this.battlefield, geyser.at, { radius, height, damage, push, lift: 1.4 }, UP)) this.spared = mercy;
    }
    this.geysers = this.geysers.filter(({ age }) => age < delay + time);
  }
}

/** Where a coal or a gob is in its arc. */
export function coalAt({ from, to, age, flightTime }: Coal, later = 0): Vector3 {
  const share = MathUtils.clamp((age + later) / flightTime, 0, 1);
  const place = from.clone().lerp(to, share);
  place.y += ARC * 4 * share * (1 - share);
  return place;
}
