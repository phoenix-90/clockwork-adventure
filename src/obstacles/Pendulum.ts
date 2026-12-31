import { MathUtils, Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';
import { toVector, type PendulumData } from '../world/roomData';
import type { Passenger } from './Passenger';

/** How fast it throws the player, in m/s. */
const PUSH = 11;
const LIFT = 3;
/** After a hit you have this many seconds to get away. */
const HURTS_EVERY = 0.9;

/** A heavy disc on a long rod that swings to and fro. It hurts whoever is in its way. */
export class Pendulum {
  private readonly pivot: Vector3;
  private angle = 0;
  private previousAngle = 0;
  private clock = 0;
  private hurtWait = 0;

  constructor(
    readonly data: PendulumData,
    private readonly battlefield: Battlefield,
  ) {
    this.pivot = toVector(data.at);
    this.reset();
  }

  /** Radians away from hanging straight down, towards +x or +z. */
  drawAngle(blend: number): number {
    return MathUtils.lerp(this.previousAngle, this.angle, blend);
  }

  /** The middle of the disc. */
  get middle(): Vector3 {
    const { length } = this.data;
    return this.pivot.clone().addScaledVector(this.along, Math.sin(this.angle) * length).setY(this.pivot.y - Math.cos(this.angle) * length);
  }

  step(dt: number, player: Passenger): void {
    this.previousAngle = this.angle;
    this.clock += dt;
    this.angle = this.angleAt(this.clock);
    this.hurtWait -= dt;
    const { middle } = this;
    if (this.previousAngle * this.angle < 0) this.battlefield.events.emit({ type: 'pendulumPasses', point: middle });
    if (this.hurtWait > 0 || !this.touches(player, middle)) return;
    this.hurtWait = HURTS_EVERY;
    const way = this.along.multiplyScalar(Math.sign(this.angle - this.previousAngle) || 1);
    this.battlefield.hurtPlayer(this.data.damage, way.clone().multiplyScalar(PUSH).setY(LIFT), middle, middle.clone().sub(way), false);
  }

  reset(): void {
    this.clock = 0;
    this.hurtWait = 0;
    this.angle = this.angleAt(0);
    this.previousAngle = this.angle;
  }

  private get along(): Vector3 {
    return this.data.along === 'x' ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1);
  }

  private angleAt(clock: number): number {
    const { swing, every, delay = 0 } = this.data;
    return MathUtils.degToRad(swing) * Math.sin(((clock - delay) / every) * Math.PI * 2);
  }

  /** The disc is round seen from the side, and as thick as `thickness`. */
  private touches({ collisionBody: { position, radius, height } }: Passenger, middle: Vector3): boolean {
    const { radius: size, thickness } = this.data;
    const nearest = position.clone().setY(MathUtils.clamp(middle.y, position.y + radius, position.y + height - radius));
    const offset = nearest.sub(middle);
    const across = this.data.along === 'x' ? offset.z : offset.x;
    const inPlane = Math.hypot(offset.dot(this.along), offset.y);
    return Math.abs(across) < thickness / 2 + radius && inPlane < size + radius;
  }
}
