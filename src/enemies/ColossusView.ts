import { MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, PointLight, Vector3, type BufferGeometry, type Color, type Object3D } from 'three';
import { randomIn, type Range } from '../core/range';
import { makeGlow } from '../render/glow';
import { bend, type Limb } from '../render/limb';
import { findPart, flashAfterHit, type ModelLibrary } from '../render/ModelLibrary';
import { scatterPieces, Sparks, type SparkStyle } from '../render/Sparks';
import type { Colossus } from './Colossus';
import { ColossusAttacksView } from './ColossusAttacksView';
import { ColossusLavaView } from './ColossusLavaView';
import { ColossusWreckView } from './ColossusWreckView';
import { stepAt, type ColossusPose } from './colossusPose';
import { DYING } from './colossusScenes';
import type { EnemyPicture } from './EnemiesView';

/** Cracks of one part of its body. */
type Crack = Mesh<BufferGeometry, MeshBasicMaterial>;

/** A point on a crack that lava shoots out of. */
interface Spout {
  crack: Crack;
  corner: number;
  left: number;
}

/** Where its thin legs stand in the model, for the right side. */
const FEET = [new Vector3(3.875, 0, 2.625), new Vector3(2.75, 0, 5.375)];
/** When each leg takes its step. */
const LEG_PHASES = [0.5, 0, 0.25, 0.75];
const JAW_OPENS = 0.55;

const FIRE: SparkStyle = { size: 0.95, lifetime: 0.62, gravity: -3 };
const FIRE_COLORS = ['#ffe08a', '#ffa03a', '#ff5a1e'];
const FIRE_PER_SECOND = 380;
const SMOKE: SparkStyle = { size: 0.9, lifetime: 2.2, gravity: -1.6 };
const SMOKE_COLOR = '#77706e';
const STEAM_COLOR = '#d6dcd8';
const DUST_COLOR = '#a8957a';
/** The ends of its two chimneys, seen from its body. */
const CHIMNEYS = [new Vector3(1.88, 5.5, 1.4), new Vector3(0.8, 4.85, 1.3)];
const GLOW_COLOR = '#ff7a2a';
/** Groups in the model whose name starts with this only show when it breaks open. */
const CRACKS = 'cracks';
const LAVA: SparkStyle = { size: 0.32, lifetime: 1.15, gravity: 15 };
const LAVA_COLORS = ['#ffa02e', '#ff5a12', '#ff3208'];
/** Lava drips out of all cracks, and shoots out of a few of them for a moment. */
const DRIPS_PER_SECOND = 150;
const SPOUTS = 9;
const SPOUT_PER_SECOND = 60;
const SPOUT_SECONDS: Range = [0.5, 1.5];
const SPOUT_SPEED = 5.5;
/** Its metal is burnt in the second stage: this much of its brightness is left. */
const SCORCHED = 0.2;
/** How many drops fly when it breaks open, and when it erupts. */
const BURST_DROPS = { breaking: 260, erupting: 170 };
/** Small explosions run over its body until it blows up: seconds between two, at first and at last. */
const BURSTS_EVERY = [0.24, 0.07];

/** Draws the boss: its limbs, its fire and its smoke. */
export class ColossusView {
  readonly parts: Object3D[];
  private readonly model: Object3D;
  private readonly body: Object3D;
  private readonly head: Object3D;
  private readonly jaw: Object3D;
  private readonly flames: Object3D;
  private readonly arms: Limb[];
  private readonly legs: Limb[];
  /** Where its body is when it stands straight. */
  private readonly waist: Vector3;
  private readonly headLights: MeshBasicMaterial[];
  private readonly furnaceLights: MeshBasicMaterial[];
  private readonly light = new PointLight(GLOW_COLOR, 0, 24);
  private readonly fire = new Sparks(FIRE, 320);
  private readonly smoke = new Sparks(SMOKE, 170);
  private readonly attacks: ColossusAttacksView;
  private readonly lava = new Sparks(LAVA, 1200);
  private readonly lavaView: ColossusLavaView;
  /** All shapes of the cracks: the light, and the burnt edges. */
  private readonly crackShapes: Mesh[];
  private readonly cracks: Crack[];
  private readonly metals: { material: MeshStandardMaterial; color: Color }[] = [];
  private spouts: Spout[] = [];
  private spewedBefore = false;
  private shown: ColossusPose;
  private readonly wreck: ColossusWreckView;
  private lastMood: Colossus['mood'];
  private lastAge = 0;
  private hadExploded = false;
  private untilBurst = 0;
  private time = 0;
  private strideNow = 0;
  private lastWalked = 0;

  constructor(
    private readonly boss: Colossus,
    library: ModelLibrary,
  ) {
    const { model: name } = boss.tuning;
    this.model = library.create(name);
    const part = (part: string) => findPart(this.model, part, name);
    this.body = part('body');
    this.waist = this.body.position.clone();
    this.head = part('head');
    this.head.rotation.order = 'YXZ';
    this.jaw = part('jaw');
    this.flames = part('flames');
    this.arms = ['left', 'right'].map((side, i) => {
      const [upper, lower, end] = ['arm', 'forearm', 'claw'].map((piece) => part(`${side}_${piece}`));
      return { upper, lower, end, upperRest: lower.position.clone(), lowerRest: end.position.clone(), bend: new Vector3(i ? 1 : -1, 0.1, 0.55) };
    });
    this.legs = LEG_PHASES.map((_, i) => {
      const [upper, lower] = [part(`leg_${i + 1}`), part(`shin_${i + 1}`)];
      const knee = upper.position.clone().add(lower.position).add(this.waist);
      return { upper, lower, end: null, upperRest: lower.position.clone(), lowerRest: footAt(i).sub(knee), bend: new Vector3(sideOf(i) * 0.6, 1, 0.1) };
    });
    const crackGroups: Object3D[] = [];
    this.model.traverse((piece) => {
      if (piece.name.startsWith(CRACKS)) crackGroups.push(piece);
    });
    this.crackShapes = crackGroups.flatMap((group) => {
      const shapes: Mesh[] = [];
      group.traverse((piece) => {
        if (piece instanceof Mesh) shapes.push(piece);
      });
      return shapes;
    });
    this.cracks = this.crackShapes.filter((shape): shape is Crack => shape.material instanceof MeshBasicMaterial);
    this.model.traverse((piece) => {
      if (piece instanceof Mesh && piece.material instanceof MeshStandardMaterial) this.metals.push({ material: piece.material, color: piece.material.color.clone() });
    });
    const crackLights = new Set(this.cracks.map(({ material }) => material));
    this.headLights = lightsIn(this.head).filter((light) => !crackLights.has(light));
    this.furnaceLights = lightsIn(part('furnace'));
    this.attacks = new ColossusAttacksView(boss, library, this.fire);
    this.lavaView = new ColossusLavaView(boss, this.lava);
    this.wreck = new ColossusWreckView(boss, library);
    makeGlow(this.lava.mesh);
    this.light.position.set(0, 3.9, -2.6);
    this.body.add(this.light);
    this.shown = boss.pose;
    this.lastMood = boss.mood;
    makeGlow(this.fire.mesh);
    this.parts = [this.model, this.fire.mesh, this.smoke.mesh, this.lava.mesh, ...this.attacks.parts, ...this.lavaView.parts, ...this.wreck.parts];
  }

  update({ blend, seconds, sparks }: EnemyPicture): void {
    const { boss, model } = this;
    this.time += seconds;
    if (boss.exploded && !this.hadExploded) this.wreck.explode(model, sparks);
    if (!boss.exploded) this.wreck.hide();
    this.hadExploded = boss.exploded;
    model.visible = !boss.exploded;
    model.position.copy(boss.drawPosition(blend));
    model.quaternion.copy(boss.drawRotation(blend));

    if (model.visible) {
      this.pose(seconds);
      model.updateMatrixWorld();
      this.shine();
      this.showCracks();
      flashAfterHit(model, boss.secondsSinceHit);
      if (seconds > 0) this.letOffSmoke(seconds);
      if (seconds > 0) this.spewLava(seconds);
      if (seconds > 0 && boss.mood === 'dying') this.burst(seconds, sparks);
      this.showBlows(sparks);
    }
    this.lastMood = boss.mood;
    this.lastAge = boss.moodAge;
    this.attacks.update(blend, this.time);
    this.lavaView.update(blend, seconds, this.time);
    this.wreck.update(seconds, this.time, sparks, this.fire);
    this.lava.update(seconds);
    this.fire.update(seconds);
    this.smoke.update(seconds);
  }

  private pose(seconds: number): void {
    const { boss, body, waist, shown } = this;
    const wanted = boss.pose;
    const share = 1 - Math.exp(-wanted.speed * seconds);
    for (const key of ['drop', 'lean', 'headYaw', 'headPitch', 'jaw', 'tuck'] as const) shown[key] += (wanted[key] - shown[key]) * share;
    shown.hands.forEach((hand, i) => hand.lerp(wanted.hands[i], share));

    // It breathes, and its works shake.
    const shaking = boss.mood === 'dying' ? (0.03 + 0.05 * boss.overheated) * Math.sin(this.time * 60) : 0;
    body.position.copy(waist).y += -shown.drop + 0.05 * Math.sin(this.time * 1.8);
    body.position.x = waist.x + shaking;
    body.rotation.x = -shown.lean;
    body.updateMatrix();
    const toBody = body.matrix.clone().invert();
    const level = body.quaternion.clone().invert();
    this.head.rotation.set(-shown.headPitch, shown.headYaw, 0);
    this.jaw.rotation.x = -shown.jaw * JAW_OPENS;
    this.arms.forEach((arm, i) => bend(arm, shown.hands[i].clone().applyMatrix4(toBody), level));
    const stride = this.stride(seconds);
    this.legs.forEach((leg, i) => {
      const { forwards, up } = stepAt(boss.walked, LEG_PHASES[i]);
      const foot = footAt(i);
      // While it stands, all feet go back to the floor.
      foot.y += up * stride + shown.tuck;
      foot.z -= forwards * stride;
      bend(leg, foot.applyMatrix4(toBody), level);
    });
  }

  /** From 0 to 1: how much it walks. Changes softly. */
  private stride(seconds: number): number {
    if (seconds > 0) {
      const walks = Math.abs(this.boss.walked - this.lastWalked) > 0.001 ? 1 : 0;
      this.strideNow += (walks - this.strideNow) * Math.min(1, seconds * 2);
      this.lastWalked = this.boss.walked;
    }
    return this.strideNow;
  }

  private shine(): void {
    const { boss, time } = this;
    const { eye: eyeFire, furnace } = boss.alight;
    const heat = (boss.spewsLava ? 1.35 : 1) + 0.9 * boss.overheated;
    const flicker = 0.92 + 0.08 * Math.sin(time * 17) * Math.sin(time * 7.3);
    const weakened = boss.mood === 'stunned';
    const eye = eyeFire * (weakened && Math.sin(time * 40) < 0.5 ? 0.3 : heat * (0.9 + 0.9 * boss.winding));
    for (const material of this.headLights) material.color.setScalar(eye);
    const wounded = Math.max(0, 1 - boss.secondsSinceWeakHit / 0.2);
    for (const material of this.furnaceLights) material.color.setScalar(furnace * (heat * flicker + wounded));
    this.flames.visible = furnace > 0;
    const height = furnace * (weakened ? 0.55 : 0.8) * heat * (1 + 0.5 * boss.winding);
    this.flames.scale.set(1, 0.01 + height * (1 + 0.14 * Math.sin(time * 13) + 0.1 * Math.sin(time * 23)), 1);
    this.light.intensity = (boss.breathesFire ? 420 : 130 * heat) * flicker * furnace;
  }

  /** The cracks grow piece by piece, and glow the brightest just before an eruption. */
  private showCracks(): void {
    const { boss, time } = this;
    const share = boss.cracked;
    for (const shape of this.crackShapes) {
      shape.visible = share > 0;
      const { geometry } = shape;
      const all = geometry.index?.count ?? geometry.attributes.position.count;
      geometry.setDrawRange(0, Math.ceil((all * share) / 3) * 3);
    }
    for (const { material, color } of this.metals) material.color.copy(color).multiplyScalar(MathUtils.lerp(1, SCORCHED, share));
    const winding = boss.mood === 'erupting' ? boss.winding : 0;
    const heat = 1.15 + 0.7 * winding + 1.5 * boss.overheated;
    this.cracks.forEach(({ material }, i) => material.color.setScalar(heat * (1 + 0.16 * Math.sin(time * 3.1 + i * 1.9))));
  }

  /** Lava drips and shoots out of the cracks, wherever they are at this moment. */
  private spewLava(seconds: number): void {
    const { boss, lava } = this;
    const spews = boss.spewsLava;
    if (spews && !this.spewedBefore) this.burstOpen(BURST_DROPS.breaking);
    this.spewedBefore = spews;
    if (!spews) {
      this.spouts = [];
      return;
    }
    if (boss.struckWith === 'erupting' && this.lastMood === 'erupting') this.burstOpen(BURST_DROPS.erupting);
    const { overheated } = boss;
    const drips = Math.floor(DRIPS_PER_SECOND * (1 + overheated) * seconds + Math.random());
    for (let i = 0; i < drips; i++) lava.burst(this.placeOn(this.newSpout()), LAVA_COLORS[i % 3], 1, 0.7);
    for (const spout of this.spouts) spout.left -= seconds;
    this.spouts = this.spouts.filter(({ left }) => left > 0);
    if (this.spouts.length < SPOUTS && Math.random() < 9 * seconds) this.spouts.push(this.newSpout());
    for (const spout of this.spouts) {
      if (Math.random() < SPOUT_PER_SECOND * (1 + 2 * overheated) * seconds) this.shoot(spout, SPOUT_SPEED * (1 + 0.8 * overheated));
    }
  }

  private burstOpen(drops: number): void {
    for (let i = 0; i < drops; i++) this.shoot(this.newSpout(), SPOUT_SPEED * (0.8 + Math.random()));
  }

  /** A drop flies away from its body, and a little upwards. */
  private shoot(spout: Spout, speed: number): void {
    const from = this.placeOn(spout);
    const away = from.clone().sub(this.body.getWorldPosition(new Vector3())).setY(0).normalize().setY(0.75).multiplyScalar(speed);
    this.lava.burst(from, LAVA_COLORS[Math.floor(Math.random() * 3)], 1, 1.1, away);
  }

  private newSpout(): Spout {
    const crack = this.cracks[Math.floor(Math.random() * this.cracks.length)];
    return { crack, corner: Math.floor(Math.random() * crack.geometry.attributes.position.count), left: randomIn(SPOUT_SECONDS) };
  }

  private placeOn({ crack, corner }: Spout): Vector3 {
    return crack.localToWorld(new Vector3().fromBufferAttribute(crack.geometry.attributes.position, corner));
  }

  private letOffSmoke(seconds: number): void {
    const { boss, smoke, fire } = this;
    const rate = (boss.spewsLava ? 22 : 13) * boss.alight.furnace;
    for (const mouth of CHIMNEYS) {
      if (Math.random() < rate * seconds) smoke.burst(this.body.localToWorld(mouth.clone()), SMOKE_COLOR, 1, 0.5, new Vector3(0, 2.2, 0));
    }
    if (!boss.breathesFire) return;
    const { from, ahead } = boss.mouth;
    const { range, arcDegrees } = boss.tuning.breath;
    const speed = range / FIRE.lifetime;
    const count = Math.floor(FIRE_PER_SECOND * seconds + Math.random());
    for (let i = 0; i < count; i++) {
      const spread = speed * Math.tan(MathUtils.degToRad(arcDegrees / 2)) * 0.7;
      fire.burst(from, FIRE_COLORS[i % FIRE_COLORS.length], 1, spread, ahead.clone().multiplyScalar(speed));
    }
  }

  /** Dust where its claws hit the floor, and where it falls over. */
  private showBlows(sparks: Sparks): void {
    const { boss, lastMood, smoke } = this;
    const toWorld = (point: Vector3) => point.applyQuaternion(boss.rotation).add(boss.position);
    if (boss.mood === 'dying' && this.lastAge < DYING.kneels && boss.moodAge >= DYING.kneels) {
      smoke.burst(toWorld(new Vector3(0, 0.6, -1.5)), DUST_COLOR, 60, 7);
      scatterPieces(sparks, toWorld(new Vector3(0, 1.6, -2.6)), 60, 9);
    }
    if (boss.mood === lastMood) return;
    if (boss.mood === 'resting' && boss.struckWith) {
      const places = { smashing: boss.target.clone(), pounding: new Vector3(0, 0, -4.9), leaping: new Vector3(), erupting: null };
      const struck = places[boss.struckWith];
      if (struck) {
        const place = toWorld(struck);
        const heavy = boss.struckWith === 'leaping' ? 3 : 1;
        smoke.burst(place.setY(place.y + 0.4), DUST_COLOR, 16 * heavy, 4 * heavy);
        sparks.burst(place, '#ffc987', 24 * heavy, 8);
      }
    }
    if (boss.mood === 'stunned') {
      const place = toWorld(new Vector3(0, 2.4, -3.6));
      smoke.burst(place, STEAM_COLOR, 24, 6);
      scatterPieces(sparks, place, 60, 10);
    }
  }

  /** While it dies, something explodes all over its body. */
  private burst(seconds: number, sparks: Sparks): void {
    this.untilBurst -= seconds;
    if (this.untilBurst > 0) return;
    this.untilBurst = MathUtils.lerp(BURSTS_EVERY[0], BURSTS_EVERY[1], this.boss.overheated);
    const place = new Vector3().randomDirection().multiply(new Vector3(2.6, 2, 2.8)).add(new Vector3(0, 3.4, 0)).add(this.model.position);
    this.fire.burst(place, FIRE_COLORS[Math.floor(Math.random() * 3)], 9, 6);
    this.smoke.burst(place, SMOKE_COLOR, 4, 3);
    scatterPieces(sparks, place, 15, 8);
  }
}

const sideOf = (leg: number) => (leg % 2 === 0 ? 1 : -1);

function footAt(leg: number): Vector3 {
  const foot = FEET[Math.floor(leg / 2)].clone();
  foot.x *= sideOf(leg);
  return foot;
}

function lightsIn(part: Object3D): MeshBasicMaterial[] {
  const found: MeshBasicMaterial[] = [];
  part.traverse((piece) => {
    if (piece instanceof Mesh && piece.material instanceof MeshBasicMaterial) found.push(piece.material);
  });
  return found;
}
