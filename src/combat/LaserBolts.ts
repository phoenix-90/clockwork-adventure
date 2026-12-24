import { Vector3 } from 'three';
import type { CharacterBody } from '../physics/PhysicsWorld';
import type { Battlefield } from './Battlefield';

export interface BoltData {
  origin: Vector3;
  /** Must have length 1. */
  direction: Vector3;
  speed: number;
  range: number;
  damage: number;
  color: string;
  attacker: CharacterBody;
}

/** One laser bolt in flight. */
export class Bolt {
  travelled = 0;
  previousTravelled = 0;
  spent = false;

  constructor(readonly data: BoltData) {}

  /** Position after a distance along its path. */
  pointAt(distance: number): Vector3 {
    return this.data.origin.clone().addScaledVector(this.data.direction, distance);
  }
}

/** Moves all laser bolts and lets them hit things. */
export class LaserBolts {
  private bolts: Bolt[] = [];

  constructor(private readonly battlefield: Battlefield) {}

  get flying(): readonly Bolt[] {
    return this.bolts;
  }

  shoot(data: BoltData): void {
    this.bolts.push(new Bolt(data));
  }

  step(dt: number): void {
    this.bolts = this.bolts.filter((bolt) => !bolt.spent);
    for (const bolt of this.bolts) this.fly(bolt, dt);
  }

  clear(): void {
    this.bolts = [];
  }

  private fly(bolt: Bolt, dt: number): void {
    const { direction, speed, range, damage, color, attacker } = bolt.data;
    const start = bolt.pointAt(bolt.travelled);
    const distance = Math.min(speed * dt, range - bolt.travelled);
    const stopped = this.battlefield.hitAlong(start, direction, distance, damage, color, attacker);

    bolt.previousTravelled = bolt.travelled;
    bolt.travelled += stopped ? stopped.distanceTo(start) : distance;
    // A spent bolt stays for one more step, so it is seen reaching its target.
    bolt.spent = stopped !== null || bolt.travelled >= range;
  }
}
