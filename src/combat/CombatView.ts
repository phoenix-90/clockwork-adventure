import type { Quaternion, Scene, Vector3 } from 'three';
import { FIGHTING_POSES } from '../enemies/fightingPoses';
import { FireDummyView } from '../enemies/FireDummyView';
import { makeGlow } from '../render/glow';
import type { ModelLibrary } from '../render/ModelLibrary';
import { HOT_METAL, Sparks } from '../render/Sparks';
import { BlastView } from './BlastView';
import { BoltsView } from './BoltsView';
import { BombsView } from './BombsView';
import { BowView } from './BowView';
import { BurstsView } from './BurstsView';
import { ChainView } from './ChainView';
import type { Combat } from './Combat';
import type { CombatEvent, ImpactEvent } from './events';
import { FireView } from './FireView';
import { ImpactStars } from './ImpactStars';
import { LightningView } from './LightningView';
import { MagnetView } from './MagnetView';
import type { PracticeTarget } from './PracticeTarget';
import { PracticeTargetView } from './PracticeTargetView';
import { RevolverView } from './RevolverView';
import { SawsView } from './SawsView';
import { atStrength } from './SteamRifle';
import { TurretView } from './TurretView';
import { WavesView } from './WavesView';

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
  /** Tells where the left hand is, which throws the coins. */
  coinHand: () => Vector3;
}

/** Enough for a shot at full power through eight victims. */
const MOST_SPARKS = 600;
/** Where the hammer hits somebody. */
const HAMMER_HIT = { sparks: 30, speed: 9, star: 1.5, seconds: 0.09 };
const WRENCH_HIT = { sparks: 20, speed: 7, star: 1, seconds: 0.07 };
const PUNCH_HIT = { sparks: 8, speed: 5, star: 0.45, seconds: 0.05 };
const HEAVY_PUNCH_HIT = { sparks: 24, speed: 9, star: 1.25, seconds: 0.08 };
const MECH_HIT = { sparks: 16, speed: 13 };
/** The first number is for a wall, the second for somebody. */
const SAW_HIT = { sparks: [9, 22], speed: [5, 8] };

/** Draws the fight: targets, laser bolts and hits. */
export class CombatView {
  private readonly bolts = new BoltsView();
  private readonly lightning: LightningView;
  private readonly blasts: BlastView;
  private readonly saws: SawsView;
  private readonly chain: ChainView;
  private readonly revolver: RevolverView;
  private readonly fire: FireView;
  private readonly bombs: BombsView;
  private readonly turret: TurretView;
  private readonly bow: BowView;
  private readonly bursts: BurstsView;
  private readonly magnet: MagnetView;
  private readonly waves: WavesView;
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
    this.saws = new SawsView(combat.arsenal.saws, library);
    this.chain = new ChainView(combat.arsenal.chain, combat.battlefield, library);
    this.revolver = new RevolverView(combat.arsenal.revolver, library, this.stars);
    this.fire = new FireView(combat.arsenal.thrower);
    this.bombs = new BombsView(combat.arsenal.bombs, library, this.stars);
    this.turret = new TurretView(combat.arsenal.wrench, library);
    this.bow = new BowView(combat.arsenal.bow, library);
    this.bursts = new BurstsView(combat.arsenal, this.stars);
    this.magnet = new MagnetView(combat.arsenal.magnet);
    this.waves = new WavesView(combat.arsenal.gramophone);
    this.targets = combat.targets.map((target) => createTargetView(target, library));
    scene.add(
      this.bolts.group,
      this.lightning.lightning.mesh,
      this.blasts.group,
      this.saws.group,
      this.chain.group,
      this.revolver.group,
      this.fire.group,
      this.bombs.group,
      this.turret.group,
      this.bow.group,
      this.bursts.group,
      this.magnet.group,
      this.waves.group,
      makeGlow(this.sparks.mesh),
      this.pieces.mesh,
      this.stars.group,
      ...this.targets.map(({ group }) => group),
    );
  }

  update(picture: CombatPicture): void {
    const { events, blend, seconds, realSeconds, cameraRotation, showStars, muzzle, coinHand } = picture;
    this.bolts.update(this.combat.bolts, blend, muzzle);
    this.lightning.update(events, seconds, muzzle);
    this.blasts.update(events, seconds, muzzle);
    this.saws.update(blend, seconds, this.combat.arsenal.currentId === 'saws' ? muzzle : null);
    this.chain.update(blend, muzzle);
    this.revolver.update(events, blend, seconds, cameraRotation, muzzle, coinHand);
    this.fire.update(events, seconds, muzzle);
    this.bombs.update(events, blend, seconds, this.combat.arsenal.currentId === 'bombs' ? muzzle : null);
    this.turret.update(events, seconds);
    this.bow.update(blend, seconds, this.combat.arsenal.currentId === 'bow' ? muzzle : null);
    this.bursts.update(events, seconds, muzzle);
    this.magnet.update(blend, seconds, this.combat.arsenal.currentId === 'magnet' ? muzzle : null);
    this.waves.update(blend, this.combat.arsenal.currentId === 'gramophone' ? muzzle : null);
    for (const event of events) {
      if (event.type === 'impact') this.showImpact(event);
      if (event.type === 'blocked') this.sparks.burst(event.point, this.combat.arsenal.current.tuning.color ?? this.combat.arsenal.sword.tuning.color, 10, 4);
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
    if (kind === 'fire' || kind === 'steam') {
      if (hurt) this.sparks.burst(point, color, 3, 3);
      return;
    }
    if (kind === 'bomb') return;
    if (kind === 'drill' || kind === 'wire') {
      this.sparks.burst(point, color, kind === 'drill' ? 7 : 5, kind === 'drill' ? 6 : 3);
      return;
    }
    if (kind === 'arrow') {
      this.sparks.burst(point, color, hurt ? 16 : 6, hurt ? 7 : 3);
      return;
    }
    if (kind === 'wrench' || kind === 'ram') {
      this.sparks.burst(point, color, hurt ? WRENCH_HIT.sparks : 8, WRENCH_HIT.speed);
      if (hurt) this.stars.place(point, color, WRENCH_HIT.star, WRENCH_HIT.seconds);
      return;
    }
    if (kind === 'scrap' || kind === 'wave') {
      this.sparks.burst(point, color, hurt ? 14 : 5, hurt ? 6 : 3);
      return;
    }
    if (kind === 'punch' || kind === 'heavyPunch') {
      const { sparks: count, speed, star, seconds } = kind === 'punch' ? PUNCH_HIT : HEAVY_PUNCH_HIT;
      this.sparks.burst(point, color, hurt ? count : 6, speed);
      if (hurt) this.stars.place(point, color, star, seconds);
      return;
    }
    if (kind === 'mech') {
      this.sparks.burst(point, color, MECH_HIT.sparks, MECH_HIT.speed);
      return;
    }
    if (kind === 'saw') {
      this.sparks.burst(point, color, SAW_HIT.sparks[Number(hurt)], SAW_HIT.speed[Number(hurt)]);
      return;
    }
    if (kind === 'bullet') {
      this.sparks.burst(point, color, hurt ? 16 : 7, hurt ? 7 : 4);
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
