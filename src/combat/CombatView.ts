import type { Quaternion, Scene, Vector3 } from 'three';
import { FireDummyView } from '../enemies/FireDummyView';
import { makeGlow } from '../render/glow';
import type { ModelLibrary } from '../render/ModelLibrary';
import { Sparks } from '../render/Sparks';
import { BoltsView } from './BoltsView';
import type { Combat } from './Combat';
import type { CombatEvent, ImpactEvent } from './events';
import { ImpactStar } from './ImpactStar';
import type { PracticeTarget } from './PracticeTarget';
import { PracticeTargetView } from './PracticeTargetView';
import { atStrength } from './SteamRifle';

export interface CombatPicture {
  events: readonly CombatEvent[];
  blend: number;
  /** Seconds since the last picture. 0 while nothing moves. */
  seconds: number;
  cameraRotation: Quaternion;
  impactFrame: boolean;
  /** Tells where new bolts come out of the weapon. */
  muzzle: () => Vector3;
}

/** Draws the fight: targets, laser bolts and hits. */
export class CombatView {
  private readonly bolts = new BoltsView();
  /** Bits of laser light that fly off where a bolt or blade hits. */
  private readonly sparks = new Sparks();
  /** Bits of metal from broken targets. */
  private readonly pieces = new Sparks();
  private readonly star = new ImpactStar();
  private readonly targets: (PracticeTargetView | FireDummyView)[];

  constructor(
    private readonly combat: Combat,
    library: ModelLibrary,
    scene: Scene,
  ) {
    this.targets = combat.targets.map((target) => createTargetView(target, library));
    scene.add(
      this.bolts.group,
      makeGlow(this.sparks.mesh),
      this.pieces.mesh,
      this.star.mesh,
      ...this.targets.map(({ group }) => group),
    );
  }

  update({ events, blend, seconds, cameraRotation, impactFrame, muzzle }: CombatPicture): void {
    this.bolts.update(this.combat.bolts, blend, muzzle);
    for (const event of events) if (event.type === 'impact') this.showImpact(event);
    const { sparks, pieces } = this;
    for (const target of this.targets) target.update({ seconds, cameraRotation, sparks, pieces });
    this.star.update(impactFrame, cameraRotation);
    this.sparks.update(seconds);
    this.pieces.update(seconds);
  }

  private showImpact({ point, color, hurt, shotStrength }: ImpactEvent): void {
    if (!hurt || shotStrength === undefined) {
      this.sparks.burst(point, color, 10, 5);
      return;
    }
    const count = Math.round(atStrength(this.combat.arsenal.rifle.tuning.impact.sparks, shotStrength));
    this.sparks.burst(point, color, count, atStrength([6, 13], shotStrength));
    this.star.place(point, color, atStrength([0.8, 2.4], shotStrength));
  }
}

function createTargetView(
  target: PracticeTarget,
  library: ModelLibrary,
): PracticeTargetView | FireDummyView {
  const { model, fire } = target.tuning;
  if (fire) return new FireDummyView(target, fire);
  return new PracticeTargetView(target, library.createStill(model));
}
