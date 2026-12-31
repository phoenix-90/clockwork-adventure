import { MathUtils, Matrix4, Mesh, MeshBasicMaterial, Vector3, type Color, type Object3D } from 'three';
import { findPart } from '../render/ModelLibrary';
import { Sparks } from '../render/Sparks';
import type { Arsenal } from './Arsenal';
import type { SteelUmbrella } from './SteelUmbrella';

const PETALS = 8;
/** Open, each plate is turned out so far, in radians, and is so many times as wide as when it is folded. */
const OPEN = { turn: -1.26, width: 6.1 };
/** How quickly it opens and closes. */
const SPEED = { opens: 22, closes: 30 };
/** Shares of a stab: when the arm is stretched out, and when it is on its way back. */
const STAB = { outBy: 0.35, backFrom: 0.5 };
const JOLT_SECONDS = 0.22;
const BLAST_SECONDS = 0.4;
const HUB = new Vector3(0, 0, -0.95);

/** Folds and lights the parts of an umbrella model, in first and third person. */
export class UmbrellaParts {
  /** From 0 (folded) to 1 (open). */
  open = 0;
  private readonly umbrella: SteelUmbrella;
  private readonly petals: { plate: Object3D; rib: Object3D; place: Vector3; angle: number }[];
  private readonly lights: { material: MeshBasicMaterial; color: Color }[] = [];
  private readonly sparks = new Sparks({ size: 0.03, lifetime: 0.3, gravity: 5 }, 60);
  private lastCatchAge = Infinity;

  constructor(model: Object3D, { umbrella }: Arsenal) {
    this.umbrella = umbrella;
    const part = (name: string) => findPart(model, name, umbrella.tuning.model);
    this.petals = Array.from({ length: PETALS }, (_, i) => {
      const [plate, rib] = [part(`petal_${i + 1}`), part(`rib_${i + 1}`)];
      const place = plate.position.clone();
      for (const each of [plate, rib]) each.matrixAutoUpdate = false;
      return { plate, rib, place, angle: (i * 2 * Math.PI) / PETALS };
    });
    model.traverse((child) => {
      if (!(child instanceof Mesh && child.material instanceof MeshBasicMaterial)) return;
      this.lights.push({ material: child.material, color: child.material.color.clone() });
    });
    model.add(this.sparks.mesh);
  }

  /** From 0 to 1 and back during a stab. */
  get thrust(): number {
    const { swingAge, tuning } = this.umbrella;
    const share = swingAge / tuning.stab.time;
    return MathUtils.smoothstep(share, 0.05, STAB.outBy) * (1 - MathUtils.smoothstep(share, STAB.backFrom, 1));
  }

  /** From 1 (it just stopped a shot) to 0. */
  get jolt(): number {
    return Math.max(0, 1 - this.umbrella.catchAge / JOLT_SECONDS) ** 2;
  }

  /** The same for a blast. */
  get kick(): number {
    return Math.max(0, 1 - this.umbrella.blastAge / BLAST_SECONDS) ** 2;
  }

  update(seconds: number): void {
    const { umbrella, sparks } = this;
    this.open = MathUtils.damp(this.open, Number(umbrella.open), umbrella.open ? SPEED.opens : SPEED.closes, seconds);
    for (const { plate, rib, place, angle } of this.petals) {
      // Turned upright, opened there, and turned back to its place around the stick.
      const opened = new Matrix4().makeTranslation(place)
        .multiply(new Matrix4().makeRotationZ(angle))
        .multiply(new Matrix4().makeRotationX(OPEN.turn * this.open));
      const back = new Matrix4().makeRotationZ(-angle);
      rib.matrix.copy(opened).multiply(back);
      plate.matrix.copy(opened).multiply(new Matrix4().makeScale(MathUtils.lerp(1, OPEN.width, this.open), 1, 1)).multiply(back);
      for (const each of [plate, rib]) each.matrixWorldNeedsUpdate = true;
    }
    if (umbrella.catchAge < this.lastCatchAge) sparks.burst(HUB, umbrella.tuning.color, 24, 2.4);
    this.lastCatchAge = umbrella.catchAge;
    const light = 0.35 + 1.1 * (umbrella.stored / umbrella.tuning.shield.most) + 0.9 * Math.max(this.jolt, this.kick);
    for (const { material, color } of this.lights) material.color.copy(color).multiplyScalar(light);
    sparks.update(seconds);
  }
}
