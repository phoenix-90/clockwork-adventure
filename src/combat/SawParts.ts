import { MathUtils, Mesh, MeshBasicMaterial, Vector3, type Color, type Object3D } from 'three';
import { findPart } from '../render/ModelLibrary';
import { Sparks } from '../render/Sparks';
import type { Arsenal } from './Arsenal';
import type { SawLauncher } from './SawLauncher';

/** The next saw slides from the pin to the arms in this time, in seconds. */
const SLIDE_SECONDS = 0.22;
/** How fast the saw and the wheels turn, in radians per second: at rest, and right after a shot. */
const IDLE_SPIN = 3;
const SHOT_SPIN = 60;
const SPIN_FADE = 5;
/** Where the left hand carries it, seen from the grip, in metres. */
const FOREGRIP = new Vector3(0, -0.04, -0.49);
const VENT = new Vector3(0, 0.1, -0.5);
const STEAM_COLOR = '#e6e0d4';
const PUFF = { size: 0.045, lifetime: 0.45, gravity: -0.8 };
/** How far it jolts when a saw comes back. */
const CATCH_SECONDS = 0.16;

/** Moves and lights the parts of a saw launcher model, in first and third person. */
export class SawParts {
  readonly foregrip = FOREGRIP;
  private readonly launcher: SawLauncher;
  /** The one between the arms, and the ones on the pin from the top down. */
  private readonly front: Object3D;
  private readonly frontPlace: Vector3;
  private readonly pinPlace: Vector3;
  private readonly spares: Object3D[];
  private readonly wheels: Object3D[];
  private readonly lights: { material: MeshBasicMaterial; color: Color }[] = [];
  private readonly puffs = new Sparks(PUFF, 40);
  private spin = 0;
  private lastShotAge = Infinity;

  constructor(model: Object3D, { saws }: Arsenal) {
    this.launcher = saws;
    const part = (name: string) => findPart(model, name, saws.tuning.model);
    this.front = part('saw_1');
    this.spares = ['saw_2', 'saw_3', 'saw_4'].map(part);
    this.wheels = ['wheel_left', 'wheel_right'].map(part);
    this.frontPlace = this.front.position.clone();
    this.pinPlace = this.spares[0].position.clone();
    model.traverse((child) => {
      if (!(child instanceof Mesh && child.material instanceof MeshBasicMaterial)) return;
      this.lights.push({ material: child.material, color: child.material.color.clone() });
    });
    model.add(this.puffs.mesh);
  }

  /** From 1 (a saw just came back) to 0. */
  get jolt(): number {
    return Math.max(0, 1 - this.launcher.catchAge / CATCH_SECONDS);
  }

  update(seconds: number): void {
    const { launcher, front, spares, wheels, puffs } = this;
    const { loaded, shotAge } = launcher;
    if (shotAge < this.lastShotAge) {
      this.spin = SHOT_SPIN;
      puffs.burst(VENT, STEAM_COLOR, 10, 0.9);
    }
    this.lastShotAge = shotAge;
    this.spin = MathUtils.damp(this.spin, IDLE_SPIN, SPIN_FADE, seconds);

    front.visible = loaded > 0;
    front.position.lerpVectors(this.pinPlace, this.frontPlace, MathUtils.smoothstep(shotAge / SLIDE_SECONDS, 0, 1));
    front.rotation.y += this.spin * seconds;
    // The top one goes first. More than four do not fit on the pin.
    spares.forEach((spare, i) => (spare.visible = loaded - 1 >= spares.length - i));
    wheels[0].rotation.y -= 2 * this.spin * seconds;
    wheels[1].rotation.y += 2 * this.spin * seconds;

    const heat = Math.min(1, this.spin / SHOT_SPIN);
    for (const { material, color } of this.lights) material.color.copy(color).multiplyScalar(0.65 + 0.9 * heat);
    puffs.update(seconds);
  }
}
