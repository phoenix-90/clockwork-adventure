import { MathUtils, Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';
import type { LaserBolts } from '../combat/LaserBolts';
import { turnBetween } from '../core/angles';
import { Enemy, SAFE_ZONE_DISTANCE, type EnemyTuning, type Prey } from './Enemy';

export interface NinjaTuning extends EnemyTuning {
  /** It throws some blades at once, spread out like a fan. */
  throw: {
    /** For each blade. */
    damage: number;
    blades: number;
    /** Between one blade and the next. */
    spreadDegrees: number;
    speed: number;
    range: number;
    /** Seconds from drawing the blades to the throw. */
    windup: number;
    /** Seconds until the next throw. */
    wait: number;
    push: number;
    color: string;
  };
  /** It leaps to another perch when you are near, when you hit it, and when it cannot see you. */
  leap: {
    /** It leaves when you are nearer than this. */
    tooClose: number;
    speed: number;
    windup: number;
    /** Seconds in which it only finds its balance. This is the time to hit it. */
    recovery: number;
    /** Seconds until the next leap. */
    wait: number;
  };
}

/**
 * `crouching` comes before a leap and `landing` after it. `falling` is a fall that it did not want.
 * `vanishing` and `appearing` are the two halves of its trick with the smoke.
 */
type Mood = 'ready' | 'winding' | 'throwing' | 'crouching' | 'leaping' | 'landing' | 'falling' | 'dazed' | 'vanishing' | 'appearing';

interface Leap {
  from: Vector3;
  to: Vector3;
  height: number;
  time: number;
}

const MIDDLE_HEIGHT = 0.85;
/** From its middle to the top of its hood, which must not go through a ceiling. */
const HEAD = 0.95;
/** Where the blades leave its hand, seen from the feet. */
const HAND = new Vector3(-0.3, 1.25, -0.6);
const TURN_SPEED = 9;
/** It stops following you this long before the throw, so that a step aside helps. */
const LOCK_SECONDS = 0.12;
const THROW_SECONDS = 0.4;
/** Without seeing you for this long, it looks for a better perch. */
const PATIENCE = 1.2;
const LEAP_SECONDS = [0.45, 1.3] as const;
/** How high it leaps over the straight line, in the order in which it tries them. */
const LEAP_HEIGHTS = [2.2, 1.2, 0.5, 3.5];
const LEAP_CHECKS = 12;
const VANISH_SECONDS = 0.5;
/** It is gone after this share of that time. */
const VANISH_SHARE = 0.6;
const APPEAR_SECONDS = 0.35;
/** Perches and its home in the room file are this much above the ground at most. */
const PERCH_DEPTH = 3;
/** Two perches are never closer together than this. */
const SAME_PERCH = 0.5;
const GRAVITY = 24;
const FRICTION = 14;
const BODY_RADIUS = 0.45;
const PUSH_SHARE = 0.6;
const DOWN = new Vector3(0, -1, 0);
const UP = new Vector3(0, 1, 0);

/** A scout that throws blades from railings and ledges, and leaps away when you come near. */
export class Ninja extends Enemy {
  mood: Mood = 'ready';
  /** Seconds since the mood changed. */
  moodAge = 0;
  readonly velocity = new Vector3();
  private readonly perches: Vector3[] = [];
  private yaw = 0;
  /** Where the blades will go. */
  private readonly aim = new Vector3();
  private leap: Leap | null = null;
  /** Where it comes out of the smoke. */
  private exit: Vector3 | null = null;
  private throwWait = 0;
  private leapWait = 0;
  private blindFor = 0;
  /** True from a hit until it has leapt away. */
  private startled = false;

  constructor(
    home: Vector3,
    override readonly tuning: NinjaTuning,
    battlefield: Battlefield,
    private readonly blades: LaserBolts,
    private readonly dangerHeight: number,
    /** Where else it can stand. Without any it stays at home, unless you pull it down. */
    private readonly otherPerches: readonly Vector3[] = [],
    /** Where it looks at its home, in degrees. At 0 towards the start of the room, where you come from. */
    private readonly turnAtHome = 0,
  ) {
    super(home, tuning, battlefield);
    this.reset();
  }

  /** Of one blade. They fan out, so rarely more than one hits. */
  get attack(): number {
    return this.tuning.throw.damage;
  }

  get middle(): Vector3 {
    return this.position.clone().setY(this.position.y + MIDDLE_HEIGHT);
  }

  /** From 0 to 1 while it draws the blades. */
  get winding(): number {
    return this.mood === 'winding' ? Math.min(1, this.moodAge / this.tuning.throw.windup) : 0;
  }

  /** From 0 to 1 on its way to another perch. */
  get leaping(): number | null {
    return this.leap && Math.min(1, this.moodAge / this.leap.time);
  }

  /** True while there is only smoke. */
  get hidden(): boolean {
    if (this.mood === 'vanishing') return this.moodAge >= VANISH_SECONDS * VANISH_SHARE;
    // For a moment it is still drawn on its way from the old place.
    return this.mood === 'appearing' && this.moodAge < APPEAR_SECONDS / 4;
  }

  get perched(): boolean {
    return this.perches.some((perch) => this.standsAt(perch));
  }

  protected act(dt: number, prey: Prey): void {
    this.moodAge += dt;
    this.throwWait -= dt;
    this.leapWait -= dt;
    const { throw: toss, leap } = this.tuning;
    switch (this.mood) {
      case 'ready':
        if (this.hunting) this.stalk(dt, prey);
        else this.returnHome();
        break;
      case 'winding':
        if (this.moodAge < toss.windup - LOCK_SECONDS) {
          this.turnTo(dt, prey.chest);
          this.aim.copy(prey.chest);
        }
        if (this.moodAge >= toss.windup) this.throwBlades();
        break;
      case 'throwing':
        if (this.moodAge >= THROW_SECONDS) this.become('ready');
        break;
      case 'crouching':
        if (this.leap) this.turnTo(dt, this.leap.to);
        if (this.moodAge >= leap.windup) this.takeOff();
        break;
      case 'leaping':
        this.fly();
        break;
      case 'landing':
        if (this.hunting) this.turnTo(dt, prey.chest);
        if (this.moodAge >= leap.recovery) this.become('ready');
        break;
      case 'vanishing':
        if (this.moodAge >= VANISH_SECONDS) this.appear(prey);
        break;
      case 'appearing':
        if (this.moodAge >= APPEAR_SECONDS) this.become('landing');
        break;
      case 'dazed':
        this.become('falling');
        break;
      case 'falling':
        if (this.tumble(dt)) this.become('landing');
    }
  }

  /** The hook pulls it off its perch. When it lets go, it drops to the ground. */
  protected override beHelpless(dt: number, _prey: Prey, towedAt: Vector3 | null): void {
    this.leap = null;
    this.exit = null;
    if (this.mood !== 'dazed') this.become('dazed');
    this.moodAge += dt;
    if (!towedAt) {
      this.tumble(dt);
      return;
    }
    this.velocity.copy(towedAt);
    this.drift(dt);
    // It does not take the speed along, or it would fly past you.
    this.velocity.set(0, 0, 0);
  }

  protected goHome(): void {
    const { physics } = this.battlefield;
    const groundBelow = (place: Vector3) => physics.raycast(place, DOWN, PERCH_DEPTH)?.point ?? place.clone();
    this.perches.splice(0, Infinity, ...[this.home, ...this.otherPerches].map(groundBelow));
    this.position.copy(this.perches[0]);
    this.velocity.set(0, 0, 0);
    this.turnBy(Math.PI + MathUtils.degToRad(this.turnAtHome) - this.yaw);
    this.leap = null;
    this.exit = null;
    this.throwWait = 0;
    this.leapWait = 0;
    this.blindFor = 0;
    this.startled = false;
    this.become('ready');
  }

  /** On a perch it keeps its balance, but it wants to get away. */
  protected knockBack(push: Vector3): void {
    this.startled = true;
    if (this.mood === 'falling' || this.mood === 'dazed') this.velocity.addScaledVector(push, PUSH_SHARE);
  }

  /** It puts the blades away. */
  protected override loseSight(): void {
    if (this.mood === 'winding') this.become('ready');
  }

  private become(mood: Mood): void {
    this.mood = mood;
    this.moodAge = 0;
  }

  private stalk(dt: number, { chest }: Prey): void {
    const { throw: toss, leap } = this.tuning;
    this.turnTo(dt, chest);
    const inSight = this.canSee(chest);
    this.blindFor = inSight ? 0 : this.blindFor + dt;
    const distance = this.middle.distanceTo(chest);

    const wantsAway = distance < leap.tooClose || this.startled || this.blindFor > PATIENCE || !this.perched;
    if (wantsAway && this.leapWait <= 0) {
      const perch = this.choosePerch(chest);
      if (perch) {
        this.leaveFor(perch);
        return;
      }
      this.startled = false;
    }
    if (!inSight || this.throwWait > 0 || distance > toss.range) return;
    this.aim.copy(chest);
    this.become('winding');
    this.battlefield.events.emit({ type: 'ninjaDraws', point: this.middle });
  }

  private returnHome(): void {
    this.startled = false;
    if (this.leapWait <= 0 && !this.standsAt(this.perches[0])) this.leaveFor(this.perches[0]);
  }

  /** The perch furthest from you, of those from which it can hit you. Null if it would be no better than here. */
  private choosePerch(chest: Vector3): Vector3 | null {
    const { range } = this.tuning.throw;
    const distanceFrom = (perch: Vector3) => this.middleAt(perch).distanceTo(chest);
    const others = this.perches.filter((perch) => !this.standsAt(perch));
    const good = others.filter((perch) => distanceFrom(perch) < range && this.seesFrom(perch, chest));
    // On the ground, any perch is better.
    const choice = good.length > 0 || this.perched ? good : others;
    const best = choice.sort((a, b) => distanceFrom(b) - distanceFrom(a))[0];
    if (!best) return null;
    const better = distanceFrom(best) > this.middle.distanceTo(chest);
    return better || this.startled || this.blindFor > PATIENCE || !this.perched ? best : null;
  }

  /** Leaps there, or uses smoke if something is in the way. */
  private leaveFor(perch: Vector3): void {
    this.startled = false;
    this.blindFor = 0;
    this.leap = this.planLeap(perch);
    if (this.leap) {
      this.become('crouching');
      return;
    }
    this.exit = perch;
    this.become('vanishing');
    this.battlefield.events.emit({ type: 'ninjaVanishes', point: this.middle });
  }

  private planLeap(to: Vector3): Leap | null {
    const from = this.position.clone();
    const time = MathUtils.clamp(from.distanceTo(to) / this.tuning.leap.speed, ...LEAP_SECONDS);
    const leaps = LEAP_HEIGHTS.map((height) => ({ from, to, height, time }));
    return leaps.find((leap) => this.isFree(leap)) ?? null;
  }

  /** True if neither its body nor its head runs into something on the way. */
  private isFree(leap: Leap): boolean {
    const { physics, safeZones } = this.battlefield;
    let before = placeIn(leap, 0);
    for (let i = 1; i <= LEAP_CHECKS; i++) {
      const next = placeIn(leap, i / LEAP_CHECKS);
      const way = next.clone().sub(before);
      const distance = way.length();
      way.normalize();
      for (const height of [MIDDLE_HEIGHT, MIDDLE_HEIGHT + HEAD]) {
        if (physics.raycast(before.clone().setY(before.y + height), way, distance)) return false;
      }
      if (safeZones.contains(next, SAFE_ZONE_DISTANCE)) return false;
      before = next;
    }
    return true;
  }

  private takeOff(): void {
    this.become('leaping');
    this.battlefield.events.emit({ type: 'ninjaLeaps', point: this.middle });
  }

  private fly(): void {
    const share = this.leaping;
    if (!this.leap || share === null) return;
    this.position.copy(placeIn(this.leap, share));
    if (share >= 1) this.land();
  }

  private land(): void {
    this.leap = null;
    this.velocity.set(0, 0, 0);
    this.leapWait = this.tuning.leap.wait;
    this.become('landing');
  }

  private appear({ chest }: Prey): void {
    this.position.copy(this.exit ?? this.perches[0]);
    this.exit = null;
    this.velocity.set(0, 0, 0);
    this.leapWait = this.tuning.leap.wait;
    if (this.hunting) this.turnBy(this.turnTowards(chest));
    this.become('appearing');
  }

  private throwBlades(): void {
    const { damage, blades, spreadDegrees, speed, range, wait, push, color } = this.tuning.throw;
    const origin = HAND.clone().applyQuaternion(this.rotation).add(this.position);
    const ahead = this.aim.clone().sub(origin).normalize();
    for (let i = 0; i < blades; i++) {
      const angle = MathUtils.degToRad(spreadDegrees * (i - (blades - 1) / 2));
      this.blades.shoot({
        origin: origin.clone(),
        direction: ahead.clone().applyAxisAngle(UP, angle),
        speed,
        range: range * 1.5,
        strike: { damage, color, knockback: push },
        hits: 'player',
        look: 'blade',
      });
    }
    this.throwWait = wait * (0.85 + Math.random() * 0.3);
    this.become('throwing');
    this.battlefield.events.emit({ type: 'ninjaThrows', point: origin });
  }

  /** Falls, and slides until it lies still. Returns true once it is on the ground. */
  private tumble(dt: number): boolean {
    this.velocity.y -= GRAVITY * dt;
    const fall = Math.max(0, -this.velocity.y * dt);
    const ground = this.battlefield.physics.raycast(this.middle, DOWN, MIDDLE_HEIGHT + fall + 0.02);
    const grounded = ground !== null && this.velocity.y <= 0;
    if (grounded) {
      this.position.y = ground.point.y;
      const level = this.velocity.setY(0).length();
      this.velocity.setLength(Math.max(0, level - FRICTION * dt));
    }
    this.drift(dt);
    if (this.position.y < this.dangerHeight) this.breakApart();
    return grounded;
  }

  /** Moves with its velocity, and along walls. */
  private drift(dt: number): void {
    const { physics, safeZones } = this.battlefield;
    const speed = this.velocity.length();
    if (speed < 0.001) return;
    const wall = physics.raycast(this.middle, this.velocity.clone().divideScalar(speed), speed * dt + BODY_RADIUS);
    if (wall) this.velocity.projectOnPlane(wall.normal);
    const next = this.position.clone().addScaledVector(this.velocity, dt);
    if (safeZones.contains(next, SAFE_ZONE_DISTANCE)) this.velocity.set(0, 0, 0);
    else this.position.copy(next);
  }

  private standsAt(perch: Vector3): boolean {
    return this.position.distanceTo(perch) < SAME_PERCH;
  }

  private middleAt(perch: Vector3): Vector3 {
    return perch.clone().setY(perch.y + MIDDLE_HEIGHT);
  }

  private seesFrom(perch: Vector3, target: Vector3): boolean {
    const eyes = this.middleAt(perch);
    const way = target.clone().sub(eyes);
    const distance = way.length();
    return !this.battlefield.physics.raycast(eyes, way.normalize(), distance);
  }

  /** How far it would have to turn to look at a place, in radians. */
  private turnTowards(target: Vector3): number {
    const { x, z } = target.clone().sub(this.position);
    return turnBetween(this.yaw, Math.atan2(-x, -z));
  }

  private turnTo(dt: number, target: Vector3): void {
    this.turnBy(this.turnTowards(target) * (1 - Math.exp(-TURN_SPEED * dt)));
  }

  private turnBy(angle: number): void {
    this.yaw += angle;
    this.rotation.setFromAxisAngle(UP, this.yaw);
  }
}

/** Where its feet are after a share of a leap. */
function placeIn({ from, to, height }: Leap, share: number): Vector3 {
  const place = from.clone().lerp(to, share);
  place.y += 4 * height * share * (1 - share);
  return place;
}
