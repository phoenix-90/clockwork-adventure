import { Vector3 } from 'three';
import type { CharacterBody, PhysicsWorld } from '../physics/PhysicsWorld';

export interface SlamTuning {
  /** You have to be this far above the floor, in metres. */
  minHeight: number;
  /** How fast you go down, in m/s. */
  speed: number;
  /** For enemies in the middle. Less towards the edge. */
  damage: number;
  radius: number;
  /** How fast enemies are pushed away, in m/s. Less towards the edge. */
  push: number;
  /** A jump right after landing starts this many times faster. */
  jumpBoost: number;
  /** Seconds after landing in which that works. */
  jumpBoostTime: number;
}

const DOWN = new Vector3(0, -1, 0);

/** Pressing the crouch key in the air throws you at the floor. */
export class GroundSlam {
  /** True on the way down. */
  falling = false;
  /** True only in the step in which you hit the floor. */
  landed = false;
  /** The key went down in this jump, and is still held. */
  private wanted = false;
  private wasHeld = false;
  private sinceLanding = Infinity;

  constructor(
    private readonly tuning: SlamTuning,
    private readonly body: CharacterBody,
    private readonly physics: PhysicsWorld,
  ) {}

  /** `held` is the crouch key. On the rope a slam waits until you let go. */
  update(dt: number, held: boolean, grounded: boolean, onRope: boolean): void {
    this.landed = false;
    this.sinceLanding += dt;
    const pressed = held && !this.wasHeld;
    this.wasHeld = held;
    if (grounded || !held) this.wanted = false;
    else if (pressed) this.wanted = true;

    if (onRope) this.falling = false;
    else if (this.wanted && this.isHighEnough()) {
      this.falling = true;
      this.wanted = false;
    }
  }

  /** You stay upright for it, also while you are still too low and on your way up. */
  keepsUpright(climbing: number): boolean {
    return this.falling || (this.wanted && climbing > 0);
  }

  /** Call after the player has moved. `fell` is how far down that was, in metres. */
  afterMove(grounded: boolean, fell: number): void {
    if (!this.falling) return;
    if (grounded) {
      this.landed = true;
      this.sinceLanding = 0;
    }
    // Being stuck between two slopes ends it as well.
    if (grounded || fell < 0.001) this.falling = false;
  }

  /** How many times faster than usual a jump from the floor starts now. */
  get jumpBoost(): number {
    return this.sinceLanding <= this.tuning.jumpBoostTime ? this.tuning.jumpBoost : 1;
  }

  /** Ends it without hitting the floor, and uses up the boost. */
  cancel(): void {
    this.falling = false;
    this.landed = false;
    this.wanted = false;
    this.sinceLanding = Infinity;
  }

  private isHighEnough(): boolean {
    return !this.physics.raycast(this.body.position, DOWN, this.tuning.minHeight, this.body);
  }
}
