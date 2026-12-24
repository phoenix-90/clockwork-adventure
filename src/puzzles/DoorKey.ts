import { Box3, type Vector3 } from 'three';
import type { CombatEvents } from '../combat/events';
import { toVector, type KeyData } from '../world/roomData';
import { distanceToPlayer } from './playerReach';

const TAKE_DISTANCE = 1.2;

/** Floats in its place until the player touches it, and then belongs to the player. */
export class DoorKey {
  readonly name: string;
  taken = false;
  private readonly place: Box3;

  constructor(
    readonly data: KeyData,
    private readonly events: CombatEvents,
  ) {
    this.name = data.name;
    this.place = new Box3(toVector(data.at), toVector(data.at));
  }

  step(playerFeet: Vector3): void {
    if (this.taken || distanceToPlayer(this.place, playerFeet) > TAKE_DISTANCE) return;
    this.taken = true;
    this.events.emit({ type: 'keyTaken', point: toVector(this.data.at) });
  }

  reset(): void {
    this.taken = false;
  }
}
