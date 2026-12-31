import { MathUtils, Vector3 } from 'three';
import type { Battlefield, Hittable } from '../combat/Battlefield';
import type { MissilesTuning } from './tuning';

export interface Missile {
  readonly position: Vector3;
  readonly previousPosition: Vector3;
  readonly velocity: Vector3;
  readonly target: Hittable | null;
  /** Where it flies to. Follows its target as long as that is alive. */
  readonly goal: Vector3;
  age: number;
}

/** This near to its goal it explodes, even if it would miss by a little. */
const CLOSE_ENOUGH = 1.6;
/** Seconds that it flies away from the launcher before it turns towards its goal. */
const LAUNCH_SECONDS = 0.18;
/** How quickly it turns, in radians per second: at first, and more with every second. */
const TURNING = [2.2, 9];
const SPEED_UP = 1.6;

/** All missiles in the air. */
export class Missiles {
  readonly flying: Missile[] = [];

  constructor(
    private readonly tuning: MissilesTuning,
    private readonly battlefield: Battlefield,
  ) {}

  launch(from: Vector3, way: Vector3, target: Hittable | null, goal: Vector3): void {
    this.flying.push({
      position: from.clone(),
      previousPosition: from.clone(),
      velocity: way.clone().setLength(this.tuning.launchSpeed),
      target,
      goal: goal.clone(),
      age: 0,
    });
    this.battlefield.events.emit({ type: 'missileFlies', point: from.clone() });
  }

  step(dt: number): void {
    for (const missile of [...this.flying]) {
      this.steer(missile, dt);
      const end = this.fly(missile, dt);
      if (end) this.explode(missile, end);
    }
  }

  clear(): void {
    this.flying.length = 0;
  }

  private steer(missile: Missile, dt: number): void {
    const { velocity, target, goal, position } = missile;
    missile.age += dt;
    if (target?.alive) goal.copy(target.hitBox.center);
    const { launchSpeed, topSpeed } = this.tuning;
    const speed = MathUtils.lerp(launchSpeed, topSpeed, Math.min(1, missile.age / SPEED_UP));
    const wanted = goal.clone().sub(position).normalize();
    const ahead = velocity.clone().normalize();
    const angle = ahead.angleTo(wanted);
    const flown = missile.age - LAUNCH_SECONDS;
    if (flown > 0 && angle > 1e-4) {
      const share = Math.min(1, ((TURNING[0] + TURNING[1] * flown) * dt) / angle);
      ahead.lerp(wanted, share);
      // Exactly the other way there is no middle between the two.
      if (ahead.lengthSq() < 1e-4) ahead.set(0, 1, 0);
    }
    velocity.copy(ahead.setLength(speed));
  }

  /** Returns where it ends, if it does. */
  private fly(missile: Missile, dt: number): Vector3 | null {
    const { position, previousPosition, velocity, goal } = missile;
    previousPosition.copy(position);
    const distance = velocity.length() * dt;
    const { point, stopped } = this.battlefield.trace(position, velocity.clone().normalize(), distance);
    position.copy(point);
    if (stopped) return point.clone().addScaledVector(velocity, -0.3 / velocity.length());
    if (position.distanceTo(goal) < CLOSE_ENOUGH || missile.age > this.tuning.lifetime) return position.clone();
    return null;
  }

  private explode(missile: Missile, point: Vector3): void {
    this.flying.splice(this.flying.indexOf(missile), 1);
    const { damage, radius, push, color } = this.tuning;
    this.battlefield.events.emit({ type: 'missileExplodes', point });
    this.battlefield.strikeAround(point, radius, { damage, color, knockback: push, kind: 'mech', byMech: true });
  }
}
