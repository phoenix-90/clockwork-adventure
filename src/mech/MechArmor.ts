/** Numbers in assets/data/mech.json. */
export interface MechArmorTuning {
  health: number;
  /** How many times you can repair it in one fight, and how much that gives back. */
  repairs: number;
  repair: number;
  /** For this many seconds after a hit, nothing else hurts it. */
  grace: number;
  /** Seconds that it lies there when it is destroyed, before it gets up again. */
  downTime: number;
}

/** Why it cannot be repaired: nothing is broken, you have used all repairs, or it is destroyed. */
export type RepairProblem = 'whole' | 'used' | 'down';

/** How much the mech can still take. Only in the last arena can anything hurt it. */
export class MechArmor {
  current: number;
  repairs: number;
  /** Seconds since something hurt it, and since it was repaired. */
  sinceHit = Infinity;
  sinceRepair = Infinity;

  constructor(readonly tuning: MechArmorTuning) {
    this.current = tuning.health;
    this.repairs = tuning.repairs;
  }

  get max(): number {
    return this.tuning.health;
  }

  /** From 0 to 1. */
  get share(): number {
    return this.current / this.max;
  }

  get empty(): boolean {
    return this.current <= 0;
  }

  /** Returns false if it still recovers from the last hit, or is destroyed already. */
  takeHit(damage: number): boolean {
    if (this.empty || this.sinceHit < this.tuning.grace) return false;
    this.current = Math.max(0, this.current - damage);
    this.sinceHit = 0;
    return true;
  }

  repair(): RepairProblem | null {
    if (this.empty) return 'down';
    if (this.current >= this.max) return 'whole';
    if (this.repairs === 0) return 'used';
    this.repairs--;
    this.current = Math.min(this.max, this.current + this.tuning.repair);
    this.sinceRepair = 0;
    return null;
  }

  step(dt: number): void {
    this.sinceHit += dt;
    this.sinceRepair += dt;
  }

  refill(): void {
    this.current = this.max;
    this.repairs = this.tuning.repairs;
    this.sinceHit = Infinity;
    this.sinceRepair = Infinity;
  }
}
