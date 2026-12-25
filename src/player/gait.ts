import { MathUtils } from 'three';

/** How a leg is bent, in radians. */
export interface LegPose {
  /** The thigh. Positive is forwards. */
  hip: number;
  /** 0 is a straight leg. */
  knee: number;
  /** The foot, seen from the ground. Positive lifts the toes, negative the heel. */
  foot: number;
}

/** The leg from hip to knee and from knee to ankle, in metres. As in the model. */
export const LEG = { thigh: 0.35, shin: 0.35, hipHeight: 0.8 };
/** The sole, seen from the ankle: down, to the heel and to the toes. */
const SOLE = { down: 0.1, heel: 0.09, toes: 0.18 };

/**
 * One full stride of one leg, in degrees, at eight moments with the same time between them. It
 * starts when the foot touches the ground, and in the middle the other foot does.
 */
const WALK: readonly [hip: number, knee: number, foot: number][] = [
  [27, 5, 16], // the heel touches the ground
  [20, 17, 0], // takes the weight
  [3, 7, 0], // stands under the body
  [-13, 5, -6],
  [-23, 14, -28], // the heel comes up
  [-12, 46, -48], // off the ground
  [15, 62, -26], // passes the other leg
  [30, 28, 6], // reaches ahead
];
const RUN: typeof WALK = [
  [34, 22, 6],
  [20, 38, 0],
  [-5, 28, -8],
  [-29, 14, -46], // the last push
  [-24, 58, -82], // both feet are in the air
  [8, 106, -78],
  [44, 100, -34],
  [52, 54, 0],
];

/** From walking to running, in m/s. */
const RUN_FROM = 3;
const RUN_FULLY = 7;
/** How far the body flies up between two steps of a run, in metres. */
const FLIGHT = 0.07;

/** 0 is walking, 1 is running. */
export function runShare(speed: number): number {
  return MathUtils.smoothstep(speed, RUN_FROM, RUN_FULLY);
}

/** Metres that you move with one step. Faster people take longer steps, not only more of them. */
export function stepLength(speed: number): number {
  return Math.min(0.6 + 0.15 * speed, 2.7);
}

/** How a leg is bent. `stride` goes up by 1 with each full stride (two steps). */
export function legPose(stride: number, run: number): LegPose {
  const walk = sample(WALK, stride);
  const fast = sample(RUN, stride);
  const [hip, knee, foot] = walk.map((angle, i) => MathUtils.degToRad(MathUtils.lerp(angle, fast[i], run)));
  return { hip, knee, foot };
}

/** How far the body is in the air because of running, in metres. */
export function flight(stride: number, run: number): number {
  // Highest between the last push and the landing of the other foot, twice per stride.
  return FLIGHT * run * Math.max(0, Math.cos(4 * Math.PI * (stride - 0.4375))) ** 2;
}

/** How far the lowest point of a foot is below the hip, in metres. */
export function legReach({ hip, knee, foot }: LegPose): number {
  const ankle = LEG.thigh * Math.cos(hip) + LEG.shin * Math.cos(hip - knee);
  const heel = SOLE.heel * Math.sin(foot);
  const toes = -SOLE.toes * Math.sin(foot);
  return ankle + SOLE.down * Math.cos(foot) + Math.max(heel, toes);
}

/** A smooth curve through the moments of a stride, which goes round and round. */
function sample(moments: typeof WALK, stride: number): number[] {
  const place = MathUtils.euclideanModulo(stride, 1) * moments.length;
  const at = Math.floor(place);
  const t = place - at;
  const [a, b, c, d] = [-1, 0, 1, 2].map((i) => moments[(at + i + moments.length) % moments.length]);
  return b.map(
    (_, i) =>
      b[i] + 0.5 * t * (c[i] - a[i] + t * (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i] + t * (3 * (b[i] - c[i]) + d[i] - a[i]))),
  );
}
