export interface CloakTuning {
  /** Seconds that nobody sees you. */
  time: number;
  /** Seconds from its end until you can use it again. */
  wait: number;
}

/** What happened to the cloak in a step. */
export type CloakChange = 'closes' | 'opens' | 'ready' | null;

/** The shadow cloak: enemies do not see you for a moment, or until you attack. */
export class Cloak {
  private timeLeft = 0;
  private waitLeft = 0;

  constructor(private readonly tuning: CloakTuning) {}

  get active(): boolean {
    return this.timeLeft > 0;
  }

  get ready(): boolean {
    return !this.active && this.waitLeft <= 0;
  }

  /** While you are hidden, how much of that time is left. Then from 0 up to 1 until it is ready. */
  get charge(): number {
    return this.active ? this.timeLeft / this.tuning.time : 1 - this.waitLeft / this.tuning.wait;
  }

  /** `usable` is false if you do not wear it, or sit in the mech. An attack ends it, and it does not start during one. */
  step(dt: number, { wanted, usable, attacks }: { wanted: boolean; usable: boolean; attacks: boolean }): CloakChange {
    if (this.active) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.active && usable && !attacks) return null;
      this.timeLeft = 0;
      this.waitLeft = this.tuning.wait;
      return 'opens';
    }
    const waited = this.waitLeft > 0;
    this.waitLeft = Math.max(0, this.waitLeft - dt);
    if (wanted && usable && !attacks && this.ready) {
      this.timeLeft = this.tuning.time;
      return 'closes';
    }
    return waited && this.ready && usable ? 'ready' : null;
  }

  reset(): void {
    this.timeLeft = 0;
    this.waitLeft = 0;
  }
}
