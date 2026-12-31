import { MathUtils, Vector3 } from 'three';
import type { Attacker, Battlefield } from '../combat/Battlefield';
import type { EnemyMind, Prey } from './Enemy';
import { ShockWave, type WaveTuning } from './ShockWave';
import { Walker, type WalkerTuning } from './Walker';

export interface TallClockTuning extends WalkerTuning {
  /** Seconds in which it grows its legs. It does nothing else in that time. */
  wakeTime: number;
  /** The swing with its pendulum when you are near. */
  strike: { damage: number; reach: number; arcDegrees: number; windup: number; recovery: number; push: number };
  /** It strikes the hour, and a ring of sound runs over the floor. Then its door hangs open. */
  chime: WaveTuning & {
    /** It chimes when you are this near. */
    range: number;
    windup: number;
    /** Seconds until the next one, and until the first one after it woke up. */
    wait: number;
    firstWait: number;
    /** Seconds in which the door is open. This is the time to hit it. */
    open: number;
  };
  /** The clockwork behind the open door. */
  heart: {
    /** Hits on it do this many times the damage. */
    weakness: number;
    /** They have to come from this far around its front. */
    arcDegrees: number;
  };
}

/** `asleep` looks like furniture. `settling` is the way back to that. */
type Mood = 'asleep' | 'waking' | 'ready' | 'winding' | 'resting' | 'chiming' | 'open' | 'settling';

const TURN_SPEED = 5;
/** It stops turning this long before the swing, so that a step aside helps. */
const LOCK_SECONDS = 0.15;
/** It walks up to you until it is this near. */
const NEAREST = 1.8;
/** It swings when you are within this share of its reach, so that you do not just step out of it. */
const COMFORT = 0.85;
const SETTLE_SECONDS = 1.2;
const SETTLE_SPEED = 6;

/** A grandfather clock that stands around like furniture until you come near. */
export class TallClock extends Walker {
  mood: Mood = 'asleep';
  /** Seconds since the mood changed. */
  moodAge = 0;
  /** The rings that run over the floor now. */
  waves: ShockWave[] = [];
  private chimeWait = 0;
  /** The very place where it stands while it sleeps. */
  private readonly spot = new Vector3();

  constructor(home: Vector3, override readonly tuning: TallClockTuning, battlefield: Battlefield, turnAtHome = 0) {
    super(home, tuning, battlefield, turnAtHome);
    this.reset();
  }

  get attack(): number {
    return Math.max(this.tuning.strike.damage, this.tuning.chime.damage);
  }

  /** True while nothing on the screen should give it away. */
  get disguised(): boolean {
    return this.mood === 'asleep';
  }

  override get mind(): EnemyMind {
    return this.mood === 'open' && !this.shocked ? 'stunned' : super.mind;
  }

  /** From 0 to 1 while it draws back the pendulum. */
  get winding(): number {
    return this.shareOf('winding', this.tuning.strike.windup);
  }

  /** From 0 to 1 before the ring. */
  get chiming(): number {
    return this.shareOf('chiming', this.tuning.chime.windup);
  }

  /** From 0 (furniture) to 1 (on its legs). */
  get awake(): number {
    if (this.mood === 'asleep') return 0;
    if (this.mood === 'settling') return 1 - this.shareOf('settling', SETTLE_SECONDS);
    return this.mood === 'waking' ? this.shareOf('waking', this.tuning.wakeTime) : 1;
  }

  override step(dt: number, prey: Prey): void {
    super.step(dt, prey);
    // They run on while a shock holds the clock, but not without it.
    if (!this.alive) this.waves = [];
    for (const wave of this.waves) wave.step(dt);
    this.waves = this.waves.filter(({ over }) => !over);
  }

  override takeHit(damage: number, push: Vector3, attacker: Attacker = 'player'): void {
    const { weakness } = this.tuning.heart;
    const hurts = this.alive && attacker === 'player' && this.showsHeartTo(push);
    if (hurts) this.battlefield.events.emit({ type: 'tallClockHeart', point: this.middle });
    super.takeHit(hurts ? damage * weakness : damage, push, attacker);
  }

  protected act(dt: number, prey: Prey): void {
    this.moodAge += dt;
    this.chimeWait -= dt;
    const { wakeTime, strike, chime } = this.tuning;
    if (this.awake === 1) this.slideOn(dt);
    switch (this.mood) {
      case 'asleep':
        if (this.hunting) this.wake();
        break;
      case 'waking':
        if (this.moodAge >= wakeTime) this.become('ready');
        break;
      case 'ready':
        if (this.hunting) this.stalk(dt, prey);
        else this.returnHome(dt);
        break;
      case 'winding':
        if (this.moodAge < strike.windup - LOCK_SECONDS) this.turnTo(dt, prey.chest);
        if (this.moodAge >= strike.windup) this.strike(prey);
        break;
      case 'resting':
        if (this.moodAge >= strike.recovery) this.become('ready');
        break;
      case 'chiming':
        this.turnTo(dt, prey.chest);
        if (this.moodAge >= chime.windup) this.ring();
        break;
      case 'open':
        if (this.moodAge >= chime.open) this.become('ready');
        break;
      case 'settling':
        this.settle(dt);
    }
  }

  protected override goHome(): void {
    super.goHome();
    this.spot.copy(this.position);
    this.waves = [];
    this.chimeWait = 0;
    this.become('asleep');
  }

  /** Rings that run over the floor already go on. */
  protected override loseSight(): void {
    if (this.mood === 'winding' || this.mood === 'chiming') this.become('ready');
  }

  private become(mood: Mood): void {
    this.mood = mood;
    this.moodAge = 0;
  }

  private shareOf(mood: Mood, seconds: number): number {
    return this.mood === mood ? Math.min(1, this.moodAge / seconds) : 0;
  }

  /** True if the door is open, and a hit that pushes this way comes in through it. */
  private showsHeartTo(push: Vector3): boolean {
    const from = push.clone().setY(0).negate();
    if (this.mood !== 'open' || from.lengthSq() === 0) return false;
    return from.angleTo(this.facing) <= MathUtils.degToRad(this.tuning.heart.arcDegrees / 2);
  }

  private wake(): void {
    this.become('waking');
    this.chimeWait = this.tuning.wakeTime + this.tuning.chime.firstWait;
    this.battlefield.events.emit({ type: 'tallClockWakes', point: this.middle });
  }

  private stalk(dt: number, { chest }: Prey): void {
    const { strike, chime } = this.tuning;
    this.turnTo(dt, chest);
    const distance = this.middle.distanceTo(chest);
    const inSight = this.canSee(chest);
    if (inSight && this.chimeWait <= 0 && distance < chime.range) {
      this.become('chiming');
      this.battlefield.events.emit({ type: 'tallClockChimes', point: this.middle });
      return;
    }
    if (inSight && distance < strike.reach * COMFORT) {
      this.become('winding');
      this.battlefield.events.emit({ type: 'tallClockSwings', point: this.middle });
      return;
    }
    if (chest.clone().sub(this.position).setY(0).length() > NEAREST) this.walkAround(dt, chest);
  }

  private returnHome(dt: number): void {
    if (this.atHome) {
      this.become('settling');
      return;
    }
    this.turnTo(dt, this.home);
    this.walkAround(dt, this.home);
  }

  /** Back to where it stood, and turned like before. */
  private settle(dt: number): void {
    const share = 1 - Math.exp(-SETTLE_SPEED * dt);
    this.position.lerp(this.spot, share);
    this.turnBy(this.turnToHomeView * share);
    if (this.hunting) this.become('ready');
    else if (this.moodAge >= SETTLE_SECONDS) this.become('asleep');
  }

  private strike({ chest }: Prey): void {
    this.become('resting');
    const { damage, reach, arcDegrees, push } = this.tuning.strike;
    const { middle, battlefield } = this;
    const way = chest.clone().sub(middle);
    if (way.length() > reach || !this.canSee(chest)) return;
    const level = way.clone().setY(0);
    if (level.angleTo(this.facing) > MathUtils.degToRad(arcDegrees / 2)) return;
    if (battlefield.safeZones.findEdge(middle, way.clone().normalize(), way.length())) return;
    battlefield.hurtPlayer(damage, level.normalize().setY(0.35).normalize().multiplyScalar(push), chest, middle);
  }

  private ring(): void {
    const { chime } = this.tuning;
    this.waves.push(new ShockWave(this.position.clone(), chime, this.battlefield));
    this.chimeWait = chime.open + chime.wait;
    this.become('open');
    this.battlefield.events.emit({ type: 'tallClockTolls', point: this.middle });
  }

  private turnTo(dt: number, target: Vector3): void {
    this.turnBy(this.turnTowards(target) * (1 - Math.exp(-TURN_SPEED * dt)));
  }
}
