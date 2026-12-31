import { MathUtils, Mesh, MeshBasicMaterial, type Color, type Object3D } from 'three';
import { findPart } from '../render/ModelLibrary';
import type { Arsenal } from './Arsenal';
import type { ChainBlade } from './ChainBlade';
import { swingAt } from './swing';

/** Radians per second of the drum while the chain runs out or in. */
const REEL_SPIN = 26;
const REEL_FADE = 6;
const SNAP_SECONDS = 0.18;
const THROW_SPEED = 18;

/** Moves and lights the parts of a chain blade model, in first and third person. */
export class ChainParts {
  /** From 0 (at rest) to 1: how far the hand follows a throw. */
  reaching = 0;
  private readonly chain: ChainBlade;
  private readonly tip: Object3D;
  private readonly reel: Object3D;
  private readonly lights: { material: MeshBasicMaterial; color: Color }[] = [];
  private spin = 0;
  private sinceBack = Infinity;

  constructor(model: Object3D, { chain }: Arsenal) {
    this.chain = chain;
    this.tip = findPart(model, 'tip', chain.tuning.model);
    this.reel = findPart(model, 'reel', chain.tuning.model);
    model.traverse((child) => {
      if (!(child instanceof Mesh && child.material instanceof MeshBasicMaterial)) return;
      this.lights.push({ material: child.material, color: child.material.color.clone() });
    });
  }

  /** From 1 (the blade just clicked into the handle) to 0. */
  get snap(): number {
    return Math.max(0, 1 - this.sinceBack / SNAP_SECONDS);
  }

  /** How far the hand is in a sweep: `raised` from 0 to 1, and `across` from -1 (left) to 1 (right). */
  get swing(): { raised: number; across: number } {
    const { swingAge, swingCount, tuning } = this.chain;
    const { windUp, sweep, recovery } = swingAt(swingAge, tuning.swing);
    const side = swingCount % 2 === 1 ? 1 : -1;
    return { raised: windUp * (1 - recovery), across: side * (1 - 2 * sweep) };
  }

  update(seconds: number): void {
    const { chain, tip, reel } = this;
    const { isOut, thrown } = chain;
    if (!isOut && !tip.visible) this.sinceBack = 0;
    else this.sinceBack += seconds;
    tip.visible = !isOut;
    this.spin = MathUtils.damp(this.spin, isOut && thrown?.phase !== 'pulling' ? REEL_SPIN : 0, REEL_FADE, seconds);
    reel.rotation.x -= this.spin * seconds;
    this.reaching = MathUtils.damp(this.reaching, Number(thrown !== null), THROW_SPEED, seconds);
    const light = 0.75 + 0.6 * Math.min(1, this.spin / REEL_SPIN) + 0.8 * this.snap;
    for (const { material, color } of this.lights) material.color.copy(color).multiplyScalar(light);
  }
}
