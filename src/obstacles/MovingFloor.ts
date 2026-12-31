import { Vector3 } from 'three';
import type { MovingBox, PhysicsWorld } from '../physics/PhysicsWorld';
import { isInside, standsOn, type Passenger } from './Passenger';

/** Feet this far below the top still get lifted instead of pushed aside. */
const STEP = 0.4;

/** An upright box that moves along some path and takes along whoever stands on it. */
export class MovingFloor {
  private readonly box: MovingBox;
  private readonly previous = new Vector3();
  private clock = 0;
  private carrying = false;

  constructor(
    physics: PhysicsWorld,
    readonly size: Vector3,
    /** Where its middle is after this many seconds. */
    private readonly placeAt: (clock: number) => Vector3,
  ) {
    this.box = physics.addMovingBox(placeAt(0), size, true);
    this.reset();
  }

  get center(): Vector3 {
    return this.box.center;
  }

  drawPosition(blend: number): Vector3 {
    return this.previous.clone().lerp(this.box.center, blend);
  }

  step(dt: number, player: Passenger): void {
    const { box, size, previous } = this;
    const onTop = standsOn(player, box.center, size);
    this.clock += dt;
    previous.copy(box.center);
    box.moveTo(this.placeAt(this.clock));
    const moved = box.center.clone().sub(previous);

    if (onTop) player.ride(moved);
    // Jumping off keeps the speed of the floor.
    else if (this.carrying && !player.grounded) player.push(moved.divideScalar(dt));
    else this.pushAside(player);
    this.carrying = onTop;
  }

  reset(): void {
    this.clock = 0;
    this.carrying = false;
    this.box.moveTo(this.placeAt(0));
    this.previous.copy(this.box.center);
  }

  /** Never ends up with the player inside. */
  private pushAside(player: Passenger): void {
    const { center } = this.box;
    const { collisionBody } = player;
    if (!isInside(collisionBody, center, this.size)) return;
    const { position, radius } = collisionBody;
    const top = center.y + this.size.y / 2;
    if (top - position.y < STEP) {
      player.ride(new Vector3(0, top - position.y, 0));
      return;
    }
    const away = position.clone().sub(center);
    const deepX = this.size.x / 2 + radius - Math.abs(away.x);
    const deepZ = this.size.z / 2 + radius - Math.abs(away.z);
    if (deepX < deepZ) player.ride(new Vector3(deepX * (Math.sign(away.x) || 1), 0, 0));
    else player.ride(new Vector3(0, 0, deepZ * (Math.sign(away.z) || 1)));
  }
}
