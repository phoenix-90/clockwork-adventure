import type { Quaternion, Scene, Vector3 } from 'three';
import { FIGHTING_POSES } from '../enemies/fightingPoses';
import { FireDummyView } from '../enemies/FireDummyView';
import { makeGlow } from '../render/glow';
import type { ModelLibrary } from '../render/ModelLibrary';
import { HOT_METAL, Sparks } from '../render/Sparks';
import { BlastView } from './BlastView';
import { BoltsView } from './BoltsView';
import type { Combat } from './Combat';
import type { CombatEvent, ImpactEvent } from './events';
import { ImpactStars } from './ImpactStars';
import { LightningView } from './LightningView';
import type { PracticeTarget } from './PracticeTarget';
import { PracticeTargetView } from './PracticeTargetView';
import { atStrength } from './SteamRifle';

export interface CombatPicture {
  events: readonly CombatEvent[];
  blend: number;
  /** Seconds since the last picture. 0 while nothing moves. */
  seconds: number;
  cameraRotation: Quaternion;
  /** Seconds since the last picture, also while nothing moves. */
  realSeconds: number;
  showStars: boolean;
  /** Tells where bolts and lightning come out of the weapon. */
  muzzle: () => Vector3;
}

/** Enough for a shot at full power through eight victims. */
const MOST_SPARKS = 600;
/** Where the hammer hits somebody. */
const HAMMER_HIT = { sparks: 30, speed: 9, star: 1.5, seconds: 0.09 };

/** Draws the fight: targets, laser bolts and hits. */
export class CombatView {
  private readonly bolts = new BoltsView();
  private readonly lightning: LightningView;
  private readonly blasts: BlastView;
  /** Bits of laser light that fly off where a bolt or blade hits. */
  private readonly sparks = new Sparks(HOT_METAL, MOST_SPARKS);
  /** Bits of metal from broken targets. */
  private readonly pieces = new Sparks();
  private readonly stars = new ImpactStars();
  private readonly targets: (PracticeTargetView | FireDummyView)[];

  constructor(
    private readonly combat: Combat,
    library: ModelLibrary,
    scene: Scene,
  ) {
    this.lightning = new LightningView(combat.arsenal.gauntlet.tuning.color);
    this.blasts = new BlastView(combat.arsenal.cannon.tuning.color);
    this.targets = combat.targets.map((target) => createTargetView(target, library));
    scene.add(
      this.bolts.group,
      this.lightning.lightning.mesh,
      this.blasts.group,
      makeGlow(this.sparks.mesh),
      this.pieces.mesh,
      this.stars.group,
      ...this.targets.map(({ group }) => group),
    );
  }

  update(picture: CombatPicture): void {
    const { events, blend, seconds, realSeconds, cameraRotation, showStars, muzzle } = picture;
    this.bolts.update(this.combat.bolts, blend, muzzle);
    this.lightning.update(events, seconds, muzzle);
    this.blasts.update(events, seconds, muzzle);
    for (const event of events) {
      if (event.type === 'impact') this.showImpact(event);
      if (event.type === 'blocked') this.sparks.burst(event.point, this.combat.arsenal.sword.tuning.color, 10, 4);
    }
    const { sparks, pieces } = this;
    for (const target of this.targets) target.update({ seconds, cameraRotation, sparks, pieces });
    this.stars.group.visible = showStars;
    this.stars.update(realSeconds, cameraRotation);
    this.sparks.update(seconds);
    this.pieces.update(seconds);
  }

  private showImpact({ point, color, hurt, shotStrength, kind }: ImpactEvent): void {
    if (kind === 'hammer' && hurt) {
      this.sparks.burst(point, color, HAMMER_HIT.sparks, HAMMER_HIT.speed);
      this.stars.place(point, color, HAMMER_HIT.star, HAMMER_HIT.seconds);
      return;
    }
    if (kind === 'pellet') {
      this.sparks.burst(point, color, hurt ? 14 : 3, hurt ? 7 : 3);
      return;
    }
    if (!hurt || shotStrength === undefined) {
      this.sparks.burst(point, color, 10, 5);
      return;
    }
    const { sparks, frameTime } = this.combat.arsenal.rifle.tuning.impact;
    const count = Math.round(atStrength(sparks, shotStrength));
    this.sparks.burst(point, color, count, atStrength([6, 13], shotStrength));
    const size = atStrength([0.8, 2.4], shotStrength);
    this.stars.place(point, color, size, atStrength(frameTime, shotStrength));
  }
}

function createTargetView(
  target: PracticeTarget,
  library: ModelLibrary,
): PracticeTargetView | FireDummyView {
  const { tuning } = target;
  if (tuning.fire) return new FireDummyView(target, tuning.fire);
  const { model, looksLike } = tuning;
  return new PracticeTargetView(target, library.createStill(model, looksLike && FIGHTING_POSES[looksLike]));
}
