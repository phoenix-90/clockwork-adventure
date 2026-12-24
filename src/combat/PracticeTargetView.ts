import { Group, MathUtils, type Object3D, type Quaternion } from 'three';
import { flashAfterHit, type ModelLibrary } from '../render/ModelLibrary';
import { scatterPieces, type Sparks } from '../render/Sparks';
import { HealthBar } from './HealthBar';
import type { PracticeTarget } from './PracticeTarget';

const WOBBLE_SECONDS = 0.5;
const ROTOR_SPEED = 12;

/** Draws a practice target: model, reaction to hits, and a health bar once damaged. */
export class PracticeTargetView {
  readonly group = new Group();
  private readonly model: Object3D;
  private readonly rotor: Object3D | undefined;
  private readonly bar: HealthBar;
  private wasAlive = true;

  constructor(
    private readonly target: PracticeTarget,
    library: ModelLibrary,
  ) {
    this.model = library.create(target.tuning.model);
    // Models look towards -Z, which is away from the start.
    this.model.rotation.y = Math.PI + MathUtils.degToRad(target.placement.turn ?? 0);
    this.rotor = this.model.getObjectByName('rotor');
    this.bar = new HealthBar(target.health, '#7fe0ff');
    this.bar.group.position.y = target.tuning.size[1] + 0.4;
    this.group.add(this.model, this.bar.group);
  }

  update(seconds: number, cameraRotation: Quaternion, sparks: Sparks): void {
    const { target, model } = this;
    if (this.wasAlive && !target.alive) scatterPieces(sparks, target.hitBox.center, 36, 7);
    this.wasAlive = target.alive;
    this.group.visible = target.alive;
    this.group.position.copy(target.position);

    flashAfterHit(model, target.secondsSinceHit);
    const wobble = Math.max(0, 1 - target.secondsSinceHit / WOBBLE_SECONDS);
    model.rotation.z = Math.sin(target.secondsSinceHit * 30) * wobble * 0.15 || 0;
    this.rotor?.rotateY(ROTOR_SPEED * seconds);
    this.bar.update(cameraRotation);
  }
}
