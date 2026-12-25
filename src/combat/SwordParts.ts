import { MathUtils, Mesh, MeshBasicMaterial, Vector3, type Color, type Object3D } from 'three';
import { findPart } from '../render/ModelLibrary';
import { Sparks } from '../render/Sparks';
import type { Arsenal } from './Arsenal';

/** Seconds to unfold. It is only for show: `switchTime` says when you can attack. */
const UNFOLD_SECONDS = 0.7;
/** If you swing or block before it is done, the rest goes this many times faster. */
const HURRY = 5;
/** When each part moves, as shares of that time. */
const BLADE = [0.12, 0.42] as const;
const FRONT = [0.4, 0.64] as const;
const FEATHERS = [0.62, 0.86] as const;
/** How far the front of the blade is pushed into its back part, in metres. */
const FRONT_SLIDE = 0.35;
/** How far each feather turns to lie along the handle, in radians. */
const FEATHER_FOLDS = [0.8, -0.95, -0.5];
/** The light of a folded sword, as a share of its normal light. */
const DIM = 0.12;
const SNAP_SECONDS = 0.18;
/** Where steam escapes when the blade locks, in metres from the grip. */
const VENT = new Vector3(0, 0, -0.5);
const STEAM_COLOR = '#e6e0d4';
const PUFF = { size: 0.035, lifetime: 0.45, gravity: -0.5 };

/** Unfolds a sword model when you take it in your hand, in first and third person. */
export class SwordParts {
  /** From 0 (folded) to 1 (ready). */
  unfolded = 0;

  private readonly blade: Object3D;
  private readonly front: Object3D;
  private readonly frontPlace: number;
  private readonly feathers: Object3D[];
  private readonly lights: { material: MeshBasicMaterial; color: Color }[] = [];
  private readonly puffs = new Sparks(PUFF, 30);
  private secondsSinceLock = Infinity;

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

  update(seconds: number): void {
    const { currentId, sword } = this.arsenal;
    const before = this.unfolded;
    if (currentId === 'sword') {
      const hurry = sword.progress !== null || sword.blocking ? HURRY : 1;
      this.unfolded = Math.min(1, before + (seconds * hurry) / UNFOLD_SECONDS);
    } else {
      this.unfolded = 0;
    }
    this.secondsSinceLock += seconds;
    if (before < FRONT[1] && this.unfolded >= FRONT[1]) {
      this.secondsSinceLock = 0;
      this.puffs.burst(VENT, STEAM_COLOR, 14, 0.7);
    }
    this.puffs.update(seconds);
    this.pose();
  }

  private pose(): void {
    // Never quite 0, because a flat model cannot be lit.
    this.blade.scale.z = Math.max(0.02, this.share(BLADE));
    this.blade.visible = this.unfolded > BLADE[0];
    this.front.position.z = this.frontPlace + FRONT_SLIDE * (1 - this.share(FRONT));
    const folded = 1 - springOpen(this.share(FEATHERS));
    this.feathers.forEach((feather, i) => (feather.rotation.y = FEATHER_FOLDS[i] * folded));
    const brightness = MathUtils.lerp(DIM, 1, this.share(FEATHERS));
    for (const { material, color } of this.lights) material.color.copy(color).multiplyScalar(brightness);
  }

  private share([start, end]: readonly [number, number]): number {
    return MathUtils.smoothstep(this.unfolded, start, end);
  }
}

/** From 0 to 1, a little too far on the way. */
function springOpen(share: number): number {
  return share + 0.25 * Math.sin(share * Math.PI) * share;
}
