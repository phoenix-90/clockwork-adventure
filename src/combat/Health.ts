/** Hit points of anything that can be hurt. */
export class Health {
  current: number;

  constructor(readonly max: number) {
    this.current = max;
  }

  get empty(): boolean {
    return this.current <= 0;
  }

  /** From 0 (dead) to 1 (unhurt). */
  get share(): number {
    return this.current / this.max;
  }

  damage(amount: number): void {
    this.current = Math.max(0, this.current - amount);
  }

  refill(): void {
    this.current = this.max;
  }
}
