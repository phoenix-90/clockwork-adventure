import type { Battlefield } from '../combat/Battlefield';
import type { RoomData } from '../world/roomData';
import { Belt } from './Belt';
import { CrumblingFloor } from './CrumblingFloor';
import { Hammer } from './Hammer';
import { Jet } from './Jet';
import { Lift } from './Lift';
import type { Passenger } from './Passenger';
import { Sweeper } from './Sweeper';

export type ObstacleRoom = Pick<RoomData, 'lifts' | 'belts' | 'hammers' | 'jets' | 'crumbling' | 'sweepers'>;

/** Everything in a room that moves you, breaks under you or hurts you without being an enemy. */
export class Obstacles {
  readonly lifts: readonly Lift[];
  readonly belts: readonly Belt[];
  readonly hammers: readonly Hammer[];
  readonly jets: readonly Jet[];
  readonly crumbling: readonly CrumblingFloor[];
  readonly sweepers: readonly Sweeper[];

  constructor(room: ObstacleRoom, battlefield: Battlefield) {
    this.lifts = room.lifts.map((data) => new Lift(data, battlefield.physics));
    this.belts = room.belts.map((data) => new Belt(data));
    this.hammers = room.hammers.map((data) => new Hammer(data, battlefield));
    this.jets = room.jets.map((data) => new Jet(data, battlefield));
    this.crumbling = room.crumbling.map((data) => new CrumblingFloor(data, battlefield));
    this.sweepers = room.sweepers.map((data) => new Sweeper(data, battlefield));
    battlefield.physics.step();
  }

  /** Call after the player's step, and before the one of `Combat`, which makes new places solid. */
  step(dt: number, player: Passenger): void {
    for (const obstacle of this.all) obstacle.step(dt, player);
  }

  reset(): void {
    for (const obstacle of this.all) obstacle.reset();
  }

  private get all() {
    return [...this.lifts, ...this.belts, ...this.hammers, ...this.jets, ...this.crumbling, ...this.sweepers];
  }
}
