import { MathUtils, Vector3 } from 'three';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { toVector, type WheelData } from '../world/roomData';
import { MovingFloor } from './MovingFloor';
import type { Passenger } from './Passenger';

/** A big upright wheel with platforms that stay level, like a Ferris wheel. */
export class Wheel {
  readonly floors: readonly MovingFloor[];
  private clock = 0;
  private previousClock = 0;

  constructor(
    readonly data: WheelData,
    physics: PhysicsWorld,
  ) {
    const { floors: count, size } = data;
    this.floors = Array.from({ length: count }, (_, i) => new MovingFloor(physics, toVector(size), (clock) => this.placeOf(i, clock)));
  }

  /** Radians that it has turned, for drawing. */
  drawAngle(blend: number): number {
    return this.angleAt(MathUtils.lerp(this.previousClock, this.clock, blend));
  }

  step(dt: number, player: Passenger): void {
    this.previousClock = this.clock;
    this.clock += dt;
    for (const floor of this.floors) floor.step(dt, player);
  }

  reset(): void {
    this.clock = 0;
    this.previousClock = 0;
    for (const floor of this.floors) floor.reset();
  }

  private angleAt(clock: number): number {
    return MathUtils.degToRad(this.data.spin) * clock;
  }

  /** Angle 0 is along the axis that the wheel turns in, at the height of its middle. */
  private placeOf(i: number, clock: number): Vector3 {
    const { at, radius, floors, along, size } = this.data;
    const angle = this.angleAt(clock) + (i / floors) * Math.PI * 2;
    const out = Math.cos(angle) * radius;
    const place = toVector(at).add(new Vector3(along === 'x' ? out : 0, Math.sin(angle) * radius, along === 'z' ? out : 0));
    // `at` is where the tops of the platforms go around.
    place.y -= size[1] / 2;
    return place;
  }
}
