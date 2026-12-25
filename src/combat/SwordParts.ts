import { MathUtils, Mesh, MeshBasicMaterial, Vector3, type Color, type Object3D } from 'three';
import { findPart } from '../render/ModelLibrary';
import { Sparks } from '../render/Sparks';
import type { Arsenal } from './Arsenal';
import { springOpen, Unfolding } from './Unfolding';

/** Seconds to unfold. It is only for show: `switchTime` says when you can attack. */
const UNFOLD_SECONDS = 0.7;
/** When each part moves, as shares of that time. */
const BLADE = [0.12, 0.42] as const;
const FRONT = [0.4, 0.64] as const;
const FEATHERS = [0.62, 0.86] as const;
/** How far the front of the blade is pushed into its back part, in metres. */
const FRONT_SLIDE = 0.35;
/** How far each feather turns to lie along the handle, in radians. */
const FEATHER_FOLDS = [0.8, -0.95, -0.5];
/** While you block, the feathers open this much further. */
const FEATHER_SPREAD = [-0.55, 0.4, 0.4];
const RAISE_SECONDS = 0.14;
const LOWER_SECONDS = 0.22;
/** How long the sword shakes after it stopped an attack. */
const JOLT_SECONDS = 0.28;
/** The light of a folded sword, as a share of its normal light. */
const DIM = 0.12;
const SNAP_SECONDS = 0.18;
/** Where steam escapes when the blade locks, in metres from the grip. */
const VENT = new Vector3(0, 0, -0.5);
const STEAM_COLOR = '#e6e0d4';
const PUFF = { size: 0.035, lifetime: 0.45, gravity: -0.5 };

/** Unfolds a sword model when you take it, and spreads it to block. In first and third person. */
export class SwordParts {
  readonly unfolding = new Unfolding(UNFOLD_SECONDS);

  private readonly blade: Object3D;
  private readonly front: Object3D;
  private readonly frontPlace: number;
  private readonly feathers: Object3D[];
  private readonly lights: { material: MeshBasicMaterial; color: Color }[] = [];
  private readonly puffs = new Sparks(PUFF, 30);
  private secondsSinceLock = Infinity;
  private guard = 0;

  constructor(
    model: Object3D,
    private readonly arsenal: Arsenal,
  ) {
    const part = (name: string) => findPart(model, name, arsenal.sword.tuning.model);
    this.blade = part('blade');
    this.front = part('blade_front');
    this.frontPlace = this.front.position.z;
    this.feathers = FEATHER_FOLDS.map((_, i) => part(`feather_${i + 1}`));
    model.traverse((child) => {
      if (!(child instanceof Mesh && child.material instanceof MeshBasicMaterial)) return;
      this.lights.push({ material: child.material, color: child.material.color.clone() });
    });
    model.add(this.puffs.mesh);
  }

  /** From 1 (the blade just locked in place) to 0. */
  get snap(): number {
    return Math.max(0, 1 - this.secondsSinceLock / SNAP_SECONDS);
  }

  /** From 0 (not blocking) to 1 (the sword is up). */
  get guarding(): number {
    return MathUtils.smoothstep(this.guard, 0, 1);
  }

  /** From 1 (just stopped an attack) to 0. */
  get jolt(): number {
    return Math.max(0, 1 - this.arsenal.sword.catchAge / JOLT_SECONDS) ** 2;
  }

  update(seconds: number): void {
    const { currentId, sword } = this.arsenal;
    const { unfolding } = this;
    unfolding.update(seconds, currentId === 'sword', sword.progress !== null || sword.blocking);
    const change = sword.blocking ? seconds / RAISE_SECONDS : -seconds / LOWER_SECONDS;
    // A swing starts from the raised sword, and moves it by itself.
    this.guard = sword.progress === null ? MathUtils.clamp(this.guard + change, 0, 1) : 0;
    this.secondsSinceLock += seconds;
    if (unfolding.passed(FRONT[1])) {
      this.secondsSinceLock = 0;
      this.puffs.burst(VENT, STEAM_COLOR, 14, 0.7);
    }
    this.puffs.update(seconds);
    this.pose();
  }

  private pose(): void {
    const { unfolding } = this;
    // Never quite 0, because a flat model cannot be lit.
    this.blade.scale.z = Math.max(0.02, unfolding.share(BLADE));
    this.blade.visible = unfolding.progress > BLADE[0];
    this.front.position.z = this.frontPlace + FRONT_SLIDE * (1 - unfolding.share(FRONT));
    const folded = 1 - springOpen(unfolding.share(FEATHERS));
    this.feathers.forEach((feather, i) => {
      feather.rotation.y = FEATHER_FOLDS[i] * folded + FEATHER_SPREAD[i] * this.guarding;
    });
    const brightness = MathUtils.lerp(DIM, 1, unfolding.share(FEATHERS)) * (1 + this.jolt);
    for (const { material, color } of this.lights) material.color.copy(color).multiplyScalar(brightness);
  }
}
