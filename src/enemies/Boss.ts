import type { Vector3 } from 'three';
import type { Attacker, Hittable } from '../combat/Battlefield';
import type { HitBox } from '../physics/PhysicsWorld';
import type { BossScene } from './bossScenes';
import type { Enemy } from './Enemy';

/** What every boss can do, for the level that it fights in and for its cut scenes. */
export interface Boss extends Enemy {
  /** Whose camera it needs in `SceneCamera.ts`. */
  readonly kind: 'colossus' | 'hourkeeper' | 'crownEngine';
  /** The direction in which it looks. */
  readonly facing: Vector3;
  /** The cut scene that it plays now. */
  readonly scene: BossScene | null;
  /** How fast time passes in that scene. Left out, it is always 1. */
  readonly sceneSpeed?: number;
  /** Whoever drives it: where their feet are, and which way they look. The camera can follow them. */
  readonly driver?: { position: Vector3; facing: Vector3 };
  /** From 0 to 1: how much the ground shakes in its scene. */
  readonly quake?: number;
  /** When its name appears in its first scene, and that it is destroyed in its last one. In seconds. */
  readonly titles: { name: number; end: number };
  /** True from the moment its second stage begins, which is at this share of its health. */
  readonly secondStage: boolean;
  readonly breaksAt: number;
  /** Where its third stage begins, if it has one. */
  readonly breaksAgainAt?: number;
  /** True when the way out may open, which you see at the end of its last scene. */
  readonly beaten: boolean;
  /** Waits in its arena until the fight begins. */
  sleep(): void;
  /** The fight begins with a cut scene. */
  wake(): void;
  /** Goes straight on after a cut scene. */
  skipScene(): void;
  /** Begins the stage that it is in again. Only for whoever fights the mech. */
  retry?(): void;
}

/** Whoever has several hit boxes. */
interface Body extends Pick<Enemy, 'alive' | 'takeHit'> {
  secondsSinceWeakHit: number;
  readonly tuning: { weakness: number };
}

/** One of the hit boxes of a boss. What hits it hurts all of it. */
export class BossPart implements Hittable {
  readonly isMachine = true;

  constructor(
    readonly partOf: Body,
    readonly hitBox: HitBox,
    /** Hits here count more while this is true. */
    private readonly isWeak: () => boolean,
  ) {}

  get alive(): boolean {
    return this.partOf.alive;
  }

  get weakSpot(): boolean {
    return this.isWeak();
  }

  takeHit(damage: number, push: Vector3, attacker?: Attacker): void {
    const weak = this.isWeak();
    if (weak) this.partOf.secondsSinceWeakHit = 0;
    this.partOf.takeHit(weak ? damage * this.partOf.tuning.weakness : damage, push, attacker);
  }
}
