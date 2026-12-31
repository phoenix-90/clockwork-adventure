import { MathUtils, Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';
import { toVector, type SweeperData } from '../world/roomData';
import type { Passenger } from './Passenger';

/** Half as thick as the beams, for hitting the player. */
const BEAM_RADIUS = 0.08;
const PUSH = 6;
/** After a hit you have this many seconds to get away. */
const HURTS_EVERY = 0.8;

/** Laser beams that turn around a post. You can jump over low ones and crouch under high ones. */
export class Sweeper {
  readonly center: Vector3;
  private angle = 0;
  private previousAngle = 0;
  private hurtWait = 0;

  constructor(
    readonly data: SweeperData,
    private readonly battlefield: Battlefield,
  ) {
    this.center = toVector(data.at);
  }

  /** Radians around the vertical axis. At 0 the first beam points to the right. */
  drawAngle(blend: number): number {
    return MathUtils.lerp(this.previousAngle, this.angle, blend);
  }

  step(dt: number, { collisionBody }: Passenger): void {
    this.previousAngle = this.angle;
    this.angle += MathUtils.degToRad(this.data.spin) * dt;
    this.hurtWait -= dt;
    if (this.hurtWait > 0) return;

    const { position, radius, height } = collisionBody;
    const { y } = this.center;
    if (position.y > y + BEAM_RADIUS || position.y + height < y - BEAM_RADIUS) return;
    const { beams, length, damage, spin } = this.data;
    for (let i = 0; i < beams; i++) {
      const angle = this.angle + (i / beams) * Math.PI * 2;
      const along = new Vector3(Math.cos(angle), 0, -Math.sin(angle));
      const offset = position.clone().sub(this.center).setY(0);
      const nearest = along.clone().multiplyScalar(MathUtils.clamp(offset.dot(along), 0, length));
      if (offset.distanceTo(nearest) > radius + BEAM_RADIUS) continue;
      this.hurtWait = HURTS_EVERY;
      // Pushes the way it turns.
      const push = new Vector3(along.z, 0, -along.x).multiplyScalar(PUSH * Math.sign(spin));
      const point = nearest.add(this.center);
      this.battlefield.hurtPlayer(damage, push, point, point.clone().sub(push), false);
      return;
    }
  }

  reset(): void {
    this.angle = 0;
    this.previousAngle = 0;
    this.hurtWait = 0;
  }
}
