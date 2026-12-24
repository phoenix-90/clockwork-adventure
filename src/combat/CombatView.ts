import type { Quaternion, Scene, Vector3 } from 'three';
import type { ModelLibrary } from '../render/ModelLibrary';
import { Sparks } from '../render/Sparks';
import { BoltsView } from './BoltsView';
import type { Combat } from './Combat';
import { PracticeTargetView } from './PracticeTargetView';

/** Draws the fight: targets, laser bolts and sparks. */
export class CombatView {
  private readonly bolts = new BoltsView();
  private readonly sparks = new Sparks();
  private readonly targets: PracticeTargetView[];

  constructor(
    private readonly combat: Combat,
    library: ModelLibrary,
    scene: Scene,
  ) {
    this.targets = combat.targets.map((target) => new PracticeTargetView(target, library));
    scene.add(this.bolts.group, this.sparks.mesh, ...this.targets.map(({ group }) => group));
  }

  /** Returns true if something was hurt since the last picture. */
  update(blend: number, seconds: number, cameraRotation: Quaternion, muzzle: () => Vector3): boolean {
    this.bolts.update(this.combat.bolts, blend, muzzle);
    const impacts = this.combat.battlefield.takeImpacts();
    for (const { point, color } of impacts) this.sparks.burst(point, color, 10, 5);
    for (const target of this.targets) target.update(seconds, cameraRotation, this.sparks);
    this.sparks.update(seconds);
    return impacts.some(({ hurt }) => hurt);
  }
}
