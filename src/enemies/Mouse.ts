import { MathUtils, Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';
import type { EnemyMind, Prey } from './Enemy';
import { Scurrier, shareOf, type BiteTuning } from './Scurrier';
import type { WalkerTuning } from './Walker';

export interface MouseTuning extends WalkerTuning {
  /** It runs this far beside the straight way to you, and changes sides after about `every` seconds. */
  zigzag: { degrees: number; every: number };
  /** Its spring lasts for so many seconds of running, and takes `rewind` seconds to wind up again. */
  spring: { time: number; rewind: number };
  bite: BiteTuning & { recovery: number };
}

/** `rewinding` is when its spring has run down. `falling` is any way through the air that it did not want. */
type Mood = 'ready' | 'crouching' | 'leaping' | 'landing' | 'rewinding' | 'falling';

const MIDDLE_HEIGHT = 0.45;
/** While it cannot bite yet, it runs around you instead of up to you, from this distance on. */
const CIRCLE_DISTANCE = 3;
const CIRCLE_DEGREES = 95;
/** A group does not run down all at once. */
const SPRING_SPREAD = [0.65, 1] as const;
const UP = new Vector3(0, 1, 0);

/** A mouse of brass that runs until its spring has run down. */
export class Mouse extends Scurrier {
  mood: Mood = 'ready';
  /** Seconds since the mood changed. */
  moodAge = 0;
  /** Seconds until its spring has run down. */
  private spring = 0;
  private side = 1;
  private sideFor = 0;

  constructor(home: Vector3, override readonly tuning: MouseTuning, battlefield: Battlefield, dangerHeight: number, turnAtHome = 0) {
    super(home, tuning, battlefield, dangerHeight, turnAtHome);
    this.reset();
  }

  get attack(): number {
    return this.tuning.bite.damage;
  }

  override get mind(): EnemyMind {
    return this.mood === 'rewinding' && !this.shocked ? 'stunned' : super.mind;
  }

  /** From 0 (run down) to 1. */
  get tension(): number {
    const { time, rewind } = this.tuning.spring;
    return this.mood === 'rewinding' ? shareOf(this.moodAge, rewind) : shareOf(this.spring, time);
  }

  /** From 0 to 1 before it jumps. */
  get crouching(): number {
    return this.mood === 'crouching' ? shareOf(this.moodAge, this.tuning.bite.windup) : 0;
  }

  protected override get middleHeight(): number {
    return MIDDLE_HEIGHT;
  }

  protected act(dt: number, prey: Prey): void {
    this.moodAge += dt;
    this.biteWait -= dt;
    const { spring, bite } = this.tuning;
    if (!this.flight) this.slideOn(dt);
    switch (this.mood) {
      case 'ready':
        if (this.hunting) this.stalk(dt, prey);
        else this.returnHome(dt);
        break;
      case 'crouching':
        this.turnTo(dt, prey.chest);
        if (this.moodAge >= bite.windup) {
          this.leapAt(prey.chest, bite.wait);
          this.become('leaping');
        }
        break;
      case 'leaping':
        if (this.biteOnce(prey, bite)) this.battlefield.events.emit({ type: 'mouseBites', point: this.middle });
        this.fly(dt);
        break;
      case 'falling':
        this.fly(dt);
        break;
      case 'landing':
        if (this.moodAge >= bite.recovery) this.become('ready');
        break;
      case 'rewinding':
        if (this.moodAge < spring.rewind) break;
        this.spring = spring.time;
        this.become('ready');
    }
  }

  protected override whileHelpless(dt: number): void {
    this.moodAge += dt;
  }

  protected startFalling(): void {
    if (this.mood !== 'falling') this.become('falling');
  }

  protected land(): void {
    this.become('landing');
  }

  protected override goHome(): void {
    super.goHome();
    this.side = Math.random() < 0.5 ? 1 : -1;
    this.sideFor = 0;
    this.spring = this.tuning.spring.time * MathUtils.lerp(...SPRING_SPREAD, Math.random());
    this.become('ready');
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
    const { bite, zigzag } = this.tuning;
    this.spring -= dt;
    if (this.spring <= 0) {
      this.become('rewinding');
      this.battlefield.events.emit({ type: 'mouseRunsDown', point: this.middle });
      return;
    }
    const near = this.middle.distanceTo(chest);
    if (this.biteWait <= 0 && near < bite.range && this.canSee(chest)) {
      this.become('crouching');
      this.battlefield.events.emit({ type: 'mouseSqueaks', point: this.middle });
      return;
    }
    this.sideFor -= dt;
    if (this.sideFor <= 0) {
      this.side *= -1;
      this.sideFor = zigzag.every * (0.6 + Math.random() * 0.8);
    }
    const way = chest.clone().sub(this.position).setY(0);
    if (this.getPast(dt, way)) return;
    // Also below you, when you are too high for it.
    const circles = way.length() < CIRCLE_DISTANCE && (this.biteWait > 0 || near >= bite.range);
    const angle = MathUtils.degToRad(circles ? CIRCLE_DEGREES : zigzag.degrees) * this.side;
    if (way.lengthSq() < 0.01) way.copy(this.facing);
    this.run(dt, way.setLength(1).applyAxisAngle(UP, angle).add(this.position));
  }
}
