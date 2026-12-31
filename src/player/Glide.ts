import type { Vector3 } from 'three';

export interface GlideTuning {
  /** You always sink this fast, in m/s. */
  sinkSpeed: number;
  /** How fast a fall is slowed down when the wings open, in m/s². */
  brake: number;
  /** The speed that you can reach by steering, in m/s. If you are faster already, you keep your speed. */
  speed: number;
  /** In m/s². */
  steering: number;
}

/** The glider wings: they slow your fall and carry you forwards, but never up. */
export class Glide {
  active = false;
  /** True only in the step in which the wings open. */
  opened = false;

  constructor(private readonly tuning: GlideTuning) {}

  /** `wanted` is true as long as you could glide and hold the key. They only open while you fall. */
  update(wanted: boolean, velocity: Vector3): void {
    const before = this.active;
    this.active = wanted && velocity.y < 0;
    this.opened = this.active && !before;
  }

  /** Your speed upwards after a step of gliding. */
  sink(velocity: number, gravity: number, dt: number): number {
    const { sinkSpeed, brake } = this.tuning;
    if (velocity < -sinkSpeed) return Math.min(velocity + brake * dt, -sinkSpeed);
    return Math.max(velocity - gravity * dt, -sinkSpeed);
  }

  reset(): void {
    this.active = false;
    this.opened = false;
  }
}
