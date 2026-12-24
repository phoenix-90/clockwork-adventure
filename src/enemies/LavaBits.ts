import { Vector3 } from 'three';
import { randomIn, type Range } from '../core/range';
import type { PhysicsWorld } from '../physics/PhysicsWorld';

export interface LavaBitsTuning {
  /** How many bits come out of the smallest and the largest blob. */
  count: Range;
  /** Seconds until a bit has cooled down and is gone. */
  lifetime: Range;
  size: Range;
  speed: number;
}

export interface LavaBit {
  position: Vector3;
  previousPosition: Vector3;
  velocity: Vector3;
  size: number;
  age: number;
  lifetime: number;
  /** True once it stuck to a floor or wall. */
  resting: boolean;
}

const MAX_BITS = 400;
const GRAVITY = 14;

/** Small drops of lava that fly around, stick to what they hit and cool down. Harmless. */
export class LavaBits {
  bits: LavaBit[] = [];

  constructor(
    private readonly tuning: LavaBitsTuning,
    private readonly physics: PhysicsWorld,
  ) {}

  /** Throws bits in all directions, and a little upwards, from inside a ball. */
  shower(middle: Vector3, radius: number, count: number): void {
    const { lifetime, size, speed } = this.tuning;
    for (let i = 0; i < count; i++) {
      const direction = new Vector3().randomDirection();
      const position = middle.clone().addScaledVector(direction, radius * Math.random());
      const velocity = direction.multiplyScalar(speed * (0.3 + Math.random() * 0.7));
      velocity.y += speed * 0.4;
      this.bits.push({
        position,
        previousPosition: position.clone(),
        velocity,
        size: randomIn(size),
        age: 0,
        lifetime: randomIn(lifetime),
        resting: false,
      });
    }
    // The oldest ones make room for new ones.
    this.bits = this.bits.slice(-MAX_BITS);
  }

  step(dt: number): void {
    for (const bit of this.bits) {
      bit.age += dt;
      bit.previousPosition.copy(bit.position);
      if (!bit.resting) this.fly(bit, dt);
    }
    this.bits = this.bits.filter(({ age, lifetime }) => age < lifetime);
  }

  clear(): void {
    this.bits = [];
  }

  private fly(bit: LavaBit, dt: number): void {
    bit.velocity.y -= GRAVITY * dt;
    const distance = bit.velocity.length() * dt;
    if (distance === 0) return;
    const direction = bit.velocity.clone().normalize();
    const surface = this.physics.raycast(bit.position, direction, distance + bit.size / 2);
    if (surface) {
      bit.position.copy(surface.point);
      bit.resting = true;
    } else {
      bit.position.addScaledVector(bit.velocity, dt);
    }
  }
}
