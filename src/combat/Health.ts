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

  damage(amount: number): void {
    this.current = Math.max(0, this.current - amount);
  }

  /** Pass a number to change how much there can be. */
  refill(max = this.max): void {
    this.max = max;
    this.current = max;
  }
}
