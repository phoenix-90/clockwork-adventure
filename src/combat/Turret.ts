import { MathUtils, Vector3 } from 'three';
import type { MovingBox } from '../physics/PhysicsWorld';
import type { Battlefield } from './Battlefield';

export interface TurretTuning {
  /** File name in assets/models, without ".glb". */
  model: string;
  /** Seconds that it runs until its spring is unwound. */
  time: number;
  range: number;
  damage: number;
  knockback: number;
  shotInterval: number;
}

/** From its foot to its barrel, in metres. */
const HEAD_HEIGHT = 0.62;
/** It unfolds before it shoots, in seconds. */
const BUILD_SECONDS = 0.6;
const TURN_SPEED = 14;
const COLOR = '#ffd27a';

/** A small machine that shoots the nearest enemy until its spring is unwound. Nothing can hurt it. */
export class Turret {
  readonly position: Vector3;
  /** Where the head looks, in radians. The base stays as it was built. */
  yaw: number;
  pitch = 0;
  age = 0;
  shotAge = Infinity;
  /** Seconds since you wound it up. */
  woundAge = Infinity;
  secondsLeft: number;
  private readonly boxPlace: Vector3 | null;

  constructor(
    at: Vector3,
    readonly baseYaw: number,
    private readonly tuning: TurretTuning,
    private readonly battlefield: Battlefield,
    /** The lift or the like that it stands on. */
    private readonly box: MovingBox | null,
  ) {
    this.position = at.clone();
    this.yaw = baseYaw;
    this.secondsLeft = tuning.time;
    this.boxPlace = box?.center.clone() ?? null;
  }

  /** The middle of its head. */
  get head(): Vector3 {
    return this.position.clone().setY(this.position.y + HEAD_HEIGHT);
  }

  /** How far it is wound up, from 0 to 1. */
  get wound(): number {
    return Math.max(0, this.secondsLeft / this.tuning.time);
  }

  /** How far it is unfolded, from 0 to 1. */
  get unfolded(): number {
    return Math.min(1, this.age / BUILD_SECONDS);
  }

  wind(): void {
    this.secondsLeft = this.tuning.time;
    this.woundAge = 0;
  }

  /** Returns false once its spring is unwound. */
  step(dt: number): boolean {
    const { battlefield, tuning } = this;
    this.age += dt;
    this.shotAge += dt;
    this.woundAge += dt;
    this.secondsLeft -= dt;
    if (this.box && this.boxPlace) {
      this.position.add(this.box.center).sub(this.boxPlace);
      this.boxPlace.copy(this.box.center);
    }
    if (this.secondsLeft <= 0) {
      battlefield.events.emit({ type: 'turretStops', point: this.head });
      return false;
    }
    const { head } = this;
    const target = this.unfolded < 1 ? null : battlefield.findNearest(head, tuning.range);
    if (!target) return true;
    const way = target.point.clone().sub(head);
    this.turnTo(way, dt);
    if (this.shotAge < tuning.shotInterval) return true;
    this.shotAge = 0;
    battlefield.events.emit({ type: 'turretShoots', point: head, to: target.point.clone() });
    const strike = { damage: tuning.damage, knockback: tuning.knockback, color: COLOR, kind: 'bullet', move: 'turret' } as const;
    battlefield.strike(strike, target.point, way.normalize(), target.victim);
    return true;
  }

  private turnTo(way: Vector3, dt: number): void {
    const yaw = Math.atan2(-way.x, -way.z);
    const turn = MathUtils.euclideanModulo(yaw - this.yaw + Math.PI, Math.PI * 2) - Math.PI;
    const share = 1 - Math.exp(-TURN_SPEED * dt);
    this.yaw += turn * share;
    this.pitch += (Math.atan2(way.y, Math.hypot(way.x, way.z)) - this.pitch) * share;
  }
}
