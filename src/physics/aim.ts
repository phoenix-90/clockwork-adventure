import type { Vector3 } from 'three';
import type { CharacterBody, HitShape, PhysicsWorld, RaySight } from './PhysicsWorld';

/** The line from the camera through the crosshair. */
export interface AimRay {
  origin: Vector3;
  direction: Vector3;
}

/**
 * The point the crosshair is on, or null if nothing is within range.
 * In third person this skips everything between the camera and `from`.
 */
export function crosshairPoint(
  physics: PhysicsWorld,
  aim: AimRay,
  from: Vector3,
  range: number,
  body: CharacterBody,
  sight: RaySight = 'level',
  stopsAt?: (hitBox: HitShape) => boolean,
): Vector3 | null {
  const skip = Math.max(0, from.clone().sub(aim.origin).dot(aim.direction));
  const start = aim.origin.clone().addScaledVector(aim.direction, skip);
  return physics.raycast(start, aim.direction, range, body, sight, stopsAt)?.point ?? null;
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
