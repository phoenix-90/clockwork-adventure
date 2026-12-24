import {
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Vector3,
  type Object3D,
  type Quaternion,
} from 'three';
import { setFlash, type ModelLibrary } from '../render/ModelLibrary';
import type { Sparks } from '../render/Sparks';
import type { PracticeTarget } from './PracticeTarget';

const FLASH_SECONDS = 0.15;
const FLASH_BRIGHTNESS = 0.45;
const WOBBLE_SECONDS = 0.5;
const ROTOR_SPEED = 12;
const BAR_WIDTH = 1;

/** Draws a practice target: model, reaction to hits, and a health bar once damaged. */
export class PracticeTargetView {
  readonly group = new Group();
  private readonly model: Object3D;
  private readonly rotor: Object3D | undefined;
  private readonly bar = new Group();
  private readonly barFill = barPart('#7fe0ff', 0.1, 0.01);
  private wasAlive = true;

  constructor(
    private readonly target: PracticeTarget,
    library: ModelLibrary,
  ) {
    this.model = library.create(target.tuning.model);
    // Models look towards -Z, which is away from the start.
    this.model.rotation.y = Math.PI + MathUtils.degToRad(target.placement.turn ?? 0);
    this.rotor = this.model.getObjectByName('rotor');
    this.bar.add(barPart('#1a110c', 0.16, 0), this.barFill);
    this.bar.position.y = target.tuning.size[1] + 0.4;
    this.group.add(this.model, this.bar);
  }

  update(seconds: number, cameraRotation: Quaternion, sparks: Sparks): void {
    const { target, model } = this;
    if (this.wasAlive && !target.alive) this.breakApart(sparks);
    this.wasAlive = target.alive;
    this.group.visible = target.alive;
    this.group.position.copy(target.position);

    setFlash(model, FLASH_BRIGHTNESS * Math.max(0, 1 - target.secondsSinceHit / FLASH_SECONDS));
    const wobble = Math.max(0, 1 - target.secondsSinceHit / WOBBLE_SECONDS);
    model.rotation.z = Math.sin(target.secondsSinceHit * 30) * wobble * 0.15 || 0;
    this.rotor?.rotateY(ROTOR_SPEED * seconds);

    const { share } = target.health;
    this.bar.visible = share < 1;
    this.bar.quaternion.copy(cameraRotation);
    this.barFill.scale.x = share;
    this.barFill.position.x = (-BAR_WIDTH * (1 - share)) / 2;
  }

  private breakApart(sparks: Sparks): void {
    const middle = this.target.hitBox.center;
    for (const color of ['#cc9a45', '#b86642', '#e2d6be']) {
      const offset = new Vector3().randomDirection().multiplyScalar(0.3);
      sparks.burst(offset.add(middle), color, 12, 7);
    }
  }
}

function barPart(color: string, height: number, forward: number): Mesh {
  const width = height > 0.12 ? BAR_WIDTH + 0.06 : BAR_WIDTH;
  const part = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ color, fog: false }));
  part.position.z = forward;
  return part;
}
