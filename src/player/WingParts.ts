import { MathUtils, type Object3D } from 'three';
import { SIDES } from './PlayerRig';

/** The feathers of a wing, from its front edge to its back edge. */
const FEATHERS = 6;
/** How far each is turned away from straight down when the wing is open, in degrees: the first and the last. */
const SPREAD = [97, 16];
/** Their ribs slide out, and the cloth between them is pulled wide. Both are 1 when open. */
const FOLDED = { length: 0.62, width: 0.5 };
/** Folded they hang down with a small gap between the two wings, in degrees. */
const HANG = 5;
/** An open wing lies nearly flat, with its back edge behind you, in degrees. */
const FLAT = 62;
/** How fast they snap open and fold up again, per second. */
const OPENS = 7;
const FOLDS = 4;
/** They swing a little too far when they open. */
const OVERSHOOT = 0.12;

/** Folds and opens the glider wings. */
export class WingParts {
  private readonly wings: { side: number; wing: Object3D; feathers: Object3D[] }[];
  /** From 0 (folded) to 1 (open). */
  private open = 0;

  constructor(model: Object3D) {
    const find = (name: string) => {
      const part = model.getObjectByName(name);
      if (!part) throw new Error(`The glider wings have no "${name}"`);
      return part;
    };
    this.wings = SIDES.map((side) => ({
      side: side === 'left' ? -1 : 1,
      wing: find(`wing_${side}`),
      feathers: Array.from({ length: FEATHERS }, (_, i) => find(`feather_${side}_${i}`)),
    }));
    this.pose();
  }

  update(seconds: number, gliding: boolean): void {
    const before = this.open;
    this.open = MathUtils.clamp(before + (gliding ? OPENS : -FOLDS) * seconds, 0, 1);
    if (this.open !== before) this.pose();
  }

  private pose(): void {
    const { open } = this;
    const spread = MathUtils.smootherstep(open, 0, 1) + OVERSHOOT * Math.sin(open * Math.PI) * open;
    for (const { side, wing, feathers } of this.wings) {
      wing.rotation.x = -MathUtils.degToRad(FLAT) * spread;
      feathers.forEach((feather, i) => {
        const angle = MathUtils.lerp(HANG, MathUtils.lerp(SPREAD[0], SPREAD[1], i / (FEATHERS - 1)), spread);
        feather.rotation.z = side * MathUtils.degToRad(angle);
        feather.scale.set(MathUtils.lerp(FOLDED.width, 1, spread), MathUtils.lerp(FOLDED.length, 1, spread), 1);
      });
    }
  }
}
