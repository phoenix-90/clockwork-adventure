import { MathUtils, Vector3 } from 'three';
import type { Attacker, Battlefield, Freeze } from '../combat/Battlefield';
import type { Prey } from './Enemy';
import { Walker, type WalkerTuning } from './Walker';

export interface SamuraiTuning extends WalkerTuning {
  /** Degrees per second. You can run around it, because it turns slowly. */
  turnSpeed: number;
  guard: {
    /** Its swords stop hits from this far around its front. */
    arcDegrees: number;
    /** A hit that pushes at least this hard breaks the guard, in m/s. Strong rifle shots, the hammer and both barrels of the cannon do. */
    breakPush: number;
    /** What is left of the damage of the hit that breaks it. */
    breakShare: number;
    stunTime: number;
  };
  /** It lunges, and cuts with both swords. */
  slash: {
    damage: number;
    /** It starts when you are this near. */
    range: number;
    /** Seconds from raising the swords to the lunge. */
    windup: number;
    lungeSpeed: number;
    lungeTime: number;
    /** How far from its middle the swords cut, and how far around. */
    reach: number;
    arcDegrees: number;
    push: number;
    /** Seconds in which its guard is down. */
    recovery: number;
  };
}

/** `winding` raises the swords, `resting` and `stunned` are the moments without a guard. */
type Mood = 'ready' | 'winding' | 'slashing' | 'resting' | 'stunned';

/** It stops turning this long before the lunge, so that a step aside helps. */
const LOCK_SECONDS = 0.2;
/** It walks up to you until it is this near. */
const NEAREST = 1.7;
/** If the straight way is blocked, it tries to walk around, this far to the side. */
const DETOURS = [0, 40, 80].map(MathUtils.degToRad);
const UP = new Vector3(0, 1, 0);

/** A clockwork warrior with two swords. Its guard stops everything from the front, but not after its own slash. */
export class Samurai extends Walker {
  mood: Mood = 'ready';
  /** Seconds since the mood changed. */
  moodAge = 0;
  secondsSinceBlock = Infinity;
  private hasCut = false;
  /** Seconds until it stands up again after its guard broke. */
  private stunnedFor = 0;
  /** The side on which it walks around things: 1 or -1. */
  private detourSide = 1;

  constructor(
    home: Vector3,
    override readonly tuning: SamuraiTuning,
    battlefield: Battlefield,
    turn = 0,
  ) {
    super(home, tuning, battlefield, turn);
    this.reset();
  }

  /** From 0 to 1 while it raises its swords. */
  get winding(): number {
    return this.mood === 'winding' ? Math.min(1, this.moodAge / this.tuning.slash.windup) : 0;
  }

  get guarding(): boolean {
    return this.mood === 'ready' || this.mood === 'winding';
  }

  /** Strong pushes break its guard instead. */
  wardsOff(push: Vector3): boolean {
    return this.stops(push) && push.length() < this.tuning.guard.breakPush;
  }

  override takeHit(damage: number, push: Vector3, attacker: Attacker = 'player'): void {
    if (!this.alive || attacker !== 'player' || !this.stops(push)) {
      super.takeHit(damage, push, attacker);
      return;
    }
    if (!this.wardsOff(push)) {
      const { breakShare, stunTime } = this.tuning.guard;
      this.stunnedFor = stunTime;
      this.become('stunned');
      this.battlefield.events.emit({ type: 'samuraiStunned', point: this.middle });
      super.takeHit(damage * breakShare, push, attacker);
      return;
    }
    this.provoke();
    this.secondsSinceBlock = 0;
    this.battlefield.events.emit({ type: 'samuraiBlocks', point: this.middle.addScaledVector(this.facing, 0.6) });
  }

  /** Its swords stop a shock from the front as well. */
  override shock(freeze: Freeze, push: Vector3): void {
    if (this.stops(push)) return;
    super.shock(freeze, push);
    this.stunnedFor = Math.max(this.mood === 'stunned' ? this.stunnedFor - this.moodAge : 0, freeze.big);
    this.become('stunned');
    this.battlefield.events.emit({ type: 'samuraiStunned', point: this.middle });
  }

  /** `stunned` is a pose of its own, so it goes on by itself. */
  protected override stayFrozen(dt: number): void {
    super.stayFrozen(dt);
    this.moodAge += dt;
  }

  protected act(dt: number, prey: Prey): void {
    this.moodAge += dt;
    this.secondsSinceBlock += dt;
    this.slideOn(dt);
    const { slash } = this.tuning;
    switch (this.mood) {
      case 'ready':
        if (this.hunting) this.stalk(dt, prey);
        else if (!this.atHome) this.approach(dt, this.home);
        break;
      case 'winding':
        if (this.moodAge < slash.windup - LOCK_SECONDS) this.turnTo(dt, prey.chest);
        if (this.moodAge >= slash.windup) this.startSlash();
        break;
      case 'slashing':
        this.lunge(dt, prey);
        if (this.moodAge >= slash.lungeTime) this.become('resting');
        break;
      case 'resting':
        if (this.moodAge >= slash.recovery) this.become('ready');
        break;
      case 'stunned':
        if (this.moodAge >= this.stunnedFor) this.become('ready');
    }
  }

  protected override goHome(): void {
    super.goHome();
    this.secondsSinceBlock = Infinity;
    this.become('ready');
  }

  private become(mood: Mood): void {
    this.mood = mood;
    this.moodAge = 0;
  }

  /** True if its swords are between it and a hit that pushes this way. */
  private stops(push: Vector3): boolean {
    const from = push.clone().setY(0).negate();
    if (!this.guarding || from.lengthSq() === 0) return false;
    return from.angleTo(this.facing) <= MathUtils.degToRad(this.tuning.guard.arcDegrees / 2);
  }

  private stalk(dt: number, { chest }: Prey): void {
    const { range } = this.tuning.slash;
    const near = this.middle.distanceTo(chest) < range && this.canSee(chest);
    if (near && Math.abs(this.turnTowards(chest)) < 0.5) {
      this.become('winding');
      this.battlefield.events.emit({ type: 'samuraiRaises', point: this.middle });
      return;
    }
    this.approach(dt, chest);
  }

  /** Walks to a place while looking at it, around whatever is in the way. */
  private approach(dt: number, target: Vector3): void {
    this.turnTo(dt, target);
    const way = target.clone().sub(this.position).setY(0);
    // At home it goes to the very place, but it does not walk into you.
    if (this.hunting && way.length() < NEAREST) return;
    const step = way.clampLength(0, this.tuning.speed * dt);
    for (const side of [this.detourSide, -this.detourSide]) {
      for (const angle of DETOURS) {
        if (!this.walk(step.clone().applyAxisAngle(UP, angle * side))) continue;
        this.detourSide = side;
        return;
      }
    }
  }

  private startSlash(): void {
    this.become('slashing');
    this.hasCut = false;
    this.battlefield.events.emit({ type: 'samuraiSlashes', point: this.middle });
  }

  private lunge(dt: number, { chest }: Prey): void {
    const { lungeSpeed, damage, reach, arcDegrees, push } = this.tuning.slash;
    const { middle, battlefield, facing } = this;
    const toPrey = chest.clone().sub(middle);
    if (toPrey.length() > NEAREST) this.move(facing.multiplyScalar(lungeSpeed * dt));
    if (this.hasCut || toPrey.length() > reach || !this.canSee(chest)) return;
    const level = toPrey.clone().setY(0);
    if (level.angleTo(this.facing) > MathUtils.degToRad(arcDegrees / 2)) return;
    if (battlefield.safeZones.findEdge(middle, toPrey.clone().normalize(), toPrey.length())) return;
    this.hasCut = true;
    const away = level.normalize().setY(0.35).normalize();
    battlefield.hurtPlayer(damage, away.multiplyScalar(push), chest, middle);
  }

  private turnTo(dt: number, target: Vector3): void {
    const most = MathUtils.degToRad(this.tuning.turnSpeed) * dt;
    this.turnBy(MathUtils.clamp(this.turnTowards(target), -most, most));
  }
}
