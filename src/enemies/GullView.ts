import { MathUtils, Mesh, MeshBasicMaterial, Vector3, type Object3D } from 'three';
import { HealthBar } from '../combat/HealthBar';
import { findPart, flashAfterHit, type ModelLibrary } from '../render/ModelLibrary';
import { scatterPieces } from '../render/Sparks';
import type { EnemyPicture } from './EnemiesView';
import { BEAK, type Gull } from './Gull';

const BAR_HEIGHT = 0.75;
const KEY_SPEED = 2.5;
/** Beats in radians per second: gliding, and while it is stuck or hovers. */
const FLAP_SPEED = [7, 17] as const;
const FLAP = 0.42;
/** How far the wings are swept back in a dive, in radians. */
const FOLD = 1.15;
const TIP_FOLD = 0.5;
const EYE_LIGHT = [0.5, 2] as const;
/** It shakes while it tries to pull its beak out. */
const SHAKE = 0.09;
const SPLINTER = '#8a6238';

/** Draws a gull: wings that beat and fold, a key that turns, and eyes that light up before a dive. */
export class GullView {
  readonly parts: Object3D[];
  private readonly model: Object3D;
  private readonly body: Object3D;
  private readonly wings: { inner: Object3D; tip: Object3D; side: number }[];
  private readonly key: Object3D;
  private readonly eyes: MeshBasicMaterial[] = [];
  private readonly bar: HealthBar;
  private wasAlive = true;
  private wasStuck = false;
  private beat = Math.random() * 10;
  private seconds = 0;
  /** From 0 (spread) to 1 (folded). */
  private fold = 0;

  constructor(
    private readonly gull: Gull,
    library: ModelLibrary,
  ) {
    const { model } = gull.tuning;
    this.model = library.create(model);
    this.body = findPart(this.model, 'body', model);
    this.wings = (['right', 'left'] as const).map((name) => ({
      inner: findPart(this.model, `${name}_wing`, model),
      tip: findPart(this.model, `${name}_tip`, model),
      side: name === 'right' ? 1 : -1,
    }));
    this.key = findPart(this.model, 'rotor_key', model);
    findPart(this.model, 'eyes', model).traverse((part) => {
      if (part instanceof Mesh && part.material instanceof MeshBasicMaterial) this.eyes.push(part.material);
    });
    this.bar = new HealthBar(gull.health, '#ff6a4d');
    this.parts = [this.model, this.bar.group];
  }

  update({ blend, seconds, cameraRotation, sparks, steam }: EnemyPicture): void {
    const { gull, model } = this;
    const { mood, winding } = gull;
    if (this.wasAlive && !gull.alive) {
      scatterPieces(sparks, gull.position, 40, 8);
      steam.burst(gull.position, '#e6dcc4', 18, 3);
    }
    this.wasAlive = gull.alive;
    model.visible = gull.alive;
    model.position.copy(gull.drawPosition(blend));
    model.quaternion.copy(gull.drawRotation(blend));

    this.seconds += seconds;
    const stuck = mood === 'stuck';
    if (stuck && !this.wasStuck) {
      const tip = new Vector3(0, 0, -BEAK).applyQuaternion(gull.rotation).add(gull.position);
      sparks.burst(tip, SPLINTER, 18, 4, new Vector3(0, 2.5, 0));
    }
    this.wasStuck = stuck;
    this.body.rotation.z = stuck ? Math.sin(this.seconds * 38) * SHAKE : 0;
    this.body.rotation.y = stuck ? Math.sin(this.seconds * 29) * SHAKE : 0;

    this.poseWings(seconds);
    this.key.rotation.y += KEY_SPEED * (1 + winding * 5) * seconds;
    const light = mood === 'diving' ? EYE_LIGHT[1] : MathUtils.lerp(...EYE_LIGHT, winding);
    for (const eye of this.eyes) eye.color.setScalar(light);
    flashAfterHit(model, gull.secondsSinceHit);

    this.bar.update(cameraRotation);
    this.bar.group.position.copy(model.position).add(new Vector3(0, BAR_HEIGHT, 0));
  }

  private poseWings(seconds: number): void {
    const { mood, winding } = this.gull;
    const folded = mood === 'diving' ? 1 : mood === 'screeching' ? 0.55 * winding : 0;
    this.fold = MathUtils.damp(this.fold, folded, 14, seconds);
    const busy = mood === 'stuck' || mood === 'screeching' ? 1 : 0;
    this.beat += MathUtils.lerp(...FLAP_SPEED, busy) * seconds;
    const flap = FLAP * (1 - this.fold);
    for (const { inner, tip, side } of this.wings) {
      inner.rotation.set(0, -side * FOLD * this.fold, side * (Math.sin(this.beat) * flap + 0.08));
      // The outer half follows a little later.
      tip.rotation.set(0, -side * TIP_FOLD * this.fold, side * (Math.sin(this.beat - 0.9) * flap * 0.9 - 0.12));
    }
  }
}
