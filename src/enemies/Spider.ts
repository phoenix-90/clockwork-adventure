import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Battlefield, Freeze } from '../combat/Battlefield';
import type { CombatEvent } from '../combat/events';
import { randomIn, type Range } from '../core/range';
import { Enemy, SAFE_ZONE_DISTANCE, type EnemyTuning, type Prey } from './Enemy';
import { Flight, leapTime, leapVelocity } from './Flight';
import { SpiderPath } from './SpiderPath';
import { SurfaceCrawler } from './SurfaceCrawler';
import { findSurfaceNear, safeGroundBelow, type Spot } from './terrain';

type SpiderNoise = Extract<CombatEvent['type'], `spider${string}`>;

interface AttackTuning {
  damage: number;
  /** Seconds of warning before it attacks. This is your chance to dodge. */
  windup: number;
  /** Seconds after the attack before it moves again. */
  recovery: number;
  /** Speed at which it throws you back. */
  push: number;
}

export interface SpiderTuning extends EnemyTuning {
  speed: number;
  /** How often it chooses to come along a wall, from 0 (never) to 1 (always). */
  wallPreference: number;
  /** Between attacks it circles around you at this distance, for a time in this range. */
  circleDistance: number;
  circleTime: Range;
  /** Seconds it backs off after a bite. */
  retreatTime: number;
  /** `reach` goes from the middle of its body to the middle of yours. */
  bite: AttackTuning & { reach: number };
  /** Leaps from distances in `range`, at most once every `wait` seconds. */
  leap: AttackTuning & { range: Range; wait: number };
  /** A hot cloud for players who stay within `radius` for longer than `patience` seconds. */
  steam: {
    /** Damage each time, and the seconds between. */
    damage: number;
    every: number;
    radius: number;
    windup: number;
    time: number;
    patience: number;
    wait: number;
  };
  /** It is heavy: a hit makes it slide with only this share of the push. */
  slideShare: number;
  /** Hits that push at least this hard knock it off walls. */
  knockOffPush: number;
  /** Seconds it lies on its back after a fall. */
  stunTime: number;
}

export type SpiderMood =
  /** Waits at its home, or walks back to it. */
  | 'lurking'
  | 'stalking'
  | 'circling'
  | 'retreating'
  | 'rearing'
  | 'crouching'
  | 'leaping'
  | 'venting'
  | 'recovering'
  | 'falling'
  | 'stunned';

const WORLD_UP = new Vector3(0, 1, 0);
const BODY_HEIGHT = 0.6;
/** Starts a bite a bit before you are at the very end of its reach. */
const BITE_START_SHARE = 0.85;
/** How close its middle has to come to yours to hit you in a leap. */
const LEAP_HIT_DISTANCE = 1.3;
/** It aims this far ahead of a moving player. 1 would be exactly right. */
const LEAP_LEAD = 0.5;
/** It does not leap at players who are higher above the ground than this. */
const LEAP_MAX_HEIGHT = 3;
/** Further up or down than this, it comes straight at you instead of circling. */
const CIRCLE_MAX_HEIGHT = 2.5;
/** How quickly it stops sliding after a hit, in m/s each second. */
const SLIDE_FRICTION = 10;
/** How quickly the body follows its feet around corners. Higher is quicker. */
const BODY_FOLLOW_SPEED = 12;
const METRES_PER_CLANK = 1.1;
/** Lets go of a ceiling when you are further away than this. */
const CEILING_WALK = 12;
const STUCK_SECONDS = 1.5;
const HOME_RADIUS = 1.2;
/** It slips back unseen if walking home takes longer than this. */
const LONGEST_WAY_HOME = 20;

/** A heavy spider of brass and steam that ambushes, leaps and bites. */
export class Spider extends Enemy {
  mood: SpiderMood = 'lurking';
  /** Metres walked, for moving the legs. */
  walked = 0;

  private readonly crawler: SurfaceCrawler;
  private readonly path: SpiderPath;
  private readonly lair: Spot;
  private flight: Flight | null = null;
  /** The speed at which it slides back after a hit. */
  private readonly slide = new Vector3();
  private moodAge = 0;
  /** After an attack: how long it rests, and what it does then. */
  private rest: { seconds: number; next: SpiderMood } = { seconds: 0, next: 'stalking' };
  private circleSeconds = 0;
  private circleSide = 1;
  private leapWait = 0;
  private steamWait = 0;
  private steamTicks = 0;
  /** How long you have been close to it. */
  private closeSeconds = 0;
  private leapHasHit = false;
  private readonly lastPlace = new Vector3();
  private stuckSeconds = 0;

  constructor(
    home: Vector3,
    override readonly tuning: SpiderTuning,
    battlefield: Battlefield,
    private readonly dangerHeight: number,
  ) {
    super(home, tuning, battlefield);
    const { physics } = battlefield;
    this.crawler = new SurfaceCrawler(physics, dangerHeight, this.isForbidden);
    this.path = new SpiderPath(physics, this.crawler, dangerHeight);
    // A bit higher, because homes on the ground are exactly on its surface.
    const nearHome = home.clone().addScaledVector(WORLD_UP, 0.1);
    this.lair = findSurfaceNear(physics, nearHome) ?? { point: home, normal: WORLD_UP.clone() };
    this.reset();
  }

  get attack(): number {
    return Math.max(this.tuning.bite.damage, this.tuning.leap.damage, this.tuning.steam.damage);
  }

  get middle(): Vector3 {
    return this.position.clone().addScaledVector(this.up, BODY_HEIGHT);
  }

  /** Points away from the floor or wall it is on. */
  get up(): Vector3 {
    return WORLD_UP.clone().applyQuaternion(this.rotation);
  }

  /** From 0 to 1 while it rears up to bite. */
  get rearing(): number {
    return this.windup('rearing', this.tuning.bite.windup);
  }

  /** From 0 to 1 while it crouches before a leap. */
  get crouching(): number {
    return this.windup('crouching', this.tuning.leap.windup);
  }

  /** From 0 to 1 while pressure builds up. It stays 1 while steam comes out. */
  get pressure(): number {
    return this.windup('venting', this.tuning.steam.windup);
  }

  get steaming(): boolean {
    return this.mood === 'venting' && this.moodAge >= this.tuning.steam.windup;
  }

  protected act(dt: number, prey: Prey): void {
    this.moodAge += dt;
    this.leapWait -= dt;
    this.steamWait -= dt;
    this.noteCloseness(dt, prey.chest);
    this.behave(dt, prey);
    this.slideBack(dt);
    if (this.alive) this.moveBody(1 - Math.exp(-BODY_FOLLOW_SPEED * dt));
  }

  /** It loses its hold on walls, and drops out of the air. */
  override shock(freeze: Freeze, push: Vector3): void {
    super.shock(freeze, push);
    if (this.flight) {
      if (this.mood === 'leaping') this.takeOff('falling', new Vector3());
    } else if (!this.crawler.onFloor) {
      this.takeOff('falling', this.crawler.up.clone().multiplyScalar(2.5));
    } else if (this.mood !== 'stunned') {
      this.recover(freeze.big, 'stalking');
    }
  }

  /** It falls and rests by itself. */
  protected override stayFrozen(dt: number, prey: Prey): void {
    this.act(dt, prey);
  }

  protected goHome(): void {
    this.flight = null;
    this.slide.set(0, 0, 0);
    this.path.clear();
    this.settleInLair();
    this.leapWait = 0;
    this.steamWait = 0;
    this.closeSeconds = 0;
    this.setMood('lurking');
    this.moveBody(1);
  }

  /** On the floor it slides back. A strong hit knocks it off a wall, or out of a leap. */
  protected knockBack(push: Vector3): void {
    const { knockOffPush, slideShare } = this.tuning;
    const isStrong = push.length() >= knockOffPush;
    const pushed = push.clone().multiplyScalar(slideShare);
    if (this.flight) {
      if (isStrong && this.mood === 'leaping') this.takeOff('falling', pushed);
      else this.flight.velocity.add(pushed);
    } else if (isStrong && !this.crawler.onFloor) {
      const away = this.crawler.up.clone().multiplyScalar(2.5);
      this.takeOff('falling', away.addScaledVector(push, 0.2));
    } else {
      this.slide.copy(pushed);
    }
  }

  /** It gives up everything but a leap, which it cannot steer. */
  protected override loseSight(): void {
    this.closeSeconds = 0;
    if (this.steaming) this.steamWait = this.tuning.steam.wait;
    if (this.mood === 'rearing' || this.mood === 'crouching' || this.mood === 'venting') this.setMood('stalking');
  }

  private behave(dt: number, prey: Prey): void {
    switch (this.mood) {
      case 'rearing':
        return this.rearUp(prey);
      case 'crouching':
        return this.crouch(prey);
      case 'venting':
        return this.vent(prey);
      case 'leaping':
      case 'falling':
        return this.fly(dt, prey);
      case 'recovering':
        if (this.moodAge >= this.rest.seconds) this.setMood(this.rest.next);
        return;
      case 'stunned':
        if (this.moodAge >= this.tuning.stunTime) this.setMood('retreating');
        return;
      default:
        // It has no footing while it slides back from a hit.
        if (this.slide.length() > 0) return;
        if (this.hunting) this.hunt(dt, prey);
        else this.lurk(dt, prey);
    }
  }

  // Moving around

  private hunt(dt: number, prey: Prey): void {
    if (this.mood === 'lurking') this.setMood('stalking');
    if (this.startAttack(prey)) return;

    const { chest } = prey;
    const distance = this.tuning.speed * dt;
    if (this.mood === 'retreating') {
      if (this.moodAge > this.tuning.retreatTime) this.setMood('circling');
      else return this.retreat(chest, distance, dt);
    }
    if (this.mood === 'circling') {
      const tooHigh = Math.abs(chest.y - this.middle.y) > CIRCLE_MAX_HEIGHT;
      const done = this.moodAge > this.circleSeconds || (tooHigh && !this.path.alongWall);
      if (!done) return this.circle(chest, distance, dt);
      this.setMood('stalking');
      this.considerWall(chest);
    }
    this.stalk(chest, distance, dt);
  }

  private stalk(chest: Vector3, distance: number, dt: number): void {
    const { position, up } = this.crawler;
    const flatDistance = chest.clone().sub(position).setY(0).length();
    const wantsDown = chest.y < position.y - 1 || flatDistance > CEILING_WALK;
    if (up.y < -0.6 && wantsDown && this.letGo()) return;
    this.walk(chest, distance, dt);
    if (this.mood === 'stalking') this.hopWhenStuck(dt, chest);
  }

  /** Drops down on purpose, if that is safe. */
  private letGo(): boolean {
    if (!this.safeGroundBelow(this.middle)) return false;
    this.takeOff('leaping', new Vector3());
    return true;
  }

  /** Some corners cannot be climbed. It hops out of them. */
  private hopWhenStuck(dt: number, target: Vector3): void {
    this.stuckSeconds += dt;
    if (this.crawler.position.distanceTo(this.lastPlace) > 0.8 || this.path.alongWall) {
      this.lastPlace.copy(this.crawler.position);
      this.stuckSeconds = 0;
    }
    if (this.stuckSeconds < STUCK_SECONDS) return;
    this.stuckSeconds = 0;
    if (this.crawler.up.y < -0.6 && this.letGo()) return;
    const ground = this.path.findHop(target);
    if (ground) this.jumpOnto(ground);
  }

  /** Walks sideways around the player, always facing them. */
  private circle(chest: Vector3, distance: number, dt: number): void {
    if (this.path.alongWall) return this.walk(chest, distance, dt);
    if (!this.crawler.onFloor) return this.walk(chest, distance, dt);
    const around = this.crawler.position.clone().sub(chest).setY(0).normalize();
    around.applyAxisAngle(WORLD_UP, 0.5 * this.circleSide);
    const target = chest.clone().addScaledVector(around, this.tuning.circleDistance);
    if (!this.crawl(target.setY(this.position.y), distance)) this.circleSide *= -1;
    this.crawler.face(chest);
  }

  private retreat(chest: Vector3, distance: number, dt: number): void {
    if (this.path.alongWall) return this.walk(chest, distance, dt);
    const { crawler } = this;
    const away = crawler.position.clone().sub(chest).setY(0).normalize();
    const target = crawler.position.clone().addScaledVector(away, 3);
    if (crawler.onWall) {
      if (crawler.moveAlongWall(target, crawler.position.y + 2, distance)) this.countSteps(distance);
      return;
    }
    if (!this.crawl(target, distance)) this.setMood('circling');
    else crawler.face(chest);
  }

  private lurk(dt: number, { chest }: Prey): void {
    if (this.mood !== 'lurking') {
      this.path.clear();
      this.setMood('lurking');
    }
    const { crawler, lair } = this;
    if (crawler.position.distanceTo(lair.point) < HOME_RADIUS) {
      this.moodAge = 0;
      if (crawler.position.distanceTo(lair.point) > 0.01) this.settleInLair();
      return;
    }
    if (this.moodAge > LONGEST_WAY_HOME && !this.isInView(chest)) return this.goHome();
    this.walk(lair.point, this.tuning.speed * dt, dt);
  }

  private settleInLair(): void {
    // On a wall it looks down, ready to jump.
    this.crawler.place(this.lair, new Vector3(0, -1, 0));
  }

  private considerWall(target: Vector3): void {
    if (Math.random() < this.tuning.wallPreference) this.path.preferWall(target);
  }

  private walk(target: Vector3, distance: number, dt: number): void {
    if (this.path.walk(target, distance, dt)) this.countSteps(distance);
    const landing = this.path.jumpTo;
    if (landing) this.jumpOnto(landing);
  }

  private jumpOnto(ground: Vector3): void {
    const to = ground.clone().addScaledVector(WORLD_UP, BODY_HEIGHT);
    this.takeOff('leaping', leapVelocity(this.middle, to));
  }

  private crawl(target: Vector3, distance: number): boolean {
    const moved = this.crawler.moveTowards(target, distance);
    if (moved) this.countSteps(distance);
    return moved;
  }

  private countSteps(distance: number): void {
    const clanksBefore = Math.floor(this.walked / METRES_PER_CLANK);
    this.walked += distance;
    if (Math.floor(this.walked / METRES_PER_CLANK) > clanksBefore) this.report('spiderSteps');
  }

  // Attacks

  private noteCloseness(dt: number, chest: Vector3): void {
    const close = this.middle.distanceTo(chest) < this.tuning.steam.radius;
    this.closeSeconds = Math.max(0, this.closeSeconds + (close ? dt : -dt / 2));
  }

  private startAttack(prey: Prey): boolean {
    const { bite, steam } = this.tuning;
    const distance = this.middle.distanceTo(prey.chest);
    const seesPrey = this.canSee(prey.chest);
    if (!seesPrey) return false;

    if (this.closeSeconds > steam.patience && this.steamWait <= 0 && distance < steam.radius) {
      this.steamTicks = 0;
      return this.warn('venting');
    }
    if (this.mood === 'retreating') return false;
    if (this.mood === 'stalking' && distance < bite.reach * BITE_START_SHARE) {
      return this.warn('rearing');
    }
    if (this.leapWait <= 0 && this.leapTarget(prey)) return this.warn('crouching');
    return false;
  }

  private warn(mood: SpiderMood): boolean {
    this.setMood(mood);
    this.report('spiderRears');
    return true;
  }

  private rearUp({ chest }: Prey): void {
    const { bite } = this.tuning;
    this.crawler.face(chest);
    if (this.moodAge < bite.windup) return;
    this.recover(bite.recovery, 'retreating');
    this.report('spiderBites');
    if (this.middle.distanceTo(chest) > bite.reach || !this.canSee(chest)) return;
    this.throwBack(chest, bite);
  }

  private crouch(prey: Prey): void {
    const { leap } = this.tuning;
    this.crawler.face(prey.chest);
    if (this.moodAge < leap.windup) return;
    this.leapWait = leap.wait;
    const target = this.canSee(prey.chest) && this.leapTarget(prey);
    if (!target) return this.setMood('stalking');
    this.takeOff('leaping', leapVelocity(this.middle, target));
    this.report('spiderLeaps');
  }

  /** Where its middle should come down, or null if a leap makes no sense now. */
  private leapTarget({ chest, velocity }: Prey): Vector3 | null {
    const [near, far] = this.tuning.leap.range;
    const distance = this.middle.distanceTo(chest);
    if (distance < near || distance > far) return null;
    const lead = velocity.clone().setY(0).multiplyScalar(leapTime(this.middle, chest) * LEAP_LEAD);
    const ground = this.safeGroundBelow(chest.clone().add(lead)) ?? this.safeGroundBelow(chest);
    if (!ground || chest.y - ground.y > LEAP_MAX_HEIGHT) return null;
    return ground.addScaledVector(WORLD_UP, BODY_HEIGHT);
  }

  private vent({ chest }: Prey): void {
    const { steam } = this.tuning;
    if (!this.steaming) return;
    if (this.steamTicks === 0) this.report('spiderVents');
    const steamAge = this.moodAge - steam.windup;
    if (steamAge >= steam.time) {
      this.steamWait = steam.wait;
      this.closeSeconds = 0;
      return this.setMood('retreating');
    }
    if (steamAge < this.steamTicks * steam.every) return;
    this.steamTicks++;
    if (this.middle.distanceTo(chest) > steam.radius || !this.canSee(chest)) return;
    this.battlefield.hurtPlayer(steam.damage, new Vector3(), chest, this.middle);
  }

  private throwBack(chest: Vector3, { damage, push }: AttackTuning): void {
    const direction = chest.clone().sub(this.middle).setY(0).normalize().setY(0.35);
    this.battlefield.hurtPlayer(damage, direction.multiplyScalar(push), chest, this.middle);
  }

  private slideBack(dt: number): void {
    const speed = this.slide.length();
    if (speed === 0) return;
    this.crawler.slide(this.slide.clone().multiplyScalar(dt));
    this.slide.setLength(Math.max(0, speed - SLIDE_FRICTION * dt));
  }

  // In the air

  private takeOff(mood: 'leaping' | 'falling', velocity: Vector3): void {
    this.path.clear();
    this.slide.set(0, 0, 0);
    // In tight corners its middle can be inside a wall, but the spot it holds on to is free.
    const { position, up } = this.crawler;
    const middle = this.flight?.position ?? this.middle;
    const start = this.isInsideSolid(middle) ? position.clone().addScaledVector(up, 0.1) : middle;
    this.flight = new Flight(this.battlefield.physics, start, velocity, this.isForbidden);
    // Jumps over pits only hurt you when they were meant as an attack.
    this.leapHasHit = mood === 'falling' || this.mood !== 'crouching';
    this.setMood(mood);
  }

  private fly(dt: number, { chest }: Prey): void {
    const flight = this.flight!;
    if (!this.leapHasHit && flight.position.distanceTo(chest) < LEAP_HIT_DISTANCE) {
      this.leapHasHit = true;
      this.report('spiderBites');
      this.throwBack(chest, this.tuning.leap);
    }
    const surface = flight.step(dt);
    if (flight.position.y < this.dangerHeight) return this.breakApart();
    if (!surface) return;

    if (this.mood === 'falling' && surface.normal.y < 0.6) {
      // It cannot hold on, so it slides down.
      flight.velocity.projectOnPlane(surface.normal).addScaledVector(surface.normal, 0.5);
      return;
    }
    if (surface.point.y < this.dangerHeight) return this.breakApart();
    this.land(surface);
  }

  private land(surface: Spot): void {
    const { velocity } = this.flight!;
    this.flight = null;
    this.crawler.place(surface, velocity);
    this.report('spiderLands');
    if (this.mood === 'falling') this.setMood('stunned');
    else this.recover(this.tuning.leap.recovery, 'circling');
  }

  // Helpers

  private readonly isForbidden = (point: Vector3): boolean =>
    this.battlefield.safeZones.contains(point, SAFE_ZONE_DISTANCE);

  private windup(mood: SpiderMood, seconds: number): number {
    return this.mood === mood ? Math.min(1, this.moodAge / seconds) : 0;
  }

  private recover(seconds: number, next: SpiderMood): void {
    this.rest = { seconds, next };
    this.setMood('recovering');
  }

  private setMood(mood: SpiderMood): void {
    this.mood = mood;
    this.moodAge = 0;
    if (mood === 'circling') {
      this.circleSeconds = randomIn(this.tuning.circleTime);
      this.circleSide = Math.random() < 0.5 ? 1 : -1;
    }
  }

  private isInsideSolid(point: Vector3): boolean {
    return this.battlefield.physics.raycast(point, WORLD_UP, 0.01)?.distance === 0;
  }

  private safeGroundBelow(point: Vector3): Vector3 | null {
    return safeGroundBelow(this.battlefield.physics, point, this.dangerHeight);
  }

  private report(type: SpiderNoise): void {
    this.battlefield.events.emit({ type, point: this.middle });
  }

  /** The feet jump from floor to wall in one step. The body follows smoothly. */
  private moveBody(share: number): void {
    const { crawler, flight } = this;
    const onItsBack = this.mood === 'falling' || this.mood === 'stunned';
    let { up, heading } = crawler;
    if (flight) {
      heading = flight.velocity.clone().setY(0);
      if (heading.length() < 0.1) heading = crawler.heading.clone().setY(0);
      if (heading.length() < 0.1) heading.set(0, 0, 1);
      up = WORLD_UP.clone();
    }
    if (onItsBack) up = up.clone().negate();

    const back = heading.clone().normalize().negate();
    const right = new Vector3().crossVectors(up, back);
    const wanted = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, up, back));
    this.rotation.slerp(wanted, share);
    if (flight) {
      this.position.copy(flight.position).addScaledVector(this.up, -BODY_HEIGHT);
      return;
    }
    // On its back, its feet are in the air and its body is on the floor.
    const middle = crawler.position.clone().addScaledVector(crawler.up, BODY_HEIGHT);
    this.position.lerp(middle.addScaledVector(up, -BODY_HEIGHT), share);
  }
}
