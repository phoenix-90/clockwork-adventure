import { MathUtils, Vector3 } from 'three';
import { toVector, type TurntableData } from '../world/roomData';
import type { Passenger } from './Passenger';

/** How far feet can be from its top to count as standing on it. */
const STANDING_GAP = 0.15;

/** A big cog that lies flat and turns. Its round body is part of the room, because turning does not change its shape. */
export class Turntable {
  private angle = 0;
  private previousAngle = 0;
  private carrying = false;

  constructor(readonly data: TurntableData) {}

  /** Radians that it has turned, seen from above against the clock. */
  drawAngle(blend: number): number {
    return MathUtils.lerp(this.previousAngle, this.angle, blend);
  }

  step(dt: number, player: Passenger): void {
    const { at, height, radius, spin } = this.data;
    const turn = MathUtils.degToRad(spin) * dt;
    this.previousAngle = this.angle;
    this.angle += turn;

    const { position } = player.collisionBody;
    const offset = position.clone().sub(toVector(at)).setY(0);
    const near = offset.length() < radius && Math.abs(position.y - at[1] - height) < STANDING_GAP;
    const moved = offset.clone().applyAxisAngle(new Vector3(0, 1, 0), turn).sub(offset);
    if (near && player.grounded) player.drift(moved);
    // Jumping off keeps its speed.
    else if (this.carrying && !player.grounded) player.push(moved.divideScalar(dt));
    this.carrying = near && player.grounded;
  }

  reset(): void {
    this.angle = 0;
    this.previousAngle = 0;
    this.carrying = false;
  }
}
