import { MathUtils, Mesh, MeshBasicMaterial, Vector3, type Color, type Object3D } from 'three';
import { findPart } from '../render/ModelLibrary';
import { Sparks } from '../render/Sparks';
import type { Arsenal } from './Arsenal';
import type { FurnaceThrower } from './FurnaceThrower';

/** The needle of the gauge points this far to each side, in radians: a full tank, and an empty one. */
const NEEDLE = { full: -1.2, empty: 1.2, speed: 8 };
/** Where the left hand carries it, seen from the grip, in metres. */
const FOREGRIP = new Vector3(0, -0.03, -0.5);
const CHIMNEY = new Vector3(0, 0.35, -0.25);
const SMOKE = { size: 0.035, lifetime: 0.8, gravity: -0.5 };
const SMOKE_COLORS = ['#a8a097', '#6f6962'];
/** Puffs of the chimney in a second: at rest, and while fire comes out. */
const PUFFS = { rest: 3, flaming: 26 };
/** How bright it glows: with an empty tank, with a full one, and while fire comes out. */
const LIGHT = { empty: 0.25, full: 0.7, flaming: 1.35 };
const JOLT_SECONDS = 0.35;

/** Moves and lights the parts of a furnace thrower model, in first and third person. */
export class ThrowerParts {
  readonly foregrip = FOREGRIP;
  /** From 0 (at rest) to 1 while fire comes out. */
  roar = 0;
  private readonly thrower: FurnaceThrower;
  private readonly needle: Object3D;
  private readonly lights: { material: MeshBasicMaterial; color: Color }[] = [];
  private readonly smoke = new Sparks(SMOKE, 60);
  private puffs = 0;

  constructor(
    model: Object3D,
    private readonly arsenal: Arsenal,
  ) {
    this.thrower = arsenal.thrower;
    this.needle = findPart(model, 'needle', this.thrower.tuning.model);
    model.traverse((child) => {
      if (!(child instanceof Mesh && child.material instanceof MeshBasicMaterial)) return;
      this.lights.push({ material: child.material, color: child.material.color.clone() });
    });
    model.add(this.smoke.mesh);
  }

  /** From 1 (steam just shot out) to 0. */
  get jolt(): number {
    return Math.max(0, 1 - this.thrower.steamAge / JOLT_SECONDS) ** 2;
  }

  update(seconds: number): void {
    const { thrower, needle, smoke } = this;
    const { fuel, flaming } = thrower;
    this.roar = MathUtils.damp(this.roar, Number(flaming), 14, seconds);
    const shiver = 0.12 * this.roar * (Math.random() - 0.5);
    needle.rotation.z = MathUtils.damp(needle.rotation.z, MathUtils.lerp(NEEDLE.empty, NEEDLE.full, fuel), NEEDLE.speed, seconds) + shiver;
    const light = MathUtils.lerp(MathUtils.lerp(LIGHT.empty, LIGHT.full, fuel), LIGHT.flaming, this.roar) * (0.9 + 0.2 * Math.random());
    for (const { material, color } of this.lights) material.color.copy(color).multiplyScalar(light);
    if (this.arsenal.currentId === 'thrower') {
      this.puffs += MathUtils.lerp(PUFFS.rest, PUFFS.flaming, this.roar) * seconds;
      for (; this.puffs >= 1; this.puffs--) smoke.burst(CHIMNEY, SMOKE_COLORS[Math.random() < 0.5 ? 0 : 1], 1, 0.05, new Vector3(0, 0.12, 0.05));
    }
    smoke.update(seconds);
  }
}
