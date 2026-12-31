import { MathUtils, Vector3 } from 'three';
import type { CharacterBody, PhysicsWorld } from '../physics/PhysicsWorld';

export interface StanceTuning {
  height: number;
  eyeHeight: number;
  /** Gaps must be a little higher than this to crawl through. */
  crouchHeight: number;
  crouchEyeHeight: number;
  crouchSpeed: number;
  walkSpeed: number;
  /** A slide starts at least this fast. */
  slideSpeed: number;
  /** Longest slide, in seconds. */
  slideTime: number;
  /** Speed that a slide loses each second. */
  slideDrag: number;
  /** How strongly you can steer or brake a slide, in m/s². */
  slideSteering: number;
  /** Seconds after a slide until the next one gives you extra speed again. */
  slideBoostPause: number;
}

/** What `Stance` needs to know about the player in each step. */
export interface Movement {
  /** Holding the crouch key, and free to crouch. */
  crouch: boolean;
  sprint: boolean;
  grounded: boolean;
  /** Real speed in m/s, which is 0 when running against a wall. */
  speed: number;
  velocity: Vector3;
}

/** How fast the eyes move up and down, in metres per second. */
const EYE_SPEED = 10;
/** Space that the eyes keep to whatever is above them. */
const EYE_GAP = 0.2;
/** You slide when you are this many times faster than walking. More than 1, because of rounding. */
const FASTER_THAN_WALKING = 1.05;
const UP = new Vector3(0, 1, 0);

/** Whether the player stands, crouches or slides, and how tall that makes them. */
export class Stance {
  crouched = false;
  sliding = false;
  /** Slides last this many times as long, and lose their speed so much more slowly. */
  slideLasts = 1;
  private eyes: number;
  private previousEyes: number;
  private slideAge = 0;
  private boostPause = 0;
  /** One slide each time the key is held. */
  private hasSlid = false;

  constructor(
    private readonly tuning: StanceTuning,
    private readonly body: CharacterBody,
    private readonly physics: PhysicsWorld,
  ) {
    this.eyes = tuning.eyeHeight;
    this.previousEyes = tuning.eyeHeight;
  }

  /** Metres above the feet. */
  get eyeHeight(): number {
    return this.eyes;
  }

  /** False while something low is above a crouched player. */
  get canStand(): boolean {
    return !this.crouched || this.body.fits(this.tuning.height);
  }

  /** Smoothed height of the eyes for drawing, between the last two steps. */
  drawEyeHeight(blend: number): number {
    return MathUtils.lerp(this.previousEyes, this.eyes, blend);
  }

  update(dt: number, movement: Movement): void {
    if (movement.crouch) {
      this.setCrouched(true);
      if (!this.sliding && !this.hasSlid && this.canSlide(movement)) this.startSlide(movement.velocity);
    } else {
      this.sliding = false;
      this.hasSlid = false;
      if (this.crouched && this.canStand) this.setCrouched(false);
    }
    if (this.sliding) this.slide(dt, movement.speed);
    else this.boostPause -= dt;
  }

  /** Call after the player has moved. */
  moveEyes(dt: number): void {
    const { eyeHeight, crouchEyeHeight } = this.tuning;
    this.previousEyes = this.eyes;
    const goal = this.crouched ? crouchEyeHeight : eyeHeight;
    this.eyes += MathUtils.clamp(goal - this.eyes, -EYE_SPEED * dt, EYE_SPEED * dt);

    // The body is low at once, so in a slide it can be under something before the eyes are.
    const extra = this.eyes - crouchEyeHeight;
    if (!this.crouched || extra <= 0) return;
    const lowest = this.body.position.clone().addScaledVector(UP, crouchEyeHeight);
    const above = this.physics.raycast(lowest, UP, extra + EYE_GAP, this.body);
    if (above) this.eyes = crouchEyeHeight + Math.max(0, above.distance - EYE_GAP);
  }

  stopSliding(): void {
    this.sliding = false;
  }

  reset(): void {
    this.setCrouched(false);
    this.sliding = false;
    this.hasSlid = false;
    this.boostPause = 0;
    this.eyes = this.tuning.eyeHeight;
    this.previousEyes = this.eyes;
  }

  private setCrouched(crouched: boolean): void {
    if (crouched === this.crouched) return;
    this.crouched = crouched;
    this.body.setHeight(crouched ? this.tuning.crouchHeight : this.tuning.height);
  }

  private canSlide({ sprint, grounded, speed }: Movement): boolean {
    return sprint && grounded && speed > this.tuning.walkSpeed * FASTER_THAN_WALKING;
  }

  private startSlide(velocity: Vector3): void {
    this.sliding = true;
    this.hasSlid = true;
    this.slideAge = 0;
    const speed = Math.hypot(velocity.x, velocity.z);
    // Without the pause, tapping the key would be faster than sprinting.
    if (this.boostPause > 0 || speed === 0 || speed >= this.tuning.slideSpeed) return;
    velocity.x *= this.tuning.slideSpeed / speed;
    velocity.z *= this.tuning.slideSpeed / speed;
  }

  private slide(dt: number, speed: number): void {
    this.slideAge += dt;
    this.boostPause = this.tuning.slideBoostPause;
    const { slideTime, crouchSpeed } = this.tuning;
    if (this.slideAge >= slideTime * this.slideLasts || speed <= crouchSpeed) this.sliding = false;
  }
}
