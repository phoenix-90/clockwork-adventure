import { MathUtils, Vector3 } from 'three';
import { turnBetween } from '../core/angles';
import type { PhysicsWorld } from '../physics/PhysicsWorld';

/** Someone the camera can lock on to. */
export interface Lockable {
  readonly alive: boolean;
  /** True while it looks like a harmless thing. */
  readonly disguised?: boolean;
  readonly position: Vector3;
  readonly hitBox: { readonly center: Vector3 };
  /** Smoothed position for drawing. Without it, `position` is good enough. */
  drawPosition?(blend: number): Vector3;
}

/** The player's view, for finding someone. */
export interface Sight {
  eyes: Vector3;
  yaw: number;
  pitch: number;
}

/** You can lock on to someone this near, and it holds until they are a bit further away. In metres. */
const RANGE = 35;
const HOLD_RANGE = 45;
/** How far from the crosshair someone can be, in radians. */
const MAX_ANGLE = MathUtils.degToRad(50);
/** One metre further away counts as much as this angle, so that near ones come first. */
const ANGLE_PER_METRE = MathUtils.degToRad(0.8);
/** It lets go of someone who is behind a wall for this long. */
const HIDDEN_SECONDS = 1.5;
/** A flick of the mouse this far, in pixels, goes on to the next one. It is forgotten quickly. */
const FLICK_PIXELS = 160;
const FLICK_FADE = 9;
const FLICK_PAUSE = 0.35;
/** The camera turns to someone new softly, and after this time it holds on tightly. */
const SETTLE_SECONDS = 0.35;

/** Keeps the third person camera on one enemy. */
export class LockOn {
  target: Lockable | null = null;
  private age = 0;
  private hiddenFor = 0;
  private flicked = 0;

  constructor(
    private readonly physics: PhysicsWorld,
    private readonly everyone: readonly Lockable[],
  ) {}

  /** From 0 (just locked on) to 1 (holds on tightly). */
  get grip(): number {
    return Math.min(1, this.age / SETTLE_SECONDS);
  }

  /** Locks on to whoever is closest to the crosshair, or lets go. Returns false if there is nobody. */
  toggle(sight: Sight): boolean {
    if (this.target) {
      this.release();
      return true;
    }
    this.lock(this.find(sight));
    return this.target !== null;
  }

  release(): void {
    this.lock(null);
  }

  /** `mouseX` is how far the mouse moved to the right since the last call. */
  update(seconds: number, sight: Sight, mouseX: number): void {
    if (!this.target) return;
    this.age += seconds;
    if (!this.target.alive) {
      // On to the next one, if somebody else is in view.
      this.lock(this.find(sight));
      return;
    }
    const seen = this.sees(sight.eyes, this.target);
    this.hiddenFor = seen ? 0 : this.hiddenFor + seconds;
    const distance = this.target.hitBox.center.distanceTo(sight.eyes);
    if (this.hiddenFor > HIDDEN_SECONDS || distance > HOLD_RANGE) {
      this.release();
      return;
    }
    this.flicked = this.flicked * Math.exp(-FLICK_FADE * seconds) + mouseX;
    if (this.age < FLICK_PAUSE || Math.abs(this.flicked) < FLICK_PIXELS) return;
    const next = this.find(sight, Math.sign(this.flicked));
    this.flicked = 0;
    if (next) this.lock(next);
  }

  /** The middle of the one it is locked on to, smoothed for drawing. */
  place(blend: number): Vector3 | null {
    if (!this.target) return null;
    const { hitBox, position } = this.target;
    const drawn = this.target.drawPosition?.(blend) ?? position;
    return hitBox.center.clone().add(drawn).sub(position);
  }

  private lock(target: Lockable | null): void {
    this.target = target;
    this.age = 0;
    this.hiddenFor = 0;
    this.flicked = 0;
  }

  /** The best one in view. `side` is 1 for only those to the right of the current one, -1 for the left. */
  private find({ eyes, yaw, pitch }: Sight, side = 0): Lockable | null {
    const ahead = new Vector3(0, 0, -1).applyAxisAngle(new Vector3(1, 0, 0), pitch).applyAxisAngle(new Vector3(0, 1, 0), yaw);
    const yawTo = ({ x, z }: Vector3) => Math.atan2(eyes.x - x, eyes.z - z);
    const from = this.target ? yawTo(this.target.hitBox.center) : yaw;
    let best: Lockable | null = null;
    let lowest = Infinity;
    for (const other of this.everyone) {
      if (!other.alive || other.disguised || other === this.target) continue;
      const { center } = other.hitBox;
      const offset = center.clone().sub(eyes);
      const distance = offset.length();
      const angle = offset.angleTo(ahead);
      if (distance > RANGE || angle > MAX_ANGLE) continue;
      // A higher yaw is further to the left.
      const toRight = -turnBetween(from, yawTo(center));
      if (side !== 0 && toRight * side <= 0) continue;
      const score = side === 0 ? angle + distance * ANGLE_PER_METRE : Math.abs(toRight);
      if (score >= lowest || !this.sees(eyes, other)) continue;
      lowest = score;
      best = other;
    }
    return best;
  }

  private sees(eyes: Vector3, { hitBox }: Lockable): boolean {
    const offset = hitBox.center.clone().sub(eyes);
    const distance = offset.length();
    return distance === 0 || !this.physics.raycast(eyes, offset.normalize(), distance);
  }
}
