import { Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';
import type { MovingBox } from '../physics/PhysicsWorld';
import { centreOf, toVector, type CrumblingData } from '../world/roomData';
import { isInside, standsOn, type Passenger } from './Passenger';

const GRAVITY = 24;
/** It is gone after falling this long. */
const FALL_SECONDS = 1;

/** A floor that breaks soon after somebody steps on it. */
export class CrumblingFloor {
  private readonly box: MovingBox;
  private readonly center: Vector3;
  private readonly size: Vector3;
  /** Seconds since somebody stepped on it, or null while it is whole. */
  private age: number | null = null;

  constructor(
    readonly data: CrumblingData,
    private readonly battlefield: Battlefield,
  ) {
    this.center = centreOf(data.at, data.size[1]);
    this.size = toVector(data.size);
    this.box = battlefield.physics.addMovingBox(this.center, this.size);
  }

  /** From 0 (whole) to 1 (breaks now). */
  get cracked(): number {
    return this.age === null ? 0 : Math.min(1, this.age / this.data.holds);
  }

  /** How far the pieces have fallen, or null if there is nothing to see. */
  get fallen(): number | null {
    const falling = (this.age ?? 0) - this.data.holds;
    if (falling <= 0) return 0;
    return falling < FALL_SECONDS ? (GRAVITY * falling ** 2) / 2 : null;
  }

  step(dt: number, player: Passenger): void {
    const { events } = this.battlefield;
    if (this.age === null) {
      if (!standsOn(player, this.center, this.size)) return;
      this.age = 0;
      events.emit({ type: 'floorCracks', point: this.center.clone() });
    }
    const { holds, returns } = this.data;
    const wasWhole = this.age < holds;
    this.age += dt;
    if (wasWhole && this.age >= holds) {
      this.box.setSolid(false);
      events.emit({ type: 'floorBreaks', point: this.center.clone() });
    }
    // Waits until nobody would get stuck in it.
    if (this.age >= holds + returns && !isInside(player.collisionBody, this.center, this.size)) this.reset();
  }

  reset(): void {
    this.age = null;
    this.box.setSolid(true);
  }
}
