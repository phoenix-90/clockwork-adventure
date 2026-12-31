import { Vector3 } from 'three';
import type { EnemiesTuning } from '../enemies/Enemies';
import type { FireColors } from '../enemies/FireBlob';
import type { HitShape, PhysicsWorld } from '../physics/PhysicsWorld';
import { toVector, type TargetPlacement, type Triple } from '../world/roomData';
import type { Battlefield, Hittable } from './Battlefield';
import { Health } from './Health';

interface AnyTargetTuning {
  /** For the plate that shows who you look at. */
  name: string;
  size: Triple;
  health: number;
  respawnTime: number;
}

export interface MachineTargetTuning extends AnyTargetTuning {
  model: string;
  /** The enemy that it imitates. Some stand in a pose. */
  looksLike?: keyof EnemiesTuning;
  /** The origin of the model is in its middle, instead of between its feet. */
  centered?: boolean;
  fire?: undefined;
}

/** A ball of fire. It has no model, blocks nobody, and bursts instead of falling apart. */
export interface FireTargetTuning extends AnyTargetTuning {
  fire: FireColors;
  model?: undefined;
}

export type TargetTuning = MachineTargetTuning | FireTargetTuning;

/** How strongly a target that was knocked back returns to its place, and calms down. */
const RETURN_PULL = 60;
const RETURN_DAMPING = 9;
/** A target never comes back on top of the player. */
const RESPAWN_CLEARANCE = 1.6;
/** This long after a hit it is back in its place, and needs no more work until the next one. */
const SETTLE_SECONDS = 3;
/** Those of a trial come up out of the ground in this time. */
const RISE_SECONDS = 1;

/** Something to practise on. It breaks, and comes back after a while. */
export class PracticeTarget implements Hittable {
  readonly isMachine: boolean;
  readonly hitBox: HitShape;
  readonly health: Health;
  /** Middle of the underside. */
  readonly position: Vector3;
  secondsSinceHit = Infinity;

  private readonly knockedBy = new Vector3();
  private readonly knockSpeed = new Vector3();
  private age = 0;
  private brokenFor = 0;
  /** False while it waits below the ground for its wave of a trial. */
  private isHere: boolean;

  constructor(
    readonly placement: TargetPlacement,
    readonly tuning: TargetTuning,
    private readonly battlefield: Battlefield,
  ) {
    this.isMachine = !tuning.fire;
    this.health = new Health(tuning.health);
    this.position = toVector(placement.at);
    this.hitBox = createHitShape(tuning, battlefield.physics);
    this.moveHitBox();
    this.isHere = placement.wave === undefined;
    if (!this.isHere) this.hitBox.setSolid(false);
    battlefield.add(this);
  }

  get alive(): boolean {
    return this.isHere && !this.health.empty;
  }

  /** Comes up out of the ground, for a wave of a trial. */
  appear(): void {
    this.isHere = true;
    this.age = 0;
    this.stand();
  }

  /** Goes away until it is needed again. */
  dismiss(): void {
    this.isHere = false;
    this.hitBox.setSolid(false);
  }

  takeHit(damage: number, push: Vector3): void {
    if (!this.alive) return;
    this.health.damage(damage);
    this.knockSpeed.add(push).setY(0);
    this.secondsSinceHit = 0;
    if (this.alive) return;
    this.hitBox.setSolid(false);
    if (this.isMachine) return;
    const point = this.hitBox.center.clone();
    this.battlefield.events.emit({ type: 'blobBursts', point, radius: this.tuning.size[1] / 2 });
  }

  step(dt: number, playerFeet: Vector3): void {
    this.secondsSinceHit += dt;
    if (!this.alive) {
      if (this.placement.wave !== undefined) return;
      this.brokenFor += dt;
      const clear = playerFeet.distanceTo(this.position) > RESPAWN_CLEARANCE;
      if (this.brokenFor >= this.tuning.respawnTime && clear) this.restore();
      return;
    }
    this.age += dt;
    const rises = this.placement.wave !== undefined && this.age < RISE_SECONDS + dt;
    if (!this.placement.moveTo && !rises && this.secondsSinceHit > SETTLE_SECONDS) return;
    this.springBack(dt);
    this.updatePlace();
  }

  restore(): void {
    if (this.placement.wave === undefined) this.stand();
    else this.dismiss();
  }

  private stand(): void {
    this.health.refill();
    this.brokenFor = 0;
    this.secondsSinceHit = Infinity;
    this.knockedBy.set(0, 0, 0);
    this.knockSpeed.set(0, 0, 0);
    this.updatePlace();
    this.hitBox.setSolid(true);
  }

  private updatePlace(): void {
    this.position.copy(this.placeOnPath()).add(this.knockedBy);
    if (this.placement.wave !== undefined) this.position.y -= this.tuning.size[1] * Math.max(0, 1 - this.age / RISE_SECONDS) ** 2;
    this.moveHitBox();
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

function createHitShape({ fire, size }: TargetTuning, physics: PhysicsWorld): HitShape {
  if (!fire) return physics.addHitBox(toVector(size), true);
  const ball = physics.addHitBall();
  ball.setRadius(size[1] / 2);
  return ball;
}
