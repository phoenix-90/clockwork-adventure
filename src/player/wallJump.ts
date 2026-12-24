import { Vector3 } from 'three';
import type { CharacterBody, PhysicsWorld } from '../physics/PhysicsWorld';

export interface WallJumpTuning {
  /** Speed that your legs give you in a jump. A kick is not stronger than that. */
  jumpSpeed: number;
  /** Speed at which your legs push you away from a wall. */
  wallKickSpeed: number;
  /** Friction between shoes and wall: upward push for each bit of push against the wall. */
  wallGrip: number;
  /** Seconds in which your legs can still use the impact after you hit a wall. */
  wallImpactTime: number;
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

/** The speed that a wall just took from you. Bent legs hold on to it for a moment. */
export class WallImpact {
  private readonly lost = new Vector3();
  private age = Infinity;

  constructor(private readonly tuning: WallJumpTuning) {}

  /** `lost` is the velocity before the hit minus the velocity after it. */
  add(lost: Vector3): void {
    if (lost.length() <= this.lost.length() * this.share) return;
    this.lost.copy(lost);
    this.age = 0;
  }

  update(dt: number): void {
    this.age += dt;
  }

  clear(): void {
    this.age = Infinity;
  }

  /** How much of the speed into this wall is left to use. */
  speedInto(awayFromWall: Vector3): number {
    return Math.max(0, -this.lost.dot(awayFromWall)) * this.share;
  }

  private get share(): number {
    return Math.max(0, 1 - this.age / this.tuning.wallImpactTime);
  }
}

/**
 * Kicks off a wall. All of it follows from how hard you press against the wall:
 *
 * - The wall has to stop your speed into it, and your legs push you away from it.
 *   They add nothing if you already move away as fast as they can push.
 * - The wall can only carry you upwards by friction, so a harder press gives more height.
 *   Without momentum into the wall there is little to gain.
 * - Your legs are as strong as in a jump. What pushes you away cannot also lift you, and
 *   they cannot lift you faster than a jump does.
 *
 * Speed along the wall is kept, and a fall is slowed down rather than undone.
 */
export function kickOffWall(
  velocity: Vector3,
  awayFromWall: Vector3,
  impact: WallImpact,
  tuning: WallJumpTuning,
): void {
  const { jumpSpeed, wallKickSpeed, wallGrip } = tuning;
  const awaySpeed = velocity.dot(awayFromWall);
  const intoSpeed = Math.max(-awaySpeed, impact.speedInto(awayFromWall));
  const press = Math.max(0, wallKickSpeed + intoSpeed);
  const strengthLeft = Math.sqrt(Math.max(0, jumpSpeed ** 2 - wallKickSpeed ** 2));
  const lift = Math.min(press * wallGrip, strengthLeft);

  velocity.addScaledVector(awayFromWall, Math.max(0, wallKickSpeed - awaySpeed));
  velocity.y = Math.max(velocity.y, Math.min(velocity.y + lift, jumpSpeed));
}
