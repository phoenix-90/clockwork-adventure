import { Vector3, type Object3D } from 'three';
import { HealthBar } from '../combat/HealthBar';
import { findPart, flashAfterHit, type ModelLibrary } from '../render/ModelLibrary';
import { scatterPieces } from '../render/Sparks';
import type { Drone } from './Drone';
import type { EnemyPicture } from './EnemiesView';

const ROTOR_SPEED = 28;
const BAR_HEIGHT = 0.85;

/** Draws a drone: spinning rotor, and an eye that grows while it aims. */
export class DroneView {
  readonly parts: Object3D[];
  private readonly model: Object3D;
  private readonly rotor: Object3D;
  private readonly eye: Object3D;
  private readonly bar: HealthBar;
  private wasAlive = true;

  constructor(
    private readonly drone: Drone,
    library: ModelLibrary,
  ) {
    const { model } = drone.tuning;
    this.model = library.create(model);
    this.rotor = findPart(this.model, 'rotor', model);
    this.eye = findPart(this.model, 'eye', model);
    this.bar = new HealthBar(drone.health, '#ff6a4d');
    this.parts = [this.model, this.bar.group];
  }

  update({ blend, seconds, cameraRotation, sparks, steam }: EnemyPicture): void {
    const { drone, model } = this;
    if (this.wasAlive && !drone.alive) {
      scatterPieces(sparks, drone.position, 40, 8);
      steam.burst(drone.position, '#6d625c', 15, 2);
    }
    this.wasAlive = drone.alive;
    model.visible = drone.alive;
    model.position.copy(drone.drawPosition(blend));
    model.quaternion.copy(drone.drawRotation(blend));

    this.rotor.rotation.y += ROTOR_SPEED * seconds;
    const flicker = drone.aiming > 0 ? Math.random() * 0.15 : 0;
    this.eye.scale.setScalar(1 + drone.aiming * 0.7 + flicker);
    flashAfterHit(model, drone.secondsSinceHit);

    this.bar.update(cameraRotation);
    this.bar.group.position.copy(model.position).add(new Vector3(0, BAR_HEIGHT, 0));
  }
}
