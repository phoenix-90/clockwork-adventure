import { MathUtils, Vector3 } from 'three';
import type { HotData } from './roomData';

const UP = new Vector3(0, 1, 0);
/** It reaches this far down from its surface, in metres. */
const DEPTH = { lava: 8, water: 40 };
/** On foot you can wade through water up to here. */
export const WADING_DEPTH = 1.2;

/** How deep a place is below the surface, or null if it is beside it, above it, or below its ground. */
function depthIn({ kind, at, size, turn = 0 }: HotData, place: Vector3): number | null {
  const seen = place.clone().sub(new Vector3(...at)).applyAxisAngle(UP, -MathUtils.degToRad(turn));
  const inside = Math.abs(seen.x) < size[0] / 2 && Math.abs(seen.z) < size[1] / 2;
  return inside && seen.y < 0 && -seen.y < DEPTH[kind ?? 'lava'] ? -seen.y : null;
}

/** True for feet that touch lava, or that are in deep water. */
export function drownsOrBurns(hot: readonly HotData[], feet: Vector3): boolean {
  return hot.some((each) => (depthIn(each, feet) ?? -1) > (each.kind === 'water' ? WADING_DEPTH : 0));
}

/** The height of the water above a place, or null if it is not under water. */
export function waterAbove(hot: readonly HotData[], place: Vector3): number | null {
  const water = hot.find((each) => each.kind === 'water' && depthIn(each, place) !== null);
  return water ? water.at[1] : null;
}
