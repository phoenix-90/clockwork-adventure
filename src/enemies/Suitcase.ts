import { Vector3 } from 'three';
import type { Attacker, Battlefield } from '../combat/Battlefield';
import type { EnemyMind, Prey } from './Enemy';
import { Scurrier, shareOf, type BiteTuning } from './Scurrier';
import type { WalkerTuning } from './Walker';

export interface SuitcaseTuning extends WalkerTuning {
  /** Seconds in which it grows its legs. It does nothing else in that time. */
  wakeTime: number;
  bite: BiteTuning;
  /** After each jump its lid hangs open for so many seconds, and hits do this many times the damage. */
  gape: { time: number; weakness: number };
}

/** `asleep` looks like luggage. `falling` is any way through the air that it did not want, `settling` the way back to sleep. */
type Mood = 'asleep' | 'waking' | 'ready' | 'crouching' | 'leaping' | 'open' | 'falling' | 'settling';

const MIDDLE_HEIGHT = 0.42;
const SETTLE_SECONDS = 0.8;
const SETTLE_SPEED = 7;

/** A suitcase with teeth that lies among the luggage until you come near. */
export class Suitcase extends Scurrier {
  mood: Mood = 'asleep';
  /** Seconds since the mood changed. */
  moodAge = 0;
  /** The very place where it lies while it sleeps. */
  private readonly spot = new Vector3();

  constructor(home: Vector3, override readonly tuning: SuitcaseTuning, battlefield: Battlefield, dangerHeight: number, turnAtHome = 0) {
    super(home, tuning, battlefield, dangerHeight, turnAtHome);
    this.reset();
  }

  get attack(): number {
    return this.tuning.bite.damage;
  }

  /** True while nothing on the screen should give it away. */
  get disguised(): boolean {
    return this.mood === 'asleep';
  }

  override get mind(): EnemyMind {
    return this.mood === 'open' && !this.shocked ? 'stunned' : super.mind;
  }

  /** From 0 to 1 before it jumps. */
  get crouching(): number {
    return this.mood === 'crouching' ? shareOf(this.moodAge, this.tuning.bite.windup) : 0;
  }

  /** From 0 (luggage) to 1 (on its legs). */
  get awake(): number {
    if (this.mood === 'asleep') return 0;
    if (this.mood === 'settling') return 1 - shareOf(this.moodAge, SETTLE_SECONDS);
    return this.mood === 'waking' ? shareOf(this.moodAge, this.tuning.wakeTime) : 1;
  }

  protected override get middleHeight(): number {
    return MIDDLE_HEIGHT;
  }

  override takeHit(damage: number, push: Vector3, attacker: Attacker = 'player'): void {
    const hurts = this.alive && attacker === 'player' && this.mood === 'open';
    if (hurts) this.battlefield.events.emit({ type: 'suitcaseHurts', point: this.middle });
    super.takeHit(hurts ? damage * this.tuning.gape.weakness : damage, push, attacker);
  }

  protected act(dt: number, prey: Prey): void {
    this.moodAge += dt;
    this.biteWait -= dt;
    const { wakeTime, bite, gape } = this.tuning;
    if (!this.flight && this.awake === 1) this.slideOn(dt);
    switch (this.mood) {
      case 'asleep':
        if (!this.hunting) break;
        this.become('waking');
        this.battlefield.events.emit({ type: 'suitcaseWakes', point: this.middle });
        break;
      case 'waking':
        if (this.moodAge >= wakeTime) this.become('ready');
        break;
      case 'ready':
        if (this.hunting) this.stalk(dt, prey);
        else if (this.atHome) this.become('settling');
        else this.returnHome(dt);
        break;
      case 'crouching':
        this.turnTo(dt, prey.chest);
        if (this.moodAge < bite.windup) break;
        this.leapAt(prey.chest, bite.wait);
        this.become('leaping');
        break;
      case 'leaping':
        if (this.biteOnce(prey, bite)) this.battlefield.events.emit({ type: 'suitcaseBites', point: this.middle });
        this.fly(dt);
        break;
      case 'falling':
        this.fly(dt);
        break;
      case 'open':
        if (this.moodAge >= gape.time) this.become('ready');
        break;
      case 'settling':
        this.settle(dt);
    }
  }

  protected override whileHelpless(dt: number): void {
    this.moodAge += dt;
  }

  protected startFalling(): void {
    if (this.mood !== 'falling') this.become('falling');
  }

  /** Its lid only falls open after a jump of its own. */
  protected land(): void {
    if (this.mood !== 'leaping') {
      this.become('ready');
      return;
    }
    this.become('open');
    this.battlefield.events.emit({ type: 'suitcaseOpens', point: this.middle });
  }

  protected override goHome(): void {
    super.goHome();
    this.spot.copy(this.position);
    this.become('asleep');
  }

  /** A jump goes on, because it cannot turn in the air. */
  protected override loseSight(): void {
    if (this.mood === 'crouching') this.become('ready');
  }

  private become(mood: Mood): void {
    this.mood = mood;
    this.moodAge = 0;
    if (mood === 'ready') this.startRunning();
  }

  private stalk(dt: number, { chest }: Prey): void {
    const { bite } = this.tuning;
    if (this.biteWait <= 0 && this.middle.distanceTo(chest) < bite.range && this.canSee(chest)) {
      this.become('crouching');
      this.battlefield.events.emit({ type: 'suitcaseCreaks', point: this.middle });
      return;
    }
    const way = chest.clone().sub(this.position).setY(0);
    // Below you, when you are too high for it, it waits.
    if (way.length() < 0.6) this.startRunning();
    else if (!this.getPast(dt, way)) this.run(dt, chest);
  }

  /** Back to where it lay, and turned like before. */
  private settle(dt: number): void {
    const share = 1 - Math.exp(-SETTLE_SPEED * dt);
    this.position.lerp(this.spot, share);
    this.turnBy(this.turnToHomeView * share);
    if (this.hunting) this.become('ready');
    else if (this.moodAge >= SETTLE_SECONDS) this.become('asleep');
  }
}
