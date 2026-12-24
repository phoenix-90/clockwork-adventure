import { Vector3 } from 'three';
import type { CharacterBody, PhysicsWorld } from '../physics/PhysicsWorld';

export interface GrappleTuning {
  range: number;
  /** How long after pressing the button the hook still looks for a surface. */
  aimGraceTime: number;
  pullAcceleration: number;
  pullSpeed: number;
  pullGravityScale: number;
  minRopeLength: number;
  swingAcceleration: number;
  swingMaxSpeed: number;
  /** Swinging shortens the rope to this share, to lift you off the ground. */
  swingRopeFraction: number;
  swingShortenSpeed: number;
  /** Upward speed after jumping off the rope. Enough to get onto a ledge. */
  releaseHopSpeed: number;
}

export interface AimRay {
  origin: Vector3;
  direction: Vector3;
}

export interface HookButtons {
  pull: boolean;
  swing: boolean;
}

const SIDEWAYS_DAMPING = 2;
const HANGING_DAMPING = 8;
const MAX_CORRECTION_PER_STEP = 0.2;

/** The hook and its rope: where it is attached and how it moves the player. */
export class GrapplingHook {
  readonly anchor = new Vector3();
  attached = false;
  pulling = false;

  private ropeLength = 0;
  private swingLength = 0;
  private graceLeft = 0;
  private wasHeld = false;

  constructor(
    private readonly tuning: GrappleTuning,
    private readonly physics: PhysicsWorld,
  ) {}

  /** Attaches or lets go, depending on the buttons. */
  update(dt: number, buttons: HookButtons, aim: AimRay, chest: Vector3, owner: CharacterBody): void {
    const held = buttons.pull || buttons.swing;
    if (!held) this.release();
    else if (!this.wasHeld) this.graceLeft = this.tuning.aimGraceTime;
    this.wasHeld = held;

    if (!this.attached && this.graceLeft > 0) {
      const target = this.findTarget(aim, chest, owner);
      if (target) this.attach(target, chest);
      else this.graceLeft -= dt;
    }
    this.pulling = this.attached && buttons.pull;
  }

  release(): void {
    this.attached = false;
    this.pulling = false;
    this.graceLeft = 0;
  }

  /** The point the hook would hit right now, or null if nothing is in range. */
  findTarget(aim: AimRay, chest: Vector3, owner: CharacterBody): Vector3 | null {
    // In third person, skip everything between the camera and the player.
    const skip = Math.max(0, chest.clone().sub(aim.origin).dot(aim.direction));
    const start = aim.origin.clone().addScaledVector(aim.direction, skip);
    const seen = this.physics.raycast(start, aim.direction, this.tuning.range, owner);
    if (!seen) return null;

    // The rope starts at the player, so something closer may be in the way.
    const toSeen = seen.point.clone().sub(chest);
    const direction = toSeen.clone().normalize();
    const reachable = this.physics.raycast(chest, direction, toSeen.length() + 0.1, owner);
    const target = reachable?.point ?? seen.point;
    return target.distanceTo(chest) <= this.tuning.range ? target : null;
  }

  /** Changes the velocity while the player is being reeled in. */
  applyPull(velocity: Vector3, chest: Vector3, dt: number): void {
    const toAnchor = this.anchor.clone().sub(chest);
    const distance = toAnchor.length();
    if (distance <= this.tuning.minRopeLength) {
      velocity.multiplyScalar(Math.exp(-HANGING_DAMPING * dt));
      return;
    }

    const direction = toAnchor.divideScalar(distance);
    const speed = velocity.dot(direction);
    const sideways = velocity.clone().addScaledVector(direction, -speed);
    velocity.addScaledVector(sideways, Math.exp(-SIDEWAYS_DAMPING * dt) - 1);

    const missingSpeed = Math.max(0, this.tuning.pullSpeed - speed);
    velocity.addScaledVector(direction, Math.min(this.tuning.pullAcceleration * dt, missingSpeed));
  }

  /**
   * Keeps the player within rope length. Removes velocity that would stretch the
   * rope, and returns the small extra movement needed to keep it tight.
   */
  constrain(velocity: Vector3, chest: Vector3, dt: number): Vector3 {
    const distance = chest.distanceTo(this.anchor);
    if (this.pulling) {
      // Swinging after a pull continues with the rope as short as it is now.
      this.ropeLength = Math.max(distance, this.tuning.minRopeLength);
      this.swingLength = this.ropeLength;
      return new Vector3();
    }

    const shortened = this.ropeLength - this.tuning.swingShortenSpeed * dt;
    this.ropeLength = Math.max(this.swingLength, shortened);

    const outward = chest.clone().sub(this.anchor).divideScalar(distance || 1);
    const outwardSpeed = velocity.dot(outward);
    if (distance >= this.ropeLength && outwardSpeed > 0) {
      velocity.addScaledVector(outward, -outwardSpeed);
    }

    const next = chest.clone().addScaledVector(velocity, dt).sub(this.anchor);
    const stretch = next.length() - this.ropeLength;
    if (stretch <= 0) return new Vector3();
    return next.setLength(-Math.min(stretch, MAX_CORRECTION_PER_STEP));
  }

  private attach(target: Vector3, chest: Vector3): void {
    this.anchor.copy(target);
    this.attached = true;
    this.graceLeft = 0;
    this.ropeLength = target.distanceTo(chest);
    this.swingLength = Math.max(
      this.ropeLength * this.tuning.swingRopeFraction,
      this.tuning.minRopeLength,
    );
  }
}
