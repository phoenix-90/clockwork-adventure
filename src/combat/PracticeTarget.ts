import { Vector3 } from 'three';
import type { HitBox, PhysicsWorld } from '../physics/PhysicsWorld';
import { toVector, type TargetPlacement, type Triple } from '../world/roomData';
import type { Hittable } from './Battlefield';
import { Health } from './Health';

/** The format of the entries in assets/data/targets.json. */
export interface TargetTuning {
  model: string;
  size: Triple;
  health: number;
  respawnTime: number;
}

/** How strongly a target that was knocked back returns to its place, and calms down. */
const RETURN_PULL = 60;
const RETURN_DAMPING = 9;
/** A target never comes back on top of the player. */
const RESPAWN_CLEARANCE = 1.6;

/** Something to practise on. It breaks, and comes back after a while. */
export class PracticeTarget implements Hittable {
  readonly isMachine = true;
  readonly hitBox: HitBox;
  readonly health: Health;
  /** Middle of the underside. */
  readonly position: Vector3;
  secondsSinceHit = Infinity;

  private readonly knockedBy = new Vector3();
  private readonly knockSpeed = new Vector3();
  private age = 0;
  private brokenFor = 0;

  constructor(
    readonly placement: TargetPlacement,
    readonly tuning: TargetTuning,
    physics: PhysicsWorld,
  ) {
    this.health = new Health(tuning.health);
    this.position = toVector(placement.at);
    this.hitBox = physics.addHitBox(toVector(tuning.size));
    this.moveHitBox();
  }

  get alive(): boolean {
    return !this.health.empty;
  }

  takeHit(damage: number, push: Vector3): void {
    if (!this.alive) return;
    this.health.damage(damage);
    this.knockSpeed.add(push).setY(0);
    this.secondsSinceHit = 0;
    if (!this.alive) this.hitBox.setSolid(false);
  }

  step(dt: number, playerFeet: Vector3): void {
    this.secondsSinceHit += dt;
    if (!this.alive) {
      this.brokenFor += dt;
      const clear = playerFeet.distanceTo(this.position) > RESPAWN_CLEARANCE;
      if (this.brokenFor >= this.tuning.respawnTime && clear) this.restore();
      return;
    }
    this.age += dt;
    this.springBack(dt);
    this.position.copy(this.placeOnPath()).add(this.knockedBy);
    this.moveHitBox();
  }

  restore(): void {
    this.health.refill();
    this.brokenFor = 0;
    this.secondsSinceHit = Infinity;
    this.knockedBy.set(0, 0, 0);
    this.knockSpeed.set(0, 0, 0);
    this.hitBox.setSolid(true);
  }

  /** Goes back and forth, slowing down at both ends. */
  private placeOnPath(): Vector3 {
    const { at, moveTo, moveTime } = this.placement;
    if (!moveTo || !moveTime) return toVector(at);
    const share = (1 - Math.cos((this.age / moveTime) * Math.PI)) / 2;
    return toVector(at).lerp(toVector(moveTo), share);
  }

  private springBack(dt: number): void {
    this.knockSpeed.addScaledVector(this.knockedBy, -RETURN_PULL * dt);
    this.knockSpeed.multiplyScalar(Math.exp(-RETURN_DAMPING * dt));
    this.knockedBy.addScaledVector(this.knockSpeed, dt);
  }

  private moveHitBox(): void {
    const center = this.position.clone();
    center.y += this.tuning.size[1] / 2;
    this.hitBox.moveTo(center);
  }
}
