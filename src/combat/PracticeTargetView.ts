import { Box3, Group, MathUtils, type Object3D, type Quaternion } from 'three';
import { findRotors, flashAfterHit } from '../render/ModelLibrary';
import { scatterPieces, type Sparks } from '../render/Sparks';
import { HealthBar } from './HealthBar';
import type { PracticeTarget } from './PracticeTarget';

const WOBBLE_SECONDS = 0.5;
/** In radians. */
const LARGEST_WOBBLE = 0.15;
/** Wide models tilt less, so that their feet move up and down by no more than this. */
const WOBBLE_LIFT = 0.08;
const ROTOR_SPEED = 12;

export interface TargetPicture {
  /** Seconds since the last picture. 0 while nothing moves. */
  seconds: number;
  cameraRotation: Quaternion;
  /** Bits of light. */
  sparks: Sparks;
  /** Bits of metal. */
  pieces: Sparks;
}

/** Draws a practice target: model, reaction to hits, and a health bar once damaged. */
export class PracticeTargetView {
  readonly group = new Group();
  private readonly rotors: Object3D[];
  private readonly bar: HealthBar;
  private readonly wobble: number;
  private wasAlive = true;
  private wasReacting = false;

  constructor(
    private readonly target: PracticeTarget,
    private readonly model: Object3D,
  ) {
    const { placement, tuning, health } = target;
    const [, height] = tuning.size;
    const halfWidth = new Box3().setFromObject(model, true).max.x;
    this.wobble = Math.min(LARGEST_WOBBLE, WOBBLE_LIFT / halfWidth);
    // Models look towards -Z, which is away from the start.
    model.rotation.y = Math.PI + MathUtils.degToRad(placement.turn ?? 0);
    if (tuning.model && tuning.centered) model.position.y = height / 2;
    this.rotors = findRotors(model);
    this.bar = new HealthBar(health, '#7fe0ff');
    this.bar.group.position.y = height + 0.4;
    this.group.add(model, this.bar.group);
  }

  update({ seconds, cameraRotation, pieces }: TargetPicture): void {
    const { target, group } = this;
    if (this.wasAlive && target.health.empty) scatterPieces(pieces, target.hitBox.center, 36, 7);
    this.wasAlive = target.alive;
    group.visible = target.alive;
    if (!target.alive) return;

    group.position.copy(target.position);
    this.reactToHit();
    for (const rotor of this.rotors) rotor.rotateY(ROTOR_SPEED * seconds);
    this.bar.update(cameraRotation);
  }

  private reactToHit(): void {
    const { model, wobble } = this;
    const { secondsSinceHit } = this.target;
    const reacting = secondsSinceHit < WOBBLE_SECONDS;
    // Once more afterwards, so that it ends up straight and without a flash.
    if (reacting || this.wasReacting) {
      flashAfterHit(model, secondsSinceHit);
      const share = 1 - secondsSinceHit / WOBBLE_SECONDS;
      model.rotation.z = reacting ? Math.sin(secondsSinceHit * 30) * share * wobble : 0;
    }
    this.wasReacting = reacting;
  }
}
