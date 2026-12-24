import { Vector3 } from 'three';
import type { CharacterBody, PhysicsWorld } from '../physics/PhysicsWorld';

export interface WallJumpTuning {
  /** Speed away from the wall. */
  wallJumpPushSpeed: number;
  /** Upward speed the kick can give. Falling fast uses part of it up. */
  wallJumpUpSpeed: number;
  /** Wall jumps before you have to touch the ground again. A power-up can raise it. */
  maxWallJumps: number;
  /** How far from your body a wall may be. */
  wallReach: number;
}

const DIRECTIONS = 12;
/** Shin and hip height, in metres above the feet. */
const PROBE_HEIGHTS = [0.4, 1];
/** Surfaces that lean more than this are slopes or ceilings, not walls. */
const MAX_WALL_LEAN = 0.3;

/** Returns the direction away from the nearest wall, or null if none is close. */
export function findWall(
  physics: PhysicsWorld,
  body: CharacterBody,
  maxDistance: number,
): Vector3 | null {
  let nearest = Infinity;
  let normal: Vector3 | null = null;
  for (const height of PROBE_HEIGHTS) {
    const origin = body.position.clone().setY(body.position.y + height);
    for (let i = 0; i < DIRECTIONS; i++) {
      const angle = (i / DIRECTIONS) * Math.PI * 2;
      const direction = new Vector3(Math.cos(angle), 0, Math.sin(angle));
      const hit = physics.raycast(origin, direction, maxDistance, body);
      if (hit && hit.distance < nearest && Math.abs(hit.normal.y) < MAX_WALL_LEAN) {
        nearest = hit.distance;
        normal = hit.normal;
      }
    }
  }
  return normal && normal.setY(0).normalize();
}

/**
 * Kicks off a wall. Speed along the wall is kept. The kick adds to the current
 * vertical speed, so a hard fall is slowed down rather than undone.
 */
export function kickOffWall(velocity: Vector3, awayFromWall: Vector3, tuning: WallJumpTuning): void {
  const awaySpeed = velocity.dot(awayFromWall);
  const missing = Math.max(0, tuning.wallJumpPushSpeed - awaySpeed);
  velocity.addScaledVector(awayFromWall, missing);

  const up = tuning.wallJumpUpSpeed;
  velocity.y = Math.max(velocity.y, Math.min(velocity.y + up, up));
}
