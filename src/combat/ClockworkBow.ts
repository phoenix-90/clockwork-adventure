import { Vector3 } from 'three';
import { aimDirection } from '../physics/aim';
import type { MovingBox } from '../physics/PhysicsWorld';
import { isSame, type Battlefield, type Hittable, type Landed, type Strike } from './Battlefield';
import type { Weapon, WeaponButtons, WeaponStatus, WeaponTuning, Wielder } from './Weapon';

export interface BowTuning extends WeaponTuning {
  color: string;
  /** Where the arrows leave the model, in metres from the grip. */
  muzzle: [number, number, number];
  /** Seconds until the string is all the way back. */
  drawTime: number;
  /** Seconds between two shots. */
  shotInterval: number;
  /** The first number is for a string that you only touched, the second for one that is all the way back. */
  arrow: { damage: [number, number]; knockback: [number, number]; speed: [number, number]; gravity: number; range: number };
  wire: {
    damage: number;
    /** So many enemies it ties together, and so far they can be from the first one, in metres. */
    most: number;
    reach: number;
    /** Seconds until the wire breaks. */
    time: number;
    /** The share of the damage that everyone else on the wire takes. */
    share: number;
    cooldown: number;
    /** The same if it tied nobody. */
    missCooldown: number;
  };
}

/** Seconds that an arrow stays in a wall. */
const STAYS = 4;
/** So deep it goes into what it hits, in metres. */
const DEPTH = 0.12;
const COLORS = { wire: '#8fe0ff' };

/** An arrow in flight, or in what it hit. */
export class Arrow {
  readonly position: Vector3;
  readonly previousPosition: Vector3;
  readonly start: Vector3;
  travelled = 0;
  age = 0;
  /** Seconds since it hit something, or null while it flies. */
  stuckFor: number | null = null;
  /** What it is stuck in, if that can move, and where that was in the last step. */
  hold: { victim?: Hittable; box?: MovingBox; place: Vector3 } | null = null;

  constructor(
    origin: Vector3,
    readonly velocity: Vector3,
    /** How far the string was back, from 0 to 1. */
    readonly strength: number,
    readonly wire: boolean,
  ) {
    this.start = origin.clone();
    this.position = origin.clone();
    this.previousPosition = origin.clone();
  }

  drawPosition(blend: number): Vector3 {
    return this.previousPosition.clone().lerp(this.position, blend);
  }
}

/** The enemies on one wire. */
export interface Tie {
  victims: Hittable[];
  /** Seconds until it breaks. */
  left: number;
}

/** Hold to draw, let go to shoot. The wire arrow ties enemies together, so that they share what hurts one of them. */
export class ClockworkBow implements Weapon {
  /** From 0 (at rest) to 1 (the string is all the way back). */
  draw = 0;
  arrows: Arrow[] = [];
  tie: Tie | null = null;
  /** Seconds since the latest shot. */
  shotAge = Infinity;
  /** True while the attack button draws the string. */
  drawing = false;
  private wait = 0;
  private waitTime = 1;
  private shares = false;
  private triesToTie = false;
  private secondaryWasHeld = false;

  constructor(
    readonly tuning: BowTuning,
    private readonly battlefield: Battlefield,
  ) {
    battlefield.onLanded.push((hit) => this.share(hit));
  }

  get status(): WeaponStatus {
    const { color } = this.tuning;
    return {
      level: this.draw,
      spending: 0,
      color,
      cells: 0,
      block: null,
      special: { kind: 'wire', wait: this.wait, ready: 1 - this.wait / this.waitTime, left: this.tie?.left },
      hint: this.triesToTie ? 'cannot-tie' : 'none',
    };
  }

  update(dt: number, buttons: Readonly<WeaponButtons>, wielder: Wielder): void {
    const quick = this.battlefield.quicken(dt);
    const pressed = buttons.secondary && !this.secondaryWasHeld;
    this.secondaryWasHeld = buttons.secondary;
    this.triesToTie = buttons.secondary && this.wait > 0 && this.shotAge > 0.4;
    if (pressed && this.wait === 0 && !this.drawing) {
      this.rest(this.tuning.wire.missCooldown);
      this.shoot(wielder, 1, true);
      return;
    }
    if (buttons.attack && this.shotAge >= this.tuning.shotInterval) {
      if (!this.drawing) this.battlefield.events.emit({ type: 'bowDraws' });
      this.drawing = true;
      this.draw = Math.min(1, this.draw + quick / this.tuning.drawTime);
    } else if (this.drawing) {
      const strength = this.draw;
      this.drawing = false;
      this.draw = 0;
      this.shoot(wielder, strength, false);
    }
  }

  /** Moves the arrows, and wears out the wire. Call this in every step, also while the bow is put away. */
  fly(dt: number): void {
    this.shotAge += this.battlefield.quicken(dt);
    this.wait = Math.max(0, this.wait - dt);
    this.arrows = this.arrows.filter((arrow) => {
      arrow.age += dt;
      arrow.previousPosition.copy(arrow.position);
      return arrow.stuckFor === null ? this.goOn(arrow, dt) : this.stay(arrow, dt);
    });
    const { tie } = this;
    if (!tie) return;
    tie.left -= dt;
    tie.victims = tie.victims.filter(({ alive }) => alive);
    if (tie.left > 0 && tie.victims.length > 1) return;
    this.tie = null;
    this.battlefield.events.emit({ type: 'wireBreaks' });
  }

  canHit(wielder: Wielder): boolean {
    return this.battlefield.seesEnemy(wielder.eyes, this.direction(wielder), this.tuning.arrow.range);
  }

  interrupt(): void {
    this.drawing = false;
    this.draw = 0;
    this.triesToTie = false;
  }

  reset(): void {
    this.interrupt();
    this.arrows = [];
    this.tie = null;
    this.shotAge = Infinity;
    this.wait = 0;
  }

  private rest(seconds: number): void {
    this.wait = seconds;
    this.waitTime = seconds;
  }

  private shoot(wielder: Wielder, strength: number, wire: boolean): void {
    const { speed } = this.tuning.arrow;
    this.shotAge = 0;
    const velocity = this.direction(wielder).multiplyScalar(between(speed, strength));
    this.arrows.push(new Arrow(wielder.eyes, velocity, strength, wire));
    this.battlefield.events.emit({ type: 'arrowFlies', strength, wire });
  }

  /** Returns false once it is gone. */
  private goOn(arrow: Arrow, dt: number): boolean {
    const { battlefield, tuning } = this;
    const { gravity, range, damage, knockback } = tuning.arrow;
    const { position, velocity, strength, wire } = arrow;
    velocity.y -= gravity * dt;
    const distance = velocity.length() * dt;
    const way = velocity.clone().normalize();
    const { point, victim, stopped } = battlefield.trace(position, way, distance);
    arrow.travelled += distance;
    if (!stopped) {
      position.copy(point);
      return arrow.travelled < range;
    }
    // The edge of a safe zone holds nothing.
    const isEdge = !victim && battlefield.safeZones.findEdge(position, way, distance) !== null;
    const strike: Strike = wire
      ? { damage: tuning.wire.damage, knockback: 0, color: COLORS.wire, kind: 'arrow', move: 'arrow' }
      : { damage: between(damage, strength), knockback: between(knockback, strength), color: tuning.color, kind: 'arrow', move: strength > 0.95 ? 'fullArrow' : 'arrow' };
    battlefield.strike(strike, point, way, victim ?? undefined);
    if (wire) this.tieUp(point, victim);
    if (isEdge) return false;
    position.copy(point).addScaledVector(way, DEPTH);
    arrow.stuckFor = 0;
    const box = victim ? undefined : battlefield.physics.raycast(arrow.previousPosition, way, distance + DEPTH)?.movingBox;
    const center = victim?.hitBox.center ?? box?.center;
    arrow.hold = center ? { victim: victim ?? undefined, box, place: center.clone() } : null;
    return true;
  }

  private stay(arrow: Arrow, dt: number): boolean {
    arrow.stuckFor! += dt;
    const { hold } = arrow;
    if (hold?.victim && !hold.victim.alive) return false;
    const center = hold?.victim?.hitBox.center ?? hold?.box?.center;
    if (hold && center) {
      arrow.position.add(center).sub(hold.place);
      hold.place.copy(center);
    }
    return arrow.stuckFor! < STAYS;
  }

  /** Whoever was hit comes first, and then everyone near them. */
  private tieUp(point: Vector3, first: Hittable | null): void {
    const { most, reach, time, cooldown } = this.tuning.wire;
    const victims = first?.isMachine && first.alive ? [first] : [];
    const from = victims[0]?.hitBox.center ?? point;
    while (victims.length < most) {
      const next = this.battlefield.findNext(from, reach, new Set(victims));
      if (!next) break;
      victims.push(next);
    }
    if (victims.length < 2) return;
    this.tie = { victims, left: time };
    this.rest(cooldown);
    this.battlefield.events.emit({ type: 'wireTies', point: point.clone() });
  }

  /** Whatever hurts one of them hurts the others, too. */
  private share({ victim, dealt }: Landed): void {
    const { tie } = this;
    if (!tie || this.shares || dealt <= 0 || !tie.victims.some((each) => isSame(each, victim))) return;
    this.shares = true;
    const strike: Strike = { damage: dealt * this.tuning.wire.share, knockback: 0, color: COLORS.wire, kind: 'wire', exact: true };
    for (const other of tie.victims) {
      if (other.alive && !isSame(other, victim)) this.battlefield.strike(strike, other.hitBox.center.clone(), new Vector3(0, 1, 0), other, true);
    }
    this.shares = false;
  }

  private direction({ eyes, aim, body }: Wielder): Vector3 {
    const direction = aimDirection(this.battlefield.physics, aim, eyes, this.tuning.arrow.range, body);
    return direction.lengthSq() > 0.5 ? direction : aim.direction.clone();
  }
}

const between = ([least, most]: [number, number], share: number) => least + (most - least) * share;
