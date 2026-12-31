import { Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';
import type { Train } from '../level/Train';
import type { SignalsData } from '../world/roomData';
import type { Passenger } from './Passenger';

/** Half as thick as a beam, for hitting the player. */
const BEAM_RADIUS = 0.08;
const PUSH = 7;
/** After a hit you have this many seconds to get away. */
const HURTS_EVERY = 0.8;
/** The first signal is this far ahead of the stretch while the train still stands at the platform. */
const FIRST = 90;
/** They disappear this far behind the stretch. */
const BEHIND = 200;
/** A bell warns you this many seconds before a beam gets to you. */
const WARNING = 1.15;

export interface Signal {
  /** Which one it is, counted from the platform. */
  index: number;
  /** Where it is now, seen from the train. */
  z: number;
  /** The height of its beam. */
  y: number;
  high: boolean;
}

/** Signals beside the rails, with a beam from one to the other. On the roof you jump over low ones and duck under high ones. */
export class Signals {
  private hurtWait = 0;
  /** The last one that rang its bell. */
  private rang = -1;

  constructor(
    readonly data: SignalsData,
    private readonly battlefield: Battlefield,
    private readonly train: Pick<Train, 'travelled' | 'speed' | 'trackEnd' | 'drawTravelled'>,
  ) {}

  /** All that are near the train when it has travelled this far, from the nearest to the platform on. */
  at(travelled: number): Signal[] {
    const { at, length, every, low, high, order } = this.data;
    const first = at[2] - length / 2 - FIRST + travelled;
    const signals: Signal[] = [];
    for (let index = Math.max(0, Math.ceil((first - at[2] - BEHIND) / every)); ; index++) {
      const z = first - index * every;
      if (z < Math.max(at[2] - BEHIND, this.train.trackEnd)) return signals;
      const isHigh = order[index % order.length] === 'duck';
      signals.push({ index, z, y: at[1] + (isHigh ? high : low), high: isHigh });
    }
  }

  drawAt(blend: number): Signal[] {
    return this.at(this.train.drawTravelled(blend));
  }

  /** The next one that will get to a place, or null. */
  next(z: number): Signal | null {
    const coming = this.at(this.train.travelled).filter((signal) => signal.z < z);
    return coming.length > 0 ? coming.reduce((a, b) => (b.z > a.z ? b : a)) : null;
  }

  step(dt: number, { collisionBody }: Passenger): void {
    this.hurtWait -= dt;
    const { travelled, speed } = this.train;
    if (speed <= 0) return;
    const { at, width, length, damage } = this.data;
    const { position, radius, height } = collisionBody;
    if (Math.abs(position.x - at[0]) > width / 2) return;

    const coming = this.next(position.z);
    const onStretch = position.y > at[1] - 2.5 && Math.abs(position.z - at[2]) < length / 2;
    if (onStretch && coming && coming.index > this.rang && position.z - coming.z < WARNING * speed) {
      this.rang = coming.index;
      this.battlefield.events.emit({ type: 'signalRings', point: new Vector3(position.x, coming.y, (position.z + coming.z) / 2) });
    }

    if (this.hurtWait > 0) return;
    // They are so fast that they move past you within a few steps.
    const moved = speed * dt;
    for (const { z, y } of this.at(travelled)) {
      if (z < position.z - radius - BEAM_RADIUS || z - moved > position.z + radius + BEAM_RADIUS) continue;
      if (position.y > y + BEAM_RADIUS || position.y + height < y - BEAM_RADIUS) continue;
      this.hurtWait = HURTS_EVERY;
      const point = new Vector3(position.x, y, position.z);
      this.battlefield.hurtPlayer(damage, new Vector3(0, 0, PUSH), point, point.clone().setZ(point.z - 1), false);
      return;
    }
  }

  reset(): void {
    this.hurtWait = 0;
    this.rang = -1;
  }
}
