export interface SpareHeartTuning {
  /** What you have after you get back up. */
  health: number;
  /** Seconds in which nothing hurts you after that. */
  safeTime: number;
}

/** The spare heart starts beating when your own one stops. It does that once in each level. */
export class SpareHeart {
  used = false;
  private safeFor = 0;

  constructor(private readonly tuning: SpareHeartTuning) {}

  /** Nothing hurts you right after you got back up, or the same blast would kill you again. */
  get protects(): boolean {
    return this.safeFor > 0;
  }

  /** Call when you died. Returns the health that you go on with, or null if you do not. */
  beat(worn: boolean): number | null {
    if (!worn || this.used) return null;
    this.used = true;
    this.safeFor = this.tuning.safeTime;
    return this.tuning.health;
  }

  step(dt: number): void {
    this.safeFor = Math.max(0, this.safeFor - dt);
  }

  reset(): void {
    this.used = false;
    this.safeFor = 0;
  }
}
