import { MathUtils } from 'three';

/** Lowest and highest value. */
export type Range = [number, number];

export function randomIn([lowest, highest]: Range): number {
  return MathUtils.lerp(lowest, highest, Math.random());
}
