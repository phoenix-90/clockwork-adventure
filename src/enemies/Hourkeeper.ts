import { MathUtils, Vector3 } from 'three';
import type { Attacker, Battlefield } from '../combat/Battlefield';
import { turnBetween } from '../core/angles';
import type { Dial } from '../obstacles/Dial';
import { besideWedge, dialWay, onDial, WEDGE_ANGLE, wedgeOf, WEDGES } from '../obstacles/dialShape';
import type { HitShape } from '../physics/PhysicsWorld';
import type { Triple } from '../world/roomData';
import { BossPart, type Boss } from './Boss';
import { since, type BossScene, type TwoStageScene as SceneName } from './bossScenes';
import { DialHands, type DialHandsTuning } from './DialHands';
import type { EnemyMind, Prey } from './Enemy';
import { onBody, poseOf, type HourkeeperPose } from './hourkeeperPose';
import { BREAKING, DYING, SCENE_LENGTHS, WAKING } from './hourkeeperScenes';
import { ShockWave, type WaveTuning } from './ShockWave';
import { ThrownHand, type ThrownHandTuning } from './ThrownHand';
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

export interface HourkeeperTuning extends WalkerTuning {
  /** How big it is compared to its model, which is 7 m tall. */
  size: number;
  /** Degrees per second. */
  turnSpeed: number;
  /** Seconds between two attacks. */
  pause: number;
  /** Damage to its heart counts this many times, while its chest is open. */
  weakness: number;
  /** How many times as fast its warnings and its breaks are when it is nearly destroyed. */
  fury: { warnings: number; breaks: number };
  /** At this share of its health the clock strikes midnight, and its second stage begins. */
  secondStage: number;
  /** Two or three quick cuts, `every` so many seconds. With each it comes `step` metres closer. */
  cuts: AttackTuning & { count: [fewest: number, most: number]; every: number; range: number; reach: number; arcDegrees: number; step: number };
  /** It runs this many metres past the place where you were, but never more than `furthest`. Then its sword is stuck. */
  thrust: AttackTuning & { nearest: number; speed: number; past: number; furthest: number; radius: number; open: number };
  /** Its sword goes around it, low over the floor, in `time` seconds. Jump higher than `height`. */
  sweep: AttackTuning & { range: number; reach: number; height: number; time: number };
  /** It strikes its swords together, and a ring of sound runs over the floor. Then its chest is open. */
  chime: AttackTuning & WaveTuning & { range: number; open: number };
  /** Lightning strikes some of the numbers of the dial: so many in its first and in its second stage. */
  hours: AttackTuning & { count: [first: number, second: number] };
  /** It is gone for a moment, and comes back `behind` you by this many metres. The warning begins then. */
  ambush: AttackTuning & { gone: number; behind: number; reach: number; arcDegrees: number };
  /** It throws its short sword. */
  hurl: AttackTuning & ThrownHandTuning & { nearest: number };
  /** The hands of the dial turn once. */
  hands: AttackTuning & DialHandsTuning;
}

export type Attack = 'cutting' | 'thrusting' | 'sweeping' | 'chiming' | 'calling' | 'vanishing' | 'hurling' | 'turning';
/** `open` is the time to hit its heart. */
type Mood = 'sleeping' | 'stalking' | Attack | 'resting' | 'open' | SceneName;

const ATTACKS: Record<Attack, 'cuts' | 'thrust' | 'sweep' | 'chime' | 'hours' | 'ambush' | 'hurl' | 'hands'> = {
  cutting: 'cuts',
  thrusting: 'thrust',
  sweeping: 'sweep',
  chiming: 'chime',
  calling: 'hours',
  vanishing: 'ambush',
  hurling: 'hurl',
  turning: 'hands',
};
/** Those that it only has in its second stage. */
const SECOND_STAGE: readonly Attack[] = ['vanishing', 'hurling', 'turning'];

/** It stops following you this long before it strikes, so that a step aside helps. */
const LOCK_SECONDS = 0.3;
/** It walks up to you until it is this near. */
const NEAREST = 1.7;
const MOST_ASKEW = 0.9;
/** There has to be floor this far ahead of its middle, and nothing solid. */
const ROOM_AHEAD = 0.9;
const HALF_WIDTH = 0.5;
/** Higher than a railing, so that it does not run into one. */
const LOOK_HEIGHT = 1.3;
const SAFE_ZONE_ROOM = 1.5;
const HEAD_TURN = 0.9;
/** Close to you, it mostly uses its sword. */
const CUT_SHARE = 0.45;
/** Players higher than this above the floor are out of reach of its cuts. */
const CUT_HEIGHT = 2.6;
/** Its long sword during a thrust. */
const BLADE = 3;
/** The sweep begins at this angle on its right and ends on its left, in radians. */
const SWEEP_FROM = 2.4;
const STRIDE = 1.25;
/** How far a leg moves when it turns by one radian. */
const TURN_STEPS = 0.5;
/** Its clockwork ticks this often while you do not see it. */
const TICK_SECONDS = 0.2;
/** Lightning reaches this high above the dial. */
const LIGHTNING_HEIGHT = 7;
/** Seconds in which its chest opens, and in which it closes. */
const FLAP_SECONDS = [0.22, 0.35];
/** If there is no floor behind you, it tries these places around you. In degrees. */
const AMBUSH_TURNS = [0, 35, -35, 70, -70, 110, -110, 150, -150, 180].map(MathUtils.degToRad);
const UP = new Vector3(0, 1, 0);

/** In its model. */
const HEART = new Vector3(0, 4.93, -0.6);
/** How far the box of its heart sticks out of the one around its body, in metres. */
const HEART_AHEAD = 0.3;
const CHEST = new Vector3(0, 4.9, 0);
const HEAD = new Vector3(0, 6.6, 0);
const PARTS: { size: Triple; at: 'heart' | 'head' | 'legs' }[] = [
  { size: [0.75, 0.75, 0.75], at: 'heart' },
  { size: [0.75, 0.8, 0.75], at: 'head' },
  { size: [1, 1.05, 0.95], at: 'legs' },
];

/** The boss on top of the clocktower: a swordsman of cogs, who fights with the hands of a clock. */
export class Hourkeeper extends Walker implements Boss {
  readonly kind = 'hourkeeper';
  protected override readonly seesThroughCloak = true;
  readonly titles = { name: WAKING.title, end: DYING.title };
  mood: Mood = 'stalking';
  /** Seconds since the mood changed. They run faster while it rages. */
  moodAge = 0;
  readonly partOf = this;
  /** The hook lets go of you next to its body, not in it. */
  readonly bulk = 0.4;
  secondsSinceWeakHit = Infinity;
  /** What it did last, while it still rests from it. */
  struckWith: Attack | null = null;
  restsFor = 0;
  /** How many cuts it makes this time. */
  cuts = 2;
  headYaw = 0;
  waves: ShockWave[] = [];
  /** The numbers that lightning strikes next. */
  marks: number[] = [];
  /** Seconds since lightning struck, and where. */
  struck: { wedges: number[]; age: number } | null = null;
  thrown: ThrownHand | null = null;
  readonly hands: DialHands | null;
  /** True from the moment the clock strikes midnight. */
  secondStage = false;
  private readonly parts: BossPart[];
  private untilNext = 0;
  private lastAttack: Attack | null = null;
  private readonly waits = new Map<Attack, number>();
  /** Has the attack that goes on now already hurt you? */
  private done = false;
  private cutsMade = 0;
  private ran = 0;
  private runsFor = 0;
  private untilTick = 0;
  private lastStep = 0;
  private moving = 0;

  constructor(
    home: Vector3,
    override readonly tuning: HourkeeperTuning,
    battlefield: Battlefield,
    turn = 0,
    /** The clock that it stands on. Without one it has fewer attacks. */
    private readonly dial: Dial | null = null,
  ) {
    super(home, tuning, battlefield, turn);
    this.hands = dial && new DialHands(dial, tuning.hands, battlefield);
    this.parts = PARTS.map(({ size, at }) => new BossPart(this, battlefield.physics.addHitBox(new Vector3(...size), true), () => at === 'heart' && this.mood === 'open'));
    for (const part of this.parts) battlefield.add(part);
    this.reset();
  }

  override get middle(): Vector3 {
    return this.toWorld(this.onBody(CHEST));
  }

  get heart(): Vector3 {
    return this.toWorld(this.onBody(HEART));
  }

  get breaksAt(): number {
    return this.tuning.secondStage;
  }

  get attack(): number {
    return Math.max(...Object.values(ATTACKS).map((name) => this.tuning[name].damage));
  }

  override get mind(): EnemyMind {
    return this.mood === 'open' ? 'stunned' : super.mind;
  }

  /** It only counts as destroyed when the cut scene of its end is over. */
  override get alive(): boolean {
    return super.alive || (this.mood === 'dying' && this.moodAge < DYING.length);
  }

  /** True when only its cogs are left. */
  get fallen(): boolean {
    return this.mood === 'dying' && this.moodAge >= DYING.falls;
  }

  get beaten(): boolean {
    return this.mood === 'dying' && this.moodAge >= DYING.gates;
  }

  get scene(): BossScene | null {
    const { mood, moodAge } = this;
    return isScene(mood) && this.alive ? { name: mood, age: moodAge, length: SCENE_LENGTHS[mood] } : null;
  }

  /** You see nothing of it, and nothing hits it. */
  get vanished(): boolean {
    if (this.mood === 'breaking') return this.moodAge >= BREAKING.gone && this.moodAge < BREAKING.back;
    return this.mood === 'vanishing' && this.moodAge < this.tuning.ambush.gone;
  }

  /** Nothing can hurt it before the fight, in its cut scenes, and while it is gone. */
  get untouchable(): boolean {
    return this.mood === 'sleeping' || isScene(this.mood) || this.vanished;
  }

  /** From 0 (unhurt) to 1 (nearly destroyed). */
  get fury(): number {
    return 1 - this.health.share;
  }

  /** From 0 (dark) to 1: how much its eyes and its swords burn. */
  get alight(): number {
    if (this.mood === 'sleeping') return 0;
    if (this.mood === 'waking') return since(this.moodAge, WAKING.eyes, 0.4);
    if (this.mood !== 'dying') return 1;
    const { ticks, stops } = DYING;
    if (this.moodAge >= stops) return 0;
    const beat = Math.max(0, ...ticks.map((tick) => (this.moodAge >= tick ? 1 - (this.moodAge - tick) * 2.2 : 0)));
    return this.moodAge < ticks[0] ? 0.6 + 0.4 * Math.sin(this.moodAge * 29) : 0.2 + 0.8 * beat;
  }

  /** True while everything about it glows red. */
  get burning(): boolean {
    return this.secondStage && !(this.mood === 'breaking' && this.moodAge < BREAKING.burns);
  }

  /** From 0 (shut) to 1: its chest. */
  get opened(): number {
    if (this.mood === 'dying') return 1;
    if (this.mood !== 'open') return 0;
    const [opens, closes] = FLAP_SECONDS;
    return MathUtils.clamp(Math.min(this.moodAge / opens, (this.restsFor - this.moodAge) / closes), 0, 1);
  }

  /** From 0 to 1 while an attack is about to come. */
  get winding(): number {
    if (!isAttack(this.mood)) return 0;
    const { windup } = this.tuning[ATTACKS[this.mood]];
    const age = this.mood === 'vanishing' ? this.moodAge - this.tuning.ambush.gone : this.moodAge;
    return MathUtils.clamp(age / windup, 0, 1);
  }

  get runs(): boolean {
    return this.mood === 'thrusting' && this.moodAge >= this.tuning.thrust.windup;
  }

  /** How far the thrust that goes on now will reach, from its feet. */
  get thrustLength(): number {
    return this.runsFor + BLADE;
  }

  get pose(): HourkeeperPose {
    return poseOf(this, this.moving);
  }

  /** Where its sword is during a sweep: 0 is ahead, and more is to its right. */
  sweepAngle(share: number): number {
    return MathUtils.lerp(SWEEP_FROM, -SWEEP_FROM, share);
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
    if (breaks) this.strikeMidnight();
  }

  /** A shock does not stop its clockwork. */
  override shock(): void {}

  /** Begins an attack now. Usually it chooses by itself. */
  start(attack: Attack, { chest }: Prey): void {
    this.become(attack);
    this.lastAttack = attack;
    this.waits.set(attack, this.tuning[ATTACKS[attack]].wait);
    const { cuts, thrust } = this.tuning;
    if (attack === 'cutting') this.cuts = Math.random() < 0.5 ? cuts.count[0] : cuts.count[1];
    if (attack === 'thrusting') this.runsFor = Math.min(Math.max(0, this.levelDistance(chest) + thrust.past - BLADE / 2), thrust.furthest);
    if (attack === 'calling') this.marks = this.chooseHours(chest);
    if (attack === 'turning') this.hands?.begin(chest);
    const sound = ({ calling: 'hourkeeperCalls', vanishing: 'hourkeeperVanishes', turning: 'hourkeeperTurnsHands', chiming: 'hourkeeperWinds' } as const)[attack as string];
    this.battlefield.events.emit({ type: sound ?? 'hourkeeperDraws', point: this.middle });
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

  protected act(dt: number, prey: Prey): void {
    const walkedBefore = this.walked;
    const ageBefore = this.moodAge;
    this.moodAge += dt * this.tempo;
    this.secondsSinceWeakHit += dt;
    for (const [attack, wait] of this.waits) this.waits.set(attack, wait - dt);
    for (const wave of this.waves) wave.step(dt);
    this.waves = this.waves.filter(({ over }) => !over);
    this.hands?.step(dt);
    if (this.struck) this.struck.age += dt;
    switch (this.mood) {
      case 'sleeping':
        break;
      case 'waking':
      case 'breaking':
      case 'dying':
        this.playScene(this.mood, ageBefore, prey);
        break;
      case 'stalking':
        this.stalk(dt, prey);
        break;
      case 'cutting':
        this.cut(dt, prey);
        break;
      case 'thrusting':
        this.thrust(dt, prey);
        break;
      case 'sweeping':
        this.sweep(dt, prey, ageBefore);
        break;
      case 'chiming':
        this.chime(dt, prey);
        break;
      case 'calling':
        this.call(dt, prey);
        break;
      case 'vanishing':
        this.vanish(dt, prey, ageBefore);
        break;
      case 'hurling':
        this.hurl(dt, prey);
        break;
      case 'turning':
        if (this.hands?.age == null) this.rest('turning');
        break;
      case 'resting':
      case 'open':
        if (this.moodAge >= this.restsFor) this.goOn();
    }
    const share = MathUtils.clamp(Math.abs(this.walked - walkedBefore) / (this.tuning.speed * 0.5 * dt), 0, 1);
    this.moving += (share - this.moving) * Math.min(1, 9 * dt);
    if (Math.abs(this.walked - this.lastStep) > STRIDE) {
      this.lastStep = this.walked;
      this.battlefield.events.emit({ type: 'hourkeeperSteps', point: this.position.clone() });
    }
    this.placeParts();
  }

  protected override goHome(): void {
    super.goHome();
    this.clearAttacks();
    this.dial?.reset();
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

  /** Like other walkers, but it needs more room. */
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
    this.cutsMade = 0;
    this.ran = 0;
    this.untilTick = 0;
    this.marks = [];
    if (mood !== 'resting' && mood !== 'open') this.struckWith = null;
  }

  private clearAttacks(): void {
    this.waves = [];
    this.struck = null;
    this.thrown = null;
    this.hands?.clear();
  }

  /** How fast it goes through its mood. It gets a little faster with every hit. */
  private get tempo(): number {
    const { warnings, breaks } = this.tuning.fury;
    // The hands of the dial have their own time.
    if (isAttack(this.mood) && this.mood !== 'turning') return MathUtils.lerp(1, warnings, this.fury);
    return this.mood === 'resting' ? MathUtils.lerp(1, breaks, this.fury) : 1;
  }

  /** Half of its health is gone. The fight stops for a cut scene, and then it goes on harder. */
  private strikeMidnight(): void {
    this.clearAttacks();
    this.secondStage = true;
    this.headYaw = 0;
    this.become('breaking');
    this.battlefield.events.emit({ type: 'hourkeeperVanishes', point: this.middle });
  }

  private die(): void {
    this.clearAttacks();
    this.headYaw = 0;
    this.become('dying');
    this.battlefield.events.emit({ type: 'hourkeeperStaggers', point: this.middle });
  }

  private playScene(scene: SceneName, ageBefore: number, { chest }: Prey): void {
    const { moodAge, battlefield } = this;
    const comes = (moment: number) => ageBefore < moment && moodAge >= moment;
    const point = this.middle;
    const say = (type: 'hourkeeperLights' | 'hourkeeperDraws' | 'hourkeeperShouts' | 'hourkeeperSticks' | 'hourkeeperStops' | 'hourkeeperFalls' | 'hourkeeperAppears' | 'midnightTolls' | 'hourkeeperTicks') => battlefield.events.emit({ type, point });
    if (scene === 'waking') {
      if (comes(WAKING.eyes)) say('hourkeeperLights');
      if (comes(WAKING.draws)) say('hourkeeperDraws');
      if (comes(WAKING.title)) say('hourkeeperShouts');
    } else if (scene === 'breaking') {
      if (comes(BREAKING.back)) {
        this.returnToMiddle(chest);
        say('hourkeeperAppears');
      }
      if (BREAKING.tolls.some(comes)) say('midnightTolls');
      if (comes(BREAKING.cracks)) this.dial?.drop(this.hoursToFall(chest));
      if (comes(BREAKING.burns)) say('hourkeeperShouts');
    } else {
      if (comes(DYING.kneels)) say('hourkeeperSticks');
      if (DYING.ticks.some(comes)) say('hourkeeperTicks');
      if (comes(DYING.stops)) say('hourkeeperStops');
      if (comes(DYING.falls)) say('hourkeeperFalls');
    }
    if (moodAge < SCENE_LENGTHS[scene]) return;
    if (scene === 'dying') this.leave();
    else this.endScene();
  }

  private endScene(): void {
    if (this.mood === 'dying') {
      if (!this.fallen) this.battlefield.events.emit({ type: 'hourkeeperFalls', point: this.middle });
      this.moodAge = DYING.length;
      this.leave();
      return;
    }
    if (this.mood === 'breaking') {
      const chest = this.battlefield.player?.position ?? this.home;
      if (this.moodAge < BREAKING.back) this.returnToMiddle(chest);
      if (this.moodAge < BREAKING.cracks) this.dial?.drop(this.hoursToFall(chest));
      this.dial?.hurry();
    }
    this.provoke();
    this.goOn();
  }

  /** Back to where it slept, looking at you. */
  private returnToMiddle(chest: Vector3): void {
    this.position.set(this.home.x, this.position.y, this.home.z);
    const ground = this.dial?.center ?? this.groundAt(this.position);
    if (ground) this.position.y = ground.y;
    this.turnBy(this.turnTowards(chest));
  }

  /** Four numbers that are not next to each other. Never the one below you, or those in front of the gates. */
  private hoursToFall(chest: Vector3): number[] {
    const below = this.dial ? wedgeOf(onDial(this.dial, chest).angle) : 0;
    const first = below % 3 === 1 ? 2 : 1;
    return [0, 3, 6, 9].map((hour) => hour + first);
  }

  private rest(attack: Attack): void {
    this.become('resting');
    this.struckWith = attack;
    this.restsFor = this.tuning[ATTACKS[attack]].recovery;
  }

  /** Its chest opens for some seconds. */
  private showHeart(attack: 'thrusting' | 'chiming'): void {
    this.become('open');
    this.struckWith = attack;
    this.restsFor = attack === 'thrusting' ? this.tuning.thrust.open : this.tuning.chime.open;
    this.headYaw = 0;
    this.battlefield.events.emit({ type: 'hourkeeperOpens', point: this.middle });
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
    const { cuts, thrust, sweep, chime, hurl } = this.tuning;
    const distance = this.levelDistance(chest);
    const ahead = Math.abs(this.turnTowards(chest));
    const place = this.dial && onDial(this.dial, chest);
    const onNumbers = place !== null && this.dial !== null && place.radius > this.dial.inner && place.radius < this.dial.outer;
    const possible: Record<Attack, boolean> = {
      cutting: distance <= cuts.range && ahead < 0.9,
      thrusting: distance >= thrust.nearest && ahead < 0.35 && !this.isBlocked(this.facing, 3),
      sweeping: distance <= sweep.range,
      chiming: distance <= chime.range,
      calling: onNumbers,
      vanishing: true,
      hurling: distance >= hurl.nearest && ahead < 0.6 && this.canSee(chest),
      turning: place !== null && this.dial !== null && place.radius < this.dial.outer,
    };
    const ready = (Object.keys(ATTACKS) as Attack[]).filter(
      (attack) => possible[attack] && (this.secondStage || !SECOND_STAGE.includes(attack)) && (this.waits.get(attack) ?? 0) <= 0,
    );
    const others = ready.filter((attack) => attack !== this.lastAttack);
    const pool = others.length > 0 ? others : ready;
    if (pool.includes('cutting') && Math.random() < CUT_SHARE) return 'cutting';
    return pool[Math.floor(Math.random() * pool.length)] ?? null;
  }

  private cut(dt: number, { chest }: Prey): void {
    const { windup, every, damage, push, reach, arcDegrees, step } = this.tuning.cuts;
    const next = windup + this.cutsMade * every;
    // It comes closer while it swings.
    if (this.moodAge < next - 0.1) {
      this.turnTo(dt, chest);
      if (this.moodAge > windup - every && this.levelDistance(chest) > NEAREST) this.walk(this.facing.multiplyScalar((step / every) * dt));
    }
    if (this.moodAge < next) return;
    this.cutsMade++;
    this.strike(chest, { damage, push, reach, arcDegrees }, 'hourkeeperCuts');
    if (this.cutsMade >= this.cuts) this.rest('cutting');
  }

  private thrust(dt: number, { chest }: Prey): void {
    const { windup, speed, damage, push, radius } = this.tuning.thrust;
    this.headYaw = MathUtils.damp(this.headYaw, 0, 6, dt);
    if (this.moodAge < windup) {
      if (this.moodAge < windup - LOCK_SECONDS) this.turnTo(dt, chest);
      return;
    }
    if (this.ran === 0) this.battlefield.events.emit({ type: 'hourkeeperThrusts', point: this.middle });
    const step = speed * dt;
    const goesOn = this.ran < this.runsFor && this.walk(this.facing.multiplyScalar(step));
    this.ran += step;
    if (!this.done) this.pierce(chest, radius, damage, push);
    if (goesOn) return;
    this.battlefield.events.emit({ type: 'hourkeeperSticks', point: this.position.clone().addScaledVector(this.facing, BLADE) });
    this.showHeart('thrusting');
  }

  /** Hits whoever is close to its long sword, which points ahead. */
  private pierce(chest: Vector3, radius: number, damage: number, push: number): void {
    const local = this.toLocal(chest);
    if (Math.abs(local.x) > radius || -local.z > BLADE + 0.4 || -local.z < -1 || local.y > CUT_HEIGHT || local.y < 0) return;
    const { battlefield, middle } = this;
    if (battlefield.safeZones.contains(chest)) return;
    this.done = true;
    const side = new Vector3(Math.sign(local.x) || 1, 0, 0).applyQuaternion(this.rotation);
    battlefield.hurtPlayer(damage, this.facing.addScaledVector(side, 0.7).setY(0.5).normalize().multiplyScalar(push), chest, middle);
  }

  private sweep(dt: number, { chest }: Prey, ageBefore: number): void {
    const { windup, time, reach, height, damage, push } = this.tuning.sweep;
    if (this.moodAge < windup) {
      if (this.moodAge < windup - LOCK_SECONDS) this.turnTo(dt, chest);
      return;
    }
    if (ageBefore < windup) this.battlefield.events.emit({ type: 'hourkeeperSweeps', point: this.middle });
    const angleAt = (age: number) => this.sweepAngle(MathUtils.clamp((age - windup) / time, 0, 1));
    const feet = this.battlefield.player?.position;
    if (feet && !this.done) {
      const local = this.toLocal(feet);
      const angle = Math.atan2(local.x, -local.z);
      const passes = angle <= angleAt(ageBefore) && angle >= angleAt(this.moodAge);
      if (passes && Math.hypot(local.x, local.z) <= reach && local.y <= height && local.y > -1 && !this.battlefield.playerIsSafe) {
        this.done = true;
        const away = feet.clone().sub(this.position).setY(0).normalize().setY(0.5).normalize();
        this.battlefield.hurtPlayer(damage, away.multiplyScalar(push), feet.clone().setY(feet.y + 0.5), this.position.clone().setY(feet.y + 0.5));
      }
    }
    if (this.moodAge >= windup + time) this.rest('sweeping');
  }

  private chime(dt: number, { chest }: Prey): void {
    const { chime } = this.tuning;
    if (this.moodAge < chime.windup) {
      this.turnTo(dt, chest);
      return;
    }
    this.waves.push(new ShockWave(this.position.clone(), chime, this.battlefield));
    this.battlefield.events.emit({ type: 'hourkeeperChimes', point: this.middle });
    this.showHeart('chiming');
  }

  private call(dt: number, { chest }: Prey): void {
    const { windup, damage, push } = this.tuning.hours;
    this.turnTo(dt, chest);
    if (this.moodAge < windup) return;
    const { dial, marks, battlefield } = this;
    if (dial) {
      this.struck = { wedges: marks, age: 0 };
      for (const wedge of marks) battlefield.events.emit({ type: 'hourStrikes', point: dialWay(dial, wedge * WEDGE_ANGLE).multiplyScalar((dial.inner + dial.outer) / 2).add(dial.center) });
      const feet = battlefield.player?.position;
      const place = feet && onDial(dial, feet);
      const above = feet ? feet.y - dial.center.y : -1;
      if (feet && place && marks.includes(wedgeOf(place.angle)) && place.radius > dial.inner && place.radius < dial.outer && above > -0.5 && above < LIGHTNING_HEIGHT) {
        battlefield.hurtPlayer(damage, UP.clone().multiplyScalar(push), chest, chest.clone().setY(chest.y + 3));
      }
    }
    this.rest('calling');
  }

  private vanish(dt: number, { chest, ahead }: Prey, ageBefore: number): void {
    const { gone, windup, behind, reach, arcDegrees, damage, push } = this.tuning.ambush;
    if (this.moodAge < gone) {
      this.untilTick -= dt;
      if (this.untilTick > 0) return;
      this.untilTick = TICK_SECONDS;
      // You hear where it will be.
      this.battlefield.events.emit({ type: 'hourkeeperTicks', point: this.placeBehind(chest, ahead, behind) ?? chest });
      return;
    }
    if (ageBefore < gone) {
      const place = this.placeBehind(chest, ahead, behind);
      if (place) this.position.copy(place);
      this.turnBy(this.turnTowards(chest));
      this.battlefield.events.emit({ type: 'hourkeeperAppears', point: this.middle });
    }
    if (this.moodAge < gone + windup - LOCK_SECONDS) this.turnTo(dt, chest);
    if (this.moodAge < gone + windup) return;
    this.strike(chest, { damage, push, reach, arcDegrees }, 'hourkeeperCuts');
    this.rest('vanishing');
  }

  /** The place behind your back, or the next best one with a floor. */
  private placeBehind(chest: Vector3, ahead: Vector3 | undefined, distance: number): Vector3 | null {
    const back = (ahead ?? chest.clone().sub(this.position)).clone().setY(0).normalize().negate();
    if (back.lengthSq() === 0) back.set(0, 0, 1);
    for (const turn of AMBUSH_TURNS) {
      const way = back.clone().applyAxisAngle(UP, turn);
      const place = this.groundAt(chest.clone().addScaledVector(way, distance).setY(this.position.y));
      if (!place || this.battlefield.safeZones.contains(place, SAFE_ZONE_ROOM)) continue;
      // Not behind one of the gates, for example while you fall beside it.
      if (this.dial && onDial(this.dial, place).radius > this.dial.outer) continue;
      const from = place.clone().setY(place.y + LOOK_HEIGHT);
      if (this.battlefield.physics.raycast(from, way.clone().negate(), distance * 0.8)) continue;
      const stands = [0, 1, 2, 3].every((side) => this.groundAt(place.clone().addScaledVector(way.clone().applyAxisAngle(UP, (side * Math.PI) / 2), ROOM_AHEAD * 0.7)));
      if (stands) return place;
    }
    return null;
  }

  private hurl(dt: number, { chest }: Prey): void {
    const { hurl } = this.tuning;
    this.turnTo(dt, chest);
    if (this.moodAge < hurl.windup) return;
    const hand = this.toWorld(this.pose.grips[0].clone().multiplyScalar(this.tuning.size));
    if (!this.thrown && !this.done) {
      this.done = true;
      this.thrown = new ThrownHand(hand, chest, this.position.y, hurl, this.battlefield);
      this.battlefield.events.emit({ type: 'hourkeeperThrows', point: hand });
    }
    this.thrown?.step(dt, hand);
    if (this.thrown && !this.thrown.caught) return;
    this.thrown = null;
    this.battlefield.events.emit({ type: 'hourkeeperCatches', point: hand });
    this.rest('hurling');
  }

  /** A cut hits whoever is in front of it. */
  private strike(chest: Vector3, { damage, push, reach, arcDegrees }: { damage: number; push: number; reach: number; arcDegrees: number }, type: 'hourkeeperCuts'): void {
    const { middle, battlefield } = this;
    battlefield.events.emit({ type, point: middle.addScaledVector(this.facing, 1) });
    const local = this.toLocal(chest);
    if (Math.hypot(local.x, local.z) > reach || local.y > CUT_HEIGHT || local.y < 0) return;
    if (Math.abs(this.turnTowards(chest)) > MathUtils.degToRad(arcDegrees / 2) || !this.canSee(chest)) return;
    const way = chest.clone().sub(middle);
    if (battlefield.safeZones.findEdge(middle, way.clone().normalize(), way.length())) return;
    battlefield.hurtPlayer(damage, way.setY(0).normalize().setY(0.4).normalize().multiplyScalar(push), chest, middle);
  }

  /** The number below you, and some others. One of those next to you stays dark. */
  private chooseHours(chest: Vector3): number[] {
    const { dial } = this;
    if (!dial) return [];
    const below = wedgeOf(onDial(dial, chest).angle);
    const stands = (wedge: number) => !dial.lost.has(wedge);
    const beside = besideWedge(below).filter(stands);
    const free = beside[Math.floor(Math.random() * beside.length)];
    const others = Array.from({ length: WEDGES }, (_, i) => i).filter((wedge) => stands(wedge) && wedge !== below && wedge !== free);
    const count = this.tuning.hours.count[this.secondStage ? 1 : 0];
    const marks = stands(below) ? [below] : [];
    while (marks.length < count && others.length > 0) marks.push(...others.splice(Math.floor(Math.random() * others.length), 1));
    return marks;
  }

  private approach(dt: number, target: Vector3): void {
    this.turnTo(dt, target);
    if (this.hunting && this.levelDistance(target) < NEAREST) return;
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
      // It can be inside of something after a turn. That must not hold it there forever.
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
    const places = {
      heart: this.onBody(HEART).add(new Vector3(0, 0, -HEART_AHEAD)),
      head: this.onBody(HEAD),
      // Its legs stand on the floor, however low its body is.
      legs: new Vector3(0, PARTS[2].size[1] / 2, -this.pose.ahead * this.tuning.size),
    };
    this.parts.forEach(({ hitBox }, i) => hitBox.moveTo(this.toWorld(places[PARTS[i].at])));
  }

  /** Where a point of its model is now, in metres from its feet. */
  private onBody(point: Vector3): Vector3 {
    return onBody(this.pose, point).multiplyScalar(this.tuning.size);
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
