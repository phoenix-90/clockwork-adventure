import type { Battlefield } from '../combat/Battlefield';
import type { Train } from '../level/Train';
import type { RoomData } from '../world/roomData';
import { Belt } from './Belt';
import { ClockHand } from './ClockHand';
import { CrumblingFloor } from './CrumblingFloor';
import { Dial } from './Dial';
import { Hammer } from './Hammer';
import { Jet } from './Jet';
import { Lift } from './Lift';
import type { Passenger } from './Passenger';
import { Pendulum } from './Pendulum';
import { Signals } from './Signals';
import { Sweeper } from './Sweeper';
import { Turntable } from './Turntable';
import { Wheel } from './Wheel';

export type ObstacleRoom = Pick<RoomData, 'lifts' | 'belts' | 'hammers' | 'jets' | 'crumbling' | 'sweepers' | 'turntables' | 'wheels' | 'pendulums' | 'clockHands' | 'dials'> & Partial<Pick<RoomData, 'signals'>>;

/** Everything in a room that moves you, breaks under you or hurts you without being an enemy. */
export class Obstacles {
  readonly lifts: readonly Lift[];
  readonly belts: readonly Belt[];
  readonly hammers: readonly Hammer[];
  readonly jets: readonly Jet[];
  readonly crumbling: readonly CrumblingFloor[];
  readonly sweepers: readonly Sweeper[];
  readonly turntables: readonly Turntable[];
  readonly wheels: readonly Wheel[];
  readonly pendulums: readonly Pendulum[];
  readonly clockHands: readonly ClockHand[];
  readonly dials: readonly Dial[];
  readonly signals: readonly Signals[];

  constructor(room: ObstacleRoom, battlefield: Battlefield, train: Train | null = null) {
    this.lifts = room.lifts.map((data) => new Lift(data, battlefield.physics));
    this.belts = room.belts.map((data) => new Belt(data));
    this.hammers = room.hammers.map((data) => new Hammer(data, battlefield));
    this.jets = room.jets.map((data) => new Jet(data, battlefield));
    this.crumbling = room.crumbling.map((data) => new CrumblingFloor(data, battlefield));
    this.sweepers = room.sweepers.map((data) => new Sweeper(data, battlefield));
    this.turntables = room.turntables.map((data) => new Turntable(data));
    this.wheels = room.wheels.map((data) => new Wheel(data, battlefield.physics));
    this.pendulums = room.pendulums.map((data) => new Pendulum(data, battlefield));
    this.clockHands = room.clockHands.map((data) => new ClockHand(data, battlefield));
    this.dials = room.dials.map((data) => new Dial(data, battlefield));
    this.signals = train ? (room.signals ?? []).map((data) => new Signals(data, battlefield, train)) : [];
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
    const { lifts, belts, hammers, jets, crumbling, sweepers, turntables, wheels, pendulums, clockHands, dials, signals } = this;
    return [...lifts, ...belts, ...hammers, ...jets, ...crumbling, ...sweepers, ...turntables, ...wheels, ...pendulums, ...clockHands, ...dials, ...signals];
  }
}
