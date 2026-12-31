import type { Vector3 } from 'three';
import type { CharacterBody, HitShape, PhysicsWorld, RayHit, RaySight } from './PhysicsWorld';

/** The line from the camera through the crosshair. */
export interface AimRay {
  origin: Vector3;
  direction: Vector3;
}

/**
 * What the crosshair is on, or null if nothing is within range.
 * In third person this skips everything between the camera and `from`.
 */
export function crosshairHit(
  physics: PhysicsWorld,
  aim: AimRay,
  from: Vector3,
  range: number,
  body: CharacterBody,
  sight: RaySight = 'level',
  stopsAt?: (hitBox: HitShape) => boolean,
): RayHit | null {
  const skip = Math.max(0, from.clone().sub(aim.origin).dot(aim.direction));
  const start = aim.origin.clone().addScaledVector(aim.direction, skip);
  return physics.raycast(start, aim.direction, range, body, sight, stopsAt);
}

/** The point the crosshair is on, or null if nothing is within range. */
export function crosshairPoint(...sight: Parameters<typeof crosshairHit>): Vector3 | null {
  return crosshairHit(...sight)?.point ?? null;
}

/** Direction from `from` to what the crosshair is on. */
export function aimDirection(
  physics: PhysicsWorld,
  aim: AimRay,
  from: Vector3,
  range: number,
  body: CharacterBody,
): Vector3 {
  const seen = crosshairPoint(physics, aim, from, range, body, 'enemies');
  const target = seen ?? aim.origin.clone().addScaledVector(aim.direction, range);
  return target.sub(from).normalize();
}
