import { MathUtils, Vector3 } from 'three';
import type { Attacker, Battlefield } from '../combat/Battlefield';
import type { Enemy, EnemyMind, Prey } from './Enemy';
import { Walker, type WalkerTuning } from './Walker';

export interface InspectorTuning extends WalkerTuning {
  /** The bite of its giant ticket pliers. */
  snap: { damage: number; reach: number; arcDegrees: number; windup: number; recovery: number; push: number };
  /** It pulls the chain of its steam whistle, and everyone who hears it hurries. */
  whistle: {
    /** It is heard this far, by those who are after you or whom it can see. */
    range: number;
    windup: number;
    /** Seconds until the next one, and until the first one after it noticed you. */
    wait: number;
    firstWait: number;
    /** The others are this many times as fast for so many seconds. */
    pace: number;
    seconds: number;
    /** This much damage during the warning stops it, and then it is stunned for so long. */
    breaksAt: number;
    stunTime: number;
  };
}

type Mood = 'ready' | 'winding' | 'resting' | 'whistling' | 'blowing' | 'stunned';

const TURN_SPEED = 6;
/** It stops turning this long before the pliers close, so that a step aside helps. */
const LOCK_SECONDS = 0.15;
/** It walks up to you until it is this near. */
const NEAREST = 1.8;
/** It strikes when you are within this share of its reach, so that you do not just step out of it. */
const COMFORT = 0.85;
/** It stands still for this long while the whistle blows. */
const BLOW_SECONDS = 0.7;
/** If nobody was there to hear the whistle, it listens again after so many seconds. */
const LISTENS_EVERY = 1;

/** A ticket inspector with a lantern for a head. Its whistle makes everyone else faster, unless you stop it in time. */
export class Inspector extends Walker {
  mood: Mood = 'ready';
  /** Seconds since the mood changed. */
  moodAge = 0;
  private whistleWait = 0;
  /** The damage that it took since it began to whistle. */
  private shaken = 0;

  constructor(
    home: Vector3,
    override readonly tuning: InspectorTuning,
    battlefield: Battlefield,
    turnAtHome = 0,
    /** Everyone who may hear it. */
    private readonly others: () => readonly Enemy[] = () => [],
  ) {
    super(home, tuning, battlefield, turnAtHome);
    this.reset();
  }

  get attack(): number {
    return this.tuning.snap.damage;
  }

  override get mind(): EnemyMind {
    return this.mood === 'stunned' && !this.shocked ? 'stunned' : super.mind;
  }

  /** From 0 to 1 while it opens the pliers. */
  get winding(): number {
    return this.shareOf('winding', this.tuning.snap.windup);
  }

  /** From 0 to 1 before the whistle blows. Its lantern glows red then. */
  get whistling(): number {
    return this.shareOf('whistling', this.tuning.whistle.windup);
  }

  override takeHit(damage: number, push: Vector3, attacker: Attacker = 'player'): void {
    const before = this.health.current;
    super.takeHit(damage, push, attacker);
    if (!this.alive || this.mood !== 'whistling' || attacker !== 'player') return;
    this.shaken += before - this.health.current;
    if (this.shaken < this.tuning.whistle.breaksAt) return;
    this.whistleWait = this.tuning.whistle.wait;
    this.become('stunned');
    this.battlefield.events.emit({ type: 'inspectorStunned', point: this.middle });
  }

  protected act(dt: number, prey: Prey): void {
    this.moodAge += dt;
    this.slideOn(dt);
    if (this.hunting) this.whistleWait -= dt;
    else this.whistleWait = Math.max(this.whistleWait, this.tuning.whistle.firstWait);
    const { snap, whistle } = this.tuning;
    switch (this.mood) {
      case 'ready':
        if (this.hunting) this.stalk(dt, prey);
        else this.returnHome(dt);
        break;
      case 'winding':
        if (this.moodAge < snap.windup - LOCK_SECONDS) this.turnTo(dt, prey.chest);
        if (this.moodAge >= snap.windup) this.strike(prey);
        break;
      case 'resting':
        if (this.moodAge >= snap.recovery) this.become('ready');
        break;
      case 'whistling':
        this.turnTo(dt, prey.chest);
        if (this.moodAge >= whistle.windup) this.blow();
        break;
      case 'blowing':
        if (this.moodAge >= BLOW_SECONDS) this.become('ready');
        break;
      case 'stunned':
        if (this.moodAge >= whistle.stunTime) this.become('ready');
    }
  }

  protected override goHome(): void {
    super.goHome();
    this.whistleWait = this.tuning.whistle.firstWait;
    this.become('ready');
  }

  /** It has nobody to whistle for. */
  protected override loseSight(): void {
    if (this.mood === 'winding' || this.mood === 'whistling') this.become('ready');
  }

  private become(mood: Mood): void {
    this.mood = mood;
    this.moodAge = 0;
    this.shaken = 0;
  }

  private shareOf(mood: Mood, seconds: number): number {
    return this.mood === mood ? Math.min(1, this.moodAge / seconds) : 0;
  }

  private stalk(dt: number, { chest }: Prey): void {
    const { reach } = this.tuning.snap;
    this.turnTo(dt, chest);
    if (this.whistleWait <= 0) {
      if (this.listeners.length > 0) {
        this.become('whistling');
        this.battlefield.events.emit({ type: 'inspectorPulls', point: this.middle });
        return;
      }
      this.whistleWait = LISTENS_EVERY;
    }
    if (this.middle.distanceTo(chest) < reach * COMFORT && this.canSee(chest)) {
      this.become('winding');
      this.battlefield.events.emit({ type: 'inspectorSnaps', point: this.middle });
      return;
    }
    if (chest.clone().sub(this.position).setY(0).length() > NEAREST) this.walkAround(dt, chest);
  }

  private returnHome(dt: number): void {
    if (this.atHome) {
      this.turnBy(this.turnToHomeView * (1 - Math.exp(-TURN_SPEED * dt)));
      return;
    }
    this.turnTo(dt, this.home);
    this.walkAround(dt, this.home);
  }

  /** Those who would hurry now. Whoever does already does not count, and nor do other inspectors. */
  private get listeners(): Enemy[] {
    return this.others().filter((other) => {
      if (!other.alive || other instanceof Inspector || other.hurried) return false;
      return this.middle.distanceTo(other.middle) <= this.tuning.whistle.range && (other.hunting || this.isInView(other.middle));
    });
  }

  private blow(): void {
    const { pace, seconds, wait } = this.tuning.whistle;
    for (const other of this.listeners) {
      other.hurry(pace, seconds);
      other.provoke();
    }
    this.whistleWait = wait;
    this.become('blowing');
    this.battlefield.events.emit({ type: 'inspectorWhistles', point: this.middle });
  }

  private strike({ chest }: Prey): void {
    this.become('resting');
    const { damage, reach, arcDegrees, push } = this.tuning.snap;
    const { middle, battlefield } = this;
    const way = chest.clone().sub(middle);
    if (way.length() > reach || !this.canSee(chest)) return;
    const level = way.clone().setY(0);
    if (level.angleTo(this.facing) > MathUtils.degToRad(arcDegrees / 2)) return;
    if (battlefield.safeZones.findEdge(middle, way.clone().normalize(), way.length())) return;
    battlefield.hurtPlayer(damage, level.normalize().setY(0.35).normalize().multiplyScalar(push), chest, middle);
  }

  private turnTo(dt: number, target: Vector3): void {
    this.turnBy(this.turnTowards(target) * (1 - Math.exp(-TURN_SPEED * dt)));
  }
}
