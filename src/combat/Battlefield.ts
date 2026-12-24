import { MathUtils, type Vector3 } from 'three';
import type { CharacterBody, HitBox, PhysicsWorld } from '../physics/PhysicsWorld';
import type { CombatEvents } from './events';

/** Anything weapons can damage: practice targets now, enemies later. */
export interface Hittable {
  readonly hitBox: HitBox;
  readonly alive: boolean;
  /** `push` is the speed and direction it is knocked back with. */
  takeHit(damage: number, push: Vector3): void;
}

/** What an attack does to whatever it hits. */
export interface Strike {
  damage: number;
  color: string;
  /** Knockback speed in m/s. */
  knockback: number;
  /** Only for rifle shots: from 0 (quick shot) to 1 (full power). */
  shotStrength?: number;
}

/** Knows everything that can be hit, and passes on the damage. */
export class Battlefield {
  private readonly hittables = new Map<HitBox, Hittable>();

  constructor(
    readonly physics: PhysicsWorld,
    readonly events: CombatEvents,
  ) {}

  add(hittable: Hittable): void {
    this.hittables.set(hittable.hitBox, hittable);
  }

  /** Hits the first thing on a line. Returns where the line was stopped, if it was. */
  hitAlong(
    origin: Vector3,
    direction: Vector3,
    distance: number,
    strike: Strike,
    attacker: CharacterBody,
  ): Vector3 | null {
    const hit = this.physics.raycast(origin, direction, distance, attacker, 'everything');
    if (!hit) return null;
    const victim = hit.hitBox && this.hittables.get(hit.hitBox);
    this.land(strike, hit.point, direction, victim);
    return hit.point;
  }

  /** Hits everything around `direction` that is not behind a wall. */
  hitArc(
    origin: Vector3,
    direction: Vector3,
    reach: number,
    arcDegrees: number,
    strike: Strike,
  ): void {
    const maxAngle = MathUtils.degToRad(arcDegrees / 2);
    for (const [hitBox, victim] of this.hittables) {
      if (!victim.alive) continue;
      const ahead = origin.clone().addScaledVector(direction, hitBox.center.distanceTo(origin));
      const point = [hitBox.nearestPointTo(ahead), hitBox.nearestPointTo(origin)].find((spot) => {
        const toSpot = spot.clone().sub(origin);
        return toSpot.length() <= reach && toSpot.angleTo(direction) <= maxAngle;
      });
      if (!point) continue;

      const distance = point.distanceTo(origin);
      const toPoint = point.clone().sub(origin).normalize();
      if (this.physics.raycast(origin, toPoint, distance)) continue;
      this.land(strike, point, toPoint, victim);
    }
  }

  private land(strike: Strike, point: Vector3, direction: Vector3, victim?: Hittable): void {
    const { damage, color, knockback, shotStrength } = strike;
    this.events.emit({ type: 'impact', point, color, hurt: victim !== undefined, shotStrength });
    if (!victim) return;
    victim.takeHit(damage, direction.clone().multiplyScalar(knockback));
    if (!victim.alive) this.events.emit({ type: 'broken', point: victim.hitBox.center.clone() });
  }
}
