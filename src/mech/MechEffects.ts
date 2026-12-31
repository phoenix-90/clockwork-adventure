import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  RingGeometry,
  Vector3,
  type Object3D,
} from 'three';
import type { CombatEvent } from '../combat/events';
import { SwingTrail } from '../combat/SwingTrail';
import { makeGlow } from '../render/glow';
import { Lightning } from '../render/Lightning';
import { Puffs } from '../render/Puffs';
import { Sparks } from '../render/Sparks';
import type { Mech } from './Mech';
import type { ArmSide, MechWeaponId } from './tuning';

export interface MechEffectsPicture {
  events: readonly CombatEvent[];
  seconds: number;
  blend: number;
  time: number;
  /** All of these are places in the world. */
  spikes: Vector3[];
  elbows: Record<ArmSide, Vector3>;
  tips: Record<MechWeaponId, Vector3>;
  /** The blade in its hands: where it begins, and if it is quick enough to leave light in the air. */
  blade: { kind: 'sword' | 'dagger'; start: Vector3; cutting: boolean };
  /** The engines on its back, and the small ones below its feet. */
  nozzles: Vector3[];
  soles: Vector3[];
  /** Which way the flames go, with length 1. */
  blow: Vector3;
  /** From 0 to 1: how far it is in a dash. */
  dashing: number;
}

const FORWARD = new Vector3(0, 0, 1);
const UP = new Vector3(0, 1, 0);
const SMOKE = '#d9d6d2';
const DARK_SMOKE = '#5e5652';
const DUST = '#a8916c';
const FOAM = ['#e8f4f6', '#b8d4dc', '#8fb4c2'];
const SPORES = ['#b8ffe6', '#7fe8d0', '#d8b8ff'];
const FIRE = ['#fff0b0', '#ffb04a', '#ff6a1e', '#e03a10'];
const REPAIRED = '#8ff0ff';
const SPIKE_PUFFS_PER_SECOND = 9;
/** With less armor than this share it smokes, and burns when there is almost none. */
const SMOKES_BELOW = 0.5;
const BURNS_BELOW = 0.25;
const DAMAGE_PUFFS_PER_SECOND = 26;
/** The flames of the jets at full power, in metres. */
const FLAME = { length: 11, radius: 0.95 };
/** In a dash they are this much longer. */
const DASH_FLAME = 0.8;
/** The jets blow up dust when the ground is this near. */
const DUST_HEIGHT = 24;
const TRAIL_SECONDS = 0.2;
const SHOT_SECONDS = 0.6;
/** The dagger leaves thin lines in the air: how long they last, how long they are, and how far ahead. In metres. */
const SCRATCH = { seconds: 0.38, length: 34, ahead: 13, height: 17 };
/** How they lie after each of its cuts, in degrees. The last one is a thrust. */
const SCRATCH_TILTS = [38, -34, null];
/** The cut through reality goes this far to both sides, and fades after the world has snapped back. */
const RIFT = { length: 1400, fades: 0.35 };
const RING_SECONDS = 0.8;
/** So many can be in the air at once. */
const MISSILE_MODELS = 24;

interface Ring {
  mesh: Mesh<RingGeometry, MeshBasicMaterial>;
  age: number;
  size: number;
}

/** Smoke, fire, dust and light around the mech. */
export class MechEffects {
  readonly group = new Group();
  private readonly smoke = new Puffs(560, 'smoke');
  private readonly fire = new Puffs(300, 'fire');
  private readonly sparks = new Sparks({ size: 0.4, lifetime: 1, gravity: 16 }, 400);
  private readonly pieces = new Sparks({ size: 0.75, lifetime: 1.5, gravity: 20 }, 240);
  private readonly beam: [core: Mesh, halo: Mesh];
  private readonly shot: [core: Mesh, halo: Mesh];
  /** A bright one inside of a wide one, for each engine and each foot. */
  private readonly flames: { core: Mesh; halo: Mesh }[];
  private readonly jetFire = new Puffs(260, 'fire');
  private readonly lightning: Lightning;
  private readonly trails: Record<'sword' | 'dagger', SwingTrail>;
  private readonly scratches: { core: Mesh; halo: Mesh; from: Vector3; to: Vector3; age: number }[];
  private readonly rift: [core: Mesh, halo: Mesh];
  /** Where the blade was, the latest first. */
  private blade: { age: number; start: Vector3; tip: Vector3 }[] = [];
  private readonly rings: Ring[];
  private readonly missiles: Object3D[];
  private untilPuff = 0;
  private readonly lastFall = new Vector3();

  constructor(
    private readonly mech: Mech,
    createMissile: () => Object3D,
  ) {
    const { laser, rail, sword, dagger } = mech.tuning.weapons;
    this.beam = [createRay('#ffe2dc', 1), createRay(laser.color, 0.55)];
    this.shot = [createRay('#f2fbff', 1), createRay(rail.color, 0.6)];
    this.lightning = new Lightning(rail.color, 220);
    const trailOf = (color: string) =>
      new SwingTrail({ color, inner: new Vector3(), outer: new Vector3(), innerLight: 0.15, outerLight: 1, seconds: TRAIL_SECONDS });
    this.trails = { sword: trailOf(sword.color), dagger: trailOf(dagger.color) };
    this.scratches = Array.from({ length: 5 }, () => ({ core: createRay('#ffffff', 1), halo: createRay(dagger.color, 0.5), from: new Vector3(), to: new Vector3(), age: Infinity }));
    this.rift = [createRay('#ffffff', 1), createRay(dagger.color, 0.5)];
    // Nothing is in its way, not even the ground.
    for (const { material } of this.rift) for (const each of [material].flat()) each.depthTest = false;
    this.flames = Array.from({ length: 4 }, () => ({ core: createFlame('#fff1c4', 0.95), halo: createFlame('#ff7a26', 0.5) }));
    this.rings = Array.from({ length: 5 }, () => {
      const mesh = new Mesh(new RingGeometry(0.86, 1, 56), createLight('#ffd9a0', 0.6));
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      return { mesh, age: Infinity, size: 1 };
    });
    this.missiles = Array.from({ length: MISSILE_MODELS }, () => {
      const missile = createMissile();
      missile.visible = false;
      return missile;
    });
    this.group.add(
      this.smoke.mesh,
      this.fire.mesh,
      makeGlow(this.sparks.mesh),
      this.pieces.mesh,
      ...this.beam,
      ...this.shot,
      this.jetFire.mesh,
      ...this.flames.flatMap(({ core, halo }) => [halo, core]),
      this.lightning.mesh,
      ...Object.values(this.trails).map(({ mesh }) => mesh),
      ...this.scratches.flatMap(({ core, halo }) => [halo, core]),
      ...this.rift,
      ...this.rings.map(({ mesh }) => mesh),
      ...this.missiles,
    );
  }

  update(picture: MechEffectsPicture): void {
    const { events, seconds } = picture;
    for (const event of events) this.show(event, picture);
    if (this.mech.phase !== 'away' && seconds > 0) this.smokeAlong(picture);
    this.drawMissiles(picture);
    this.drawBeam(picture);
    this.drawShot(picture);
    this.drawBlade(picture);
    this.drawScratches(seconds);
    this.drawRift();
    this.drawJets(picture);
    for (const ring of this.rings) {
      ring.age += seconds;
      const share = ring.age / RING_SECONDS;
      ring.mesh.visible = share < 1;
      ring.mesh.scale.setScalar(Math.max(0.01, ring.size * (1 - (1 - Math.min(1, share)) ** 3)));
      ring.mesh.material.opacity = 0.6 * (1 - share);
    }
    for (const effect of [this.smoke, this.fire, this.jetFire, this.sparks, this.pieces]) effect.update(seconds);
  }

  private show(event: CombatEvent, { elbows, tips, nozzles }: MechEffectsPicture): void {
    const { smoke, fire, sparks, pieces, mech } = this;
    switch (event.type) {
      case 'mechFalls':
        this.lastFall.copy(mech.position);
        break;
      case 'mechLands': {
        const arrives = mech.phase === 'landing';
        this.kickUpDust(event.point, arrives ? 90 : 46, arrives ? 34 : 24, arrives ? 7 : 5);
        this.ring(event.point, arrives ? 38 : 24);
        pieces.burst(event.point, '#7a6248', arrives ? 90 : 40, 15, new Vector3(0, 12, 0));
        if (arrives) sparks.burst(event.point, FIRE[1], 90, 24, new Vector3(0, 10, 0));
        break;
      }
      case 'mechSteps':
        this.kickUpDust(event.point, 9 + Math.round(9 * mech.sprinting), 9 + 5 * mech.sprinting, 2.6 + 1.2 * mech.sprinting);
        // Running, it throws earth up behind it.
        if (mech.sprinting > 0.4) pieces.burst(event.point, '#7a6248', 12, 7, mech.velocity.clone().multiplyScalar(0.25).setY(11));
        break;
      case 'mechSplashes':
        this.splash(event.point, event.size);
        break;
      case 'mechBounces':
        // Glowing dust out of the mushroom.
        for (const color of SPORES) sparks.burst(event.point, color, 34, 20, new Vector3(0, 15, 0));
        this.ring(event.point, 22);
        break;
      case 'trialWave':
      case 'trialWon':
        this.ring(event.point, 46);
        if (event.type === 'trialWon') for (const color of FIRE) sparks.burst(event.point, color, 60, 30, new Vector3(0, 32, 0));
        break;
      case 'mechDashes':
        if (mech.position.y - mech.floor < DUST_HEIGHT) {
          this.kickUpDust(event.point.clone().setY(mech.floor), 34, 24, 5);
          this.ring(event.point.clone().setY(mech.floor), 20);
        }
        for (const nozzle of nozzles) fire.burst(nozzle, FIRE[1], 9, 15, 3.4, 0.3);
        break;
      case 'mechJumps':
        this.kickUpDust(event.point, 26, 17, 4);
        break;
      case 'mechIgnites':
        this.kickUpDust(event.point, 20, 20, 5);
        break;
      case 'mechWakes':
      case 'mechOpens':
        smoke.burst(event.point, SMOKE, 16, 9, 2.4, 1.1);
        break;
      case 'mechSwitches':
        for (const side of ['left', 'right'] as const) {
          if (mech.arms.switched(side) < 1 && mech.arms.stowed(side) === 0) smoke.burst(elbows[side], SMOKE, 16, 9, 2, 0.9);
        }
        break;
      case 'missileFlies':
        smoke.burst(tips.missiles, SMOKE, 5, 7, 2, 0.8);
        fire.burst(tips.missiles, FIRE[1], 3, 6, 1.4, 0.2);
        break;
      case 'missileExplodes':
        this.explode(event.point);
        break;
      case 'railFires':
        sparks.burst(tips.rail, mech.tuning.weapons.rail.color, 60, 22);
        smoke.burst(tips.rail, SMOKE, 12, 10, 3, 1.1);
        break;
      case 'mechSlices':
        this.scratch();
        break;
      case 'realityHushes':
        sparks.burst(tips.dagger, mech.tuning.weapons.dagger.color, 26, 7);
        break;
      case 'realitySnaps': {
        const { rift } = mech.arms;
        if (!rift) break;
        for (let i = -6; i <= 6; i++) sparks.burst(rift.point.clone().addScaledVector(rift.across, i * 9), i % 2 ? '#ffffff' : mech.tuning.weapons.dagger.color, 16, 24);
        break;
      }
      case 'mechHurt':
        for (const color of FIRE.slice(0, 3)) sparks.burst(event.point, color, 34, 26, new Vector3(0, 8, 0));
        fire.burst(event.point, FIRE[1], 6, 12, 3.6, 0.35);
        smoke.burst(event.point, DARK_SMOKE, 8, 11, 3.4, 1.3);
        break;
      case 'mechBreaks':
        for (const height of [-7, 0, 6]) this.explode(event.point.clone().setY(event.point.y + height));
        pieces.burst(event.point, '#8a4a30', 70, 24, new Vector3(0, 16, 0));
        this.ring(event.point.clone().setY(mech.floor), 34);
        break;
      case 'mechRepairs':
        smoke.burst(event.point, SMOKE, 34, 15, 3.4, 1.4);
        sparks.burst(event.point, REPAIRED, 110, 22, new Vector3(0, 9, 0));
        this.ring(event.point.clone().setY(mech.floor), 24);
        break;
      case 'mechCuts':
        sparks.burst(event.point, mech.tuning.weapons[mech.arms.daggerOut ? 'dagger' : 'sword'].color, 70, 20);
        break;
    }
  }

  private explode(point: Vector3): void {
    const { smoke, fire, sparks, pieces } = this;
    fire.burst(point, FIRE[0], 4, 5, 4, 0.22);
    fire.burst(point, FIRE[1], 7, 11, 4.4, 0.42);
    fire.burst(point, FIRE[2], 9, 15, 3.4, 0.6);
    smoke.burst(point, DARK_SMOKE, 9, 11, 5, 1.6);
    sparks.burst(point, FIRE[1], 24, 21, new Vector3(0, 6, 0));
    if (point.y < 3) pieces.burst(point, '#6b563e', 12, 9, new Vector3(0, 11, 0));
    this.ring(point.clone().setY(Math.max(point.y, 0.3)), 9);
  }

  /** Dust that rolls outwards over the ground. */
  private kickUpDust(point: Vector3, count: number, speed: number, size: number): void {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const way = new Vector3(Math.cos(angle), 0.06 + Math.random() * 0.28, Math.sin(angle));
      const from = point.clone().addScaledVector(way, 1.5).setY(point.y + 0.6);
      this.smoke.add(from, way.multiplyScalar(speed * (0.6 + Math.random() * 0.7)), DUST, size, 1.7);
    }
  }

  /** A crown of water that flies up and falls back. */
  private splash(point: Vector3, size: number): void {
    const count = Math.round(12 * size);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const way = new Vector3(Math.cos(angle), 0.9 + Math.random() * 1.3, Math.sin(angle));
      const from = new Vector3(Math.cos(angle), 0.2, Math.sin(angle)).multiplyScalar(2 + size).add(point);
      this.smoke.add(from, way.multiplyScalar(8 + 7 * size * Math.random()), FOAM[i % FOAM.length], 2.2 + 1.3 * size, 1);
    }
    for (const color of FOAM) this.pieces.burst(point, color, Math.round(9 * size), 8 + 3 * size, new Vector3(0, 9 + 5 * size, 0));
    this.ring(point, 9 + 7 * size);
  }

  private ring(point: Vector3, size: number): void {
    const ring = this.rings.reduce((oldest, each) => (each.age > oldest.age ? each : oldest));
    ring.age = 0;
    ring.size = size;
    ring.mesh.position.copy(point).setY(point.y + 0.25);
  }

  /** From its spikes, and a tail of fire while it falls. */
  private smokeAlong({ seconds, spikes, blend, tips, time }: MechEffectsPicture): void {
    const { mech, smoke, fire } = this;
    if (mech.phase === 'falling') {
      const place = mech.drawPosition(blend);
      const count = 9;
      for (let i = 0; i < count; i++) {
        const point = this.lastFall.clone().lerp(place, i / count);
        point.add(new Vector3((Math.random() - 0.5) * 7, 2 + Math.random() * 9, (Math.random() - 0.5) * 6));
        const up = new Vector3(0, 12, 0);
        fire.add(point, up, FIRE[i % FIRE.length], 4.4, 0.34);
        if (i % 3 === 0) smoke.add(point, up, DARK_SMOKE, 7, 1.7);
      }
      this.lastFall.copy(place);
      return;
    }
    // More of it while it works hard.
    const effort = 1 + Math.min(1.6, mech.speed / 14) + (mech.arms.beam || mech.arms.railCharge > 0 ? 1.2 : 0);
    this.untilPuff -= seconds * effort * mech.awake;
    if (this.untilPuff <= 0) {
      this.untilPuff = 1 / SPIKE_PUFFS_PER_SECOND;
      for (const spike of spikes) {
        const up = new Vector3((Math.random() - 0.5) * 1.5, 7 + Math.random() * 3, 1.5 + Math.random());
        smoke.add(spike, up, SMOKE, 2.5, 1.9);
      }
    }
    this.showDamage(seconds);
    const charge = mech.arms.railCharge;
    if (charge > 0 && Math.sin(time * 60) > 0) this.sparks.burst(tips.rail, mech.tuning.weapons.rail.color, 2, 6 + 8 * charge);
  }

  /** The less armor it has left, the more it smokes and burns. */
  private showDamage(seconds: number): void {
    const { mech, smoke, fire, sparks } = this;
    const share = mech.armor?.share ?? 1;
    if (share >= SMOKES_BELOW) return;
    if (Math.random() > seconds * DAMAGE_PUFFS_PER_SECOND * (1 - share)) return;
    const place = mech.chest.add(new Vector3((Math.random() - 0.5) * 7, (Math.random() - 0.3) * 8, (Math.random() - 0.5) * 6));
    const up = new Vector3((Math.random() - 0.5) * 2, 8, (Math.random() - 0.5) * 2);
    smoke.add(place, up, DARK_SMOKE, 3.4, 1.8);
    if (share < BURNS_BELOW) fire.add(place, up, FIRE[1 + Math.floor(Math.random() * 3)], 2.6, 0.5);
    if (Math.random() < 0.25) sparks.burst(place, FIRE[1], 8, 12);
  }

  private drawMissiles({ blend, seconds, time }: MechEffectsPicture): void {
    const { flying } = this.mech.arms.missiles;
    this.missiles.forEach((model, i) => {
      const missile = flying[i];
      model.visible = Boolean(missile);
      if (!missile) return;
      const place = missile.previousPosition.clone().lerp(missile.position, blend);
      const way = missile.velocity.clone().normalize();
      model.position.copy(place);
      model.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), way).multiply(new Quaternion().setFromAxisAngle(FORWARD, time * 6 + i));
      if (seconds === 0) return;
      const tail = place.clone().addScaledVector(way, -1.1);
      this.fire.add(tail, way.clone().multiplyScalar(-9), FIRE[i % 3], 0.9, 0.14);
      this.smoke.add(tail.addScaledVector(way, -0.8), new Vector3().randomDirection().multiplyScalar(0.7), SMOKE, 1.15, 0.75);
    });
  }

  private drawBeam({ tips, seconds, time }: MechEffectsPicture): void {
    const { beam } = this.mech.arms;
    const [core, halo] = this.beam;
    core.visible = halo.visible = beam !== null;
    if (!beam) return;
    const pulse = 1 + 0.16 * Math.sin(time * 52) + 0.08 * Math.sin(time * 91);
    stretch(core, tips.laser, beam.to, 0.3 * pulse);
    stretch(halo, tips.laser, beam.to, 0.75 * pulse);
    if (seconds === 0) return;
    const { color } = this.mech.tuning.weapons.laser;
    this.sparks.burst(beam.to, color, 5, 17, new Vector3(0, 5, 0));
    this.fire.add(beam.to, new Vector3().randomDirection().multiplyScalar(5), FIRE[1 + Math.floor(Math.random() * 3)], 2.3, 0.26);
    if (Math.random() < seconds * 22) this.smoke.add(beam.to, new Vector3(0, 6, 0), DARK_SMOKE, 3, 1.3);
  }

  private drawShot({ tips, time }: MechEffectsPicture): void {
    const { shot, railCharge } = this.mech.arms;
    const [core, halo] = this.shot;
    const share = shot ? shot.age / SHOT_SECONDS : 1;
    core.visible = halo.visible = share < 1;
    this.lightning.begin(time);
    if (shot && share < 1) {
      const width = (1 - share) ** 1.6;
      stretch(core, shot.from, shot.to, 0.5 * width);
      stretch(halo, shot.from, shot.to, 1.25 * width);
      const pieces = 34;
      for (const jag of [1.5, 2.6]) this.lightning.add(shot.from, shot.to, { jag, thickness: 0.2 * width, pieces });
    }
    if (railCharge > 0) {
      const { rail } = tips;
      const back = this.mech.chest.lerp(rail, 0.45);
      for (let i = 0; i < 3; i++) this.lightning.add(back, rail, { jag: 0.8 + railCharge, thickness: 0.05 + 0.08 * railCharge, pieces: 9 });
    }
    this.lightning.end();
  }

  /** A thin line where the dagger cuts, for a moment. */
  private scratch(): void {
    const { mech, scratches } = this;
    const { cut } = mech.arms;
    const oldest = scratches.reduce((old, each) => (each.age > old.age ? each : old));
    const tilt = SCRATCH_TILTS[cut?.step ?? 0];
    const place = (x: number, y: number, z: number) => new Vector3(x, SCRATCH.height + y, z).applyAxisAngle(UP, mech.yaw).add(mech.position);
    const half = SCRATCH.length / 2;
    if (tilt === null) {
      oldest.from = place(0.4, 0, -10);
      oldest.to = place(0.4, 0, -10 - SCRATCH.length);
    } else {
      const angle = MathUtils.degToRad(tilt);
      const [x, y] = [Math.cos(angle) * half, Math.sin(angle) * half];
      oldest.from = place(x, y, -SCRATCH.ahead);
      oldest.to = place(-x, -y, -SCRATCH.ahead);
    }
    // It appears in the moment of the blow.
    const tuning = mech.tuning.weapons.dagger.cuts[cut?.step ?? 0];
    oldest.age = -tuning.time * (tuning.hitMoment - 0.08);
  }

  private drawScratches(seconds: number): void {
    for (const each of this.scratches) {
      each.age += seconds;
      const share = each.age / SCRATCH.seconds;
      each.core.visible = each.halo.visible = share > 0 && share < 1;
      if (!each.core.visible) continue;
      const end = each.from.clone().lerp(each.to, Math.min(1, share * 6));
      const width = (1 - share) ** 1.5;
      stretch(each.core, each.from, end, 0.13 * width);
      stretch(each.halo, each.from, end, 0.42 * width);
    }
  }

  /** The line through the world, also for those who turned the big effects on the screen off. */
  private drawRift(): void {
    const { rift } = this.mech.arms;
    const [core, halo] = this.rift;
    const after = rift ? rift.age - this.mech.tuning.weapons.dagger.reality.snap : Infinity;
    core.visible = halo.visible = after < RIFT.fades;
    if (!rift || !core.visible) return;
    const [from, to] = [-1, 1].map((side) => rift.point.clone().addScaledVector(rift.across, (side * RIFT.length) / 2));
    const width = after < 0 ? 1 : 1 - after / RIFT.fades;
    stretch(core, from, to, 0.35 * width);
    stretch(halo, from, to, 1.3 * width);
  }

  private drawBlade({ tips, blade, seconds }: MechEffectsPicture): void {
    for (const place of this.blade) place.age += seconds;
    if (!blade.cutting) {
      this.blade = [];
      for (const trail of Object.values(this.trails)) trail.draw(null, () => undefined);
      return;
    }
    if (seconds > 0 || this.blade.length === 0) this.blade.unshift({ age: 0, start: blade.start.clone(), tip: tips[blade.kind].clone() });
    this.blade = this.blade.filter(({ age }) => age < TRAIL_SECONDS * 1.5);
    const longest = this.blade[this.blade.length - 1].age;
    this.trails[blade.kind].draw(longest, (ago, [inner, outer]) => {
      const next = Math.max(1, this.blade.findIndex(({ age }) => age >= ago));
      const [newer, older] = [this.blade[next - 1], this.blade[next] ?? this.blade[next - 1]];
      const between = older.age > newer.age ? MathUtils.clamp((ago - newer.age) / (older.age - newer.age), 0, 1) : 0;
      inner.lerpVectors(newer.start, older.start, between);
      outer.lerpVectors(newer.tip, older.tip, between);
    });
  }

  /** Sparks and dust where its feet slide over the ground. */
  private scrape(soles: readonly Vector3[]): void {
    const { mech, sparks, smoke } = this;
    const back = mech.velocity.clone().multiplyScalar(-0.12);
    for (const sole of soles) {
      const point = sole.clone().setY(mech.floor + 0.3);
      sparks.burst(point, FIRE[1], 5, 9, back.clone().setY(9));
      smoke.add(point, back.clone().multiplyScalar(0.4).setY(3.5), DUST, 4.4, 1.5);
    }
  }

  /** Flames below the engines and the feet, fire and smoke behind them, and dust on the ground below. */
  private drawJets({ nozzles, soles, blow, dashing, seconds, time }: MechEffectsPicture): void {
    const { mech, flames, jetFire, smoke } = this;
    const { thrust } = mech;
    [...nozzles, ...soles].forEach((nozzle, i) => {
      const { core, halo } = flames[i];
      const small = i < nozzles.length ? 1 : 0.42;
      const flicker = 1 + 0.13 * Math.sin(time * 61 + i * 2) + 0.09 * Math.sin(time * 97 + i);
      const [length, radius] = [FLAME.length * small * thrust * flicker * (1 + DASH_FLAME * dashing), FLAME.radius * small * (0.6 + 0.4 * thrust)];
      core.visible = halo.visible = thrust > 0.03;
      if (!core.visible) return;
      stretch(core, nozzle, nozzle.clone().addScaledVector(blow, length * 0.55), radius * 0.55);
      stretch(halo, nozzle, nozzle.clone().addScaledVector(blow, length), radius * flicker);
      if (seconds === 0 || i >= nozzles.length || Math.random() > seconds * 60) return;
      const end = nozzle.clone().addScaledVector(blow, length * 0.6);
      const drift = blow.clone().multiplyScalar(26).add(new Vector3().randomDirection().multiplyScalar(3)).addScaledVector(mech.velocity, 0.5);
      jetFire.add(end, drift, FIRE[1 + Math.floor(Math.random() * 3)], 1.7 * thrust, 0.3);
      if (Math.random() < 0.35) smoke.add(end.addScaledVector(blow, 4), drift.multiplyScalar(0.5), SMOKE, 3.4, 1.5);
    });
    const height = mech.position.y - mech.floor;
    if (mech.rushes && height < 1 && seconds > 0) this.scrape(soles);
    if (thrust < 0.1 || height > DUST_HEIGHT || Math.random() > seconds * 34 * (1 - height / DUST_HEIGHT)) return;
    this.kickUpDust(mech.position.clone().setY(mech.floor), 3, 17, 4);
  }
}

function createLight(color: string, opacity: number): MeshBasicMaterial {
  return new MeshBasicMaterial({ color: new Color(color), transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false });
}

/** A flame that gets thinner along Z, one metre long and with a radius of one metre. */
function createFlame(color: string, opacity: number): Mesh {
  const shape = new CylinderGeometry(0.06, 1, 1, 14, 1, true).rotateX(Math.PI / 2);
  const flame = makeGlow(new Mesh(shape, createLight(color, opacity)));
  flame.frustumCulled = false;
  flame.visible = false;
  return flame;
}

/** A ray of light along Z, one metre long and with a radius of one metre. */
function createRay(color: string, opacity: number): Mesh {
  const shape = new CylinderGeometry(1, 1, 1, 12, 1, true).rotateX(Math.PI / 2);
  const material = opacity < 1 ? createLight(color, opacity) : new MeshBasicMaterial({ color, fog: false });
  const ray = makeGlow(new Mesh(shape, material));
  ray.frustumCulled = false;
  ray.visible = false;
  return ray;
}

/** Puts something that is long along Z between two points. */
function stretch(object: Object3D, from: Vector3, to: Vector3, radius: number): void {
  const way = to.clone().sub(from);
  const length = Math.max(0.01, way.length());
  object.position.copy(from).lerp(to, 0.5);
  object.quaternion.setFromUnitVectors(FORWARD, way.divideScalar(length));
  object.scale.set(radius, radius, length);
}
