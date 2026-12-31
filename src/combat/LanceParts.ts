import { MathUtils, Mesh, MeshBasicMaterial, Vector3, type Color, type Object3D } from 'three';
import { findPart } from '../render/ModelLibrary';
import { Sparks } from '../render/Sparks';
import type { Arsenal } from './Arsenal';
import type { DrillLance } from './DrillLance';

/** Radians per second: at first, and at full power. */
const SPIN = { slow: 22, fast: 48, start: 9 };
const NEEDLE = { least: 1.2, most: -1.2, speed: 8 };
/** The pistons go to and fro this far, in metres, and so often for each turn. */
const PISTON = { way: 0.045, perTurn: 1 };
const FOREGRIP = new Vector3(0, -0.063, -0.3);
const TIP = new Vector3(0, 0.081, -1.22);
const VENT = new Vector3(0, 0.12, 0.1);
const STEAM_COLOR = '#e6e0d4';

/** Turns the drill and lights the parts of a lance model, in first and third person. */
export class LanceParts {
  readonly foregrip = FOREGRIP;
  /** From 0 (at rest) to 1 while the drill turns, and while it bites. */
  turning = 0;
  biting = 0;
  private readonly lance: DrillLance;
  private readonly drill: Object3D;
  private readonly needle: Object3D;
  private readonly pistons: { part: Object3D; z: number; phase: number }[];
  private lights: { material: MeshBasicMaterial; color: Color }[] = [];
  private readonly heat: { material: MeshBasicMaterial; color: Color }[] = [];
  private readonly sparks = new Sparks({ size: 0.028, lifetime: 0.35, gravity: 6 }, 90);
  private readonly steam = new Sparks({ size: 0.045, lifetime: 0.5, gravity: -0.8 }, 60);
  private puffs = 0;

  constructor(
    model: Object3D,
    private readonly arsenal: Arsenal,
  ) {
    this.lance = arsenal.lance;
    const part = (name: string) => findPart(model, name, arsenal.lance.tuning.model);
    this.drill = part('drill');
    this.needle = part('needle');
    this.pistons = ['piston_left', 'piston_right'].map((name, i) => ({ part: part(name), z: part(name).position.z, phase: i * Math.PI }));
    const collect = (object: Object3D, list: typeof this.lights) => {
      object.traverse((child) => {
        if (!(child instanceof Mesh && child.material instanceof MeshBasicMaterial)) return;
        list.push({ material: child.material, color: child.material.color.clone() });
      });
    };
    collect(this.drill, this.heat);
    collect(model, this.lights);
    this.lights = this.lights.filter(({ material }) => !this.heat.some((hot) => hot.material === material));
    model.add(this.sparks.mesh, this.steam.mesh);
  }

  /** From 1 (a rush just began) to 0. */
  get rushing(): number {
    return Math.max(0, 1 - this.lance.rushAge / 0.45);
  }

  update(seconds: number): void {
    const { lance, drill, needle, sparks, steam } = this;
    const held = this.arsenal.currentId === 'lance';
    this.turning = MathUtils.damp(this.turning, Number(lance.drilling), SPIN.start, seconds);
    this.biting = MathUtils.damp(this.biting, Number(lance.biting), 16, seconds);
    const speed = MathUtils.lerp(SPIN.slow, SPIN.fast, lance.climbed) * this.turning;
    drill.rotation.z -= speed * seconds;
    for (const { part, z, phase } of this.pistons) part.position.z = z + PISTON.way * Math.sin(drill.rotation.z * PISTON.perTurn + phase) * Math.min(1, this.turning * 2);
    needle.rotation.z = MathUtils.damp(needle.rotation.z, MathUtils.lerp(NEEDLE.least, NEEDLE.most, lance.climbed), NEEDLE.speed, seconds);
    for (const { material, color } of this.heat) material.color.copy(color).multiplyScalar(0.12 + 1.5 * lance.climbed);
    for (const { material, color } of this.lights) material.color.copy(color).multiplyScalar(0.55 + 0.6 * this.turning);
    if (held) {
      this.puffs += seconds * (2 + 22 * this.turning + 60 * this.rushing);
      for (; this.puffs >= 1; this.puffs--) {
        steam.burst(VENT, STEAM_COLOR, 1, 0.3, new Vector3(0, 0.5, 0.5));
        if (lance.biting) sparks.burst(TIP, '#ffcf7a', 3, 2.2, new Vector3(0, 0.6, 1));
      }
    }
    sparks.update(seconds);
    steam.update(seconds);
  }
}
