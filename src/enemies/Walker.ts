import { MathUtils, Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';
import { turnBetween } from '../core/angles';
import { Enemy, SAFE_ZONE_DISTANCE, type EnemyTuning } from './Enemy';

export interface WalkerTuning extends EnemyTuning {
  speed: number;
}

const MIDDLE_HEIGHT = 1;
const EDGE_MARGIN = 0.7;
const HIGHEST_STEP = 0.4;
/** Walkers are heavy: hits push them at this share of their speed, and they soon stop, in m/s². */
const PUSH_SHARE = 0.6;
const FRICTION = 14;
const DOWN = new Vector3(0, -1, 0);
const UP = new Vector3(0, 1, 0);
const HOME_DEPTH = 20;

/** An enemy on two legs. It never leaves the floor it stands on, not even when it is pushed. */
export abstract class Walker extends Enemy {
  /** Metres it has walked, for moving its legs. */
  walked = 0;
  private yaw = 0;
  private readonly slide = new Vector3();

  constructor(
    home: Vector3,
    override readonly tuning: WalkerTuning,
    battlefield: Battlefield,
    /** Where it looks at its home, in degrees. At 0 towards the start of the room, where you come from. */
    private readonly turnAtHome = 0,
  ) {
    super(home, tuning, battlefield);
  }

  get middle(): Vector3 {
    return this.position.clone().setY(this.position.y + MIDDLE_HEIGHT);
  }

  /** The direction in which it looks. */
  get facing(): Vector3 {
    return new Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
  }

  protected goHome(): void {
    const { physics } = this.battlefield;
    this.position.copy(physics.raycast(this.home, DOWN, HOME_DEPTH)?.point ?? this.home);
    this.slide.set(0, 0, 0);
    this.turnBy(Math.PI + MathUtils.degToRad(this.turnAtHome) - this.yaw);
  }

  protected knockBack(push: Vector3): void {
    this.slide.add(push.clone().setY(0).multiplyScalar(PUSH_SHARE));
  }

  protected get atHome(): boolean {
    return Math.hypot(this.home.x - this.position.x, this.home.z - this.position.z) < 0.3;
  }

  /** How far it would have to turn to look at a place, in radians. */
  protected turnTowards(target: Vector3): number {
    const { x, z } = target.clone().sub(this.position);
    return turnBetween(this.yaw, Math.atan2(-x, -z));
  }

  protected turnBy(angle: number): void {
    this.yaw += angle;
    this.rotation.setFromAxisAngle(UP, this.yaw);
  }

  /** Returns false if something is in the way. */
  protected walkTo(dt: number, target: Vector3): boolean {
    const step = target.clone().sub(this.position).setY(0).clampLength(0, this.tuning.speed * dt);
    return this.walk(step);
  }

  protected walk(step: Vector3): boolean {
    if (!this.move(step)) return false;
    this.walked += step.length();
    return true;
  }

  protected override stayFrozen(dt: number): void {
    this.slideOn(dt);
  }

  /** What is left of the push of a hit. */
  protected slideOn(dt: number): void {
    const speed = this.slide.length();
    if (speed === 0) return;
    if (!this.move(this.slide.clone().multiplyScalar(dt))) this.slide.set(0, 0, 0);
    this.slide.setLength(Math.max(0, speed - FRICTION * dt));
  }

  /** Goes there if there is floor, and nothing in the way. */
  protected move(step: Vector3): boolean {
    if (step.lengthSq() === 0) return false;
    const ahead = step.clone().normalize();
    const { physics, safeZones } = this.battlefield;
    if (physics.raycast(this.middle, ahead, step.length() + EDGE_MARGIN)) return false;
    const next = this.position.clone().add(step);
    if (!this.groundAt(next.clone().addScaledVector(ahead, EDGE_MARGIN))) return false;
    if (safeZones.contains(next, SAFE_ZONE_DISTANCE)) return false;
    const ground = this.groundAt(next);
    if (!ground) return false;
    this.position.copy(ground);
    return true;
  }

  /** The floor at a place, if it can step there from where it stands. */
  protected groundAt(place: Vector3): Vector3 | null {
    const above = place.clone().setY(this.position.y + HIGHEST_STEP);
    const ground = this.battlefield.physics.raycast(above, DOWN, HIGHEST_STEP * 2);
    return ground && ground.distance > 0 ? ground.point : null;
  }
}
