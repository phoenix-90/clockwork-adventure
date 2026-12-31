import { BoxGeometry, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3, type Color, type Object3D } from 'three';
import { findPart } from '../render/ModelLibrary';
import type { Arsenal } from './Arsenal';
import type { ClockworkBow } from './ClockworkBow';

/** Where the string holds the arrow, and the end of an arm seen from where it bends. In metres. */
const NOCK = new Vector3(0, 0.094, 0.131);
const TIP = new Vector3(0, 0.456, 0.169);
/** So far the string goes back, and the arms bend, in metres and radians. */
const PULL = 0.42;
const BEND = 0.34;
/** The gears turn so far for a whole draw, in radians. */
const GEARS = 5;
/** The string shivers after a shot. */
const SHIVER = { size: 0.035, seconds: 0.35, speed: 95 };
/** Seconds after a shot until a new arrow is on the string. */
const NEXT_ARROW = 0.2;
const STRING_THICKNESS = 0.007;
const AHEAD = new Vector3(0, 0, 1);

/** Bends the bow, in first and third person. */
export class BowParts {
  /** Where the right hand holds the string, seen from the grip. */
  readonly nock = NOCK.clone();
  private readonly bow: ClockworkBow;
  private readonly limbs: { part: Object3D; up: number }[];
  private readonly gears: { part: Object3D; up: number }[];
  private readonly arrow: Object3D;
  private readonly strings: Mesh[];
  private readonly lights: { material: MeshBasicMaterial; color: Color }[] = [];
  private draw = 0;

  constructor(model: Object3D, { bow }: Arsenal) {
    this.bow = bow;
    const part = (name: string) => findPart(model, name, bow.tuning.model);
    this.limbs = [{ part: part('limb_top'), up: 1 }, { part: part('limb_bottom'), up: -1 }];
    this.gears = [{ part: part('gear_top'), up: 1 }, { part: part('gear_bottom'), up: -1 }];
    this.arrow = part('arrow');
    part('string').visible = false;
    const material = new MeshStandardMaterial({ color: '#e8dcc0', roughness: 0.8 });
    this.strings = [1, -1].map(() => new Mesh(new BoxGeometry(STRING_THICKNESS, STRING_THICKNESS, 1), material));
    model.add(...this.strings);
    model.traverse((child) => {
      if (!(child instanceof Mesh && child.material instanceof MeshBasicMaterial)) return;
      this.lights.push({ material: child.material, color: child.material.color.clone() });
    });
  }

  /** How far the string is back, from 0 to 1. */
  get drawn(): number {
    return this.draw;
  }

  update(seconds: number): void {
    const { bow, arrow, nock } = this;
    this.draw = MathUtils.damp(this.draw, bow.draw, bow.drawing ? 25 : 60, seconds);
    const shiver = bow.shotAge < SHIVER.seconds ? SHIVER.size * (1 - bow.shotAge / SHIVER.seconds) ** 2 * Math.sin(bow.shotAge * SHIVER.speed) : 0;
    nock.copy(NOCK);
    nock.z += PULL * this.draw;
    const middle = nock.clone();
    middle.z += shiver;
    for (const [i, { part, up }] of this.limbs.entries()) {
      part.rotation.x = up * BEND * this.draw;
      const tip = TIP.clone().setY(up * TIP.y).applyAxisAngle(new Vector3(1, 0, 0), part.rotation.x).add(part.position);
      layAlong(this.strings[i], tip, middle);
    }
    for (const { part, up } of this.gears) part.rotation.x = up * GEARS * this.draw;
    arrow.visible = bow.shotAge > NEXT_ARROW;
    arrow.position.copy(nock);
    for (const { material, color } of this.lights) material.color.copy(color).multiplyScalar(0.45 + 1.1 * this.draw);
  }
}

/** Stretches a box from point to point. */
function layAlong(box: Mesh, from: Vector3, to: Vector3): void {
  const way = to.clone().sub(from);
  box.scale.z = way.length();
  box.position.copy(from).lerp(to, 0.5);
  box.quaternion.setFromUnitVectors(AHEAD, way.normalize());
}
