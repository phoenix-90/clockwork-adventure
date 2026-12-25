import type { CombatEvent } from './events';
import { atStrength, type RifleTuning } from './SteamRifle';

/** Which special picture is shown: black on white, white on black, or the normal one. */
export type ImpactFrame = 'none' | 'light' | 'dark';

const SHAKE_FADE_PER_SECOND = 9;
const SLAM_SHAKE = 0.5;
/** The rocket hammer lands, one of its blows hits somebody, and the cannon fires one or two barrels. */
const ROCKET_SHAKE = 1;
const HAMMER_SHAKE = 0.45;
const BLAST_SHAKE = [0.2, 0.5];
/** Seconds that everything stops when the hammer hits. */
const HAMMER_FREEZE = 0.06;

/**
 * Makes heavy hits feel heavy. For the rifle the game freezes, flashes black and white, and shakes. A shot that
 * goes through several victims only does so for the first. One freeze after another would feel
 * like stuttering. The others keep the shaking going.
 */
export class ImpactEffects {
  /** From 0 (calm) to 1 (strongest). */
  shake = 0;
  private freezeLeft = 0;
  private frameLeft = 0;
  private frameTime = 0;

  constructor(private readonly tuning: RifleTuning['impact']) {}

  /** While true, nothing in the game moves. */
  get frozen(): boolean {
    return this.freezeLeft > 0;
  }

  get frame(): ImpactFrame {
    if (this.frameLeft <= 0) return 'none';
    return this.frameLeft > this.frameTime / 2 ? 'light' : 'dark';
  }

  handle(events: readonly CombatEvent[]): void {
    for (const event of events) {
      if (event.type === 'groundSlam') this.shakeBy(SLAM_SHAKE);
      if (event.type === 'rocketLands') this.shakeBy(ROCKET_SHAKE);
      if (event.type === 'blast') this.shakeBy(BLAST_SHAKE[event.barrels - 1]);
      if (event.type !== 'impact' || !event.hurt) continue;
      if (event.kind === 'hammer') {
        this.shakeBy(HAMMER_SHAKE);
        this.freezeLeft = Math.max(this.freezeLeft, HAMMER_FREEZE);
      }
      if (event.shotStrength === undefined) continue;
      const strength = event.shotStrength;
      this.shakeBy(atStrength(this.tuning.shake, strength));
      if (event.followUp) continue;
      this.freezeLeft = atStrength(this.tuning.freezeTime, strength);
      this.frameTime = atStrength(this.tuning.frameTime, strength);
      this.frameLeft = this.frameTime;
    }
  }

  private shakeBy(amount: number): void {
    this.shake = Math.max(this.shake, amount);
  }

  /** Call for every game step, also while frozen. */
  step(dt: number): void {
    this.freezeLeft = Math.max(0, this.freezeLeft - dt);
  }

  /** Call for every picture, with real time. */
  update(seconds: number): void {
    this.frameLeft = Math.max(0, this.frameLeft - seconds);
    this.shake *= Math.exp(-SHAKE_FADE_PER_SECOND * seconds);
  }

  reset(): void {
    this.shake = 0;
    this.freezeLeft = 0;
    this.frameLeft = 0;
  }
}
