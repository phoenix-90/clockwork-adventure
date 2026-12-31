export interface SlowWatchTuning {
  /** Seconds that everyone else is slow. */
  time: number;
  /** Seconds from its end until you can use it again. */
  wait: number;
  /** How fast enemies and their shots are then, as a share. Bosses feel it less. */
  pace: number;
  bossPace: number;
}

/** What happened to the watch in a step. */
export type WatchChange = 'starts' | 'ends' | 'ready' | null;

/** The slow watch: enemies and their shots get slow for a moment, and you do not. */
export class SlowWatch {
  private timeLeft = 0;
  private waitLeft = 0;

  constructor(private readonly tuning: SlowWatchTuning) {}

  get active(): boolean {
    return this.timeLeft > 0;
  }

  get ready(): boolean {
    return !this.active && this.waitLeft <= 0;
  }

  /** While it runs, how much of that time is left. Then from 0 up to 1 until it is wound up. */
  get charge(): number {
    return this.active ? this.timeLeft / this.tuning.time : 1 - this.waitLeft / this.tuning.wait;
  }

  /** `usable` is false if you do not wear it, or sit in the mech. */
  step(dt: number, wanted: boolean, usable: boolean): WatchChange {
    if (this.active) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.active && usable) return null;
      this.timeLeft = 0;
      this.waitLeft = this.tuning.wait;
      return 'ends';
    }
    const waited = this.waitLeft > 0;
    this.waitLeft = Math.max(0, this.waitLeft - dt);
    if (wanted && usable && this.ready) {
      this.timeLeft = this.tuning.time;
      return 'starts';
    }
    return waited && this.ready && usable ? 'ready' : null;
  }

  reset(): void {
    this.timeLeft = 0;
    this.waitLeft = 0;
  }
}
