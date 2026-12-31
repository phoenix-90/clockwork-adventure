/** Hit points of anything that can be hurt. */
export class Health {
  current: number;

  constructor(public max: number) {
    this.current = max;
  }

  get empty(): boolean {
    return this.current <= 0;
  }

  /** From 0 (dead) to 1 (unhurt). */
  get share(): number {
    return this.current / this.max;
  }

  /** 0 while the share is `low` or more, and from there up to 1 when nothing is left. */
  danger(low: number): number {
    return Math.max(0, 1 - this.share / low);
  }

  damage(amount: number): void {
    this.current = Math.max(0, this.current - amount);
  }

  /** Does not bring anybody back to life. */
  heal(amount: number): void {
    if (!this.empty) this.current = Math.min(this.max, this.current + amount);
  }

  /** Brings the player back with this much. */
  revive(amount: number): void {
    this.current = Math.min(this.max, amount);
  }

  /** Makes room for more health, and fills that room. */
  grow(amount: number): void {
    this.max += amount;
    this.current += amount;
  }

  /** Pass a number to change how much there can be. */
  refill(max = this.max): void {
    this.max = max;
    this.current = max;
  }
}
