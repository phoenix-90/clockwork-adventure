import { MathUtils, Vector3 } from 'three';
import type { Attacker, Battlefield, Freeze } from '../combat/Battlefield';
import type { LaserBolts } from '../combat/LaserBolts';
import type { Prey } from './Enemy';
import { Walker, type WalkerTuning } from './Walker';

export interface DiverTuning extends WalkerTuning {
  /** Only for one that waits in the water. */
  climb: {
    /** It comes out when you are this near to where it climbs up. */
    notice: number;
    /** Seconds in which there are only bubbles. */
    warning: number;
    speed: number;
    /** Seconds without you until it goes back into the water. */
    patience: number;
  };
  /** Water out of its hose, which pushes you away. */
  blast: {
    damage: number;
    /** It shoots when you are between these distances. */
    range: [nearest: number, furthest: number];
    /** Seconds from the first hiss to the shot. */
    windup: number;
    speed: number;
    push: number;
    /** How fast it lifts you off the floor, or friction would stop you at once. */
    lift: number;
    /** Seconds in which its tanks refill and it only stands there. This is the time to hit it. */
    refill: number;
    /** Seconds until the next one. */
    wait: number;
    color: string;
  };
  /** The swing with its anchor when you are near. */
  strike: { damage: number; reach: number; windup: number; recovery: number; push: number };
}

/** `bubbling` warns you before it comes out of the water. `sinking` is the way back. */
type Mood = 'hidden' | 'bubbling' | 'climbing' | 'sinking' | 'ready' | 'charging' | 'refilling' | 'winding' | 'resting';

/** The end of the hose in the model, seen from the feet. */
const NOZZLE = new Vector3(0.5, 1.3, -0.95);
const SHOULDER_HEIGHT = 1.3;
const TURN_SPEED = 6;
/** It stops following you this long before the shot, so that a step aside helps. */
const LOCK_SECONDS = 0.25;
/** How far up and down it can aim, in radians. */
const AIM_PITCH = 1.1;
/** How deep its feet are while it hides. */
const DEPTH = 2.6;
/** It climbs this much higher than the floor before it steps onto it. */
const STEP_UP = 0.3;
/** It walks closer than its furthest shot, so that you do not just step out of reach. */
const COMFORT = 0.8;

/** An old diving suit with an anchor and a hose. It can hide in the water beside a pier, and never leaves its floor otherwise. */
export class Diver extends Walker {
  mood: Mood = 'ready';
  /** Seconds since the mood changed. */
  moodAge = 0;
  /** How far the hose points up, in radians. */
  pitch = 0;

  private readonly direction = new Vector3();
  private blastWait = 0;
  private calmFor = 0;
  /** Where it stands after climbing out. */
  private readonly landing = new Vector3();
  /** Metres it has come along its way out of the water. */
  private climbed = 0;

  constructor(
    home: Vector3,
    override readonly tuning: DiverTuning,
    battlefield: Battlefield,
    private readonly shots: LaserBolts,
    /** The place on the water from which it climbs out. Without one it stands at its home. */
    readonly hides: Vector3 | null = null,
    turnAtHome = 0,
  ) {
    super(home, tuning, battlefield, turnAtHome);
    this.reset();
  }

  get attack(): number {
    return Math.max(this.tuning.blast.damage, this.tuning.strike.damage);
  }

  /** True while it is under water, where nothing can hit it. */
  get hidden(): boolean {
    return this.mood === 'hidden' || this.mood === 'bubbling';
  }

  /** From 0 to 1 while its helmet lights up before the shot. */
  get charging(): number {
    return this.mood === 'charging' ? Math.min(1, this.moodAge / this.tuning.blast.windup) : 0;
  }

  /** From 0 to 1 while it lifts the anchor. */
  get winding(): number {
    return this.mood === 'winding' ? Math.min(1, this.moodAge / this.tuning.strike.windup) : 0;
  }

  override takeHit(damage: number, push: Vector3, attacker?: Attacker): void {
    if (!this.hidden) super.takeHit(damage, push, attacker);
  }

  override shock(freeze: Freeze, push: Vector3): void {
    if (!this.hidden) super.shock(freeze, push);
  }

  wardsOff(): boolean {
    return this.hidden;
  }

  protected act(dt: number, prey: Prey): void {
    this.moodAge += dt;
    this.blastWait -= dt;
    const { climb, blast, strike } = this.tuning;
    if (this.mood !== 'climbing' && this.mood !== 'sinking') this.slideOn(dt);
    switch (this.mood) {
      case 'hidden':
        if (!this.hunting) break;
        this.become('bubbling');
        this.battlefield.events.emit({ type: 'diverBubbles', point: this.hides!.clone() });
        break;
      case 'bubbling':
        if (this.moodAge >= climb.warning) this.comeOut();
        break;
      case 'climbing':
        if (this.hunting) this.turnTo(dt, prey.chest);
        this.climb(dt);
        break;
      case 'sinking':
        this.climb(-dt);
        break;
      case 'ready':
        this.lower(dt);
        if (this.hunting) this.stalk(dt, prey);
        else this.returnHome(dt);
        break;
      case 'charging':
        this.aim(dt, prey);
        break;
      case 'refilling':
        this.lower(dt);
        if (this.moodAge >= blast.refill) this.become('ready');
        break;
      case 'winding':
        this.windUp(dt, prey);
        break;
      case 'resting':
        this.lower(dt);
        if (this.moodAge >= strike.recovery) this.become('ready');
    }
  }

  protected override goHome(): void {
    super.goHome();
    this.blastWait = 0;
    this.calmFor = 0;
    this.pitch = 0;
    this.climbed = 0;
    this.landing.copy(this.position);
    if (this.hides) this.hide();
    else this.become('ready');
  }

  /** In the water it only hears your steps on the planks above it. */
  protected override isInView(target: Vector3): boolean {
    if (!this.hidden) return super.isInView(target);
    const above = this.landing.clone();
    above.y += SHOULDER_HEIGHT;
    const way = target.clone().sub(above);
    const distance = way.length();
    return distance < this.tuning.climb.notice && !this.battlefield.physics.raycast(above, way.normalize(), distance);
  }

  /** In the water it stays there. */
  protected override loseSight(): void {
    if (this.mood === 'bubbling') this.become('hidden');
    else if (this.mood === 'charging' || this.mood === 'winding') this.become('ready');
  }

  private become(mood: Mood): void {
    this.mood = mood;
    this.moodAge = 0;
  }

  private hide(): void {
    this.become('hidden');
    this.climbed = 0;
    this.placeOnClimb();
    this.setSolid(false);
  }

  private comeOut(): void {
    this.become('climbing');
    this.setSolid(true);
    this.battlefield.events.emit({ type: 'diverClimbs', point: this.hides!.clone() });
  }

  /** Straight up out of the water, and then onto the floor. */
  private climb(dt: number): void {
    this.climbed += this.tuning.climb.speed * dt;
    this.placeOnClimb();
    if (dt > 0 && this.climbed >= this.climbLength()) this.become('ready');
    if (dt < 0 && this.climbed <= 0) this.hide();
  }

  /** The corners of its way out of the water. */
  private climbWay(): { bottom: Vector3; top: Vector3; height: number; across: number } {
    const { landing } = this;
    const hides = this.hides ?? landing;
    const bottom = hides.clone().setY(hides.y - DEPTH);
    const top = hides.clone().setY(landing.y + STEP_UP);
    return { bottom, top, height: top.y - bottom.y, across: top.distanceTo(landing) };
  }

  private climbLength(): number {
    const { height, across } = this.climbWay();
    return height + across;
  }

  private placeOnClimb(): void {
    const { bottom, top, height, across } = this.climbWay();
    if (this.climbed < height) this.position.lerpVectors(bottom, top, Math.max(0, this.climbed / height));
    else this.position.lerpVectors(top, this.landing, Math.min(1, (this.climbed - height) / across));
  }

  private stalk(dt: number, { chest }: Prey): void {
    this.calmFor = 0;
    const { blast, strike } = this.tuning;
    this.turnTo(dt, chest);
    const inSight = this.canSee(chest);
    const distance = this.middle.distanceTo(chest);
    if (inSight && distance < strike.reach) {
      this.become('winding');
      this.battlefield.events.emit({ type: 'diverStrikes', point: this.middle });
      return;
    }
    const [nearest, furthest] = blast.range;
    if (inSight && this.blastWait <= 0 && distance > nearest && distance < furthest) {
      this.become('charging');
      this.battlefield.events.emit({ type: 'diverHisses', point: this.middle });
      return;
    }
    // It comes up to you while its next blast is not ready.
    if (!inSight || distance > furthest * COMFORT || this.blastWait > 0) this.walkTo(dt, chest);
  }

  private returnHome(dt: number): void {
    if (!this.atHome) {
      this.turnTo(dt, this.home);
      this.walkTo(dt, this.home);
      return;
    }
    this.calmFor += dt;
    if (!this.hides || this.calmFor < this.tuning.climb.patience) return;
    this.calmFor = 0;
    this.landing.copy(this.position);
    this.climbed = this.climbLength();
    this.become('sinking');
  }

  private aim(dt: number, { chest }: Prey): void {
    const { windup } = this.tuning.blast;
    if (!this.hunting || !this.canSee(chest)) {
      this.become('ready');
      return;
    }
    if (this.moodAge < windup - LOCK_SECONDS) {
      this.turnTo(dt, chest);
      const shoulder = this.position.clone().setY(this.position.y + SHOULDER_HEIGHT);
      const { x, y, z } = chest.clone().sub(shoulder);
      const wanted = MathUtils.clamp(Math.atan2(y, Math.hypot(x, z)), -AIM_PITCH, AIM_PITCH);
      this.pitch = MathUtils.damp(this.pitch, wanted, TURN_SPEED * 2, dt);
      this.direction.copy(chest).sub(this.nozzle()).normalize();
    }
    if (this.moodAge >= windup) this.shoot();
  }

  /** Where the water comes out. */
  private nozzle(): Vector3 {
    const arm = new Vector3(0, 0, NOZZLE.z).applyAxisAngle(new Vector3(1, 0, 0), this.pitch);
    return arm.add(new Vector3(NOZZLE.x, NOZZLE.y, 0)).applyQuaternion(this.rotation).add(this.position);
  }

  private shoot(): void {
    const { damage, range, speed, push, lift, wait, color } = this.tuning.blast;
    const origin = this.nozzle();
    this.shots.shoot({
      origin,
      direction: this.direction.clone(),
      speed,
      range: range[1] * 1.2,
      strike: { damage, color, knockback: push, lift },
      hits: 'player',
      look: 'water',
    });
    this.blastWait = wait;
    this.become('refilling');
    this.battlefield.events.emit({ type: 'diverBlasts', point: origin.clone() });
  }

  private windUp(dt: number, { chest }: Prey): void {
    this.turnTo(dt, chest);
    this.lower(dt);
    const { damage, reach, windup, push } = this.tuning.strike;
    if (this.moodAge < windup) return;
    this.become('resting');
    const { middle, battlefield } = this;
    if (middle.distanceTo(chest) > reach || !this.canSee(chest)) return;
    if (battlefield.safeZones.findEdge(middle, chest.clone().sub(middle).normalize(), reach)) return;
    const away = chest.clone().sub(middle).setY(0).normalize().setY(0.35).normalize();
    battlefield.hurtPlayer(damage, away.multiplyScalar(push), chest, middle);
  }

  private lower(dt: number): void {
    this.pitch = MathUtils.damp(this.pitch, 0, TURN_SPEED, dt);
  }

  private turnTo(dt: number, target: Vector3): void {
    this.turnBy(this.turnTowards(target) * (1 - Math.exp(-TURN_SPEED * dt)));
  }
}
