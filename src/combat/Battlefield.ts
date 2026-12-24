import { MathUtils, type Vector3 } from 'three';
import type { CharacterBody, HitBox, PhysicsWorld } from '../physics/PhysicsWorld';

/** Anything weapons can damage: practice targets now, enemies later. */
export interface Hittable {
  readonly hitBox: HitBox;
  readonly alive: boolean;
  takeDamage(amount: number): void;
}

/** Something was hit. Used for sparks and the hit marker. */
export interface Impact {
  point: Vector3;
  color: string;
  /** False for walls and floors. */
  hurt: boolean;
}

/** Knows everything that can be hit, and passes on the damage. */
export class Battlefield {
  private readonly hittables = new Map<HitBox, Hittable>();
  private impacts: Impact[] = [];

  constructor(readonly physics: PhysicsWorld) {}

  add(hittable: Hittable): void {
    this.hittables.set(hittable.hitBox, hittable);
  }

  /** Damages the first thing on a line. Returns where the line was stopped, if it was. */
  hitAlong(
    origin: Vector3,
    direction: Vector3,
    distance: number,
    damage: number,
    color: string,
    attacker: CharacterBody,
  ): Vector3 | null {
    const hit = this.physics.raycast(origin, direction, distance, attacker, 'everything');
    if (!hit) return null;
    const victim = hit.hitBox && this.hittables.get(hit.hitBox);
    victim?.takeDamage(damage);
    this.impacts.push({ point: hit.point, color, hurt: victim !== undefined });
    return hit.point;
  }

  /** Damages everything in front of `origin` that is not behind a wall. */
  hitArc(
    origin: Vector3,
    direction: Vector3,
    reach: number,
    arcDegrees: number,
    damage: number,
    color: string,
  ): void {
    const maxAngle = MathUtils.degToRad(arcDegrees / 2);
    for (const [hitBox, victim] of this.hittables) {
      if (!victim.alive) continue;
      const ahead = origin.clone().addScaledVector(direction, hitBox.center.distanceTo(origin));
      const point = hitBox.nearestPointTo(ahead);
      const toPoint = point.clone().sub(origin);
      const distance = toPoint.length();
      if (distance > reach || toPoint.angleTo(direction) > maxAngle) continue;
      if (this.physics.raycast(origin, toPoint.normalize(), distance)) continue;
      victim.takeDamage(damage);
      this.impacts.push({ point, color, hurt: true });
    }
  }

  /** Returns what was hit since the last call. */
  takeImpacts(): Impact[] {
    const impacts = this.impacts;
    this.impacts = [];
    return impacts;
  }
}
