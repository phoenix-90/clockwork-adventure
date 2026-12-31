import { MathUtils, Quaternion, Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';
import type { MovingBox } from '../physics/PhysicsWorld';
import { toVector, type ClockHandData } from '../world/roomData';
import type { Passenger } from './Passenger';

/** Seconds that one tick takes. The rest of the time the hand stands still. */
const TICK = 0.3;
/** How far below the feet the hand can be to count as standing on it. */
const REACH = 0.35;
/** Steeper than this, nobody holds on to it. */
const STEEPEST = 50;
const UP = new Vector3(0, 1, 0);

/** A hand of a big clock on a wall, which reaches as far to the other side. You can walk on it while it is not too steep. */
export class ClockHand {
  private readonly box: MovingBox;
  private readonly hub: Vector3;
  private readonly size: Vector3;
  /** Points out of the clock. */
  private readonly outwards: Vector3;
  private angle = 0;
  private previousAngle = 0;
  private clock = 0;

  constructor(
    readonly data: ClockHandData,
    private readonly battlefield: Battlefield,
  ) {
    const { at, turn = 0, length, width, thickness } = data;
    this.hub = toVector(at);
    this.size = new Vector3(length * 2, thickness, width);
    this.outwards = new Vector3(0, 0, 1).applyAxisAngle(UP, MathUtils.degToRad(turn));
    this.box = battlefield.physics.addMovingBox(this.hub, this.size);
    this.reset();
  }

  /** Where it points: a turn around the vertical axis, and then around its hub. */
  drawRotation(blend: number): Quaternion {
    return this.rotationAt(MathUtils.lerp(this.previousAngle, this.angle, blend));
  }

  step(dt: number, player: Passenger): void {
    const standing = this.carries(player);
    const beat = Math.floor((this.clock - (this.data.delay ?? 0)) / this.data.every);
    this.clock += dt;
    if (Math.floor((this.clock - (this.data.delay ?? 0)) / this.data.every) !== beat) {
      this.battlefield.events.emit({ type: 'clockTicks', point: this.hub.clone() });
    }
    this.previousAngle = this.angle;
    this.angle = this.angleAt(this.clock);
    this.box.moveTo(this.hub, this.rotationAt(this.angle));

    const { position, radius } = player.collisionBody;
    if (!standing) {
      this.pushOut(player);
      return;
    }
    const turn = this.angle - this.previousAngle;
    if (turn === 0) return;
    // The ball at the feet keeps its distance from the hand, so you neither sink in nor float.
    const ball = position.clone().setY(position.y + radius).sub(this.hub);
    player.ride(ball.clone().applyAxisAngle(this.outwards, turn).sub(ball));
  }

  reset(): void {
    this.clock = 0;
    this.angle = this.angleAt(0);
    this.previousAngle = this.angle;
    this.box.moveTo(this.hub, this.rotationAt(this.angle));
  }

  /** Radians, against the clock as seen from in front of it. So it gets smaller and smaller. */
  private angleAt(clock: number): number {
    const { step, every, delay = 0, start = 0 } = this.data;
    const time = clock - delay;
    const ticks = Math.floor(time / every);
    const share = MathUtils.smoothstep(time - ticks * every, 0, TICK);
    return MathUtils.degToRad(start - (ticks + share) * step);
  }

  private rotationAt(angle: number): Quaternion {
    const upright = new Quaternion().setFromAxisAngle(UP, MathUtils.degToRad(this.data.turn ?? 0));
    return upright.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), angle));
  }

  /** How steep it is now, in degrees from 0 to 90. */
  private get slope(): number {
    return MathUtils.radToDeg(Math.asin(Math.abs(Math.sin(this.angle))));
  }

  private carries({ collisionBody, grounded }: Passenger): boolean {
    if (!grounded || this.slope > STEEPEST) return false;
    const { position, radius } = collisionBody;
    const from = position.clone().setY(position.y + radius);
    const below = this.battlefield.physics.raycast(from, new Vector3(0, -1, 0), radius + REACH, collisionBody);
    return below?.movingBox === this.box;
  }

  /** Whoever it runs into gets out on the nearest side, in the plane in which it turns. */
  private pushOut(player: Passenger): void {
    const { position, radius, height } = player.collisionBody;
    const rotation = this.rotationAt(this.angle);
    const back = rotation.clone().invert();
    for (const y of [radius, height / 2, height - radius]) {
      const ball = position.clone().setY(position.y + y).sub(this.hub).applyQuaternion(back);
      const deepX = this.size.x / 2 + radius - Math.abs(ball.x);
      const deepY = this.size.y / 2 + radius - Math.abs(ball.y);
      if (deepX <= 0 || deepY <= 0 || Math.abs(ball.z) >= this.size.z / 2 + radius) continue;
      const out = deepY < deepX ? new Vector3(0, deepY * (Math.sign(ball.y) || 1), 0) : new Vector3(deepX * (Math.sign(ball.x) || 1), 0, 0);
      player.ride(out.applyQuaternion(rotation));
      return;
    }
  }
}
