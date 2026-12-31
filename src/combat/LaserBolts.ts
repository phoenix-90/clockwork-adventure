import { Vector3 } from 'three';
import type { HitShape } from '../physics/PhysicsWorld';
import type { Battlefield, Strike } from './Battlefield';

export interface BoltData {
  origin: Vector3;
  /** Must have length 1. */
  direction: Vector3;
  speed: number;
  range: number;
  strike: Strike;
  hits: 'enemies' | 'player';
  /** What it looks like. A streak of light if left out. */
  look?: 'blade' | 'water';
}

/** One laser bolt in flight. */
export class Bolt {
  travelled = 0;
  previousTravelled = 0;
  spent = false;
  /** Everyone it went through. */
  readonly struck = new Set<HitShape>();

  constructor(readonly data: BoltData) {}

  /** Position after a distance along its path. */
  pointAt(distance: number): Vector3 {
    return this.data.origin.clone().addScaledVector(this.data.direction, distance);
  }
}

/** Moves all laser bolts and lets them hit things. */
export class LaserBolts {
  /** How fast the bolts of enemies are, as a share. The slow watch changes it. */
  enemyPace = 1;
  private bolts: Bolt[] = [];

  constructor(private readonly battlefield: Battlefield) {}

  get flying(): readonly Bolt[] {
    return this.bolts;
  }

  shoot(data: BoltData): void {
    const { ally } = this.battlefield;
    if (!ally || data.hits !== 'player') {
      this.bolts.push(new Bolt(data));
      return;
    }
    // From an enemy that fights for you. It must not hit itself.
    const { strike } = data;
    const bolt = new Bolt({ ...data, hits: 'enemies', strike: { ...strike, damage: strike.damage * ally.power, exact: true } });
    bolt.struck.add(ally.hitBox);
    this.bolts.push(bolt);
  }

  step(dt: number): void {
    this.bolts = this.bolts.filter((bolt) => !bolt.spent);
    for (const bolt of this.bolts) this.fly(bolt, bolt.data.hits === 'player' ? dt * this.enemyPace : dt);
  }

  clear(): void {
    this.bolts = [];
  }

  private fly(bolt: Bolt, dt: number): void {
    const { direction, speed, range, strike, hits } = bolt.data;
    const start = bolt.pointAt(bolt.travelled);
    const distance = Math.min(speed * dt, range - bolt.travelled);
    const stopped = this.battlefield.hitAlong(start, direction, distance, strike, hits, bolt.struck);

    bolt.previousTravelled = bolt.travelled;
    bolt.travelled += stopped ? stopped.distanceTo(start) : distance;
    // A spent bolt stays for one more step, so it is seen reaching its target.
    bolt.spent = stopped !== null || bolt.travelled >= range;
  }
}
