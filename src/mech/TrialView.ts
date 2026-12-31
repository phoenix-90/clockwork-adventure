import { CylinderGeometry, Group, MathUtils, Mesh } from 'three';
import { makeGlow } from '../render/glow';
import type { MaterialLibrary } from '../world/MaterialLibrary';
import { toVector } from '../world/roomData';
import { cylinderShape } from '../world/shapes';
import type { Trial } from './Trial';

const HEIGHT = 0.7;
/** The plate goes down this far while the trial goes on. */
const PRESSED = 0.55;
const SIDES = 40;

/** The big plate in the middle of the colosseum that starts the trial. */
export class TrialView {
  readonly group = new Group();
  private readonly ready: Mesh;
  private readonly running: Mesh;
  private down = 0;

  constructor(
    private readonly trial: Trial,
    materials: MaterialLibrary,
  ) {
    const { radius } = trial.data.plate;
    const plate = new Mesh(cylinderShape(radius, HEIGHT, 'high').translate(0, HEIGHT / 2, 0), materials.get('brass'));
    const middle = new Mesh(cylinderShape(radius * 0.68, 0.1, 'high').translate(0, HEIGHT + 0.05, 0), materials.get('dark bronze'));
    const ring = (material: string) => {
      const mesh = new Mesh(new CylinderGeometry(radius * 0.8, radius * 0.8, 0.08, SIDES).translate(0, HEIGHT, 0), materials.get(material));
      return makeGlow(mesh);
    };
    this.ready = ring('lantern');
    this.running = ring('turbine light');
    for (const mesh of [plate, middle]) mesh.receiveShadow = true;
    this.group.add(plate, middle, this.ready, this.running);
  }

  update(seconds: number): void {
    const { trial } = this;
    this.down = MathUtils.damp(this.down, trial.running ? PRESSED : 0, 9, seconds);
    this.group.position.copy(toVector(trial.data.plate.at));
    this.group.position.y -= this.down;
    this.ready.visible = !trial.running;
    this.running.visible = trial.running;
  }
}
