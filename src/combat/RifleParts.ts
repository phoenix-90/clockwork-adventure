import { Color, IcosahedronGeometry, MathUtils, Mesh, MeshBasicMaterial, Vector3, type Object3D } from 'three';
import { makeGlow } from '../render/glow';
import { findPart } from '../render/ModelLibrary';
import { Sparks } from '../render/Sparks';
import type { SteamRifle } from './SteamRifle';

const EMPTY_COLOR = new Color('#2a2f38');
const ORB_SIZE = 0.13;
/** The lamps fill up one after another. Each needs one stroke of the lever. */
const LAMPS = 4;
/** How far the lever opens, in radians. */
const LEVER_ANGLE = 0.95;
/** The needle of the gauge points this far to each side, in radians. */
const NEEDLE_ANGLE = 2;
/** How quickly things follow. Higher is quicker. */
const RAISE_SPEED = 11;
const LEVER_SPEED = 32;
const NEEDLE_SPEED = 14;
const SNAP_SECONDS = 0.25;
/** Where steam escapes while reloading, in metres from the grip. */
const VENT = new Vector3(-0.07, 0.15, -0.01);
const STEAM_COLOR = '#e6e0d4';
const PUFF = { size: 0.035, lifetime: 0.45, gravity: -0.5 };

/** Moves and lights the parts of a rifle model, in first and third person. */
export class RifleParts {
  /** From 0 (held normally) to 1 (held up for reloading). */
  raised = 0;
  /** From 0 (lever closed) to 1 (open). */
  stroke = 0;

  private readonly lamps: MeshBasicMaterial[][];
  private readonly muzzle: MeshBasicMaterial[];
  private readonly lever: Object3D;
  private readonly needle: Object3D;
  private readonly puffs = new Sparks(PUFF, 60);
  private readonly orb = new Mesh(
    new IcosahedronGeometry(1, 0),
    new MeshBasicMaterial({ fog: false }),
  );
  private wasReloading = false;
  private strokesDone = 0;
  private secondsSinceReload = Infinity;

  constructor(
    model: Object3D,
    private readonly rifle: SteamRifle,
  ) {
    const part = (name: string) => findPart(model, name, rifle.tuning.model);
    this.lever = part('lever');
    this.needle = part('needle');
    this.lamps = Array.from({ length: LAMPS }, (_, i) => findLights(part(`lamp_${i + 1}`)));
    const inLamps = new Set(this.lamps.flat());
    this.muzzle = findLights(model).filter((light) => !inLamps.has(light));
    this.orb.position.set(...rifle.tuning.muzzle);
    model.add(makeGlow(this.orb), this.puffs.mesh);
  }

  /** From 1 (just finished reloading) to 0. */
  get snap(): number {
    return Math.max(0, 1 - this.secondsSinceReload / SNAP_SECONDS);
  }

  update(seconds: number): void {
    this.moveParts(seconds);
    this.light(seconds);
  }

  private moveParts(seconds: number): void {
    const { reloading, charge } = this.rifle;
    const strokes = charge * LAMPS;
    const open = reloading ? Math.sin((strokes % 1) * Math.PI) ** 2 : 0;
    this.raised = MathUtils.damp(this.raised, Number(reloading), RAISE_SPEED, seconds);
    this.stroke = MathUtils.damp(this.stroke, open, LEVER_SPEED, seconds);
    this.lever.rotation.x = LEVER_ANGLE * this.stroke;
    const needle = MathUtils.lerp(NEEDLE_ANGLE, -NEEDLE_ANGLE, charge);
    this.needle.rotation.x = MathUtils.damp(this.needle.rotation.x, needle, NEEDLE_SPEED, seconds);

    this.secondsSinceReload += seconds;
    if (this.wasReloading && Math.floor(strokes) > this.strokesDone) {
      this.puffs.burst(VENT, STEAM_COLOR, charge >= 1 ? 22 : 7, charge >= 1 ? 0.9 : 0.5);
      if (charge >= 1) this.secondsSinceReload = 0;
    }
    this.strokesDone = Math.floor(strokes);
    this.wasReloading = reloading;
    this.puffs.update(seconds);
  }

  private light(seconds: number): void {
    const { rifle, orb } = this;
    this.lamps.forEach((lights, i) => {
      const filled = MathUtils.clamp(rifle.charge * LAMPS - i, 0, 1);
      for (const light of lights) light.color.set(rifle.color).lerp(EMPTY_COLOR, 1 - filled);
    });
    const muzzle = rifle.power === null ? rifle.charge : 1;
    for (const light of this.muzzle) light.color.set(rifle.color).lerp(EMPTY_COLOR, 1 - muzzle);

    orb.visible = rifle.poweringUp;
    orb.material.color.set(rifle.color);
    orb.scale.setScalar(ORB_SIZE * (0.25 + 0.75 * rifle.strength) * (0.9 + Math.random() * 0.2));
    orb.rotation.z += seconds * (4 + 14 * rifle.strength);
  }
}

/** The materials of everything that glows. Without a texture, they can take on any colour. */
function findLights(part: Object3D): MeshBasicMaterial[] {
  const lights: MeshBasicMaterial[] = [];
  part.traverse((child) => {
    if (!(child instanceof Mesh && child.material instanceof MeshBasicMaterial)) return;
    child.material.map = null;
    lights.push(child.material);
  });
  return lights;
}
