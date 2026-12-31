import { MathUtils, type Vector3 } from 'three';
import type { CombatEvents } from '../combat/events';
import type { TrainData } from '../world/roomData';

/**
 * A level that is a train. The train itself stands still, and everything around it moves instead: it leaves as soon as
 * you are on board, and stops when somebody pulls the brake. Has no graphics, so tests can run it directly.
 */
export class Train {
  journey: 'waiting' | 'rolling' | 'braking' | 'arrived' = 'waiting';
  /** Metres since it left. */
  travelled = 0;
  /** In m/s. */
  speed = 0;
  private previousTravelled = 0;
  /** Seconds since it left, and since the brake was pulled. */
  private rollsFor = 0;
  private brakesFor = 0;
  /** Where and how fast it was when the brake was pulled. */
  private brakedAt = { travelled: 0, speed: 0 };

  constructor(
    readonly data: TrainData,
    private readonly events: CombatEvents,
    /** The end of the station that you see first, once the train stands in it. */
    private readonly stationEdge = Infinity,
  ) {}

  get arrived(): boolean {
    return this.journey === 'arrived';
  }

  /** True once the way back to the platform is shut. */
  get left(): boolean {
    return this.journey !== 'waiting';
  }

  /** From 0 (stands still) to 1. */
  get pace(): number {
    return this.speed / this.data.speed;
  }

  /** Metres until it stands still. Infinite while nobody has pulled the brake. */
  get remaining(): number {
    if (this.journey === 'arrived') return 0;
    return this.journey === 'braking' ? this.brakedAt.travelled + this.brakingDistance - this.travelled : Infinity;
  }

  /** Further ahead than this z there are no rails, because the station is there. */
  get trackEnd(): number {
    return this.stationEdge - this.remaining;
  }

  drawTravelled(blend: number): number {
    return MathUtils.lerp(this.previousTravelled, this.travelled, blend);
  }

  drawRemaining(blend: number): number {
    return this.remaining + this.travelled - this.drawTravelled(blend);
  }

  /** True for somebody who stands where the platform was. */
  isLeftBehind({ z }: Vector3): boolean {
    return this.left && z > this.data.platform;
  }

  step(dt: number, playerFeet: Vector3, brakePulled: boolean): void {
    this.previousTravelled = this.travelled;
    const { speed, startTime, stopTime, departs } = this.data;
    if (this.journey === 'waiting') {
      if (playerFeet.z > departs) return;
      this.journey = 'rolling';
      this.events.emit({ type: 'trainDeparts' });
    }
    if (this.journey === 'rolling' && brakePulled) {
      this.journey = 'braking';
      this.brakesFor = 0;
      this.brakedAt = { travelled: this.travelled, speed: this.speed };
      this.events.emit({ type: 'trainBrakes' });
    }
    if (this.journey === 'rolling') {
      this.rollsFor += dt;
      this.speed = speed * MathUtils.smoothstep(this.rollsFor, 0, startTime);
      this.travelled += this.speed * dt;
    } else if (this.journey === 'braking') {
      this.brakesFor = Math.min(stopTime, this.brakesFor + dt);
      // Slowly at first, and then harder and harder.
      const share = this.brakesFor / stopTime;
      this.speed = this.brakedAt.speed * (1 - share ** 2);
      this.travelled = this.brakedAt.travelled + this.brakedAt.speed * stopTime * (share - share ** 3 / 3);
      if (share === 1) this.journey = 'arrived';
    }
  }

  reset(): void {
    this.journey = 'waiting';
    this.travelled = 0;
    this.previousTravelled = 0;
    this.speed = 0;
    this.rollsFor = 0;
  }

  private get brakingDistance(): number {
    return (this.brakedAt.speed * this.data.stopTime * 2) / 3;
  }
}
