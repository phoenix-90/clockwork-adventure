import { Color, MathUtils, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, PointLight, Vector3, type Object3D } from 'three';
import { flashAfterHit, type ModelLibrary } from '../render/ModelLibrary';
import { makeGlow } from '../render/glow';
import { scatterPieces, Sparks, type SparkStyle } from '../render/Sparks';
import { SwordTrail } from '../render/SwordTrail';
import type { EnemyPicture } from './EnemiesView';
import type { Hourkeeper } from './Hourkeeper';
import { HourkeeperAttacksView } from './HourkeeperAttacksView';
import { BREAKING, DYING } from './hourkeeperScenes';
import { HourkeeperRemainsView } from './HourkeeperRemainsView';
import { HourkeeperRig } from './HourkeeperRig';

const LIGHT_COLOR = '#ff8a3a';
/** Embers rise from its swords, and from all of it after midnight. */
const EMBERS: SparkStyle = { size: 0.07, lifetime: 1.1, gravity: -2.2 };
const EMBER_COLORS = ['#ffd080', '#ff9a3c', '#ff5a22'];
const DUST: SparkStyle = { size: 0.32, lifetime: 0.9, gravity: -0.4 };
const DUST_COLOR = '#cbb9c9';
const SMOKE_COLOR = '#5b4a78';
/** Along the short sword and the huge one, in metres of the model from the hand. */
const BLADES = [{ root: new Vector3(0, 0, -0.6), tip: new Vector3(0, 0, -2.6) }, { root: new Vector3(0, -0.1, -1), tip: new Vector3(0, 0, -5.4) }];
const TINT = new Color('#ff3a18');
/** How red its cloth and its skin glow after midnight. */
const BURNS = 0.1;

/** Draws the Hourkeeper: its body, its swords, and the light around them. */
export class HourkeeperView {
  readonly parts: Object3D[];
  private readonly model: Object3D;
  private readonly rig: HourkeeperRig;
  private readonly attacks: HourkeeperAttacksView;
  private readonly remains: HourkeeperRemainsView;
  private readonly trails = [new SwordTrail(LIGHT_COLOR), new SwordTrail(LIGHT_COLOR)];
  private readonly embers = new Sparks(EMBERS, 400);
  private readonly dust = new Sparks(DUST, 240);
  private readonly lights: MeshBasicMaterial[] = [];
  private readonly skins: (MeshStandardMaterial | MeshLambertMaterial)[] = [];
  private readonly light = new PointLight(LIGHT_COLOR, 0, 10);
  private readonly lastPlace = new Vector3();
  private lastMood: Hourkeeper['mood'];
  private lastAge = 0;
  private wasVanished = false;
  private hadFallen = false;
  private time = 0;

  constructor(
    private readonly boss: Hourkeeper,
    library: ModelLibrary,
  ) {
    const { model: name } = boss.tuning;
    this.model = library.create(name);
    this.model.scale.setScalar(boss.tuning.size);
    this.rig = new HourkeeperRig(this.model, name, boss.pose);
    this.model.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      if (part.material instanceof MeshBasicMaterial) this.lights.push(part.material);
      else if (part.material instanceof MeshStandardMaterial || part.material instanceof MeshLambertMaterial) this.skins.push(part.material);
    });
    this.attacks = new HourkeeperAttacksView(boss, library);
    this.remains = new HourkeeperRemainsView(boss, library);
    makeGlow(this.embers.mesh);
    this.lastMood = boss.mood;
    this.lastPlace.copy(boss.position);
    this.parts = [this.model, this.light, this.embers.mesh, this.dust.mesh, ...this.trails.map(({ mesh }) => mesh), ...this.attacks.parts, ...this.remains.parts];
  }

  update({ blend, seconds, sparks }: EnemyPicture): void {
    const { boss, model } = this;
    this.time += seconds;
    const { vanished, fallen } = boss;
    if (vanished !== this.wasVanished) this.puff(vanished ? this.lastPlace : boss.position);
    if (fallen && !this.hadFallen) {
      this.remains.scatter(this.rig.swords[1]);
      scatterPieces(sparks, boss.middle, 90, 7);
      this.dust.burst(boss.middle, DUST_COLOR, 34, 2.4);
    }
    if (!fallen) this.remains.hide();
    model.visible = !vanished && !fallen;
    model.position.copy(boss.drawPosition(blend));
    model.quaternion.copy(boss.drawRotation(blend));
    const speed = seconds > 0 ? Math.min(20, this.lastPlace.distanceTo(model.position) / seconds) : 0;
    const appears = this.wasVanished && !vanished;
    this.rig.pose(boss.pose, appears ? -1 : seconds, this.time, boss.opened, speed);
    this.rig.swords[0].visible = boss.thrown === null;
    model.updateMatrixWorld();

    this.shine();
    this.leaveTrails(seconds, appears);
    if (model.visible && seconds > 0) this.glimmer(seconds);
    this.showBlows(sparks);
    this.attacks.update(blend, this.time, sparks);
    this.remains.update(seconds, this.time);
    this.embers.update(seconds);
    this.dust.update(seconds);

    this.wasVanished = vanished;
    this.hadFallen = fallen;
    this.lastMood = boss.mood;
    this.lastAge = boss.moodAge;
    if (seconds > 0) this.lastPlace.copy(model.position);
  }

  private shine(): void {
    const { boss, time } = this;
    const { alight, burning, winding } = boss;
    const flicker = 0.93 + 0.07 * Math.sin(time * 15) * Math.sin(time * 6.1);
    const wounded = Math.max(0, 1 - boss.secondsSinceWeakHit / 0.2);
    const heat = MathUtils.lerp(0.14, (burning ? 1.35 : 1) * flicker + 0.6 * winding + 0.6 * wounded, alight);
    for (const material of this.lights) material.color.setScalar(heat);
    flashAfterHit(this.model, boss.secondsSinceHit);
    if (burning && alight > 0) for (const { emissive } of this.skins) emissive.add(TINT.clone().multiplyScalar(BURNS * alight * flicker));
    this.light.position.copy(this.model.position).add(new Vector3(0, 1.5, 0)).addScaledVector(boss.facing, 0.8);
    this.light.intensity = this.model.visible ? alight * (burning ? 20 : 12) * flicker * (1 + winding) : 0;
  }

  /** Where a sword begins and ends in the world. */
  private bladeOf(which: 0 | 1): { root: Vector3; tip: Vector3 } {
    const { root, tip } = BLADES[which];
    const sword = this.rig.swords[which];
    return { root: sword.localToWorld(root.clone()), tip: sword.localToWorld(tip.clone()) };
  }

  private leaveTrails(seconds: number, appears: boolean): void {
    for (const which of [0, 1] as const) {
      const trail = this.trails[which];
      if (!this.model.visible || appears) {
        trail.clear();
        continue;
      }
      const { root, tip } = this.bladeOf(which);
      trail.update(root, tip, seconds, which === 0 && this.boss.thrown ? 0 : this.boss.alight);
    }
  }

  /** Embers from its swords, and from its whole body after midnight. */
  private glimmer(seconds: number): void {
    const { boss, embers } = this;
    const { root, tip } = this.bladeOf(1);
    const some = (perSecond: number) => Math.floor(perSecond * boss.alight * seconds + Math.random());
    const color = () => EMBER_COLORS[Math.floor(Math.random() * EMBER_COLORS.length)];
    for (let i = some(14); i > 0; i--) embers.burst(root.clone().lerp(tip, Math.random()), color(), 1, 0.3);
    if (!boss.burning) return;
    for (let i = some(30); i > 0; i--) embers.burst(boss.middle.add(new Vector3((Math.random() - 0.5) * 0.9, (Math.random() - 0.75) * 1.8, (Math.random() - 0.5) * 0.7)), color(), 1, 0.5);
  }

  /** It is gone in a cloud, or comes out of one. */
  private puff(place: Vector3): void {
    const middle = place.clone().setY(place.y + 1.1);
    this.dust.burst(middle, SMOKE_COLOR, 40, 2);
    this.dust.burst(place.clone().setY(place.y + 0.3), DUST_COLOR, 18, 2);
    this.embers.burst(middle, EMBER_COLORS[0], 46, 3.5);
  }

  private showBlows(sparks: Sparks): void {
    const { boss, dust, embers, lastMood, lastAge } = this;
    const comes = (mood: Hourkeeper['mood'], moment: number) => boss.mood === mood && boss.moodAge >= moment && (lastMood !== mood || lastAge < moment);
    const { tip, root } = this.bladeOf(1);
    const onFloor = tip.clone().setY(boss.position.y + 0.12);
    if (boss.mood === 'open' && lastMood !== 'open') {
      if (boss.struckWith === 'thrusting') {
        dust.burst(onFloor, DUST_COLOR, 20, 3);
        sparks.burst(onFloor, '#ffc987', 40, 7);
      } else embers.burst(root.lerp(tip, 0.6), EMBER_COLORS[0], 60, 6);
      scatterPieces(sparks, boss.heart, 10, 3.5);
    }
    if (boss.mood === 'resting' && lastMood !== 'resting' && (boss.struckWith === 'vanishing' || (boss.struckWith === 'cutting' && boss.cuts === 3))) {
      dust.burst(onFloor, DUST_COLOR, 14, 2.4);
      sparks.burst(onFloor, '#ffc987', 26, 8);
    }
    if (boss.mood === 'thrusting' && boss.runs && Math.random() < 0.7) dust.burst(boss.position.clone().setY(boss.position.y + 0.3), DUST_COLOR, 2, 1.5);
    if (boss.mood === 'sweeping' && boss.moodAge > boss.tuning.sweep.windup) sparks.burst(onFloor, '#ffc987', 4, 5);
    if (comes('dying', DYING.kneels)) {
      dust.burst(boss.position.clone().setY(boss.position.y + 0.4), DUST_COLOR, 24, 2.6);
      sparks.burst(onFloor, '#ffc987', 30, 6);
    }
    if (comes('breaking', BREAKING.burns)) embers.burst(boss.middle, EMBER_COLORS[2], 160, 7);
  }
}
