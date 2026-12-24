import { MathUtils, Vector3 } from 'three';
import type { PhysicsWorld, RayHit } from '../physics/PhysicsWorld';

const GRAVITY = 24;
const LEAP_SPEED = 11;
const SHORTEST_LEAP = 0.45;
const LONGEST_LEAP = 0.95;
/** Keeps the middle of the body this far from what it lands on. */
const BODY_RADIUS = 0.4;

/** A jump or a fall through the air. Follows the middle of the body. */
export class Flight {
  readonly position: Vector3;
  readonly velocity: Vector3;

  constructor(
    private readonly physics: PhysicsWorld,
    from: Vector3,
    velocity: Vector3,
    /** Bumps into these places as if there was a wall around them. */
    private readonly isForbidden: (point: Vector3) => boolean = () => false,
  ) {
    this.position = from.clone();
    this.velocity = velocity.clone();
  }

  /** Moves on. Returns the surface it hits, if any. */
  step(dt: number): RayHit | null {
    this.velocity.y -= (GRAVITY * dt) / 2;
    const distance = this.velocity.length() * dt;
    const direction = this.velocity.clone().normalize();
    const hit = this.physics.raycast(this.position, direction, distance + BODY_RADIUS);
    // Only surfaces it moves towards count, so it can leave the wall it jumps from.
    if (hit && hit.distance > 0 && hit.normal.dot(direction) < 0) return hit;
    const next = this.position.clone().addScaledVector(this.velocity, dt);
    if (this.isForbidden(next)) this.velocity.set(0, Math.min(0, this.velocity.y), 0);
    else this.position.copy(next);
    this.velocity.y -= (GRAVITY * dt) / 2;
    return this.velocity.y < 0 ? this.groundBelow() : null;
  }

  /** Ground that it brushes over, without flying straight into it. */
  private groundBelow(): RayHit | null {
    const hit = this.physics.raycast(this.position, new Vector3(0, -1, 0), BODY_RADIUS);
    return hit && hit.distance > 0 ? hit : null;
  }
}

/** Seconds a leap from one point to another takes. */
export function leapTime(from: Vector3, to: Vector3): number {
  return MathUtils.clamp(from.distanceTo(to) / LEAP_SPEED, SHORTEST_LEAP, LONGEST_LEAP);
}

/** The speed and direction to jump with, to come down exactly at `to`. */
export function leapVelocity(from: Vector3, to: Vector3): Vector3 {
  const time = leapTime(from, to);
  const velocity = to.clone().sub(from).divideScalar(time);
  velocity.y += (GRAVITY * time) / 2;
  return velocity;
}
