import { MathUtils, Vector3 } from 'three';
import type { Attacker, Battlefield } from '../combat/Battlefield';
import type { LastBossEvent } from '../combat/events';
import { randomIn, type Range } from '../core/range';
import type { HitShape } from '../physics/PhysicsWorld';
import type { Triple } from '../world/roomData';
import { BossPart, type Boss } from './Boss';
import { since, type BossScene, type SceneName } from './bossScenes';
import { GiantWave, hitGiant, hookTip, sawAt, type Hook, type Piston, type Saw, type Shell } from './crownAttacks';
import { onTorso, poseOf, sunkOf, type CrownPose } from './crownPose';
import { BREAKING, DYING, IGNITING, SCENE_LENGTHS, WAKING } from './crownScenes';
import { paceAt } from '../mech/finish';
import type { EnemyMind, Prey } from './Enemy';
import type { WaveTuning } from './ShockWave';
import { Walker, type WalkerTuning } from './Walker';

/** What all attacks have. */
interface AttackTuning {
  damage: number;
  /** Seconds of warning before it strikes. */
  windup: number;
  /** Seconds until it can use this attack again. */
  wait: number;
  /** Seconds in which it does nothing afterwards. */
  recovery: number;
  /** Speed in m/s. */
  push: number;
}

export interface CrownEngineTuning extends WalkerTuning {
  pistonModel: string;
  shellModel: string;
  hatModel: string;
  /** Degrees per second. */
  turnSpeed: number;
  /** Seconds between two attacks. */
  pause: number;
  /** Damage to its weak spots counts this many times. */
  weakness: number;
  /** Seconds that it lies there after it ran into the wall. */
  stunTime: number;
  /** How many times as fast its warnings and its breaks are when it is nearly destroyed. */
  fury: { warnings: number; breaks: number };
  /** At these shares of its health its second and its third stage begin. */
  stages: [second: number, third: number];
  /** It stays this near to the middle of the arena. A charge ends at the wall. */
  edge: number;
  wall: number;
  /** The hammer comes down `ahead` of it, and a ring runs over the sand. */
  smash: AttackTuning & { range: number; ahead: number; radius: number };
  ring: WaveTuning;
  swing: AttackTuning & { range: number; reach: number; arcDegrees: number };
  volley: AttackTuning & { nearest: number; count: number; every: number; radius: number; spread: number; flightTime: number };
  charge: AttackTuning & { nearest: number; speed: number; radius: number };
  saws: AttackTuning & { nearest: number; every: number; speed: number; past: number; radius: number };
  hook: AttackTuning & { nearest: number; range: number; speed: number; radius: number; pull: number };
  /** Each piston comes up `warning` seconds after its circle, and stays up for `stays` seconds. */
  pistons: AttackTuning & { count: number; every: number; radius: number; height: number; warning: number; stays: number };
  /** Its shadow follows you until `lock` seconds before it lands. */
  leap: AttackTuning & { nearest: number; furthest: number; flight: number; lock: number; height: number; radius: number };
  /** Quick cuts with the blades on its arm, and it comes closer with each. */
  combo: AttackTuning & { range: number; count: number; every: number; reach: number; arcDegrees: number; step: number };
  /** Hot steam out of its core. It sweeps from one side to the other. Get higher than `height`. */
  beam: AttackTuning & { range: number; time: number; sweepDegrees: number; height: number; radius: number };
  rain: AttackTuning & { count: number; every: number; radius: number; spread: number; flightTime: Range };
  /** Molten brass around the edge, further out than `radius`. */
  flood: { radius: number; from: number; damage: number; every: number };
}

export type CrownAttack =
  | 'smashing' | 'swinging' | 'volleying' | 'charging'
  | 'sawing' | 'hooking' | 'calling' | 'leaping'
  | 'comboing' | 'beaming' | 'raining';
type Mood = 'sleeping' | 'stalking' | CrownAttack | 'resting' | 'stunned' | SceneName;

const ATTACKS: Record<CrownAttack, 'smash' | 'swing' | 'volley' | 'charge' | 'saws' | 'hook' | 'pistons' | 'leap' | 'combo' | 'beam' | 'rain'> = {
  smashing: 'smash',
  swinging: 'swing',
  volleying: 'volley',
  charging: 'charge',
  sawing: 'saws',
  hooking: 'hook',
  calling: 'pistons',
  leaping: 'leap',
  comboing: 'combo',
  beaming: 'beam',
  raining: 'rain',
};
/** What it can do in each stage. In the third one its hammer is gone. */
const BY_STAGE: Record<1 | 2 | 3, readonly CrownAttack[]> = {
  1: ['smashing', 'swinging', 'volleying', 'charging'],
  2: ['smashing', 'swinging', 'volleying', 'charging', 'sawing', 'hooking', 'calling', 'leaping'],
  3: ['comboing', 'beaming', 'raining', 'charging', 'sawing', 'hooking', 'calling', 'leaping'],
};
/** With these it hits you when you stand next to it, and it likes them best then. */
const CLOSE: readonly CrownAttack[] = ['smashing', 'swinging', 'comboing'];
const CLOSE_SHARE = 0.55;
/** After these its core lies open in the third stage. */
const OPENS_CORE: readonly CrownAttack[] = ['comboing', 'beaming', 'raining', 'leaping'];

/** It stops following you this long before it strikes, so that a dash aside helps. */
const LOCK_SECONDS = 0.3;
/** It walks up to you until it is this near. */
const NEAREST = 19;
const MOST_ASKEW = 0.8;
const HEAD_TURN = 0.9;
/** Metres between two of its steps, and how far a leg moves when it turns by one radian. */
export const STRIDE = 9;
const TURN_STEPS = 5;
/** The mech can jump over everything that it swings. */
const BLOW_HEIGHT = 16;
/** Its hook and its saws fly at the height of your chest. This far above or below it they miss. */
const FLYING_HEIGHT = 11;
/** The mech is this wide, for whatever flies past it. */
const GIANT_RADIUS = 4;
/** On molten brass, you are safe above this height. */
const FLOOD_HEIGHT = 2;
/** Pistons that shoot up around it in the scene of its second stage. */
const SHOWN_PISTONS = { count: 10, radius: 30 };
/** Its hit boxes wait here while nothing can hit it. */
const AWAY = new Vector3(0, -500, 0);

/** In its model, in metres. */
export const TRUMPETS = [new Vector3(-2.6, 17.4, -5), new Vector3(2.6, 17.4, -5)];
export const CORE = new Vector3(0, 19, -3);
/** Where the feet of the baron are. */
export const SEAT = new Vector3(0, 21.28, -2.05);
/** The end: he flies over the stands, and nobody finds out where to. Seen from the boss, in m/s. */
const FLIGHT = { ahead: new Vector3(15, 0, 23), up: 41, gravity: 12.5, height: 22 };
export const SAW_HANDS = [new Vector3(-6, 27, -5), new Vector3(6, 27, -5)];
const HOOK_HAND = new Vector3(-6, 19, -9);
const SKY = new Vector3(0, 33, 4);

type PartName = 'torso' | 'boiler' | 'core' | 'head' | 'hips' | 'legs';
const PARTS: { name: PartName; size: Triple; at: Vector3 }[] = [
  { name: 'boiler', size: [6, 8.5, 4.4], at: new Vector3(0, 20.6, 4.6) },
  { name: 'core', size: [4, 4, 3], at: new Vector3(0, 19, -2.8) },
  { name: 'head', size: [3.4, 5, 3.6], at: new Vector3(0, 28.4, -0.6) },
  { name: 'hips', size: [9, 5, 6.5], at: new Vector3(0, 14, 0) },
  { name: 'legs', size: [9.6, 11.6, 5], at: new Vector3(0, 5.8, 0) },
];
const TORSO = new Vector3(0, 21.6, 0);
const UP = new Vector3(0, 1, 0);

/** The last boss: Baron Ferrum in a mech that is even bigger than yours. It fights only the mech, and in three stages. */
export class CrownEngine extends Walker implements Boss {
  readonly kind = 'crownEngine';
  protected override readonly seesThroughCloak = true;
  readonly titles = { name: WAKING.title, end: DYING.title };
  mood: Mood = 'stalking';
  /** Seconds since the mood changed. They run faster while it rages. */
  moodAge = 0;
  readonly partOf = this;
  readonly bulk = 5;
  stage: 1 | 2 | 3 = 1;
  secondsSinceWeakHit = Infinity;
  /** What it did last, while it still rests from it. */
  struckWith: CrownAttack | null = null;
  restsFor = 0;
  /** In radians, to its left. */
  headTurn = 0;
  beamTurn = 0;
  waves: GiantWave[] = [];
  shells: Shell[] = [];
  pistons: Piston[] = [];
  saws: Saw[] = [];
  hook: Hook | null = null;
  /** While it is in the air, and where it will land. */
  leap: { from: Vector3; to: Vector3; age: number } | null = null;
  private readonly parts: BossPart[];
  /** How old its attack was when it struck. */
  private struckAt = 0;
  private untilNext = 0;
  private lastAttack: CrownAttack | null = null;
  private readonly waits = new Map<CrownAttack, number>();
  /** Has the attack that goes on now already hurt you, or already happened? */
  private done = false;
  /** How many shells or cuts there were in this attack. */
  private counted = 0;
  private sweepSide = 1;
  private untilBurn = 0;
  private lastStep = 0;

  constructor(
    home: Vector3,
    override readonly tuning: CrownEngineTuning,
    battlefield: Battlefield,
    turn = 0,
  ) {
    super(home, tuning, battlefield, turn);
    this.parts = PARTS.map(({ name, size }) => new BossPart(this, battlefield.physics.addHitBox(new Vector3(...size), true), () => this.isWeakAt(name)));
    for (const part of this.parts) battlefield.add(part);
    this.reset();
  }

  /** What you hit there is one of its hit boxes. */
  partCalled(name: PartName): BossPart {
    return this.parts[PARTS.findIndex((part) => part.name === name)];
  }

  override get middle(): Vector3 {
    return this.toWorld(onTorso(this.pose, TORSO));
  }

  get pose(): CrownPose {
    return poseOf(this);
  }

  get breaksAt(): number {
    return this.tuning.stages[0];
  }

  get breaksAgainAt(): number {
    return this.tuning.stages[1];
  }

  get secondStage(): boolean {
    return this.stage > 1;
  }

  get attack(): number {
    return Math.max(...Object.values(ATTACKS).map((name) => this.tuning[name].damage));
  }

  override get mind(): EnemyMind {
    return this.mood === 'stunned' ? 'stunned' : super.mind;
  }

  /** It only counts as destroyed when the cut scene of its end is over. */
  override get alive(): boolean {
    return super.alive || (this.mood === 'dying' && this.moodAge < DYING.length);
  }

  /** True from the moment it blows up. Only its wreck is left. */
  get exploded(): boolean {
    return this.mood === 'dying' && this.moodAge >= DYING.explodes;
  }

  get beaten(): boolean {
    return this.mood === 'dying' && this.moodAge >= DYING.gates;
  }

  get scene(): BossScene | null {
    const { mood, moodAge } = this;
    return isScene(mood) && this.alive ? { name: mood, age: moodAge, length: SCENE_LENGTHS[mood] } : null;
  }

  get sceneSpeed(): number {
    return this.mood === 'dying' ? paceAt(this.moodAge) : 1;
  }

  get quake(): number {
    if (this.mood !== 'dying') return 0;
    const [first] = DYING.chimneys;
    const blast = this.moodAge - DYING.explodes;
    return blast < 0 ? 0.2 * since(this.moodAge, first, DYING.explodes - first) : Math.exp(-2.4 * blast);
  }

  /** The baron stands in its chest, until the explosion throws him over the stands. */
  get driver(): { position: Vector3; facing: Vector3 } {
    const { ahead, up, gravity, height } = FLIGHT;
    if (!this.exploded) return { position: this.toWorld(onTorso(this.pose, SEAT)), facing: this.facing };
    const age = this.moodAge - DYING.explodes;
    const facing = ahead.clone().applyQuaternion(this.rotation);
    return { position: this.position.clone().addScaledVector(facing, age).setY(this.position.y + height + up * age - 0.5 * gravity * age * age), facing: facing.normalize() };
  }

  /** Nothing can hurt it before the fight and in its cut scenes. */
  get untouchable(): boolean {
    return this.mood === 'sleeping' || isScene(this.mood);
  }

  /** The attack that you see now, also while it rests from it. */
  get doing(): CrownAttack | null {
    return isAttack(this.mood) ? this.mood : this.mood === 'resting' ? this.struckWith : null;
  }

  /** Seconds since the warning of this attack began. */
  get doingAge(): number {
    return this.mood === 'resting' ? this.struckAt + this.moodAge : this.moodAge;
  }

  /** From 0 (unhurt) to 1 (nearly destroyed). */
  get fury(): number {
    return 1 - this.health.share;
  }

  /** From 0 to 1 while an attack is about to come. */
  get winding(): number {
    return isAttack(this.mood) ? Math.min(1, this.moodAge / this.tuning[ATTACKS[this.mood]].windup) : 0;
  }

  /** True while its core is open, so that hits there count twice. */
  get exposed(): boolean {
    return this.stage === 3 && this.mood === 'resting' && this.struckWith !== null && OPENS_CORE.includes(this.struckWith);
  }

  /** True while steam shoots out of its core. */
  get beams(): boolean {
    const { windup, time } = this.tuning.beam;
    return this.mood === 'beaming' && this.moodAge >= windup && this.moodAge < windup + time;
  }

  /** True while it runs into you, and not while it warns you. */
  get runs(): boolean {
    return this.mood === 'charging' && this.moodAge >= this.tuning.charge.windup;
  }

  /** Its armor flies off in the scene of its second stage. */
  get armored(): boolean {
    return this.stage === 1 || (this.mood === 'breaking' && this.moodAge < BREAKING.bursts);
  }

  /** From 0 to 1: how far the arms with the saws are out. */
  get sawsOut(): number {
    if (this.mood === 'breaking') return since(this.moodAge, BREAKING.unfolds, BREAKING.unfolded - BREAKING.unfolds);
    return this.stage > 1 ? 1 : 0;
  }

  get hasHammer(): boolean {
    return this.stage < 3 || (this.mood === 'igniting' && this.moodAge < IGNITING.loses);
  }

  get hasHatch(): boolean {
    return this.stage < 3 || (this.mood === 'igniting' && this.moodAge < IGNITING.opens);
  }

  /** From 0 to 1: how much its core burns. */
  get ignited(): number {
    if (this.mood === 'igniting') return since(this.moodAge, IGNITING.ignites, 0.5);
    return this.stage === 3 ? 1 : 0;
  }

  /** From 0 to 1: how far the molten brass has come over the edge of the sand. */
  get flooded(): number {
    if (this.mood === 'igniting') return since(this.moodAge, IGNITING.floods, IGNITING.flooded - IGNITING.floods);
    if (this.mood === 'dying') return 1 - since(this.moodAge, DYING.explodes, 3);
    return this.stage === 3 ? 1 : 0;
  }

  /** Where the steam comes out of its core, and where it goes. */
  get beam(): { from: Vector3; ahead: Vector3 } {
    const from = this.toWorld(onTorso(this.pose, CORE));
    const ahead = this.facing.applyAxisAngle(UP, this.beamTurn);
    const { height, range } = this.tuning.beam;
    return { from, ahead: ahead.setY((height * 0.5 - (from.y - this.position.y)) / range).normalize() };
  }

  override owns(hitBox: HitShape): boolean {
    return super.owns(hitBox) || this.parts.some((part) => part.hitBox === hitBox);
  }

  override takeHit(damage: number, push: Vector3, attacker: Attacker = 'player'): void {
    if (this.untouchable || !this.alive) return;
    const { current, max } = this.health;
    // However hard you hit it, you see all of its stages.
    const left = current - (this.stage < 3 ? this.tuning.stages[this.stage - 1] * max : 0);
    const ends = damage >= left;
    // Before the hit, so that it stays alive for its last scene.
    if (ends && this.stage === 3) this.die();
    super.takeHit(Math.min(damage, left), push, attacker);
    if (ends && this.stage < 3) this.breakOpen();
  }

  /** Much too heavy to be stopped by a shock. */
  override shock(): void {}

  /** Begins an attack now. Usually it chooses by itself. */
  start(attack: CrownAttack, { chest }: Prey): void {
    this.become(attack);
    this.lastAttack = attack;
    this.waits.set(attack, this.tuning[ATTACKS[attack]].wait);
    // The steam starts on the other side, so that you see it come.
    this.sweepSide = this.toLocal(chest).x > 0 ? 1 : -1;
    this.tell(attack === 'charging' ? 'crownCharges' : 'crownWinds');
  }

  sleep(): void {
    this.become('sleeping');
    this.placeParts();
  }

  wake(): void {
    this.become('waking');
  }

  skipScene(): void {
    if (this.scene) this.endScene();
  }

  /** You were destroyed. It begins the stage that it is in again. */
  retry(): void {
    if (this.untouchable) return;
    const { max } = this.health;
    this.health.current = this.stage === 1 ? max : this.tuning.stages[this.stage - 2] * max;
    this.clearAttacks();
    this.waits.clear();
    this.standInMiddle();
    this.untilNext = 1.6;
    this.become('stalking');
    this.placeParts();
  }

  /** It ran into the wall. */
  stun(): void {
    this.become('stunned');
    this.tell('crownCrashes');
  }

  protected act(dt: number, prey: Prey): void {
    const ageBefore = this.moodAge;
    this.moodAge += dt * this.tempo;
    this.secondsSinceWeakHit += dt;
    for (const [attack, wait] of this.waits) this.waits.set(attack, wait - dt);
    this.moveAttacks(dt);
    this.burnFeet(dt);
    const { mood } = this;
    if (isScene(mood)) this.playScene(mood, ageBefore);
    else if (mood === 'stalking') this.stalk(dt, prey);
    else if (mood === 'resting') this.goOnAfter(this.restsFor);
    else if (mood === 'stunned') this.goOnAfter(this.tuning.stunTime);
    else if (mood !== 'sleeping') this.fight(mood, dt, prey);
    if (Math.abs(this.walked - this.lastStep) > STRIDE) {
      this.lastStep = this.walked;
      this.tell('crownSteps', this.position);
    }
    this.placeParts();
  }

  protected override goHome(): void {
    super.goHome();
    this.clearAttacks();
    this.waits.clear();
    this.stage = 1;
    this.untilNext = 0;
    this.lastAttack = null;
    this.headTurn = 0;
    this.secondsSinceWeakHit = Infinity;
    this.become('stalking');
    this.placeParts();
  }

  protected override setSolid(solid: boolean): void {
    super.setSolid(solid);
    for (const { hitBox } of this.parts) hitBox.setSolid(solid);
  }

  /** Nothing pushes it. */
  protected override knockBack(): void {}

  /** The sand is flat, and there is nothing on it. It only has to stay away from the edge. */
  protected override move(step: Vector3): boolean {
    if (step.lengthSq() === 0) return false;
    const next = this.position.clone().add(step);
    const [before, after] = [this.position, next].map(({ x, z }) => Math.hypot(x - this.home.x, z - this.home.z));
    if (after > (this.runs ? this.tuning.wall : this.tuning.edge) && after > before) return false;
    this.position.copy(next);
    return true;
  }

  /** How fast it goes through its mood. It gets a little faster with every hit. */
  private get tempo(): number {
    const { warnings, breaks } = this.tuning.fury;
    if (isAttack(this.mood)) return MathUtils.lerp(1, warnings, this.fury);
    return this.mood === 'resting' ? MathUtils.lerp(1, breaks, this.fury) : 1;
  }

  private isWeakAt(part: PartName): boolean {
    if (part === 'core') return this.exposed;
    if (part !== 'boiler' || this.mood !== 'stunned') return false;
    // Its body is in the way from the front.
    const from = this.battlefield.giant?.position;
    return from !== undefined && from.clone().sub(this.position).dot(this.facing) < 0;
  }

  private tell(type: LastBossEvent, point: Vector3 = this.middle): void {
    this.battlefield.events.emit({ type, point: point.clone() });
  }

  private become(mood: Mood): void {
    this.mood = mood;
    this.moodAge = 0;
    this.done = false;
    this.counted = 0;
    this.beamTurn = 0;
    if (mood !== 'resting') this.struckWith = null;
  }

  private rest(attack: CrownAttack): void {
    const age = this.moodAge;
    const turn = this.beamTurn;
    this.become('resting');
    this.beamTurn = turn;
    this.struckWith = attack;
    this.struckAt = age;
    this.restsFor = this.tuning[ATTACKS[attack]].recovery;
  }

  private goOnAfter(seconds: number): void {
    if (this.moodAge < seconds) return;
    const { fury, pause } = this.tuning;
    this.untilNext = pause / MathUtils.lerp(1, fury.breaks, this.fury);
    this.become('stalking');
  }

  private clearAttacks(): void {
    this.waves = [];
    this.shells = [];
    this.pistons = [];
    this.saws = [];
    this.hook = null;
    this.leap = null;
    this.position.y = this.floor;
  }

  private get floor(): number {
    return this.home.y;
  }

  private standInMiddle(): void {
    this.position.copy(this.home);
    this.turnBy(this.turnToHomeView);
  }

  // Its scenes.

  private breakOpen(): void {
    this.clearAttacks();
    this.stage = this.stage === 1 ? 2 : 3;
    this.headTurn = 0;
    this.become(this.stage === 2 ? 'breaking' : 'igniting');
    this.tell('crownCrashes');
  }

  /** Its last scene is always in the middle of the arena, where the mech comes from the way in. */
  private die(): void {
    this.clearAttacks();
    this.standInMiddle();
    this.headTurn = 0;
    this.become('dying');
  }

  private playScene(scene: SceneName, ageBefore: number): void {
    const { moodAge } = this;
    const at = (moment: number, then: () => void) => {
      if (ageBefore < moment && moodAge >= moment) then();
    };
    if (scene === 'waking') {
      at(WAKING.greets, () => this.tell('crowdCheers'));
      at(WAKING.drops, () => this.tell('crownOpens', this.position));
      at(WAKING.rises, () => this.tell('crownRises', this.position));
      at(WAKING.stands, () => this.tell('crownSteps', this.position));
      at(WAKING.lights, () => this.tell('crownLights'));
      at(WAKING.roars, () => this.roar());
    } else if (scene === 'breaking') {
      at(BREAKING.kneels, () => this.tell('crownLands', this.position));
      at(BREAKING.steams, () => this.tell('crownSteams'));
      at(BREAKING.bursts, () => this.tell('crownBursts'));
      at(BREAKING.unfolds, () => this.tell('crownWinds'));
      at(BREAKING.pistons, () => this.showPistons());
      at(BREAKING.roars, () => this.roar());
    } else if (scene === 'igniting') {
      at(IGNITING.staggers, () => this.tell('crownWinds'));
      at(IGNITING.loses + 0.8, () => this.tell('crownLands', this.position));
      for (const kick of IGNITING.kicks) at(kick, () => this.tell('crownClangs'));
      at(IGNITING.opens, () => this.tell('crownBursts'));
      at(IGNITING.ignites, () => this.tell('crownIgnites'));
      at(IGNITING.floods, () => this.tell('crownSteams'));
      at(IGNITING.roars, () => this.roar());
    } else {
      at(DYING.kneels, () => this.tell('crownLands', this.position));
      at(DYING.pierced, () => this.tell('crownPierced'));
      at(DYING.freed, () => this.tell('crownSteams'));
      for (const chimney of DYING.chimneys) at(chimney, () => this.tell('crownChokes'));
      at(DYING.explodes, () => this.tell('crownExplodes'));
      at(DYING.cheers, () => this.tell('crowdCheers'));
    }
    if (moodAge >= SCENE_LENGTHS[scene]) this.endScene();
  }

  private roar(): void {
    this.tell('crownRoars');
    this.tell('crowdCheers');
  }

  private endScene(): void {
    if (this.mood === 'dying') {
      if (!this.exploded) this.tell('crownExplodes');
      this.moodAge = DYING.length;
      this.leave();
      return;
    }
    this.pistons = [];
    this.provoke();
    this.goOnAfter(0);
  }

  private showPistons(): void {
    const { count, radius } = SHOWN_PISTONS;
    for (let i = 0; i < count; i++) {
      const angle = ((i + 0.5) / count) * 2 * Math.PI;
      const at = new Vector3(Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(radius).add(this.position);
      this.pistons.push({ at, age: this.tuning.pistons.warning - 0.05 - 0.05 * i, harmless: true });
    }
  }

  // Its choices.

  private stalk(dt: number, prey: Prey): void {
    const { chest } = prey;
    if (!this.hunting || !this.battlefield.giant || this.battlefield.giant.down) {
      this.headTurn = MathUtils.damp(this.headTurn, 0, 4, dt);
      return;
    }
    this.headTurn = MathUtils.damp(this.headTurn, MathUtils.clamp(this.turnTowards(chest), -HEAD_TURN, HEAD_TURN), 5, dt);
    this.untilNext -= dt;
    const attack = this.untilNext <= 0 ? this.choose(chest) : null;
    if (attack) {
      this.start(attack, prey);
      return;
    }
    this.turnTo(dt, chest);
    if (Math.abs(this.turnTowards(chest)) < MOST_ASKEW && this.levelDistance(chest) > NEAREST) this.walkTo(dt, chest);
  }

  /** One of the attacks that make sense now. Not the same twice if there is another. */
  private choose(chest: Vector3): CrownAttack | null {
    const { smash, swing, volley, charge, saws, hook, leap, combo, beam } = this.tuning;
    const distance = this.levelDistance(chest);
    const askew = Math.abs(this.turnTowards(chest));
    const makesSense: Record<CrownAttack, boolean> = {
      smashing: distance <= smash.range && askew < 0.8,
      swinging: distance <= swing.range && askew < 1.4,
      volleying: distance >= volley.nearest && askew < 1.2,
      charging: distance >= charge.nearest && askew < 0.5,
      sawing: distance >= saws.nearest && askew < 0.9,
      hooking: distance >= hook.nearest && distance <= hook.range * 0.9 && askew < 0.6,
      calling: true,
      leaping: distance >= leap.nearest && distance <= leap.furthest && askew < 1,
      comboing: distance <= combo.range && askew < 0.9,
      beaming: distance <= beam.range * 0.8 && askew < 0.7,
      raining: true,
    };
    const ready = BY_STAGE[this.stage].filter((attack) => makesSense[attack] && (this.waits.get(attack) ?? 0) <= 0);
    const others = ready.filter((attack) => attack !== this.lastAttack);
    const pool = others.length > 0 ? others : ready;
    const close = pool.filter((attack) => CLOSE.includes(attack));
    const from = close.length > 0 && Math.random() < CLOSE_SHARE ? close : pool;
    return from[Math.floor(Math.random() * from.length)] ?? null;
  }

  // Its attacks.

  private fight(attack: CrownAttack, dt: number, prey: Prey): void {
    const { chest } = prey;
    const { windup } = this.tuning[ATTACKS[attack]];
    if (this.moodAge < windup - LOCK_SECONDS) this.turnTo(dt, chest);
    if (this.moodAge < windup) return;
    const strike: Record<CrownAttack, () => void> = {
      smashing: () => this.smash(),
      swinging: () => this.swing(),
      volleying: () => this.fire(dt, prey),
      charging: () => this.charge(dt),
      sawing: () => this.throwSaws(chest),
      hooking: () => this.throwHook(prey),
      calling: () => this.callPistons(prey),
      leaping: () => this.fly(dt, chest),
      comboing: () => this.cut(dt, chest),
      beaming: () => this.sweep(),
      raining: () => this.rain(prey),
    };
    strike[attack]();
  }

  private smash(): void {
    const { smash } = this.tuning;
    const point = this.toWorld(new Vector3(0, 0, -smash.ahead));
    this.tell('crownSmashes', point);
    this.sendRing(point, hitGiant(this.battlefield, point, { ...smash, height: BLOW_HEIGHT }));
    this.rest('smashing');
  }

  private sendRing(point: Vector3, caught: boolean): void {
    this.waves.push(new GiantWave(point, this.tuning.ring, this.battlefield, caught));
  }

  private swing(): void {
    this.tell('crownSwings');
    this.sweepArm(this.tuning.swing);
    this.rest('swinging');
  }

  /** Hits you if you are this near, and in front of it. */
  private sweepArm({ reach, arcDegrees, damage, push }: { reach: number; arcDegrees: number; damage: number; push: number }): void {
    const feet = this.battlefield.giant?.position;
    if (!feet || Math.abs(this.turnTowards(feet)) > MathUtils.degToRad(arcDegrees / 2)) return;
    hitGiant(this.battlefield, this.position, { radius: reach, height: BLOW_HEIGHT, damage, push });
  }

  private fire(dt: number, { chest, velocity }: Prey): void {
    const { windup, count, every, spread, flightTime } = this.tuning.volley;
    this.turnTo(dt, chest);
    if (this.counted === count) {
      this.rest('volleying');
      return;
    }
    if (this.moodAge < windup + this.counted * every) return;
    const from = this.toWorld(onTorso(this.pose, TRUMPETS[this.counted % 2]));
    // Some fly to where you are, and some to where you will be if you do not turn.
    const lead = (this.counted % 3) * 0.5 * flightTime;
    const scatter = new Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(spread);
    this.shoot('cannon', from, chest.clone().addScaledVector(velocity, lead).add(scatter), flightTime, 9);
    this.counted++;
    this.tell('crownFires', from);
  }

  private shoot(kind: Shell['kind'], from: Vector3, at: Vector3, flightTime: number, height: number, delay = 0): void {
    this.shells.push({ kind, from, to: this.onSand(at), age: -delay, flightTime, height });
  }

  /** The nearest place on the sand. */
  private onSand(place: Vector3): Vector3 {
    return place.clone().sub(this.home).setY(0).clampLength(0, this.tuning.wall).add(this.home);
  }

  private charge(dt: number): void {
    const { speed, radius, damage, push } = this.tuning.charge;
    const step = this.facing.multiplyScalar(speed * dt);
    if (!this.walk(step)) {
      // Whoever it pushed in front of it got it out of trouble.
      if (this.done) this.rest('charging');
      else this.stun();
      return;
    }
    if (this.done) return;
    this.done = hitGiant(this.battlefield, this.position.clone().addScaledVector(this.facing, 4), { radius, height: BLOW_HEIGHT, damage, push });
    if (this.done) this.rest('charging');
  }

  private throwSaws(chest: Vector3): void {
    const { every, speed, past } = this.tuning.saws;
    if (this.saws.length === 0 && !this.done) {
      this.done = true;
      const way = chest.clone().sub(this.position).setY(0);
      const to = this.position.clone().addScaledVector(way.clone().normalize(), Math.max(45, way.length() + past));
      to.copy(this.onSand(to)).setY(chest.y - 5);
      ([-1, 1] as const).forEach((side, i) => {
        const from = this.sawHand(side);
        const delay = (i * every * speed) / from.distanceTo(to);
        this.saws.push({ side, from, to: to.clone(), through: chest.clone(), way: -delay, position: from.clone(), previous: from.clone(), hasHurt: false });
      });
      this.tell('crownThrows');
    }
    // It waits for them with its arms up.
    if (this.saws.length === 0) this.rest('sawing');
  }

  private sawHand(side: -1 | 1): Vector3 {
    return this.toWorld(onTorso(this.pose, SAW_HANDS[side < 0 ? 0 : 1]));
  }

  private throwHook(prey: Prey): void {
    const { hook } = this;
    if (!this.done) {
      this.done = true;
      const from = this.toWorld(HOOK_HAND);
      const ahead = prey.chest.clone().setY(Math.min(prey.chest.y, from.y + 14)).sub(from).normalize();
      this.hook = { from, ahead, out: 0, previousOut: 0, phase: 'flies', caught: false };
      this.tell('crownThrows');
      return;
    }
    if (hook) return;
    this.rest('hooking');
  }

  private callPistons({ chest, velocity }: Prey): void {
    const { count, every, radius } = this.tuning.pistons;
    this.tell('crownSmashes', this.toWorld(new Vector3(0, 0, -12)));
    const way = velocity.clone().setY(0);
    const angle = way.length() > 5 ? Math.atan2(way.x, way.z) : Math.random() * 2 * Math.PI;
    for (let i = 0; i < count; i++) {
      // One where you are, some in your way, and the others around you.
      const place = chest.clone();
      if (i > 0) {
        const turn = angle + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.62;
        place.add(new Vector3(Math.sin(turn), 0, Math.cos(turn)).multiplyScalar(radius * (2.1 + 1.6 * (i % 3))));
      }
      this.pistons.push({ at: this.onSand(place), age: -i * every, harmless: false });
    }
    this.rest('calling');
  }

  private fly(dt: number, chest: Vector3): void {
    const { flight, lock, height, radius, damage, push } = this.tuning.leap;
    if (!this.leap) {
      this.leap = { from: this.position.clone(), to: this.landingAt(chest), age: 0 };
      this.tell('crownLeaps', this.position);
    }
    const { leap } = this;
    leap.age += dt;
    if (leap.age < flight - lock) {
      leap.to.lerp(this.landingAt(chest), 1 - Math.exp(-7 * dt));
      this.turnTo(dt, chest);
    }
    const share = Math.min(1, leap.age / flight);
    this.position.lerpVectors(leap.from, leap.to, share * share * (3 - 2 * share)).setY(this.floor + height * 4 * share * (1 - share));
    if (share < 1) return;
    this.leap = null;
    this.position.y = this.floor;
    this.tell('crownLands', this.position);
    this.sendRing(this.position.clone(), hitGiant(this.battlefield, this.position, { radius, height: BLOW_HEIGHT, damage, push }));
    // The clock of the attack runs faster than the leap when it rages.
    this.moodAge = this.tuning.leap.windup + flight;
    this.rest('leaping');
  }

  private landingAt(chest: Vector3): Vector3 {
    return chest.clone().sub(this.home).setY(0).clampLength(0, this.tuning.edge).add(this.home);
  }

  private cut(dt: number, chest: Vector3): void {
    const { combo } = this.tuning;
    const next = combo.windup + this.counted * combo.every;
    // It turns to you between two cuts, but not right before one.
    if (this.counted > 0 && this.moodAge < next - 0.24) {
      this.turnTo(dt, chest);
      if (this.levelDistance(chest) > NEAREST - 4) this.walk(this.facing.multiplyScalar((combo.step / (combo.every - 0.24)) * dt));
    }
    if (this.moodAge < next) return;
    this.tell('crownSlashes');
    this.sweepArm(combo);
    this.counted++;
    if (this.counted === combo.count) this.rest('comboing');
  }

  private sweep(): void {
    const { windup, time, sweepDegrees, height, radius, range, damage, push } = this.tuning.beam;
    const share = (this.moodAge - windup) / time;
    this.beamTurn = this.sweepSide * MathUtils.degToRad(sweepDegrees) * (0.5 - MathUtils.clamp(share, 0, 1));
    if (!this.done) {
      this.done = true;
      this.tell('crownBeams');
    }
    if (share >= 1) {
      this.rest('beaming');
      return;
    }
    const feet = this.battlefield.giant?.position;
    if (!feet || feet.y - this.position.y > height) return;
    const way = feet.clone().sub(this.position).setY(0);
    const ahead = this.beam.ahead.setY(0).normalize();
    const along = way.dot(ahead);
    const beside = Math.sqrt(Math.max(0, way.lengthSq() - along ** 2));
    if (along < 0 || along > range || beside > radius + GIANT_RADIUS) return;
    this.battlefield.giant?.takeHit(damage, ahead.multiplyScalar(push).setY(push * 0.3));
  }

  private rain({ chest, velocity }: Prey): void {
    const { windup, count, every, spread, flightTime } = this.tuning.rain;
    if (this.counted === count) {
      this.rest('raining');
      return;
    }
    if (this.moodAge < windup + this.counted * every) return;
    const from = this.toWorld(onTorso(this.pose, SKY));
    const angle = Math.random() * 2 * Math.PI;
    // Every fourth one follows you.
    const reach = this.counted % 4 === 0 ? 0 : spread * Math.sqrt(0.06 + 0.94 * Math.random());
    const at = chest.clone().addScaledVector(velocity, 0.5).add(new Vector3(Math.sin(angle) * reach, 0, Math.cos(angle) * reach));
    this.shoot('fire', from, at, randomIn(flightTime), 55);
    if (this.counted % 3 === 0) this.tell('crownFires', from);
    this.counted++;
  }

  // What it has sent out.

  private moveAttacks(dt: number): void {
    for (const wave of this.waves) wave.step(dt);
    this.waves = this.waves.filter(({ over }) => !over);
    this.moveShells(dt);
    this.movePistons(dt);
    this.moveSaws(dt);
    this.moveHook(dt);
  }

  private moveShells(dt: number): void {
    for (const shell of this.shells) {
      shell.age += dt;
      if (shell.age < shell.flightTime) continue;
      const { radius, damage, push } = shell.kind === 'cannon' ? this.tuning.volley : this.tuning.rain;
      hitGiant(this.battlefield, shell.to, { radius, height: 10, damage, push });
      this.tell('crownShellLands', shell.to);
    }
    this.shells = this.shells.filter(({ age, flightTime }) => age < flightTime);
  }

  private movePistons(dt: number): void {
    const { warning, stays, radius, height, damage, push } = this.tuning.pistons;
    for (const piston of this.pistons) {
      const before = piston.age;
      piston.age += dt;
      if (before >= warning || piston.age < warning) continue;
      this.tell('pistonsRise', piston.at);
      if (!piston.harmless) hitGiant(this.battlefield, piston.at, { radius, height, damage, push });
    }
    this.pistons = this.pistons.filter(({ age }) => age < warning + stays);
  }

  private moveSaws(dt: number): void {
    const { speed, radius, damage, push } = this.tuning.saws;
    const { giant } = this.battlefield;
    for (const saw of this.saws) {
      saw.previous.copy(saw.position);
      const before = saw.way;
      const home = this.sawHand(saw.side);
      saw.way += (speed * dt) / (saw.way < 1 ? saw.from : home).distanceTo(saw.to);
      if (before < 1 && saw.way >= 1) {
        saw.hasHurt = false;
        if (giant) saw.through.copy(giant.chest);
      }
      if (saw.way < 0) {
        saw.position.copy(home);
        continue;
      }
      saw.position.copy(sawAt(saw, home));
      if (!giant || saw.hasHurt) continue;
      const way = giant.chest.clone().sub(saw.position);
      if (Math.abs(way.y) > FLYING_HEIGHT || Math.hypot(way.x, way.z) > radius + GIANT_RADIUS) continue;
      saw.hasHurt = giant.takeHit(damage, saw.position.clone().sub(saw.previous).setY(0).setLength(push).setY(push * 0.3));
    }
    const all = this.saws.length;
    this.saws = this.saws.filter(({ way }) => way < 2);
    if (this.saws.length < all) this.tell('crownClangs');
  }

  private moveHook(dt: number): void {
    const { hook, tuning } = this;
    if (!hook) return;
    const { speed, range, radius, damage, pull } = tuning.hook;
    hook.previousOut = hook.out;
    hook.out += (hook.phase === 'flies' ? 1 : -1.3) * speed * dt;
    const { giant } = this.battlefield;
    if (hook.phase === 'flies' && giant) {
      const way = giant.chest.clone().sub(hookTip(hook));
      const beside = way.clone().setY(0).length();
      if (beside < radius + GIANT_RADIUS && Math.abs(way.y) < FLYING_HEIGHT) {
        hook.phase = 'returns';
        // It pulls harder if you are further away.
        const toIt = this.position.clone().sub(giant.position).setY(0);
        const wanted = Math.max(0, toIt.length() - NEAREST);
        hook.caught = giant.takeHit(damage, toIt.setLength(Math.min(pull, 12 + wanted * 1.1)).setY(9));
        if (hook.caught) this.tell('crownClangs', giant.chest);
      }
    }
    if (hook.out >= range) hook.phase = 'returns';
    if (hook.out > 0) return;
    this.hook = null;
    // Whoever it caught has to get away at once.
    if (hook.caught && this.mood === 'hooking' && giant) this.start(this.stage === 3 ? 'comboing' : 'swinging', { chest: giant.chest, velocity: giant.velocity });
  }

  /** Molten brass burns whoever stands in it. */
  private burnFeet(dt: number): void {
    const { radius, damage, every } = this.tuning.flood;
    this.untilBurn -= dt;
    const { giant } = this.battlefield;
    if (!giant || this.untouchable || this.flooded < 1 || this.untilBurn > 0) return;
    const out = giant.position.clone().sub(this.home);
    if (out.y > FLOOD_HEIGHT || Math.hypot(out.x, out.z) < radius) return;
    this.untilBurn = every;
    giant.takeHit(damage, new Vector3());
  }

  // Small helpers.

  private turnTo(dt: number, target: Vector3): void {
    const most = MathUtils.degToRad(this.tuning.turnSpeed) * dt;
    const turn = MathUtils.clamp(this.turnTowards(target), -most, most);
    this.turnBy(turn);
    if (!this.leap) this.walked += Math.abs(turn) * TURN_STEPS;
  }

  private levelDistance({ x, z }: Vector3): number {
    return Math.hypot(x - this.position.x, z - this.position.z);
  }

  private toWorld(point: Vector3): Vector3 {
    return point.clone().applyQuaternion(this.rotation).add(this.position);
  }

  private toLocal(point: Vector3): Vector3 {
    return point.clone().sub(this.position).applyQuaternion(this.rotation.clone().invert());
  }

  /** Moves its hit boxes along with its body. */
  private placeParts(): void {
    // The first hit box is made before the parts are.
    if (!this.parts) return;
    const hidden = this.exploded || sunkOf(this) > 0;
    const { pose } = this;
    this.parts.forEach(({ hitBox }, i) => {
      const { name, at } = PARTS[i];
      const local = name === 'legs' ? at : name === 'hips' ? at.clone().setY(at.y - pose.drop) : onTorso(pose, at);
      hitBox.moveTo(hidden ? AWAY : this.toWorld(local));
    });
  }
}

function isAttack(mood: Mood): mood is CrownAttack {
  return mood in ATTACKS;
}

function isScene(mood: Mood): mood is SceneName {
  return mood in SCENE_LENGTHS;
}
