import { CatmullRomCurve3, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import type { SwordAttack } from './LaserSword';

/** Where the hammer is held, and how it is turned. */
export interface HammerPose {
  position: Vector3;
  turn: Quaternion;
}

/** The poses between which it moves. First and third person have their own. */
export interface HammerPoses {
  rest: HammerPose;
  /** Far behind the shoulder, before it comes down. */
  raised: HammerPose;
  /** On the way down: above you, and where it hits. */
  over: HammerPose;
  ahead: HammerPose;
  /** Where a blow ends. */
  struck: HammerPose;
  /** While steam builds up, and while the rocket takes you along. */
  steaming: HammerPose;
  flying: HammerPose;
}

/** What the timing of a blow depends on. */
export interface HammerState {
  readonly swingAge: number;
  /** The rocket is on its way. */
  readonly leap: { age: number; strength?: number } | null;
  /** Seconds since the rocket landed. */
  readonly landAge: number;
  readonly tuning: { color: string; swing: SwordAttack };
}

/**
 * Shares of the time of a swing: when it comes down, how long after the moment that it hits it is
 * at the floor, and when it is picked up again.
 */
const STRIKE_FROM = 0.35;
const REACHES_FLOOR = 0.035;
const RECOVER_FROM = 0.66;
/** The rocket: seconds to raise the hammer, to bring it down, and when it is picked up and back. */
const LEAP_RAISE = 0.16;
const LANDING = { strikeFrom: 0, strikeTo: 0.07, recoverFrom: 0.39, recoverTo: 0.79 };
/** Seconds that it is in the air after it bounced off the floor, and how quickly that fades. */
const BOUNCE_SECONDS = 0.15;
const BOUNCE_FADING = 9;
/** How far a bounce goes back up, as a share of the way to where it hits. */
const BOUNCE_HEIGHT = 0.5;

/** The parts of a blow, each from 0 to 1. */
export interface Blow {
  raise: number;
  /** How far it came down. */
  strike: number;
  /** How high it bounces off the floor. */
  bounce: number;
  /** How far it is back at rest. */
  recovery: number;
  /** A rocket and not a swing. */
  rocket: boolean;
}

interface Timing {
  age: number;
  /** All in seconds since the start. */
  strikeFrom: number;
  strikeTo: number;
  recoverFrom: number;
  recoverTo: number;
}

/** When the parts of the swing or of the landing happen that is going on. */
function timingOf({ swingAge, landAge, tuning }: HammerState): Timing | null {
  const { time, hitMoment } = tuning.swing;
  if (swingAge < time) {
    const strikeTo = (hitMoment + REACHES_FLOOR) * time;
    return { age: swingAge, strikeFrom: STRIKE_FROM * time, strikeTo, recoverFrom: RECOVER_FROM * time, recoverTo: time };
  }
  return landAge < LANDING.recoverTo ? { age: landAge, ...LANDING } : null;
}

/** The blow that is going on, from a swing or a rocket. Null if there is none. `ago` looks back, in seconds. */
export function blowOf(hammer: HammerState, ago = 0): Blow | null {
  const { leap } = hammer;
  if (leap) return { raise: MathUtils.smoothstep(leap.age - ago, 0, LEAP_RAISE), strike: 0, bounce: 0, recovery: 0, rocket: true };
  const timing = timingOf(hammer);
  if (!timing) return null;
  const { strikeFrom, strikeTo, recoverFrom, recoverTo } = timing;
  const age = timing.age - ago;
  const onFloor = Math.max(0, age - strikeTo);
  const rocket = strikeFrom === 0;
  return {
    raise: rocket ? 1 : MathUtils.smoothstep(age, 0, strikeFrom),
    // It gets faster on its way down, as heavy things do.
    strike: MathUtils.clamp(MathUtils.inverseLerp(strikeFrom, strikeTo, age), 0, 1) ** 2,
    bounce: Math.abs(Math.sin((Math.PI * onFloor) / BOUNCE_SECONDS)) * Math.exp(-BOUNCE_FADING * onFloor),
    recovery: MathUtils.smootherstep(age, recoverFrom, recoverTo),
    rocket,
  };
}

/** Seconds since the hammer began to come down, and how long that takes. Null if it does not. */
export function strikeOf(hammer: HammerState): { age: number; time: number } | null {
  const timing = hammer.leap ? null : timingOf(hammer);
  if (!timing || timing.age < timing.strikeFrom) return null;
  return { age: timing.age - timing.strikeFrom, time: timing.strikeTo - timing.strikeFrom };
}

/** `calm` is where it is without a blow, and `start` where it was when the blow began. */
export function hammerPoseAt(poses: HammerPoses, blow: Blow | null, calm: HammerPose, start = calm): HammerPose {
  if (!blow) return calm;
  const top = blow.rocket ? poses.flying : poses.raised;
  if (blow.strike === 0) return mixPose(start, top, blow.raise);
  const down = poseAlong([top, poses.over, poses.ahead, poses.struck], blow.strike);
  return mixPose(mixPose(down, poses.ahead, BOUNCE_HEIGHT * blow.bounce), calm, blow.recovery);
}

export function mixPose(from: HammerPose, to: HammerPose, share: number): HammerPose {
  return { position: from.position.clone().lerp(to.position, share), turn: from.turn.clone().slerp(to.turn, share) };
}

/** On a round way through all poses. `share` is 0 at the first one and 1 at the last. */
function poseAlong(poses: readonly HammerPose[], share: number): HammerPose {
  const along = (pointOf: (pose: HammerPose) => Vector3) => new CatmullRomCurve3(poses.map(pointOf)).getPoint(share);
  return hammerAt(
    along(({ position }) => position),
    along(({ turn }) => new Vector3(0, 0, -1).applyQuaternion(turn)),
    along(({ turn }) => new Vector3(0, -1, 0).applyQuaternion(turn)),
  );
}

/** `head` is the way along the handle to the head, and `face` is where the side that strikes looks. */
export function hammerAt(position: Vector3, head: Vector3, face: Vector3): HammerPose {
  const back = head.clone().normalize().negate();
  const up = face.clone().addScaledVector(back, -face.dot(back)).normalize().negate();
  return { position, turn: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(up.clone().cross(back), up, back)) };
}
