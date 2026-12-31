import { MathUtils, Mesh, MeshBasicMaterial, Vector3, type Color, type Object3D } from 'three';
import { Lightning } from '../render/Lightning';
import { findPart } from '../render/ModelLibrary';
import type { Arsenal } from './Arsenal';
import type { MagnetCannon } from './MagnetCannon';

/** Radians per second: at rest, and while it holds somebody. */
const SPIN = { rest: 1.5, busy: 26 };
const FOREGRIP = new Vector3(0, -0.06, -0.3);
/** The poles, in metres from the grip. */
const POLES = [-1, 1].map((side) => new Vector3(side * 0.169, 0.081, -0.89));
const ARC = { pieces: 6, jag: 0.035, thickness: 0.007 };
const HEAP_SECONDS = 0.7;
const SHOT_SECONDS = 0.3;

/** Turns the wheel and lights the coil of a magnet cannon, in first and third person. */
export class MagnetParts {
  readonly foregrip = FOREGRIP;
  /** From 0 to 1 while it holds or pulls somebody. */
  power = 0;
  private readonly magnet: MagnetCannon;
  private readonly spinner: Object3D;
  private readonly lights: { material: MeshBasicMaterial; color: Color }[] = [];
  private readonly arcs: Lightning;
  private time = 0;

  constructor(model: Object3D, { magnet }: Arsenal) {
    this.magnet = magnet;
    this.spinner = findPart(model, 'spinner', magnet.tuning.model);
    model.traverse((child) => {
      if (!(child instanceof Mesh && child.material instanceof MeshBasicMaterial)) return;
      this.lights.push({ material: child.material, color: child.material.color.clone() });
    });
    this.arcs = new Lightning(magnet.tuning.color, 20);
    model.add(this.arcs.mesh);
  }

  /** From 1 (it just shot or threw) to 0. */
  get jolt(): number {
    return Math.max(0, 1 - this.magnet.shotAge / SHOT_SECONDS) ** 2;
  }

  update(seconds: number): void {
    const { magnet, arcs, spinner } = this;
    this.time += seconds;
    const busy = magnet.held !== null || magnet.heapAge < HEAP_SECONDS;
    this.power = MathUtils.damp(this.power, Number(busy), 12, seconds);
    spinner.rotation.x -= MathUtils.lerp(SPIN.rest, SPIN.busy, Math.max(this.power, this.jolt)) * seconds;
    const light = 0.3 + 1.1 * Math.max(this.power, this.jolt);
    for (const { material, color } of this.lights) material.color.copy(color).multiplyScalar(light);
    arcs.begin(this.time);
    if (this.power > 0.2 || this.jolt > 0.3) arcs.add(POLES[0], POLES[1], ARC);
    arcs.end();
  }
}
