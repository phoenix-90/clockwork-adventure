import type { Vector3 } from 'three';
import type { CharacterBody } from '../physics/PhysicsWorld';

/** What obstacles need to know about the player, and can do to them. */
export interface Passenger {
  readonly collisionBody: CharacterBody;
  readonly grounded: boolean;
  readonly velocity: Vector3;
  /** Takes the player along. */
  ride(displacement: Vector3): void;
  /** Takes the player along until a wall is in the way. */
  drift(displacement: Vector3): void;
  /** Throws the player. */
  push(velocity: Vector3): void;
}

/** How far feet can be from the top of a floor to count as standing on it. */
const STANDING_GAP = 0.15;

/** True if the player stands on an upright box. */
export function standsOn({ collisionBody, grounded }: Passenger, center: Vector3, size: Vector3): boolean {
  const { position, radius } = collisionBody;
  return (
    grounded &&
    Math.abs(position.x - center.x) < size.x / 2 + radius &&
    Math.abs(position.z - center.z) < size.z / 2 + radius &&
    Math.abs(position.y - (center.y + size.y / 2)) < STANDING_GAP
  );
}

/** True if any part of the player is in an upright box. */
export function isInside({ position, radius, height }: CharacterBody, center: Vector3, size: Vector3): boolean {
  return (
    Math.abs(position.x - center.x) < size.x / 2 + radius &&
    Math.abs(position.z - center.z) < size.z / 2 + radius &&
    position.y < center.y + size.y / 2 &&
    position.y + height > center.y - size.y / 2
  );
}
