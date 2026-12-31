import { Vector3 } from 'three';
import { aimDirection } from '../physics/aim';
import type { HitShape } from '../physics/PhysicsWorld';
import type { Catch } from '../player/GrapplingHook';
import type { Battlefield, Hittable } from './Battlefield';
import type { SwordAttack } from './LaserSword';
import type { Weapon, WeaponButtons, WeaponStatus, WeaponTuning, Wielder } from './Weapon';

export interface ChainTuning extends WeaponTuning {
  color: string;
  /** Where the chain leaves the handle, in metres from the grip. */
  muzzle: [number, number, number];
  /** Hits everyone in front of you, far away too. */
  swing: SwordAttack;
  /** The second attack throws the blade at one enemy. */
  pull: {
    damage: number;
    reach: number;
    /** The blade finds its own way to enemies this far around the crosshair. */
    aimDegrees: number;
    /** Speed in m/s of the blade when it is thrown and when it comes back. */
    throwSpeed: number;
    /** Speed in m/s at which small enemies come to you, and you fly to big ones. */
    speed: number;
    /** The chain lets go when the two of you are this close, in metres. */
    arrivalDistance: number;
    /** Seconds in which a small enemy cannot do anything after it was pulled in. */
    dazeTime: number;
    cooldown: number;
  };
}

/** out: thrown, and on its way. pulling: it holds an enemy. back: on its way to the handle. */
export type ThrowPhase = 'out' | 'pulling' | 'back';

/** The blade on its chain after it was thrown. */
export interface Throw {
  phase: ThrowPhase;
  readonly tip: Vector3;
  readonly previousTip: Vector3;
  /** Who it is going to hit or holds, if anyone, and where. */
  target: { victim: Hittable; enemy: Catch | null } | null;
  /** Where it goes if there is no target. */
  readonly end: Vector3;
  /** Seconds since it caught somebody. */
  heldFor: number;
}

/** It lets go after this many seconds, for example because something is in the way. */
const LONGEST_PULL = 1.3;
/** A hop at the start, in m/s, so that low steps do not stop you. */
const PULL_HOP = 3.5;
/** Speed that is left when you arrive at a big enemy, in m/s. */
const ARRIVAL_SPEED = 4;
/** After a throw that caught nobody, you can throw again after this many seconds. */
const MISS_COOLDOWN = 0.7;
const HAND_BELOW_EYES = 0.45;

/** A blade on a long chain: wide sweeps, and a throw that brings you and an enemy together. */
export class ChainBlade implements Weapon {
  /** How far the current sweep is, from 0 to 1, or null when there is none. */
  progress: number | null = null;
  /** Seconds since the latest sweep began. */
  swingAge = Infinity;
  /** Sweeps alternate their direction. */
  swingCount = 0;
  /** Where the latest sweep goes. */
  readonly swingDirection = new Vector3(0, 0, -1);
  thrown: Throw | null = null;
  /** Your eyes in the latest step. */
  readonly eyes = new Vector3();
  /** Finds the enemy that a hit box belongs to. Only they can be pulled. */
  findCatch: (hitBox: HitShape) => Catch | null = () => null;
  /** Seconds until the next throw, and how long that takes in all. */
  private wait = 0;
  private waitTime = 1;
  private triesToThrow = false;
  private secondaryWasHeld = false;

  constructor(
    readonly tuning: ChainTuning,
    private readonly battlefield: Battlefield,
  ) {}

  get status(): WeaponStatus {
    return {
      level: 1,
      spending: 0,
      color: this.tuning.color,
      cells: 0,
      block: null,
      special: { kind: 'pull', wait: this.wait, ready: 1 - this.wait / this.waitTime },
      hint: this.triesToThrow ? 'cannot-pull' : 'none',
    };
  }

  /** True while the blade is not at the handle. */
  get isOut(): boolean {
    return this.thrown !== null || this.progress !== null;
  }

  /** Call this in every step, also while the chain is put away. */
  coolDown(dt: number): void {
    this.wait = Math.max(0, this.wait - dt);
  }

  update(dt: number, buttons: Readonly<WeaponButtons>, wielder: Wielder): void {
    const quick = this.battlefield.quicken(dt);
    this.swingAge += quick;
    this.eyes.copy(wielder.eyes);
    const throws = buttons.secondary && !this.secondaryWasHeld;
    this.secondaryWasHeld = buttons.secondary;
    this.triesToThrow = buttons.secondary && this.wait > 0 && !this.thrown && (throws || this.triesToThrow);
    if (this.thrown) {
      this.goOn(this.thrown, dt, wielder);
      return;
    }
    if (this.progress === null) {
      if (throws && this.wait === 0) this.throw(wielder);
      else if (buttons.attack) this.begin(wielder);
    }
    if (this.progress !== null) this.swing(this.progress, quick, wielder);
  }

  canHit(wielder: Wielder): boolean {
    const { reach, arcDegrees } = this.tuning.swing;
    return this.battlefield.findInArc(wielder.eyes, this.direction(wielder, reach), reach, arcDegrees).length > 0;
  }

  interrupt(): void {
    this.progress = null;
    this.swingAge = Infinity;
    this.triesToThrow = false;
    this.letGo();
  }

  /** You were put somewhere else, so the chain cannot hold anybody any more. */
  letGo(): void {
    this.thrown = null;
  }

  reset(): void {
    this.interrupt();
    this.wait = 0;
  }

  private begin(wielder: Wielder): void {
    this.progress = 0;
    this.swingAge = 0;
    this.swingCount++;
    this.swingDirection.copy(this.direction(wielder, this.tuning.swing.reach));
    this.battlefield.events.emit({ type: 'chainSwings' });
  }

  private swing(before: number, dt: number, wielder: Wielder): void {
    const { time, hitMoment, reach, arcDegrees, damage, knockback } = this.tuning.swing;
    const after = before + dt / time;
    // It goes along with your view, so that you can still aim a little.
    if (before < hitMoment) this.swingDirection.copy(this.direction(wielder, reach));
    if (before < hitMoment && after >= hitMoment) {
      const strike = { damage, color: this.tuning.color, knockback, kind: 'chain', move: 'chain' } as const;
      this.battlefield.hitArc(wielder.eyes, this.swingDirection, reach, arcDegrees, strike);
    }
    this.progress = after >= 1 ? null : after;
  }

  private throw(wielder: Wielder): void {
    const { battlefield, tuning } = this;
    const { reach } = tuning.pull;
    const victim = this.findTarget(wielder);
    const direction = this.direction(wielder, reach);
    this.rest(MISS_COOLDOWN);
    const hand = handOf(wielder);
    this.thrown = {
      phase: 'out',
      tip: hand.clone(),
      previousTip: hand,
      target: victim && { victim, enemy: this.findCatch(victim.hitBox) },
      end: battlefield.endOf(wielder.eyes, direction, reach).point,
      heldFor: 0,
    };
    battlefield.events.emit({ type: 'chainThrown' });
  }

  private goOn(thrown: Throw, dt: number, wielder: Wielder): void {
    const { throwSpeed } = this.tuning.pull;
    const { tip, target, end } = thrown;
    thrown.previousTip.copy(tip);
    if (thrown.phase === 'pulling') {
      this.pull(thrown, dt, wielder);
      return;
    }
    const goal = thrown.phase === 'back' ? handOf(wielder) : target?.victim.alive ? target.victim.hitBox.center : end;
    const arrived = moveTowards(tip, goal, throwSpeed * dt);
    if (!arrived) return;
    if (thrown.phase === 'back') this.thrown = null;
    else if (target?.victim.alive) this.grab(thrown, wielder);
    else thrown.phase = 'back';
  }

  /** The blade arrives at somebody. */
  private grab(thrown: Throw, { eyes, mover }: Wielder): void {
    const { damage, cooldown } = this.tuning.pull;
    const { victim, enemy } = thrown.target!;
    const direction = victim.hitBox.center.clone().sub(eyes).normalize();
    const point = victim.hitBox.nearestPointTo(eyes);
    this.rest(cooldown);
    // It pulls, so it does not push.
    this.battlefield.strike({ damage, color: this.tuning.color, knockback: 0, kind: 'chain', move: 'chainPull' }, point, direction, victim);
    if (!enemy?.alive) {
      thrown.phase = 'back';
      return;
    }
    thrown.phase = 'pulling';
    this.battlefield.events.emit({ type: 'chainPulls' });
    if (!enemy.small && mover.grounded) mover.launch(mover.velocity.clone().setY(PULL_HOP));
  }

  private pull(thrown: Throw, dt: number, wielder: Wielder): void {
    const { speed, arrivalDistance, dazeTime } = this.tuning.pull;
    const { mover } = wielder;
    const enemy = thrown.target?.enemy;
    thrown.heldFor += dt;
    if (!enemy?.alive || thrown.heldFor > LONGEST_PULL) {
      thrown.phase = 'back';
      return;
    }
    const { center } = enemy.hitBox;
    thrown.tip.copy(center);
    const hand = handOf(wielder);
    const toEnemy = center.clone().sub(hand);
    const distance = toEnemy.length();
    toEnemy.normalize();
    if (this.battlefield.physics.raycast(hand, toEnemy, distance)) {
      thrown.phase = 'back';
      return;
    }
    const missing = distance - arrivalDistance - (enemy.bulk ?? 0);
    if (missing > 0.05) {
      if (enemy.small) enemy.tow(toEnemy.multiplyScalar(-Math.min(speed, missing / dt)));
      else mover.launch(toEnemy.multiplyScalar(Math.min(speed, missing / dt)));
      return;
    }
    if (enemy.small) enemy.daze(dazeTime);
    else mover.launch(mover.velocity.clone().clampLength(0, ARRIVAL_SPEED));
    thrown.phase = 'back';
  }

  private rest(seconds: number): void {
    this.wait = seconds;
    this.waitTime = seconds;
  }

  /** Whoever is closest to the crosshair, and not behind anything. */
  private findTarget(wielder: Wielder): Hittable | null {
    const { reach, aimDegrees } = this.tuning.pull;
    const direction = this.direction(wielder, reach);
    const angleTo = (point: Vector3) => point.clone().sub(wielder.eyes).angleTo(direction);
    const found = this.battlefield.findInArc(wielder.eyes, direction, reach, aimDegrees);
    return found.sort((a, b) => angleTo(a.point) - angleTo(b.point))[0]?.victim ?? null;
  }

  private direction({ eyes, aim, body }: Wielder, reach: number): Vector3 {
    const direction = aimDirection(this.battlefield.physics, aim, eyes, reach, body);
    return direction.lengthSq() > 0.5 ? direction : aim.direction.clone();
  }
}

/** Where the chain is held. */
function handOf({ eyes }: Pick<Wielder, 'eyes'>): Vector3 {
  return eyes.clone().setY(eyes.y - HAND_BELOW_EYES);
}

/** Returns true if it got there. */
function moveTowards(point: Vector3, goal: Vector3, distance: number): boolean {
  const way = goal.clone().sub(point);
  if (way.length() <= distance) {
    point.copy(goal);
    return true;
  }
  point.add(way.setLength(distance));
  return false;
}
