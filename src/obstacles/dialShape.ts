import { MathUtils, Vector3 } from 'three';

/** One for each hour. The first one is XII. */
export const WEDGES = 12;
export const WEDGE_ANGLE = (2 * Math.PI) / WEDGES;
const UP = new Vector3(0, 1, 0);

/** A round clock that lies on the floor. */
export interface DialPlace {
  /** The middle of its top. */
  center: Vector3;
  /** Its numbers are between these two radii, and everything inside is one piece. */
  inner: number;
  outer: number;
  /** In radians, around the vertical axis. At 0 the XII is towards -Z. */
  turn: number;
}

/** The way from the middle to an hour. `angle` is in radians, from the XII the way clocks go. */
export function dialWay({ turn }: Pick<DialPlace, 'turn'>, angle: number): Vector3 {
  return new Vector3(Math.sin(angle), 0, -Math.cos(angle)).applyAxisAngle(UP, turn);
}

/** Where a place is on the dial: the angle as above, from 0 to a full turn, and how far it is from the middle. */
export function onDial({ center, turn }: DialPlace, place: Vector3): { angle: number; radius: number } {
  const { x, z } = place.clone().sub(center).applyAxisAngle(UP, -turn);
  return { angle: MathUtils.euclideanModulo(Math.atan2(x, -z), 2 * Math.PI), radius: Math.hypot(x, z) };
}

/** The number that an angle belongs to, from 0 (XII) to 11. */
export const wedgeOf = (angle: number): number => Math.round(angle / WEDGE_ANGLE) % WEDGES;

/** Both numbers beside a number. */
export const besideWedge = (wedge: number): [number, number] => [(wedge + 1) % WEDGES, (wedge + WEDGES - 1) % WEDGES];

/** The corners of one number, seen from the middle of a dial that is not turned, at height 0. The inner edge is straight. */
export function wedgeOutline(wedge: number, inner: number, outer: number): Vector3[] {
  const at = (share: number, radius: number) => dialWay({ turn: 0 }, (wedge + share) * WEDGE_ANGLE).multiplyScalar(radius);
  return [at(-0.5, inner), ...[-0.5, -0.25, 0, 0.25, 0.5].map((share) => at(share, outer)), at(0.5, inner)];
}
