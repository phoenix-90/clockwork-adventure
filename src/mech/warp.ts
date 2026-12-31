import { MathUtils } from 'three';

export interface WarpTuning {
  /** Below this speed there is no warp, in m/s. */
  from: number;
  /** From this speed on it does not grow any more. */
  full: number;
}

/** Below 1, the warp grows quickly at first, so that you see it in a sprint and not only in a dash. */
const GROWTH = 0.85;

/** From 0 to 1: how much the picture warps at this speed. */
export function warpAt(speed: number, { from, full }: WarpTuning): number {
  return MathUtils.clamp((speed - from) / (full - from), 0, 1) ** GROWTH;
}
