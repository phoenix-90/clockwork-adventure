import { Vector3 } from 'three';
import { centreOf, toVector, type BeltData } from '../world/roomData';
import { standsOn, type Passenger } from './Passenger';

/** A floor that moves the player along. Its box is part of the room and stands still. */
export class Belt {
  /** Metres that it has moved since the start. */
  travelled = 0;
  private readonly center: Vector3;
  private readonly size: Vector3;
  private readonly velocity: Vector3;
  private carrying = false;

  constructor(readonly data: BeltData) {
    this.center = centreOf(data.at, data.size[1]);
    this.size = toVector(data.size);
    this.velocity = new Vector3(data.speed[0], 0, data.speed[1]);
  }

  step(dt: number, player: Passenger): void {
    this.travelled += this.velocity.length() * dt;
    const onTop = standsOn(player, this.center, this.size);
    if (onTop) player.drift(this.velocity.clone().multiplyScalar(dt));
    else if (this.carrying && !player.grounded) player.push(this.velocity.clone());
    this.carrying = onTop;
  }

  reset(): void {
    this.travelled = 0;
    this.carrying = false;
  }
}
