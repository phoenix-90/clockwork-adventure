import { MathUtils, Vector3 } from 'three';
import type { ChainTuning } from './ChainBlade';
import { swingAt } from './swing';

/** The chain runs out at the start of a sweep and back at its end, as shares of its time. */
const RUNS_OUT = [0.02, 0.3] as const;
const RUNS_BACK = [0.66, 0.98] as const;
/** The hand is this many seconds ahead of the blade, so the chain bends like a whip. */
const LAG = 0.07;
/** Each sweep goes down a bit, in radians. */
const TILT = 0.12;
const UP = new Vector3(0, 1, 0);

export interface Sweep {
  /** Seconds since it began. */
  age: number;
  /** 1 is from right to left, -1 the other way. */
  side: number;
  /** Where its middle is. */
  direction: Vector3;
}

export const sweepSide = (swingCount: number): number => (swingCount % 2 === 1 ? 1 : -1);

/**
 * Where a point of the chain is during a sweep, seen from its start. `share` goes from 0 (the hand)
 * to 1 (the end of the chain, where the blade is).
 */
export function chainAt({ age, side, direction }: Sweep, share: number, { time, hitMoment, reach, arcDegrees }: ChainTuning['swing']): Vector3 {
  const { sweep } = swingAt(age + LAG * (1 - share), { time, hitMoment, damage: 0, knockback: 0, reach, arcDegrees });
  const out = MathUtils.smoothstep(age / time, ...RUNS_OUT) * (1 - MathUtils.smoothstep(age / time, ...RUNS_BACK));
  const across = 1 - 2 * sweep;
  const angle = -side * across * MathUtils.degToRad(arcDegrees / 2);
  const right = direction.clone().cross(UP);
  if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
  const above = right.normalize().clone().cross(direction).normalize();
  const way = direction.clone().applyAxisAngle(above, angle);
  return way.addScaledVector(above, TILT * across).multiplyScalar(reach * out * share);
}
