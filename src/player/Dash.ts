import type { Vector3 } from 'three';

export interface DashTuning {
  /** In m/s. If you are faster already, you keep your speed. */
  speed: number;
  /** How long a dash takes, in seconds. */
  time: number;
  /** Seconds from the start of a dash until the next one. */
  wait: number;
}

/** A quick burst in one direction. It stays at its height, and only one is possible until you land. */
export class Dash {
  /** True only in the step in which it starts. */
  started = false;
  private timeLeft = 0;
  private waitLeft = 0;
  private usedInAir = false;
  private readonly burst = { x: 0, z: 0 };
  /** The speed that you have left at its end. */
  private endSpeed = 0;

  constructor(private readonly tuning: DashTuning) {}

  get active(): boolean {
    return this.timeLeft > 0;
  }

  get ready(): boolean {
    return this.waitLeft <= 0 && !this.usedInAir;
  }

  /** From 0 (just used) to 1 (the wait is over). */
  get charge(): number {
    return 1 - Math.max(0, this.waitLeft) / this.tuning.wait;
  }

  /** Call in every step, before `start`. */
  update(dt: number, grounded: boolean, velocity: Vector3): void {
    this.started = false;
    this.waitLeft -= dt;
    if (grounded) this.usedInAir = false;
    if (!this.active) return;
    this.timeLeft -= dt;
    // Rounding must not add another step.
    if (this.timeLeft < dt / 2) this.finish(velocity);
    else this.drive(velocity);
  }

  /** `direction` is level and 1 long. You leave the dash with `slowest` m/s, or as fast as you were before. */
  start(velocity: Vector3, direction: Vector3, grounded: boolean, slowest: number): void {
    const before = Math.hypot(velocity.x, velocity.z);
    const speed = Math.max(this.tuning.speed, before);
    this.burst.x = direction.x * speed;
    this.burst.z = direction.z * speed;
    this.endSpeed = Math.max(before, slowest);
    this.started = true;
    this.timeLeft = this.tuning.time;
    this.waitLeft = this.tuning.wait;
    this.usedInAir = !grounded;
    this.drive(velocity);
  }

  /** Ends it early. The speed of the burst does not go on into a jump or a slide. */
  stop(velocity: Vector3): void {
    if (this.active) this.finish(velocity);
  }

  reset(): void {
    this.started = false;
    this.timeLeft = 0;
    this.waitLeft = 0;
    this.usedInAir = false;
  }

  private finish(velocity: Vector3): void {
    this.timeLeft = 0;
    const speed = Math.hypot(velocity.x, velocity.z);
    if (speed <= this.endSpeed) return;
    velocity.x *= this.endSpeed / speed;
    velocity.z *= this.endSpeed / speed;
  }

  private drive(velocity: Vector3): void {
    velocity.set(this.burst.x, 0, this.burst.z);
  }
}
