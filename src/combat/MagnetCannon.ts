import { MathUtils, Vector3 } from 'three';
import { aimDirection } from '../physics/aim';
import type { HitShape } from '../physics/PhysicsWorld';
import type { Catch } from '../player/GrapplingHook';
import { isSame, type Battlefield, type Hittable, type Strike } from './Battlefield';
import type { Weapon, WeaponButtons, WeaponStatus, WeaponTuning, Wielder } from './Weapon';

export interface MagnetTuning extends WeaponTuning {
  color: string;
  /** Between the two poles, in metres from the grip. */
  muzzle: [number, number, number];
  /** It takes the small enemy that is closest to your crosshair, and holds it this far ahead of your eyes. */
  grab: { reach: number; arcDegrees: number; holdDistance: number; speed: number };
  /** For the one that you throw, and for everyone it hits. */
  throw: { damage: number; knockback: number; speed: number; gravity: number; radius: number; seconds: number };
  scrap: { damage: number; knockback: number; speed: number; range: number; interval: number };
  heap: { reach: number; distance: number; seconds: number; daze: number; cooldown: number; missCooldown: number };
}

/** In the magnet, they come along as if they were tied to it. */
const HOLD_STIFFNESS = 14;
/** One that gets stuck behind something further away than this falls out, in metres. */
const LOST_BEYOND = 7;
/** The middle of an enemy at a wall is this far from it, in metres. */
const WALL_GAP = 0.8;
const DAZE = 0.8;
/** So far from the middle of a heap everybody ends up, in metres. */
const HEAP_WIDTH = 0.55;

interface Held {
  victim: Hittable;
  enemy: Catch;
}

/** An enemy in flight. */
interface Thrown extends Held {
  velocity: Vector3;
  age: number;
  struck: Set<HitShape>;
}

/** A bit of scrap in flight. */
export interface Scrap {
  position: Vector3;
  previousPosition: Vector3;
  start: Vector3;
  velocity: Vector3;
  travelled: number;
  age: number;
}

/** Grabs small enemies and throws them at others, shoots scrap, and pulls everyone small into one heap. */
export class MagnetCannon implements Weapon {
  held: Held | null = null;
  thrown: Thrown[] = [];
  scraps: Scrap[] = [];
  /** Everyone who is being pulled together, and where. */
  heap: { center: Vector3; left: number; members: Held[] } | null = null;
  /** Seconds since the latest shot or throw, and since the latest heap. */
  shotAge = Infinity;
  heapAge = Infinity;
  /** Finds the enemy that a hit box belongs to. Only they can be moved. */
  findCatch: (hitBox: HitShape) => Catch | null = () => null;
  private wait = 0;
  private waitTime = 1;
  private wasPressed = false;
  private secondaryWasHeld = false;
  /** True while the button that is held began with scrap, so that it goes on shooting that. */
  private shootsScrap = false;
  private triesToHeap = false;

  constructor(
    readonly tuning: MagnetTuning,
    private readonly battlefield: Battlefield,
  ) {}

  get status(): WeaponStatus {
    return {
      level: this.held ? 1 : 0,
      spending: 0,
      color: this.tuning.color,
      cells: 0,
      block: null,
      special: { kind: 'heap', wait: this.wait, ready: 1 - this.wait / this.waitTime },
      hint: this.triesToHeap ? 'cannot-heap' : 'none',
    };
  }

  update(dt: number, buttons: Readonly<WeaponButtons>, wielder: Wielder): void {
    const pressed = buttons.attack && !this.wasPressed;
    this.wasPressed = buttons.attack;
    if (!buttons.attack) this.shootsScrap = false;
    const heaps = buttons.secondary && !this.secondaryWasHeld;
    this.secondaryWasHeld = buttons.secondary;
    this.triesToHeap = buttons.secondary && this.wait > 0 && this.heapAge > 0.8;
    if (heaps && this.wait === 0) this.pullTogether(wielder);

    if (this.held) {
      if (pressed) this.throwHeld(wielder);
      else this.carry(this.held, dt, wielder);
      return;
    }
    if (pressed) {
      const found = this.findSmall(wielder);
      if (found) {
        this.held = found;
        found.enemy.provoke();
        this.battlefield.events.emit({ type: 'magnetGrabs', point: found.victim.hitBox.center.clone() });
        return;
      }
      this.shootsScrap = true;
    }
    if (this.shootsScrap && this.shotAge >= this.tuning.scrap.interval) this.shootScrap(wielder);
  }

  /** Moves everything that flies. Call this in every step, also while the cannon is put away. */
  fly(dt: number): void {
    this.shotAge += this.battlefield.quicken(dt);
    this.heapAge += dt;
    this.wait = Math.max(0, this.wait - dt);
    this.scraps = this.scraps.filter((scrap) => this.moveScrap(scrap, dt));
    this.thrown = this.thrown.filter((thrown) => this.moveThrown(thrown, dt));
    this.moveHeap(dt);
  }

  canHit(wielder: Wielder): boolean {
    return this.findSmall(wielder) !== null || this.battlefield.seesEnemy(wielder.eyes, this.direction(wielder), this.tuning.scrap.range);
  }

  /** Whoever is in the magnet falls out. */
  interrupt(): void {
    this.drop();
    this.shootsScrap = false;
    this.triesToHeap = false;
  }

  /** You were put somewhere else. */
  letGo(): void {
    this.drop();
    this.thrown = [];
    this.heap = null;
  }

  reset(): void {
    this.interrupt();
    this.held = null;
    this.letGo();
    this.scraps = [];
    this.shotAge = Infinity;
    this.heapAge = Infinity;
    this.wait = 0;
  }

  private drop(): void {
    this.held?.enemy.daze(DAZE / 2);
    this.held = null;
  }

  private rest(seconds: number): void {
    this.wait = seconds;
    this.waitTime = seconds;
  }

  /** The small enemy closest to the crosshair. */
  private findSmall(wielder: Wielder): Held | null {
    const { reach, arcDegrees } = this.tuning.grab;
    const direction = this.direction(wielder);
    const angle = (point: Vector3) => point.clone().sub(wielder.eyes).angleTo(direction);
    const found = this.battlefield.findInArc(wielder.eyes, direction, reach, arcDegrees);
    for (const { victim } of found.sort((a, b) => angle(a.point) - angle(b.point))) {
      if (victim.disguised) continue;
      const enemy = this.findCatch(victim.hitBox);
      if (enemy?.small && enemy.alive) return { victim, enemy };
    }
    return null;
  }

  private carry({ victim, enemy }: Held, dt: number, { eyes, aim }: Wielder): void {
    const { holdDistance, speed } = this.tuning.grab;
    const { center } = victim.hitBox;
    if (!victim.alive || center.distanceTo(eyes) > this.tuning.grab.reach + LOST_BEYOND) {
      this.drop();
      return;
    }
    const goal = eyes.clone().addScaledVector(aim.direction, holdDistance);
    enemy.tow(goal.sub(center).multiplyScalar(Math.min(HOLD_STIFFNESS, 1 / dt)).clampLength(0, speed));
  }

  private throwHeld(wielder: Wielder): void {
    const { victim, enemy } = this.held!;
    this.held = null;
    this.shotAge = 0;
    const { center } = victim.hitBox;
    // From where it is now to where you aim.
    const { eyes, aim, body } = wielder;
    const direction = aimDirection(this.battlefield.physics, aim, eyes, this.tuning.scrap.range, body);
    const target = eyes.clone().addScaledVector(direction, 25);
    const velocity = target.sub(center).setLength(this.tuning.throw.speed);
    this.battlefield.events.emit({ type: 'magnetThrows', point: center.clone() });
    if (!victim.alive) return;
    this.thrown.push({ victim, enemy, velocity, age: 0, struck: new Set([victim.hitBox]) });
  }

  /** Returns false once the flight is over. */
  private moveThrown(thrown: Thrown, dt: number): boolean {
    const { victim, enemy, velocity, struck } = thrown;
    const { damage, knockback, gravity, radius, seconds } = this.tuning.throw;
    if (!victim.alive) return false;
    thrown.age += dt;
    velocity.y -= gravity * dt;
    const { center } = victim.hitBox;
    const direction = velocity.clone().normalize();
    const way = velocity.length() * dt;
    const strike: Strike = { damage, knockback, color: this.tuning.color, kind: 'ram', move: 'magnetThrow' };
    const before = struck.size;
    this.battlefield.sweep(center, center.clone().addScaledVector(direction, way), radius, strike, struck);
    const hitsWall = this.battlefield.endOf(center, direction, way + WALL_GAP).stopped;
    if (struck.size > before || hitsWall) {
      this.battlefield.events.emit({ type: 'magnetCrashes', point: center.clone() });
      enemy.daze(DAZE);
      this.battlefield.strike({ ...strike, knockback: 0 }, center.clone(), direction, victim, struck.size > before);
      return false;
    }
    if (thrown.age > seconds) {
      enemy.daze(DAZE / 2);
      return false;
    }
    enemy.tow(velocity);
    return true;
  }

  private shootScrap(wielder: Wielder): void {
    this.shotAge = 0;
    const { eyes } = wielder;
    const velocity = this.direction(wielder).multiplyScalar(this.tuning.scrap.speed);
    this.scraps.push({ position: eyes.clone(), previousPosition: eyes.clone(), start: eyes.clone(), velocity, travelled: 0, age: 0 });
    this.battlefield.events.emit({ type: 'scrapFlies' });
  }

  private moveScrap(scrap: Scrap, dt: number): boolean {
    const { damage, knockback, range } = this.tuning.scrap;
    const { position, previousPosition, velocity } = scrap;
    const distance = velocity.length() * dt;
    const strike: Strike = { damage, knockback, color: this.tuning.color, kind: 'scrap', move: 'scrap' };
    previousPosition.copy(position);
    if (this.battlefield.hitAlong(position, velocity.clone().normalize(), distance, strike, 'enemies')) return false;
    position.addScaledVector(velocity, dt);
    scrap.travelled += distance;
    scrap.age += dt;
    return scrap.travelled < range;
  }

  /** Everyone small near you comes to one place in front of you. */
  private pullTogether({ eyes, aim, body }: Wielder): void {
    const { battlefield } = this;
    const { reach, distance, seconds, cooldown, missCooldown } = this.tuning.heap;
    const ahead = aim.direction.clone().setY(0).normalize();
    const members = battlefield.livingHitBoxes().flatMap((hitBox) => {
      const victim = battlefield.hittableOf(hitBox);
      const enemy = this.findCatch(hitBox);
      if (!victim || !enemy?.small || this.thrown.some((other) => isSame(other.victim, victim))) return [];
      if (this.held && isSame(this.held.victim, victim)) return [];
      const way = hitBox.center.clone().sub(eyes);
      const far = way.length();
      if (hitBox.center.distanceTo(body.position) > reach + 1 || far > reach || battlefield.endOf(eyes, way.normalize(), far).stopped) return [];
      return [{ victim, enemy }];
    });
    const end = battlefield.endOf(eyes, ahead, distance + 1);
    const center = eyes.clone().addScaledVector(ahead, Math.max(1, end.point.distanceTo(eyes) - 1));
    this.heapAge = 0;
    this.rest(members.length > 0 ? cooldown : missCooldown);
    battlefield.events.emit({ type: 'magnetHeaps', point: center.clone() });
    if (members.length > 0) this.heap = { center, left: seconds, members };
  }

  private moveHeap(dt: number): void {
    const { heap } = this;
    if (!heap) return;
    heap.left -= dt;
    heap.members.forEach(({ victim, enemy }, i) => {
      if (!victim.alive) return;
      if (heap.left <= 0) {
        enemy.daze(this.tuning.heap.daze);
        return;
      }
      // Next to each other, and not inside each other.
      const angle = (i / heap.members.length) * 2 * Math.PI;
      const width = heap.members.length > 1 ? HEAP_WIDTH : 0;
      const goal = heap.center.clone().add(new Vector3(Math.cos(angle) * width, 0, Math.sin(angle) * width));
      const way = goal.sub(victim.hitBox.center);
      enemy.tow(way.multiplyScalar(MathUtils.clamp(1 / Math.max(heap.left, dt), 3, 1 / dt)));
    });
    if (heap.left <= 0) this.heap = null;
  }

  private direction({ eyes, aim, body }: Wielder): Vector3 {
    const direction = aimDirection(this.battlefield.physics, aim, eyes, this.tuning.scrap.range, body);
    return direction.lengthSq() > 0.5 ? direction : aim.direction.clone();
  }
}
