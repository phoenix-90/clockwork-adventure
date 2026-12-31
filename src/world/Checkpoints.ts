import { MathUtils, type Vector3 } from 'three';
import { toVector, type RoomData } from './roomData';

/** Remembers where to put the player back after a fall. */
export class Checkpoints {
  private current: Vector3;

  constructor(private readonly room: RoomData) {
    this.current = toVector(room.spawn.at);
  }

  get spawn(): Vector3 {
    return toVector(this.room.spawn.at);
  }

  /** Starting view direction, in radians. */
  get spawnYaw(): number {
    return MathUtils.degToRad(this.room.spawn.facing);
  }

  /** Call every step. Returns where to respawn if the player fell or burns, else null. */
  update(position: Vector3, burns = false): Vector3 | null {
    if (burns || position.y < this.room.killHeight) return this.current.clone();
    for (const checkpoint of this.room.checkpoints) {
      const place = toVector(checkpoint.at);
      if (place.distanceTo(position) < checkpoint.radius) this.current = place;
    }
    return null;
  }

  /** Sets the place without the player having been there. */
  moveTo(place: Vector3): void {
    this.current = place;
  }

  reset(): void {
    this.current = this.spawn;
  }
}
