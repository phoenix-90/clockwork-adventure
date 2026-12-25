import { MathUtils, Mesh, MeshBasicMaterial, Vector3, type Object3D } from 'three';
import { HealthBar } from '../combat/HealthBar';
import { findPart, findRotors, flashAfterHit, type ModelLibrary } from '../render/ModelLibrary';
import { scatterPieces } from '../render/Sparks';
import type { Drone } from './Drone';
import type { EnemyPicture } from './EnemiesView';

const ROTOR_SPEED = 28;
const BAR_HEIGHT = 0.8;
/** Light of the furnace behind the grille: at rest, and right before a shot. */
const FURNACE_LIGHT = [0.3, 1.5] as const;
/** The muzzles grow by this much while it aims. */
const MUZZLE_GROWTH = 0.8;
/** A shot pushes the gun back this far, in metres, for this long. */
const RECOIL = 0.14;
const RECOIL_SECONDS = 0.25;
/** Length of the flame: standing still, and what each m/s adds. */
const FLAME_LENGTH = 0.7;
const FLAME_PER_SPEED = 0.09;

interface Gun {
  part: Object3D;
  muzzle: Object3D;
  place: number;
  side: number;
}

/** Draws a drone: fans, guns that point at you, and a fire that lights up while it aims. */
export class DroneView {
  readonly parts: Object3D[];
  private readonly model: Object3D;
  private readonly rotors: Object3D[];
  private readonly guns: Gun[];
  private readonly flame: Object3D;
  private readonly furnace: MeshBasicMaterial[] = [];
  private readonly bar: HealthBar;
  private wasAlive = true;
  private seconds = Math.random() * 10;

  constructor(
    private readonly drone: Drone,
    library: ModelLibrary,
  ) {
    const { model } = drone.tuning;
    this.model = library.create(model);
    this.rotors = findRotors(this.model);
    this.guns = (['right', 'left'] as const).map((name) => {
      const part = findPart(this.model, `gun_${name}`, model);
      const muzzle = findPart(part, `muzzle_${name}`, model);
      return { part, muzzle, place: part.position.z, side: name === 'right' ? 1 : -1 };
    });
    this.flame = findPart(this.model, 'flame', model);
    findPart(this.model, 'furnace', model).traverse((part) => {
      if (part instanceof Mesh && part.material instanceof MeshBasicMaterial) this.furnace.push(part.material);
    });
    this.bar = new HealthBar(drone.health, '#ff6a4d');
    this.parts = [this.model, this.bar.group];
  }

  update({ blend, seconds, cameraRotation, sparks, steam }: EnemyPicture): void {
    const { drone, model } = this;
    if (this.wasAlive && !drone.alive) {
      scatterPieces(sparks, drone.position, 40, 8);
      sparks.burst(drone.position, '#ff8a2c', 20, 6);
      steam.burst(drone.position, '#6d625c', 15, 2);
    }
    this.wasAlive = drone.alive;
    model.visible = drone.alive;
    model.position.copy(drone.drawPosition(blend));
    model.quaternion.copy(drone.drawRotation(blend));

    this.seconds += seconds;
    // They turn in opposite directions, or the drone would spin.
    this.rotors.forEach((rotor, i) => (rotor.rotation.y += ROTOR_SPEED * seconds * (i % 2 ? -1 : 1)));
    this.burn();
    for (const gun of this.guns) this.poseGun(gun);
    flashAfterHit(model, drone.secondsSinceHit);

    this.bar.update(cameraRotation);
    this.bar.group.position.copy(model.position).add(new Vector3(0, BAR_HEIGHT, 0));
  }

  private burn(): void {
    const { drone, flame, seconds } = this;
    const flicker = 0.12 * Math.sin(seconds * 31) + 0.08 * Math.sin(seconds * 53);
    flame.scale.z = FLAME_LENGTH + FLAME_PER_SPEED * drone.speed + flicker;
    flame.scale.y = 1 - flicker * 0.3;
    const light = MathUtils.lerp(...FURNACE_LIGHT, drone.aiming) * (1 + flicker);
    for (const material of this.furnace) material.color.setScalar(light);
  }

  private poseGun({ part, muzzle, place, side }: Gun): void {
    const { aiming, gunPitch, lastShot } = this.drone;
    const recoil = lastShot.side === side ? Math.max(0, 1 - lastShot.age / RECOIL_SECONDS) ** 2 : 0;
    part.rotation.x = gunPitch;
    part.position.z = place + RECOIL * recoil;
    // Only the gun whose turn it is lights up.
    const next = lastShot.side !== side;
    muzzle.scale.setScalar(1 + (next ? MUZZLE_GROWTH * aiming : 0));
  }
}
