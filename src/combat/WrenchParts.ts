import { MathUtils, Mesh, MeshBasicMaterial, Vector3, type Color, type Object3D } from 'three';
import { findPart } from '../render/ModelLibrary';
import { Sparks } from '../render/Sparks';
import type { Arsenal } from './Arsenal';
import type { BigWrench } from './BigWrench';
import { BlowMotion } from './BlowMotion';
import type { HammerPose, HammerPoses } from './hammerPose';

/** While you build, the wrench goes down to the floor and back up, in seconds. */
const BUILDING = { down: 0.12, stays: 0.32, up: 0.55 };
/** The jaw opens this far, in metres, and snaps shut when it hits. */
const JAW_OPEN = 0.035;
const SCREW_SPEED = 16;
const SLIDE = 0.12;
const TRAIL = { inner: new Vector3(0, -0.14, -0.78), outer: new Vector3(0, -0.12, -1.06) };
const HEAD = new Vector3(0, -0.05, -0.9);
const SPARK_COLOR = '#ffd27a';

/** Moves and lights the parts of a wrench model, in first and third person. */
export class WrenchParts {
  readonly motion: BlowMotion;
  private readonly wrench: BigWrench;
  private readonly jaw: Object3D;
  private readonly jawPlace: Vector3;
  private readonly screw: Object3D;
  private readonly lights: { material: MeshBasicMaterial; color: Color }[] = [];
  private readonly sparks = new Sparks({ size: 0.03, lifetime: 0.3, gravity: 5 }, 40);
  private open = 0;
  private struck = false;

  constructor(model: Object3D, { wrench }: Arsenal) {
    this.wrench = wrench;
    this.motion = new BlowMotion({ get swingAge() { return wrench.swingAge; }, leap: null, landAge: Infinity, tuning: wrench.tuning }, SLIDE, TRAIL);
    this.jaw = findPart(model, 'jaw', wrench.tuning.model);
    this.jawPlace = this.jaw.position.clone();
    this.screw = findPart(model, 'screw', wrench.tuning.model);
    model.traverse((child) => {
      if (!(child instanceof Mesh && child.material instanceof MeshBasicMaterial)) return;
      this.lights.push({ material: child.material, color: child.material.color.clone() });
    });
    model.add(this.sparks.mesh);
  }

  /** From 0 to 1 and back while you build a turret. */
  get building(): number {
    const { buildAge } = this.wrench;
    return MathUtils.smoothstep(buildAge, 0, BUILDING.down) * (1 - MathUtils.smoothstep(buildAge, BUILDING.stays, BUILDING.up));
  }

  pose(poses: HammerPoses): HammerPose {
    return this.motion.pose(poses, this.building);
  }

  update(seconds: number): void {
    const { jaw, screw, motion, sparks } = this;
    const strike = motion.blow?.strike ?? 0;
    const struck = strike >= 1;
    if (struck && !this.struck) sparks.burst(HEAD, SPARK_COLOR, 10, 1.6);
    this.struck = struck;
    const before = this.open;
    // It opens on the way back, and bites when it comes down.
    const open = motion.blow && !struck ? motion.blow.raise : this.building;
    this.open = MathUtils.damp(this.open, open, struck ? 40 : 12, seconds);
    jaw.position.copy(this.jawPlace);
    jaw.position.y -= JAW_OPEN * this.open;
    screw.rotation.z += SCREW_SPEED * (this.open - before);
    for (const { material, color } of this.lights) material.color.copy(color).multiplyScalar(0.55 + 0.7 * strike * (1 - (motion.blow?.recovery ?? 0)) + 0.6 * this.building);
    sparks.update(seconds);
  }
}
