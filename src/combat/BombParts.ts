import { MathUtils, Mesh, MeshBasicMaterial, Vector3, type Color, type Object3D } from 'three';
import { findPart } from '../render/ModelLibrary';
import { Sparks } from '../render/Sparks';
import type { Arsenal } from './Arsenal';
import type { BombLauncher } from './BombLauncher';

const QUARTER = Math.PI / 2;
const TURN_SPEED = 14;
/** How far the plunger goes down, in metres, and how long that takes, in seconds. */
const PUSH = { depth: 0.045, down: 0.06, up: 0.4 };
/** Where the left hand carries it, seen from the grip, in metres. */
const FOREGRIP = new Vector3(0, -0.05, -0.55);
const VENT = new Vector3(0, 0.1, -0.45);
const STEAM_COLOR = '#e6e0d4';
const PUFF = { size: 0.045, lifetime: 0.45, gravity: -0.8 };
const BLINK = 5;

/** Moves and lights the parts of a bomb launcher model, in first and third person. */
export class BombParts {
  readonly foregrip = FOREGRIP;
  private readonly launcher: BombLauncher;
  private readonly drum: Object3D;
  private readonly bombs: Object3D[];
  private readonly plunger: Object3D;
  private readonly plungerPlace: Vector3;
  private readonly lights: { material: MeshBasicMaterial; color: Color }[] = [];
  private readonly puffs = new Sparks(PUFF, 40);
  /** How many were shot. Each turns the drum to the next one. */
  private shots = 0;
  private turned = 0;
  private lastShotAge = Infinity;
  private time = 0;

  constructor(model: Object3D, { bombs }: Arsenal) {
    this.launcher = bombs;
    const part = (name: string) => findPart(model, name, bombs.tuning.model);
    this.drum = part('drum');
    this.bombs = ['bomb_1', 'bomb_2', 'bomb_3', 'bomb_4'].map(part);
    this.plunger = part('plunger');
    this.plungerPlace = this.plunger.position.clone();
    model.traverse((child) => {
      if (!(child instanceof Mesh && child.material instanceof MeshBasicMaterial)) return;
      this.lights.push({ material: child.material, color: child.material.color.clone() });
    });
    model.add(this.puffs.mesh);
  }

  /** From 0 to 1 and back while the plunger is pushed down. */
  get push(): number {
    const { signalAge } = this.launcher;
    return MathUtils.smoothstep(signalAge, 0, PUSH.down) * (1 - MathUtils.smoothstep(signalAge, PUSH.down, PUSH.up));
  }

  update(seconds: number): void {
    const { launcher, drum, bombs, plunger, puffs } = this;
    const { loaded, shotAge } = launcher;
    this.time += seconds;
    if (shotAge < this.lastShotAge) {
      this.shots++;
      puffs.burst(VENT, STEAM_COLOR, 12, 1);
    }
    this.lastShotAge = shotAge;
    this.turned = MathUtils.damp(this.turned, this.shots * QUARTER, TURN_SPEED, seconds);
    drum.rotation.z = this.turned;
    // The one on top goes first, and the drum brings the next one up.
    bombs.forEach((bomb, i) => {
      const place = (((i + this.shots) % bombs.length) + bombs.length) % bombs.length;
      bomb.visible = (bombs.length - place) % bombs.length < loaded;
    });
    plunger.position.copy(this.plungerPlace);
    plunger.position.y -= PUSH.depth * this.push;
    const out = launcher.bombs.length > 0;
    const blink = out ? 0.5 + 0.7 * Math.max(0, Math.sin(this.time * BLINK * 2)) : 0.55;
    for (const { material, color } of this.lights) material.color.copy(color).multiplyScalar(blink + 1.2 * this.push);
    puffs.update(seconds);
  }
}
