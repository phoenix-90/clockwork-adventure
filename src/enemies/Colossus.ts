import { MathUtils, Vector3 } from 'three';
import type { Attacker, Battlefield } from '../combat/Battlefield';
import { turnBetween } from '../core/angles';
import { randomIn } from '../core/range';
import type { HitShape } from '../physics/PhysicsWorld';
import type { Triple } from '../world/roomData';
import { onBody, poseOf, type ColossusPose } from './colossusPose';
import { BossPart, type Boss } from './Boss';
import { since, type BossScene, type TwoStageScene as SceneName } from './bossScenes';
import { BREAKING, DYING, SCENE_LENGTHS, WAKING } from './colossusScenes';
import type { EnemyMind, Prey } from './Enemy';
import { hurtNear } from './hurtNear';
import { LavaField, type Coal, type EruptionTuning, type GeyserTuning } from './LavaField';
import { ShockWave, type WaveTuning } from './ShockWave';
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

export interface ColossusTuning extends WalkerTuning {
  /** Model of the coals that it throws. */
  coalModel: string;
  /** Degrees per second. */
  turnSpeed: number;
  /** Seconds between two attacks. */
  pause: number;
  /** Damage to its furnace counts this many times. */
  weakness: number;
  /** Seconds that it lies on the floor after it ran into something. */
  stunTime: number;
  /**
   * The more damage it took, the faster it fights. This is how many times as fast its warnings and its
   * breaks between two attacks are at the very end. Warnings stay longer, so that you can still dodge.
   */
  fury: { warnings: number; breaks: number };
  /** At this share of its health it breaks open: its second stage begins, with more attacks. */
  secondStage: number;
  /** One claw comes down on the place where you are. */
  smash: AttackTuning & { range: number; radius: number; reach: [nearest: number, furthest: number] };
  /** Both claws send a wave along the floor. */
  wave: AttackTuning & WaveTuning & { range: number };
  /** Fire that goes from one side to the other. The damage counts every `every` seconds. */
  breath: AttackTuning & { range: number; arcDegrees: number; sweepDegrees: number; time: number; every: number };
  /** It runs this many metres past the place where you were, but never more than `furthest` in all. */
  charge: AttackTuning & { nearest: number; speed: number; past: number; furthest: number };
  coals: AttackTuning & { count: number; radius: number; spread: number; flightTime: [shortest: number, longest: number] };
  /** Lava flies out of its cracks and burns on the floor for a while. */
  eruption: AttackTuning & EruptionTuning;
  /** Jets of lava, one after another, each where you stand at that moment. */
  geysers: AttackTuning & GeyserTuning;
  /** It jumps on the place where you are, and sends out a wave when it lands. */
  leap: AttackTuning & { nearest: number; furthest: number; radius: number; flightTime: number; height: number };
}

export type Attack = 'smashing' | 'pounding' | 'breathing' | 'charging' | 'throwing' | 'erupting' | 'digging' | 'leaping';
/** It sleeps in its arena until the fight begins. */
type Mood = 'sleeping' | 'stalking' | Attack | 'resting' | 'stunned' | SceneName;

/** A giant leap, from the floor to the floor. */
export interface Leap {
  from: Vector3;
  to: Vector3;
  age: number;
}

const ATTACKS: Record<Attack, 'smash' | 'wave' | 'breath' | 'charge' | 'coals' | 'eruption' | 'geysers' | 'leap'> = {
  smashing: 'smash',
  pounding: 'wave',
  breathing: 'breath',
  charging: 'charge',
  throwing: 'coals',
  erupting: 'eruption',
  digging: 'geysers',
  leaping: 'leap',
};
/** Those that it only has in its second stage. */
const SECOND_STAGE: readonly Attack[] = ['throwing', 'erupting', 'digging', 'leaping'];

/** It stops following you this long before a blow and a charge, so that a step aside helps. */
const LOCK_SECONDS = 0.35;
/** It walks up to you until it is this near. */
const NEAREST = 4.4;
/** It first turns to where it wants to go, up to this many radians. */
const MOST_ASKEW = 0.7;
/** How far from its middle something can stand, ahead and to both sides, and where it looks for that. */
const ROOM_AHEAD = 3.4;
const HALF_WIDTH = 2.3;
/** Higher than a railing, so that it does not run into one. */
const LOOK_HEIGHT = 1.6;
const SAFE_ZONE_ROOM = 4;
/** The furthest that it turns its head. */
const HEAD_TURN = 0.8;
/** How often it smashes when it can, in its first and in its second stage. */
const SMASH_SHARES = [0.55, 0.35];
/** Whoever is this near in front of it while it runs is hit. */
const CHARGE_RADIUS = 2.7;
/** Players higher than this above the floor are out of reach of its claws. */
const CLAW_HEIGHT = 2.6;
const COAL_HEIGHT = 2;
/** Metres between two loud steps. */
const LOUD_STEP = 1.9;
/** How far a leg moves when it turns by one radian. */
const TURN_STEPS = 2.4;
/** The last hit drives it back: for how many seconds, and how fast in m/s. */
const STAGGER = { seconds: 1.1, speed: 1.3 };
const UP = new Vector3(0, 1, 0);
const MOUTH = { neck: new Vector3(0, 5.6, -1.9), ahead: new Vector3(0, -0.75, -1.9) };
const CHIMNEY = new Vector3(1.9, 9.4, 2.6);
/** Where the lava of an eruption leaves its body. */
const VENTS = [[-2, 6, -1], [2, 6.4, -0.6], [0, 7, 1.6], [-1.6, 5, 2.4], [1.8, 4.8, 2.2], [0, 4.6, -1.6]].map((at) => new Vector3(...at));
/** How far it looks for the floor below you when it opens a geyser. */
const GEYSER_DEPTH = 3;
/** Around the place where it lands, there has to be floor and no wall within this many metres. */
const LANDING_ROOM = 3;
const COMPASS = Array.from({ length: 8 }, (_, i) => new Vector3(Math.sin((i * Math.PI) / 4), 0, Math.cos((i * Math.PI) / 4)));
const DOWN = new Vector3(0, -1, 0);
/** It looks at these heights whether its way through the air is free. */
const LEAP_LOOKS = [LOOK_HEIGHT, 5];

/** Its hit boxes besides the one of its body. They follow its pose. */
const PARTS: { size: Triple; at: Vector3; arm?: 0 | 1; weak?: boolean }[] = [
  { size: [2.6, 2, 2.6], at: new Vector3(0, 7.8, 0.75), weak: true },
  { size: [2.2, 2.4, 2], at: new Vector3(0, 5.3, -3.1) },
  { size: [2, 3.8, 2], at: new Vector3(-2.7, 5.9, -0.75), arm: 0 },
  { size: [2, 3.8, 2], at: new Vector3(2.7, 5.9, -0.75), arm: 1 },
  { size: [3.4, 2.6, 2.6], at: new Vector3(0, 4.3, 3) },
  { size: [1.6, 4.4, 2.6], at: new Vector3(-2.7, 2.2, 3.6) },
  { size: [1.6, 4.4, 2.6], at: new Vector3(2.7, 2.2, 3.6) },
];
const TORSO = new Vector3(0, 5.2, 0.3);
/** Its legs stand on the floor, however low its body is. */
const LEG_PARTS = [5, 6];

/** The boss: a walking furnace as high as a house. Every attack has a warning, and a way to avoid it. */
export class Colossus extends Walker implements Boss {
  readonly kind = 'colossus';
  protected override readonly seesThroughCloak = true;
  readonly titles = { name: WAKING.roars, end: DYING.title };
  mood: Mood = 'stalking';
  /** Seconds since the mood changed. They run faster while it rages. */
  moodAge = 0;
  readonly partOf = this;
  /** The hook lets go of you next to its body, not in it. */
  readonly bulk = 1.8;
  secondsSinceWeakHit = Infinity;
  /** The last blow, while its claws still stick in the floor. */
  struckWith: 'smashing' | 'pounding' | 'leaping' | 'erupting' | null = null;
  restsFor = 0;
  /** Which arm smashes: -1 is the left one. */
  arm: -1 | 1 = 1;
  /** Where the claw comes down, seen from the colossus. */
  readonly target = new Vector3(0, 0, -5);
  headYaw = 0;
  headPitch = 0;
  waves: ShockWave[] = [];
  coals: Coal[] = [];
  readonly lava: LavaField;
  /** While it is in the air. */
  leap: Leap | null = null;
  /** True from the moment it breaks open. */
  secondStage = false;
  private readonly parts: BossPart[];
  /** Where its leap will end. */
  private landing: Vector3 | null = null;
  private opened = 0;
  private untilNext = 0;
  private lastAttack: Attack | null = null;
  private readonly waits = new Map<Attack, number>();
  /** Has the attack that goes on now already hurt you, or already happened? */
  private done = false;
  private untilBurn = 0;
  private sweepSide = 1;
  private ran = 0;
  private runsFor = 0;
  private lastStep = 0;
  private moving = 0;

  constructor(
    home: Vector3,
    override readonly tuning: ColossusTuning,
    battlefield: Battlefield,
    turn = 0,
  ) {
    super(home, tuning, battlefield, turn);
    this.lava = new LavaField(tuning.eruption, tuning.geysers, battlefield);
    this.parts = PARTS.map(({ size, weak }) => new BossPart(this, battlefield.physics.addHitBox(new Vector3(...size), true), () => weak ?? false));
    for (const part of this.parts) battlefield.add(part);
    this.reset();
  }

  override get middle(): Vector3 {
    return this.toWorld(onBody(this.pose, TORSO));
  }

  /** The place of its furnace, which takes more damage. */
  get furnace(): Vector3 {
    return this.parts[0].hitBox.center;
  }

  get breaksAt(): number {
    return this.tuning.secondStage;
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

  /** True when the way out may open, which you see at the end of its last scene. */
  get beaten(): boolean {
    return this.mood === 'dying' && this.moodAge >= DYING.gates;
  }

  /** The cut scene that it plays now. */
  get scene(): BossScene | null {
    const { mood, moodAge } = this;
    return isScene(mood) && this.alive ? { name: mood, age: moodAge, length: SCENE_LENGTHS[mood] } : null;
  }

  /** Nothing can hurt it before the fight and in its cut scenes. */
  get untouchable(): boolean {
    return this.mood === 'sleeping' || isScene(this.mood);
  }

  /** From 0 (unhurt) to 1 (nearly destroyed). */
  get fury(): number {
    return 1 - this.health.share;
  }

  /** From 0 (out) to 1: how much its eye and its furnace burn. */
  get alight(): { eye: number; furnace: number } {
    if (this.mood === 'sleeping') return { eye: 0, furnace: 0 };
    if (this.mood === 'dying') {
      const flickers = 0.6 + 0.4 * Math.sin(this.moodAge * 31) * Math.sin(this.moodAge * 13);
      return { eye: this.moodAge < DYING.chokes ? flickers : 0, furnace: 1 };
    }
    if (this.mood !== 'waking') return { eye: 1, furnace: 1 };
    return { eye: since(this.moodAge, WAKING.eye, 0.25), furnace: since(this.moodAge, WAKING.fire, 0.7) };
  }

  /** From 0 to 1: how far the cracks have spread over its body. */
  get cracked(): number {
    if (this.mood !== 'breaking') return this.secondStage ? 1 : 0;
    return MathUtils.clamp((this.moodAge - BREAKING.cracks) / (BREAKING.bursts - BREAKING.cracks), 0, 1);
  }

  /** From 0 to 1: how close it is to blowing up. */
  get overheated(): number {
    return this.mood === 'dying' ? since(this.moodAge, DYING.glows, DYING.explodes - DYING.glows) : 0;
  }

  /** True while lava comes out of its cracks. */
  get spewsLava(): boolean {
    return this.secondStage && !this.exploded && !(this.mood === 'breaking' && this.moodAge < BREAKING.bursts);
  }

  /** From 0 to 1 while an attack is about to come. */
  get winding(): number {
    return isAttack(this.mood) ? Math.min(1, this.moodAge / this.tuning[ATTACKS[this.mood]].windup) : 0;
  }

  /** True while fire comes out of its mouth. */
  get breathesFire(): boolean {
    const { windup, time } = this.tuning.breath;
    return this.mood === 'breathing' && this.moodAge >= windup && this.moodAge < windup + time;
  }

  get runs(): boolean {
    return this.mood === 'charging' && this.moodAge >= this.tuning.charge.windup;
  }

  get pose(): ColossusPose {
    return poseOf(this, this.moving);
  }

  /** Where the fire comes from, and where it goes. */
  get mouth(): { from: Vector3; ahead: Vector3 } {
    const { headYaw, headPitch } = this;
    const turned = (point: Vector3) => point.clone().applyAxisAngle(new Vector3(1, 0, 0), -headPitch).applyAxisAngle(UP, headYaw);
    const from = this.toWorld(onBody(this.pose, MOUTH.neck).add(turned(MOUTH.ahead)));
    const ahead = turned(new Vector3(0, 0, -1)).applyQuaternion(this.rotation);
    return { from, ahead };
  }

  override owns(hitBox: HitShape): boolean {
    return super.owns(hitBox) || this.parts.some((part) => part.hitBox === hitBox);
  }

  override takeHit(damage: number, push: Vector3, attacker: Attacker = 'player'): void {
    if (this.untouchable || !this.alive) return;
    const { current, max } = this.health;
    // However hard you hit it, you see its second stage.
    const left = current - this.tuning.secondStage * max;
    const breaks = !this.secondStage && damage >= left;
    // Before the hit, so that it stays alive for its last scene.
    if (!breaks && damage >= current) this.die();
    super.takeHit(breaks ? left : damage, push, attacker);
    if (breaks) this.breakOpen();
  }

  /** Much too heavy to be stopped by a shock. */
  override shock(): void {}

  /** Begins an attack now. Usually it chooses by itself. */
  start(attack: Attack, { chest }: Prey): void {
    this.become(attack);
    this.lastAttack = attack;
    this.waits.set(attack, this.tuning[ATTACKS[attack]].wait);
    this.aimAt(chest);
    const { past, furthest } = this.tuning.charge;
    this.runsFor = Math.min(this.levelDistance(chest) + past, furthest);
    const toRight = this.toLocal(chest).x;
    // The fire starts on the other side, so that you see it come.
    this.sweepSide = toRight > 0 ? 1 : -1;
    this.battlefield.events.emit({ type: attack === 'charging' ? 'colossusRoars' : 'colossusRaises', point: this.middle });
  }

  /** Kneels without a fire until the fight begins. */
  sleep(): void {
    this.become('sleeping');
    this.placeParts();
  }

  /** The fight begins with a cut scene. */
  wake(): void {
    this.become('waking');
  }

  /** Goes straight to the fight after a cut scene. */
  skipScene(): void {
    if (this.scene) this.endScene();
  }

  /** Falls over and lies open for a while. */
  stun(): void {
    this.become('stunned');
    this.battlefield.events.emit({ type: 'colossusCrashes', point: this.toWorld(new Vector3(0, 2, -3)) });
  }

  /** The floor at a place seen from it, or as close to that as there is some. Its pieces land there. */
  floorAround(local: Vector3): Vector3 {
    for (const share of [1, 0.8, 0.6, 0.4, 0.2]) {
      const ground = this.groundAt(this.toWorld(local.clone().multiplyScalar(share)));
      if (ground) return ground;
    }
    return this.position.clone();
  }

  protected act(dt: number, prey: Prey): void {
    const walkedBefore = this.walked;
    const ageBefore = this.moodAge;
    this.moodAge += dt * this.tempo;
    this.secondsSinceWeakHit += dt;
    for (const [attack, wait] of this.waits) this.waits.set(attack, wait - dt);
    this.moveWaves(dt);
    this.moveCoals(dt);
    this.lava.step(dt);
    switch (this.mood) {
      case 'sleeping':
        break;
      case 'waking':
      case 'breaking':
        this.playScene(this.mood, ageBefore);
        break;
      case 'dying':
        this.playEnd(dt, ageBefore, prey);
        break;
      case 'stalking':
        this.stalk(dt, prey);
        break;
      case 'smashing':
        this.smash(dt, prey);
        break;
      case 'pounding':
        this.pound(dt, prey);
        break;
      case 'breathing':
        this.breathe(dt, prey);
        break;
      case 'charging':
        this.charge(dt, prey);
        break;
      case 'throwing':
        this.throwCoals(dt, prey);
        break;
      case 'erupting':
        this.erupt(dt, prey);
        break;
      case 'digging':
        this.openGeysers(dt, prey);
        break;
      case 'leaping':
        this.jump(dt, prey);
        break;
      case 'resting':
        if (this.moodAge >= this.restsFor) this.goOn();
        break;
      case 'stunned':
        if (this.moodAge >= this.tuning.stunTime) this.goOn();
    }
    const share = MathUtils.clamp(Math.abs(this.walked - walkedBefore) / (this.tuning.speed * 0.5 * dt), 0, 1);
    this.moving += (share - this.moving) * Math.min(1, 8 * dt);
    if (Math.abs(this.walked - this.lastStep) > LOUD_STEP) {
      this.lastStep = this.walked;
      this.battlefield.events.emit({ type: 'colossusSteps', point: this.position.clone() });
    }
    this.placeParts();
  }

  protected override goHome(): void {
    super.goHome();
    this.clearAttacks();
    this.waits.clear();
    this.secondStage = false;
    this.untilNext = 0;
    this.lastAttack = null;
    this.moving = 0;
    this.headYaw = 0;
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

  /** Like other walkers, but it needs much more room. */
  protected override move(step: Vector3): boolean {
    if (step.lengthSq() === 0) return false;
    const ahead = step.clone().normalize();
    const next = this.position.clone().add(step);
    if (this.isBlocked(ahead, step.length())) return false;
    if (!this.groundAt(next.clone().addScaledVector(ahead, ROOM_AHEAD))) return false;
    if (this.battlefield.safeZones.contains(next, SAFE_ZONE_ROOM)) return false;
    const ground = this.groundAt(next);
    if (!ground) return false;
    this.position.copy(ground);
    return true;
  }

  private become(mood: Mood): void {
    this.mood = mood;
    this.moodAge = 0;
    this.done = false;
    this.ran = 0;
    this.untilBurn = 0;
    this.opened = 0;
    this.landing = null;
    if (mood !== 'resting') this.struckWith = null;
  }

  private clearAttacks(): void {
    this.waves = [];
    this.coals = [];
    this.lava.clear();
    this.leap = null;
  }

  /** How fast it goes through its mood. It gets a little faster with every hit. */
  private get tempo(): number {
    const { warnings, breaks } = this.tuning.fury;
    if (isAttack(this.mood)) return MathUtils.lerp(1, warnings, this.fury);
    return this.mood === 'resting' ? MathUtils.lerp(1, breaks, this.fury) : 1;
  }

  /** Half of its health is gone. The fight stops for a cut scene, and then it goes on harder. */
  private breakOpen(): void {
    this.clearAttacks();
    this.secondStage = true;
    this.headYaw = 0;
    this.become('breaking');
  }

  /** Its health is gone. The fight is over, and its last scene begins. */
  private die(): void {
    const { leap } = this;
    this.clearAttacks();
    // It still has to come down.
    this.leap = leap;
    this.headYaw = 0;
    this.become('dying');
    if (!leap) this.battlefield.events.emit({ type: 'colossusFalls', point: this.middle });
  }

  private playEnd(dt: number, ageBefore: number, { chest }: Prey): void {
    const { events } = this.battlefield;
    if (this.leap) {
      // The scene waits until it is on the floor.
      this.moodAge = 0;
      if (!this.fly(dt)) return;
      this.strikeFloor('colossusLands', this.position.clone());
      events.emit({ type: 'colossusFalls', point: this.middle });
      return;
    }
    const { moodAge } = this;
    const comes = (moment: number) => ageBefore < moment && moodAge >= moment;
    const point = this.middle;
    if (moodAge < STAGGER.seconds) {
      const back = this.facing.multiplyScalar(-STAGGER.speed * dt);
      if (this.move(back)) this.walked -= back.length();
    }
    if (comes(DYING.reaches)) this.aimAt(chest);
    if (comes(DYING.kneels)) events.emit({ type: 'colossusCrashes', point });
    if (comes(DYING.glows)) events.emit({ type: 'colossusCracks', point });
    if (comes(DYING.roars)) events.emit({ type: 'colossusLastRoar', point });
    if (comes(DYING.explodes)) events.emit({ type: 'colossusExplodes', point });
    if (comes(DYING.lands)) this.strikeFloor('colossusLands', this.position.clone());
    if (moodAge >= DYING.length) this.leave();
  }

  /** Skips what is left of its last scene. */
  private endPlay(): void {
    if (this.leap) this.position.copy(this.leap.to);
    this.leap = null;
    if (!this.exploded) this.battlefield.events.emit({ type: 'colossusExplodes', point: this.middle });
    this.moodAge = DYING.length;
    this.leave();
  }

  private playScene(scene: Exclude<SceneName, 'dying'>, ageBefore: number): void {
    const { moodAge, battlefield } = this;
    const comes = (moment: number) => ageBefore < moment && moodAge >= moment;
    const point = this.middle;
    if (scene === 'waking') {
      if (comes(WAKING.eye)) battlefield.events.emit({ type: 'colossusRaises', point });
      if (comes(WAKING.fire)) battlefield.events.emit({ type: 'colossusLights', point });
      if (comes(WAKING.roars)) battlefield.events.emit({ type: 'colossusRoars', point });
    } else {
      if (comes(BREAKING.falls)) battlefield.events.emit({ type: 'colossusCrashes', point });
      if (comes(BREAKING.cracks)) battlefield.events.emit({ type: 'colossusCracks', point });
      if (comes(BREAKING.bursts)) battlefield.events.emit({ type: 'lavaBursts', point });
      if (comes(BREAKING.roars)) battlefield.events.emit({ type: 'colossusRoars', point });
    }
    if (moodAge >= SCENE_LENGTHS[scene]) this.endScene();
  }

  private endScene(): void {
    if (this.mood === 'dying') {
      this.endPlay();
      return;
    }
    this.provoke();
    this.goOn();
  }

  private rest(attack: Attack): void {
    this.become('resting');
    this.restsFor = this.tuning[ATTACKS[attack]].recovery;
  }

  /** After an attack: on to the next one. */
  private goOn(): void {
    const { fury, pause } = this.tuning;
    this.untilNext = pause / MathUtils.lerp(1, fury.breaks, this.fury);
    this.become('stalking');
  }

  private stalk(dt: number, prey: Prey): void {
    const { chest } = prey;
    if (!this.hunting) {
      this.lookAt(dt, null);
      if (!this.atHome) this.approach(dt, this.home);
      return;
    }
    this.lookAt(dt, chest);
    this.untilNext -= dt;
    const attack = this.untilNext <= 0 ? this.choose(chest) : null;
    if (attack) this.start(attack, prey);
    else this.approach(dt, chest);
  }

  /** One of the attacks that make sense now. Not the same twice if there is another. */
  private choose(chest: Vector3): Attack | null {
    const { smash, wave, breath, charge, leap } = this.tuning;
    const distance = this.levelDistance(chest);
    const ahead = Math.abs(this.turnTowards(chest));
    const possible: Record<Attack, boolean> = {
      smashing: distance <= smash.range && ahead < 0.7,
      pounding: distance <= wave.range && ahead < 1.5,
      breathing: distance <= breath.range * 0.85 && distance > 3.5 && ahead < 0.6,
      charging: distance >= charge.nearest && ahead < 0.25 && !this.isBlocked(this.facing, 3),
      throwing: true,
      erupting: true,
      digging: true,
      leaping: distance >= leap.nearest && distance <= leap.furthest && ahead < 0.5 && this.landingNear(chest) !== null,
    };
    const ready = (Object.keys(ATTACKS) as Attack[]).filter(
      (attack) => possible[attack] && (this.secondStage || !SECOND_STAGE.includes(attack)) && (this.waits.get(attack) ?? 0) <= 0,
    );
    const others = ready.filter((attack) => attack !== this.lastAttack);
    const pool = others.length > 0 ? others : ready;
    // Close to you, its claws are what it uses most.
    if (pool.includes('smashing') && Math.random() < SMASH_SHARES[this.secondStage ? 1 : 0]) return 'smashing';
    return pool[Math.floor(Math.random() * pool.length)] ?? null;
  }

  private smash(dt: number, { chest }: Prey): void {
    const { windup, radius, damage, push } = this.tuning.smash;
    if (this.moodAge < windup - LOCK_SECONDS) {
      this.turnTo(dt, chest);
      this.aimAt(chest);
    }
    if (this.moodAge < windup) return;
    const point = this.toWorld(this.target);
    this.strikeFloor('colossusSmashes', point);
    hurtNear(this.battlefield, point, { radius, height: CLAW_HEIGHT, damage, push }, this.facing);
    this.rest('smashing');
    this.struckWith = 'smashing';
  }

  private pound(dt: number, { chest }: Prey): void {
    const { windup, damage, push } = this.tuning.wave;
    if (this.moodAge < windup - LOCK_SECONDS) this.turnTo(dt, chest);
    if (this.moodAge < windup) return;
    const point = this.toWorld(new Vector3(0, 0, -4.9));
    this.strikeFloor('colossusPounds', point);
    // Whoever stands between its claws has to get away in time.
    const caught = hurtNear(this.battlefield, point, { radius: this.tuning.smash.radius, height: CLAW_HEIGHT, damage, push }, this.facing);
    this.waves.push(new ShockWave(point, this.tuning.wave, this.battlefield, caught));
    this.rest('pounding');
    this.struckWith = 'pounding';
  }

  private breathe(dt: number, { chest }: Prey): void {
    const { windup, time, sweepDegrees, every, damage, push, range, arcDegrees } = this.tuning.breath;
    const share = MathUtils.clamp((this.moodAge - windup) / time, 0, 1);
    const sweep = MathUtils.degToRad(sweepDegrees / 2);
    this.headYaw = MathUtils.damp(this.headYaw, this.sweepSide * sweep * (1 - 2 * share), 12, dt);
    const { from } = this.mouth;
    this.headPitch = MathUtils.clamp(Math.atan2(from.y - chest.y, Math.max(2, this.levelDistance(chest) - 3)), 0.1, 0.75);
    if (this.moodAge < windup) {
      this.turnTo(dt, chest);
      return;
    }
    if (!this.done) {
      this.done = true;
      this.battlefield.events.emit({ type: 'colossusBreathes', point: from });
    }
    if (this.moodAge >= windup + time) {
      this.rest('breathing');
      return;
    }
    this.untilBurn -= dt;
    if (this.untilBurn > 0) return;
    const { from: mouth, ahead } = this.mouth;
    const toPrey = chest.clone().sub(mouth);
    const distance = toPrey.length();
    const level = toPrey.clone().setY(0);
    if (distance > range || level.angleTo(ahead.clone().setY(0)) > MathUtils.degToRad(arcDegrees / 2)) return;
    const { physics, safeZones } = this.battlefield;
    toPrey.normalize();
    if (physics.raycast(mouth, toPrey, distance) || safeZones.findEdge(mouth, toPrey, distance)) return;
    this.untilBurn = every;
    this.battlefield.hurtPlayer(damage, level.setLength(push), chest, mouth);
  }

  private charge(dt: number, { chest }: Prey): void {
    const { windup, speed, damage, push } = this.tuning.charge;
    this.headYaw = MathUtils.damp(this.headYaw, 0, 6, dt);
    if (this.moodAge < windup) {
      if (this.moodAge < windup - LOCK_SECONDS) this.turnTo(dt, chest);
      return;
    }
    const { facing } = this;
    const step = speed * dt;
    // Only something solid stuns it. At an edge it stops by itself.
    if (this.isBlocked(facing, step)) {
      this.stun();
      return;
    }
    if (this.ran >= this.runsFor || !this.walk(facing.multiplyScalar(step))) {
      this.rest('charging');
      return;
    }
    this.ran += step;
    if (this.done) return;
    const front = this.position.clone().addScaledVector(this.facing, 1.6);
    const feet = this.battlefield.player?.position;
    if (!feet || feet.y - this.position.y > 5 || Math.hypot(feet.x - front.x, feet.z - front.z) > CHARGE_RADIUS) return;
    this.done = true;
    // Out of its way, to the side on which you are.
    const aside = chest.clone().sub(this.position).setY(0).projectOnVector(new Vector3(this.facing.z, 0, -this.facing.x));
    const away = this.facing.addScaledVector(aside.normalize(), 0.9).setY(0.6).normalize();
    this.battlefield.hurtPlayer(damage, away.multiplyScalar(push), chest, front);
  }

  private throwCoals(dt: number, { chest, velocity }: Prey): void {
    const { windup, count, spread, flightTime } = this.tuning.coals;
    this.lookAt(dt, chest);
    this.turnTo(dt, chest);
    if (this.moodAge < windup) return;
    const from = this.toWorld(onBody(this.pose, CHIMNEY));
    const middle = chest.clone().addScaledVector(velocity.clone().setY(0), 0.4).setY(this.position.y);
    for (let i = 0; i < count; i++) {
      const angle = (i / (count - 1)) * 2 * Math.PI + Math.random();
      const reach = i === 0 ? 0 : spread * (0.45 + 0.55 * Math.random());
      const to = middle.clone().add(new Vector3(Math.cos(angle) * reach, 0, Math.sin(angle) * reach));
      const ground = this.groundAt(to);
      if (!ground || this.battlefield.safeZones.contains(ground)) continue;
      this.coals.push({ from: from.clone(), to: ground, age: 0, flightTime: randomIn(flightTime) });
    }
    this.battlefield.events.emit({ type: 'colossusThrows', point: from });
    this.rest('throwing');
  }

  private erupt(dt: number, { chest, velocity }: Prey): void {
    this.lookAt(dt, chest);
    this.turnTo(dt, chest);
    if (this.moodAge < this.tuning.eruption.windup) return;
    const vents = VENTS.map((vent) => this.toWorld(onBody(this.pose, vent)));
    const prey = chest.clone().addScaledVector(velocity.clone().setY(0), 0.3).setY(this.position.y);
    this.lava.erupt(vents, prey, this.position, (place) => this.groundAt(place));
    this.battlefield.events.emit({ type: 'lavaBursts', point: this.middle });
    this.rest('erupting');
    this.struckWith = 'erupting';
  }

  /** Its claws stay in the floor while the lava comes up. */
  private openGeysers(dt: number, { chest }: Prey): void {
    const { windup, count, every } = this.tuning.geysers;
    this.lookAt(dt, chest);
    if (this.moodAge < windup) {
      this.turnTo(dt, chest);
      return;
    }
    if (!this.done) {
      this.done = true;
      this.strikeFloor('colossusSmashes', this.toWorld(new Vector3(0, 0, -4.9)));
    }
    if (this.moodAge < windup + this.opened * every) return;
    if (this.opened === count) {
      this.rest('digging');
      return;
    }
    this.opened++;
    const floor = this.battlefield.physics.raycast(chest, DOWN, GEYSER_DEPTH)?.point;
    if (floor && !this.battlefield.safeZones.contains(floor)) this.lava.open(floor);
  }

  private jump(dt: number, { chest }: Prey): void {
    const { windup, radius, damage, push } = this.tuning.leap;
    this.lookAt(dt, chest);
    if (!this.leap) {
      if (this.moodAge < windup) {
        this.turnTo(dt, chest);
        this.landing = this.landingNear(chest) ?? this.landing;
        return;
      }
      if (!this.landing) {
        this.rest('leaping');
        return;
      }
      this.leap = { from: this.position.clone(), to: this.landing, age: 0 };
      this.battlefield.events.emit({ type: 'colossusLeaps', point: this.middle });
    }
    if (!this.fly(dt)) return;
    const point = this.position.clone();
    this.strikeFloor('colossusLands', point);
    const caught = hurtNear(this.battlefield, point, { radius, height: CLAW_HEIGHT, damage, push }, this.facing);
    this.waves.push(new ShockWave(point, this.tuning.wave, this.battlefield, caught));
    this.rest('leaping');
    this.struckWith = 'leaping';
  }

  /** Goes on through the air. Returns true when it lands. */
  private fly(dt: number): boolean {
    const { leap } = this;
    if (!leap) return true;
    const { flightTime, height } = this.tuning.leap;
    leap.age += dt;
    const share = Math.min(1, leap.age / flightTime);
    this.position.lerpVectors(leap.from, leap.to, share).y += height * 4 * share * (1 - share);
    if (share < 1) return false;
    this.leap = null;
    return true;
  }

  /** The place closest to you where its big body can land, on a line between you and it. */
  private landingNear(chest: Vector3): Vector3 | null {
    const { physics, safeZones } = this.battlefield;
    const way = chest.clone().sub(this.position).setY(0);
    const distance = way.length();
    way.normalize();
    for (let short = 0; short <= 4 && distance - short > 2; short++) {
      const place = this.groundAt(this.position.clone().addScaledVector(way, distance - short));
      if (!place || safeZones.contains(place, SAFE_ZONE_ROOM)) continue;
      const above = place.clone().setY(place.y + LOOK_HEIGHT);
      const fits = COMPASS.every(
        (side) => !physics.raycast(above, side, LANDING_ROOM) && this.groundAt(place.clone().addScaledVector(side, LANDING_ROOM)),
      );
      const free = LEAP_LOOKS.every((height) => !physics.raycast(this.position.clone().setY(this.position.y + height), way, distance - short));
      if (fits && free) return place;
    }
    return null;
  }

  private moveCoals(dt: number): void {
    const { radius, damage, push } = this.tuning.coals;
    for (const coal of this.coals) {
      coal.age += dt;
      if (coal.age < coal.flightTime) continue;
      this.battlefield.events.emit({ type: 'coalLands', point: coal.to.clone() });
      hurtNear(this.battlefield, coal.to, { radius, height: COAL_HEIGHT, damage, push }, this.facing);
    }
    this.coals = this.coals.filter(({ age, flightTime }) => age < flightTime);
  }

  private moveWaves(dt: number): void {
    for (const wave of this.waves) wave.step(dt);
    this.waves = this.waves.filter(({ over }) => !over);
  }

  private strikeFloor(type: 'colossusSmashes' | 'colossusPounds' | 'colossusLands', point: Vector3): void {
    this.battlefield.events.emit({ type, point });
  }

  /** The claw goes to where you are, as far as its arm can reach. */
  private aimAt(chest: Vector3): void {
    const [nearest, furthest] = this.tuning.smash.reach;
    const local = this.toLocal(chest).setY(0);
    const angle = MathUtils.clamp(Math.atan2(local.x, -local.z), -0.75, 0.75);
    const reach = MathUtils.clamp(local.length(), nearest, furthest);
    this.target.set(Math.sin(angle) * reach, 0, -Math.cos(angle) * reach);
    this.arm = local.x < 0 ? -1 : 1;
  }

  private approach(dt: number, target: Vector3): void {
    this.turnTo(dt, target);
    const way = target.clone().sub(this.position).setY(0);
    if (this.hunting && way.length() < NEAREST) return;
    // It is too heavy to walk sideways.
    if (Math.abs(this.turnTowards(target)) > MOST_ASKEW) return;
    this.walkAround(dt, target);
  }

  /** True if something solid is in its way, over its whole width. */
  private isBlocked(ahead: Vector3, distance: number): boolean {
    const across = new Vector3(ahead.z, 0, -ahead.x);
    return [-HALF_WIDTH, 0, HALF_WIDTH].some((side) => {
      const from = this.position.clone().addScaledVector(across, side);
      from.y += LOOK_HEIGHT;
      const hit = this.battlefield.physics.raycast(from, ahead, distance + ROOM_AHEAD);
      // Its shoulder can be inside of something after a turn. That must not hold it there forever.
      return hit !== null && hit.distance > 0;
    });
  }

  private turnTo(dt: number, target: Vector3): void {
    const most = MathUtils.degToRad(this.tuning.turnSpeed) * dt;
    const turn = MathUtils.clamp(this.turnTowards(target), -most, most);
    this.turnBy(turn);
    this.walked += Math.abs(turn) * TURN_STEPS;
  }

  /** Turns its head to a place, or ahead. */
  private lookAt(dt: number, target: Vector3 | null): void {
    const wanted = target ? MathUtils.clamp(this.turnTowards(target), -HEAD_TURN, HEAD_TURN) : 0;
    this.headYaw += turnBetween(this.headYaw, wanted) * Math.min(1, 5 * dt);
  }

  private levelDistance({ x, z }: Vector3): number {
    return Math.hypot(x - this.position.x, z - this.position.z);
  }

  private placeParts(): void {
    const { pose } = this;
    this.parts.forEach(({ hitBox }, i) => {
      const { at, arm } = PARTS[i];
      const place = LEG_PARTS.includes(i) ? at.clone() : onBody(pose, at);
      // An arm is hit between its shoulder and its claw.
      if (arm !== undefined) place.lerp(pose.hands[arm], 0.6);
      hitBox.moveTo(this.toWorld(place));
    });
  }

  private toWorld(local: Vector3): Vector3 {
    return local.clone().applyQuaternion(this.rotation).add(this.position);
  }

  private toLocal(point: Vector3): Vector3 {
    return point.clone().sub(this.position).applyQuaternion(this.rotation.clone().invert());
  }
}

function isAttack(mood: Mood): mood is Attack {
  return mood in ATTACKS;
}

function isScene(mood: Mood): mood is SceneName {
  return mood in SCENE_LENGTHS;
}
