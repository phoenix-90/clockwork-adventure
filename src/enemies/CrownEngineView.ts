import { Color, IcosahedronGeometry, MathUtils, Mesh, MeshBasicMaterial, PointLight, Vector3, type Object3D, ConeGeometry } from 'three';
import { makeGlow } from '../render/glow';
import { findMetal } from '../render/metal';
import { findPart, findRotors, flashAfterHit, lightsOf, type ModelLibrary } from '../render/ModelLibrary';
import { Puffs } from '../render/Puffs';
import { Sparks, type SparkStyle } from '../render/Sparks';
import { BaronView } from './BaronView';
import { since } from './bossScenes';
import { CrownAttacksView } from './CrownAttacksView';
import { CORE, type CrownEngine } from './CrownEngine';
import { moveTowards, onTorso, poseOf, sunkOf, type CrownPose } from './crownPose';
import { CrownRig } from './CrownRig';
import { BREAKING, DYING, WAKING } from './crownScenes';
import { FINISH } from '../mech/finish';
import { Confetti } from '../render/Confetti';
import type { EnemyPicture } from './EnemiesView';
import { FLAT_LIGHT } from './FloorMark';
import { FlyingPieces } from './FlyingPieces';

/** Old gold: it shines less than other metal. */
const DULL = { roughness: 0.42, metalness: 0.85, envMapIntensity: 1.1 };
const COLD = new Color('#4fe8ff');
const HOT = new Color('#ff7a2a');
const WHITE = new Color('#ffffff');
const FIRE = ['#fff0b0', '#ffb04a', '#ff6a1e', '#e03a10'];
const SMOKE = '#5d5654';
const STEAM = '#efe6dc';
const DUST = '#c2a473';
const BITS: SparkStyle = { size: 0.6, lifetime: 1.1, gravity: 22 };
const CHIMNEYS = [1, 2, 3, 4].map((i) => `chimney_${i}`);
/** From the foot of a chimney to its mouth. */
const CHIMNEY_TOP = 5.6;
const SMOKE_PER_SECOND = 7;
/** Joints that let off steam in the second stage, and fire in the third. */
const JOINTS = ['left_forearm', 'right_forearm', 'left_shin', 'right_shin', 'left_arm', 'right_arm', 'head'];
/** How quickly it moves from one pose to the next, in its scenes and in the fight. */
const POSE_SPEED = { scene: 9, fight: 20 };
/** What the armor is made of, in groups. They all fly off together. */
const ARMOR = 'armor_';
/** Its parts after the explosion, and what comes off each of them first. */
const WRECK: { part: string; without: string[]; speed: number; up: number }[] = [
  { part: 'hips', without: ['torso', 'left_leg', 'right_leg'], speed: 3, up: 6 },
  { part: 'torso', without: ['head', 'boiler', 'left_arm', 'right_arm', 'saw_arm_left', 'saw_arm_right'], speed: 5, up: 13 },
  { part: 'head', without: [], speed: 9, up: 27 },
  { part: 'boiler', without: [], speed: 13, up: 24 },
  ...['left', 'right'].flatMap((side) => [
    { part: `${side}_arm`, without: [`${side}_forearm`], speed: 15, up: 18 },
    { part: `${side}_forearm`, without: [], speed: 20, up: 15 },
    { part: `${side}_leg`, without: [`${side}_shin`], speed: 9, up: 9 },
    { part: `${side}_shin`, without: [], speed: 11, up: 5 },
    { part: `saw_arm_${side}`, without: [], speed: 21, up: 22 },
  ]),
];
const FLASH = { seconds: 0.9, radius: 42 };
/** It blows up again and again: when, in seconds after the first time, how far from its middle, and how big. */
const BLASTS = [
  { at: 0, out: 0, size: 1 },
  { at: 0.18, out: 7, size: 0.7 },
  { at: 0.42, out: 10, size: 0.85 },
  { at: 0.75, out: 8, size: 0.6 },
  { at: 1.15, out: 12, size: 0.5 },
];
/** The light of the explosion on everything around it, and how quickly it fades. */
const BLAZE = { strength: 42000, fades: 1.5 };
/** The ring of sand that the explosion drives over the arena, in metres and m/s. */
const SAND = { from: 10, speed: 62, furthest: 118, puffs: 520, size: 9 };
/** Beams of light out of its cracks, three more with every chimney that goes out. */
const RAYS = { count: 12, length: 34, radius: 1.5 };
/** Where the katana comes out of its back. */
const EXIT = new Vector3(0, 19, 6);
/** The confetti falls around the mech, which stands here, seen from the boss. */
const WINNER = new Vector3(0, 0, -FINISH.away);

/** Draws the Crown Engine, everything that flies off it, and Baron Ferrum. */
export class CrownEngineView {
  readonly parts: Object3D[];
  private readonly model: Object3D;
  private readonly rig: CrownRig;
  private readonly baron: BaronView;
  private readonly attacks: CrownAttacksView;
  private readonly pieces = new FlyingPieces();
  private readonly fire = new Puffs(520, 'fire');
  private readonly smoke = new Puffs(420, 'smoke');
  private readonly sand = new Puffs(SAND.puffs, 'smoke');
  private readonly confetti = new Confetti();
  private readonly rays: Mesh<ConeGeometry, MeshBasicMaterial>[];
  private readonly sparks = new Sparks(BITS, 700);
  private readonly light = new PointLight(HOT, 0, 90);
  private readonly flash = makeGlow(new Mesh(new IcosahedronGeometry(1, 4), new MeshBasicMaterial({ ...FLAT_LIGHT, color: '#ffd890' })));
  private readonly armor: Object3D[] = [];
  private readonly hammer: Object3D;
  private readonly hatch: Object3D;
  private readonly blades: Object3D;
  private readonly core: Object3D;
  private readonly rotors: Object3D[];
  private readonly saws: Object3D[];
  private readonly chimneys: Object3D[];
  private readonly joints: Object3D[];
  private readonly lights: { material: MeshBasicMaterial; ember: boolean; core: boolean }[];
  private shown: CrownPose;
  private last = { armored: true, hammer: true, hatch: true, exploded: false, walked: 0, mood: 'stalking' as CrownEngine['mood'], age: 0 };
  private time = 0;

  constructor(private readonly boss: CrownEngine, library: ModelLibrary) {
    const { model: name } = boss.tuning;
    this.model = library.create(name);
    for (const metal of findMetal(this.model)) Object.assign(metal, DULL);
    const part = (id: string) => findPart(this.model, id, name);
    this.rig = new CrownRig(this.model, name);
    this.model.traverse((piece) => {
      if (piece.name.startsWith(ARMOR) && !(piece instanceof Mesh)) this.armor.push(piece);
    });
    this.hammer = part('hammer');
    this.hatch = part('hatch');
    this.blades = part('blades_left');
    this.core = part('core');
    this.saws = ['left', 'right'].map((side) => part(`rotor_saw_${side}`));
    this.rotors = findRotors(this.model);
    this.chimneys = CHIMNEYS.map(part);
    this.joints = JOINTS.map(part);
    const embers = new Set(this.chimneys.flatMap(lightsOf));
    const inCore = new Set(lightsOf(this.core));
    this.lights = lightsOf(this.model).map((material) => ({ material, ember: embers.has(material), core: inCore.has(material) }));
    this.baron = new BaronView(boss, library, this.rig.torso);
    this.attacks = new CrownAttacksView(boss, library, this.fire, this.smoke, this.sparks);
    this.pieces.onLand = (at, size) => {
      this.smoke.burst(at, DUST, 5, 8 + size * 3, 3 + size * 1.6, 1.4);
      this.sparks.burst(at, '#ffc987', 6, 16);
    };
    makeGlow(this.sparks.mesh);
    this.rays = createRays();
    this.shown = boss.pose;
    this.parts = [this.model, this.pieces.group, this.fire.mesh, this.smoke.mesh, this.sparks.mesh, this.light, this.flash, this.sand.mesh, this.confetti.mesh, ...this.rays, ...this.baron.parts, ...this.attacks.parts];
  }

  update({ blend, seconds }: EnemyPicture): void {
    const { boss, model } = this;
    this.time += seconds;
    // Its last pose is what blows up.
    this.loseParts();
    const sunk = sunkOf(boss);
    model.visible = !boss.exploded && boss.mood !== 'sleeping' && !(boss.mood === 'waking' && boss.moodAge < WAKING.rises);
    model.position.copy(boss.drawPosition(blend)).y -= sunk;
    model.quaternion.copy(boss.drawRotation(blend));
    this.pose(seconds);
    this.showParts();
    model.updateMatrixWorld();
    this.shine();
    flashAfterHit(model, boss.secondsSinceHit);
    this.baron.update(seconds);
    if (seconds > 0) this.letOffSteam(seconds);
    if (seconds > 0) this.showBlows();
    this.attacks.update(blend, seconds, this.time);
    this.drawFlash();
    this.drawEnd(seconds);
    this.pieces.update(seconds, boss.home.y);
    this.last = { armored: boss.armored, hammer: boss.hasHammer, hatch: boss.hasHatch, exploded: boss.exploded, walked: boss.walked, mood: boss.mood, age: boss.moodAge };
    for (const effect of [this.fire, this.smoke, this.sparks, this.sand, this.confetti]) effect.update(seconds);
  }

  private pose(seconds: number): void {
    const { boss, shown, rig } = this;
    const wanted = poseOf(boss);
    const speed = boss.scene ? POSE_SPEED.scene : POSE_SPEED.fight;
    moveTowards(shown, wanted, boss.mood === 'sleeping' ? 1 : 1 - Math.exp(-speed * seconds));
    rig.hold(shown, Math.max(0, boss.walked - this.last.walked), seconds, boss.runs);
    // It breathes, and shakes before it blows up.
    const shakes = boss.mood === 'dying' ? 0.25 * since(boss.moodAge, DYING.chimneys[0], DYING.explodes - DYING.chimneys[0]) : 0;
    this.model.position.x += shakes * Math.sin(this.time * 55);
    this.model.position.y += shakes * 0.4 * Math.sin(this.time * 47);
    rig.torso.rotation.x += 0.012 * Math.sin(this.time * 1.7);
    this.rotors.forEach((rotor) => {
      const quick = rotor.name.startsWith('rotor_saw') ? 14 : 1.2 + 6 * boss.ignited;
      if (rotor.name === 'rotor_core') rotor.rotation.z += quick * seconds;
      else rotor.rotation.x += quick * seconds;
    });
  }

  private showParts(): void {
    const { boss, blades, rig, saws } = this;
    for (const piece of this.armor) piece.visible = boss.armored;
    this.hammer.visible = boss.hasHammer;
    this.hatch.visible = boss.hasHatch;
    blades.visible = boss.ignited > 0;
    blades.scale.setScalar(Math.max(0.05, boss.ignited));
    const out = boss.sawsOut;
    for (const arm of Object.values(rig.sawArms)) {
      arm.visible = out > 0;
      arm.scale.setScalar(Math.max(0.05, out));
    }
    saws.forEach((saw, i) => (saw.visible = !boss.saws.some(({ side, way }) => way >= 0 && side === (i ? 1 : -1))));
  }

  /** Armor, hammer and hatch fly off at their moment, and in the end all of it. */
  private loseParts(): void {
    const { boss, last, pieces } = this;
    // Whatever lies around would be in the way of the camera in the last scene.
    if ((!boss.secondStage || boss.mood === 'dying') && last.mood !== boss.mood && pieces.group.children.length > 0) pieces.clear();
    const middle = this.rig.torso.getWorldPosition(new Vector3());
    middle.y += 5;
    const away = (piece: Object3D, speed: number, up: number) => {
      const way = piece.getWorldPosition(new Vector3()).sub(middle).setY(0);
      if (way.lengthSq() < 0.5) way.copy(boss.facing);
      return way.normalize().multiplyScalar(speed * (0.8 + 0.5 * Math.random())).setY(up * (0.8 + 0.5 * Math.random()));
    };
    if (last.armored && !boss.armored) {
      for (const piece of this.armor) pieces.launch(piece, away(piece, 26, 17), 3 + 4 * Math.random(), { stays: 26 });
      this.burst(middle, 60, STEAM);
    }
    if (last.hammer && !boss.hasHammer) pieces.launch(this.hammer, away(this.hammer, 4, 1), 0.5, { stays: 40 });
    if (last.hatch && !boss.hasHatch) {
      pieces.launch(this.hatch, boss.facing.multiplyScalar(30).setY(13), 5, { stays: 40 });
      this.burst(middle, 30, STEAM);
    }
    if (!last.exploded && boss.exploded) {
      for (const { part, without, speed, up } of WRECK) {
        const piece = findPart(this.model, part, boss.tuning.model);
        const way = away(piece, speed, up);
        // The hat will land in front of it. Nothing may lie in the way there.
        const ahead = way.dot(boss.facing);
        if (ahead > -0.2 * speed) way.addScaledVector(boss.facing, -Math.abs(ahead) - Math.max(0, ahead) - 0.4 * speed);
        pieces.launch(piece, way, 1.5 + 3 * Math.random(), { burnt: true, without });
      }
    }
  }

  private burst(at: Vector3, speed: number, color: string): void {
    this.smoke.burst(at, color, 34, speed * 0.6, 9, 1.4);
    this.sparks.burst(at, '#ffc987', 90, speed);
  }

  private shine(): void {
    const { boss, time } = this;
    const { mood, moodAge: age } = boss;
    const wakes = mood === 'sleeping' ? 0 : mood === 'waking' ? since(age, WAKING.lights, 0.35) : 1;
    const goesOut = mood === 'dying' ? 1 - since(age, DYING.chimneys[0], DYING.chimneys[3] - DYING.chimneys[0]) * (0.75 + 0.25 * Math.sin(time * 37)) : 1;
    const stunned = mood === 'stunned' ? (Math.sin(time * 30) > 0 ? 0.25 : 0.8) : 1;
    const glow = COLD.clone().lerp(HOT, boss.ignited);
    const strength = wakes * goesOut * stunned * (1 + 0.9 * boss.winding) * (0.94 + 0.06 * Math.sin(time * 9));
    const wounded = Math.max(0, 1 - boss.secondsSinceWeakHit / 0.25);
    // An open core flares, so that you see where to strike.
    const flares = boss.exposed ? 1.5 + 0.9 * Math.sin(time * 14) : 0;
    const swells = mood === 'dying' ? 3 * since(age, DYING.chimneys[3], DYING.explodes - DYING.chimneys[3]) : 0;
    this.lights.forEach(({ material, ember, core }) => {
      if (ember) material.color.copy(HOT).multiplyScalar(wakes * goesOut * (0.9 + 0.1 * Math.sin(time * 11)) + (mood === 'stunned' ? 1.6 : 0));
      else if (core) material.color.copy(glow).multiplyScalar(strength * (1 + boss.ignited) + flares + swells).lerp(WHITE, wounded * 0.7);
      else material.color.copy(glow).multiplyScalar(strength + swells * 0.4);
    });
    this.light.position.copy(boss.position).add(onTorso(this.shown, CORE).applyQuaternion(boss.rotation));
    this.light.color.copy(glow);
    this.light.distance = boss.exploded ? 160 : 90;
    this.light.intensity = boss.exploded ? (boss.alive ? BLAZE.strength * Math.exp(-BLAZE.fades * (age - DYING.explodes)) : 0) : (boss.beams ? 5200 : 2400 * boss.ignited * strength) + 900 * flares + 5000 * swells;
  }

  private letOffSteam(seconds: number): void {
    const { boss, smoke, fire } = this;
    if (!this.model.visible) {
      if (boss.exploded) this.smoulder(seconds);
      return;
    }
    const { mood, moodAge: age } = boss;
    this.chimneys.forEach((chimney, i) => {
      const out = mood === 'dying' && age > DYING.chimneys[i];
      if (out || (mood === 'waking' && age < WAKING.lights) || Math.random() > SMOKE_PER_SECOND * (1 + 0.6 * boss.stage) * seconds) return;
      smoke.add(chimney.localToWorld(new Vector3(0, CHIMNEY_TOP, 0)), new Vector3(Math.random() * 4 - 2, 14, Math.random() * 4 - 2), SMOKE, 5, 2.2);
    });
    if (mood === 'dying') {
      const at = DYING.chimneys.findIndex((moment) => this.last.age < moment && age >= moment);
      if (at >= 0) smoke.burst(this.chimneys[at].localToWorld(new Vector3(0, CHIMNEY_TOP, 0)), '#38302e', 14, 12, 7, 2);
    }
    const steams = mood === 'breaking' && age > BREAKING.steams && age < BREAKING.bursts;
    const rate = steams ? 95 : boss.stage === 1 ? 0 : boss.stage === 2 ? 7 : 12;
    if (Math.random() < rate * seconds + (steams ? 0.3 : 0)) {
      const joint = this.joints[Math.floor(Math.random() * this.joints.length)].getWorldPosition(new Vector3());
      const away = new Vector3().randomDirection().multiplyScalar(steams ? 22 : 7);
      if (boss.stage === 3 && Math.random() < 0.6) fire.add(joint, away.setY(6), FIRE[1 + Math.floor(Math.random() * 3)], 2.2, 0.6);
      else smoke.add(joint, away, STEAM, steams ? 6 : 3, 1);
    }
    if (mood === 'dying' && age > DYING.pierced && Math.random() < 22 * seconds) {
      const place = new Vector3().randomDirection().multiply(new Vector3(6, 9, 5)).add(boss.middle);
      fire.burst(place, FIRE[Math.floor(Math.random() * 4)], 3, 10, 4, 0.5);
      this.sparks.burst(place, '#ffc987', 8, 24);
    }
  }

  private smoulder(seconds: number): void {
    const { boss, smoke, fire } = this;
    const since = boss.alive ? boss.moodAge - DYING.explodes : 20;
    const place = () => boss.position.clone().add(new Vector3((Math.random() - 0.5) * 14, 1 + Math.random() * 3, (Math.random() - 0.5) * 14));
    if (Math.random() < 9 * seconds) smoke.add(place(), new Vector3(1.5, 9, 0), SMOKE, 7, 3);
    if (Math.random() < 26 * seconds * Math.max(0, 1 - since / 16)) fire.add(place(), new Vector3(0, 6, 0), FIRE[1 + Math.floor(Math.random() * 3)], 3.4, 0.7);
  }

  /** Dust and sparks where it hits the sand. */
  private showBlows(): void {
    const { boss, last, smoke, sparks } = this;
    const ahead = (metres: number) => boss.position.clone().addScaledVector(boss.facing, metres);
    const strikes = (at: Vector3, heavy: number) => {
      smoke.burst(at.setY(boss.home.y + 1), DUST, Math.round(16 * heavy), 26 * heavy, 7 * heavy, 1.3);
      sparks.burst(at, '#ffc987', Math.round(34 * heavy), 34);
    };
    if (boss.runs && Math.random() < 0.6) smoke.burst(ahead(-3).setY(boss.home.y + 1), DUST, 1, 10, 6, 1.1);
    if (boss.mood === last.mood) return;
    if (boss.mood === 'resting') {
      if (boss.struckWith === 'smashing') strikes(ahead(boss.tuning.smash.ahead), 1);
      if (boss.struckWith === 'leaping') strikes(ahead(0), 1.7);
      if (boss.struckWith === 'calling') strikes(ahead(12), 0.8);
    }
    if (boss.mood === 'stunned') {
      strikes(ahead(7), 1.4);
      this.burst(ahead(6).setY(boss.home.y + 20), 40, STEAM);
    }
  }

  /** Everything that only happens in its last scene. */
  private drawEnd(seconds: number): void {
    const { boss, last, fire, smoke, sparks, sand, rays, confetti } = this;
    const dies = boss.mood === 'dying';
    if (!dies || !boss.exploded) sand.mesh.visible = false;
    if (!dies) confetti.stop();
    const age = boss.moodAge;
    const before = last.mood === 'dying' ? last.age : 0;
    const happens = (moment: number) => dies && before < moment && age >= moment;

    const core = boss.position.clone().add(onTorso(this.shown, CORE).applyQuaternion(boss.rotation));
    rays.forEach((ray, i) => {
      const [first, opens] = [DYING.chimneys[Math.floor(i / 3)], since(age, DYING.chimneys[Math.floor(i / 3)] + 0.12 * (i % 3), 0.3)];
      ray.visible = dies && !boss.exploded && age > first && opens > 0;
      if (!ray.visible) return;
      const flickers = 0.75 + 0.25 * Math.sin(this.time * 19 + i * 2.1);
      ray.position.copy(core);
      ray.scale.set(opens * flickers, opens * (0.75 + 0.25 * flickers), opens * flickers);
      ray.material.opacity = 0.3 * opens * flickers;
    });

    if (happens(DYING.pierced)) {
      const exit = boss.position.clone().add(onTorso(this.shown, EXIT).applyQuaternion(boss.rotation));
      sparks.burst(exit, '#ffe2a8', 150, 34, boss.facing.multiplyScalar(-26));
      for (const color of FIRE) fire.burst(exit, color, 6, 20, 5, 0.6);
      smoke.burst(exit, STEAM, 14, 22, 7, 1);
    }
    for (const { at, out, size } of BLASTS) {
      // Whoever skips the scene only gets the wreck.
      if (!happens(DYING.explodes + at) || !boss.alive) continue;
      const place = boss.position.clone().add(new Vector3().randomDirection().multiplyScalar(out));
      place.y += 16 + 4 * at;
      for (const color of FIRE) fire.burst(place, color, Math.round(32 * size), 52 * size, 20 * size, 1.5);
      smoke.burst(place, '#4a4442', Math.round(36 * size), 34 * size, 22 * size, 3.4);
      sparks.burst(place, '#ffc987', Math.round(260 * size), 66 * size);
    }
    const wave = SAND.from + SAND.speed * (age - DYING.explodes);
    if (dies && boss.exploded && boss.alive) sand.mesh.visible = true;
    if (sand.mesh.visible && wave < SAND.furthest) {
      for (let i = 0; i < 420 * seconds; i++) {
        const angle = Math.random() * 2 * Math.PI;
        const way = new Vector3(Math.sin(angle), 0, Math.cos(angle));
        sand.add(boss.position.clone().addScaledVector(way, wave * (0.94 + 0.06 * Math.random())).setY(boss.home.y + 1), way.multiplyScalar(SAND.speed * 0.8).setY(5 + 6 * Math.random()), DUST, SAND.size, 1.2);
      }
    }
    if (happens(DYING.cheers)) confetti.start(WINNER.clone().applyQuaternion(boss.rotation).add(boss.position).setY(boss.home.y));
  }

  private drawFlash(): void {
    const { boss, flash } = this;
    const share = boss.exploded && boss.alive ? MathUtils.clamp((boss.moodAge - DYING.explodes) / FLASH.seconds, 0, 1) : 1;
    flash.visible = share < 1;
    flash.position.copy(boss.position).y += 18;
    flash.scale.setScalar(FLASH.radius * (0.15 + 0.85 * Math.sqrt(share)));
    flash.material.opacity = 0.9 * (1 - share) ** 1.4;
  }
}

/** They start at a point and get wider, each in another direction. */
function createRays(): Mesh<ConeGeometry, MeshBasicMaterial>[] {
  const { count, length, radius } = RAYS;
  const shape = new ConeGeometry(radius, length, 7, 1, true).translate(0, -length / 2, 0);
  return Array.from({ length: count }, (_, i) => {
    const ray = new Mesh(shape, new MeshBasicMaterial({ ...FLAT_LIGHT, color: i % 2 ? '#ffd890' : '#ff9a4a' }));
    // Evenly around it, in an order that looks like chance.
    const [up, angle] = [1 - (2 * (i + 0.5)) / count, i * 2.4];
    const flat = Math.sqrt(1 - up * up);
    const way = new Vector3(Math.cos(angle) * flat, up, Math.sin(angle) * flat);
    ray.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), way);
    return makeGlow(ray);
  });
}
