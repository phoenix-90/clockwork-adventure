import { Vector3 } from 'three';
import { aimDirection } from '../physics/aim';
import type { HitShape, MovingBox } from '../physics/PhysicsWorld';
import type { Battlefield, Strike } from './Battlefield';
import type { Weapon, WeaponButtons, WeaponStatus, WeaponTuning, Wielder } from './Weapon';

export interface SawsTuning extends WeaponTuning {
  color: string;
  /** Where the saws leave the model, in metres from the grip. */
  muzzle: [number, number, number];
  /** How many you have. All of them come back to you. */
  count: number;
  saw: {
    damage: number;
    /** Speed in m/s at which it pushes back whoever it cuts. */
    knockback: number;
    speed: number;
    /** It turns around after this many metres. */
    range: number;
    /** It bounces off this many walls, and gets stuck in the next one. */
    bounces: number;
    /** It cuts everyone this close to its middle. */
    radius: number;
    /** Seconds until one that is stuck comes back by itself. */
    stay: number;
  };
  /** On the way back it cuts everyone once more. */
  comeBack: { damage: number; speed: number; acceleration: number };
  /** Shortest time between two saws, in seconds. */
  shotInterval: number;
}

/** flying: away from you. stuck: in a wall. returning: on its way to you. */
export type SawPhase = 'flying' | 'stuck' | 'returning';

/** So far a saw stays away from the wall that it bounces off, in metres. */
const WALL_GAP = 0.1;
/** From how far you catch it. */
const CATCH_DISTANCE = 0.7;
const CHEST_HEIGHT_SHARE = 0.65;

/** One saw that is not in the launcher. */
export class Saw {
  phase: SawPhase = 'flying';
  readonly position: Vector3;
  readonly previousPosition: Vector3;
  /** Points away from the wall that it is stuck in. */
  readonly wall = new Vector3(0, 1, 0);
  /** Where it started, to draw it coming out of the launcher. */
  readonly start: Vector3;
  travelled = 0;
  bounces = 0;
  /** Seconds since it got stuck. */
  stuckFor = 0;
  /** The door or lift that it is stuck in, and where that was. */
  stuckIn: { box: MovingBox; place: Vector3 } | null = null;
  /** Speed on the way back. */
  speed = 0;
  /** On the way back it goes through walls. It cuts nobody until the way to you is free again. */
  behindWall = false;
  /** Everyone it cut since it left the last wall. */
  struck = new Set<HitShape>();

  constructor(
    origin: Vector3,
    readonly direction: Vector3,
  ) {
    this.start = origin.clone();
    this.position = origin.clone();
    this.previousPosition = origin.clone();
  }

  drawPosition(blend: number): Vector3 {
    return this.previousPosition.clone().lerp(this.position, blend);
  }
}

/** Shoots saws that bounce off walls. They cut everyone in their way, and again when you call them back. */
export class SawLauncher implements Weapon {
  /** Every saw that is not in the launcher. */
  saws: Saw[] = [];
  /** Seconds since the latest shot. */
  shotAge = Infinity;
  /** Seconds since a saw came back. */
  catchAge = Infinity;
  private triesToShoot = false;
  private attackWasHeld = false;

  constructor(
    readonly tuning: SawsTuning,
    private readonly battlefield: Battlefield,
  ) {}

  /** The saws in the launcher. */
  get loaded(): number {
    return Math.max(0, this.tuning.count - this.saws.length);
  }

  get status(): WeaponStatus {
    const { count, color } = this.tuning;
    return {
      level: this.loaded / count,
      spending: 0,
      color,
      cells: count,
      amount: `${this.loaded} / ${count}`,
      block: null,
      hint: this.triesToShoot ? 'saws-out' : 'none',
    };
  }

  update(_dt: number, buttons: Readonly<WeaponButtons>, wielder: Wielder): void {
    const pressed = buttons.attack && !this.attackWasHeld;
    this.attackWasHeld = buttons.attack;
    this.triesToShoot = buttons.attack && this.loaded === 0;
    if (buttons.secondary) this.callBack();
    if (pressed && this.loaded === 0) this.battlefield.events.emit({ type: 'empty' });
    if (buttons.attack && this.loaded > 0 && this.shotAge >= this.tuning.shotInterval) this.shoot(wielder);
  }

  /** Moves the saws. Call this in every step, also while another weapon is in hand. */
  fly(dt: number, { body }: Pick<Wielder, 'body'>): void {
    this.shotAge += this.battlefield.quicken(dt);
    this.catchAge += dt;
    const chest = body.position.clone();
    chest.y += body.height * CHEST_HEIGHT_SHARE;
    this.saws = this.saws.filter((saw) => {
      saw.previousPosition.copy(saw.position);
      if (saw.phase === 'flying') this.goAhead(saw, dt);
      else if (saw.phase === 'stuck') this.wait(saw, dt);
      else return !this.comeBack(saw, dt, chest);
      return true;
    });
  }

  canHit(wielder: Wielder): boolean {
    return this.battlefield.seesEnemy(wielder.eyes, this.direction(wielder), this.tuning.saw.range);
  }

  interrupt(): void {
    this.triesToShoot = false;
  }

  reset(): void {
    this.interrupt();
    this.saws = [];
    this.shotAge = Infinity;
    this.catchAge = Infinity;
  }

  private shoot(wielder: Wielder): void {
    this.shotAge = 0;
    this.saws.push(new Saw(wielder.eyes, this.direction(wielder)));
    this.battlefield.events.emit({ type: 'sawFlies' });
  }

  private callBack(): void {
    const away = this.saws.filter(({ phase }) => phase !== 'returning');
    if (away.length === 0) return;
    for (const saw of away) turnBack(saw);
    this.battlefield.events.emit({ type: 'sawsCalled' });
  }

  private goAhead(saw: Saw, dt: number): void {
    const { battlefield, tuning } = this;
    const { damage, knockback, speed, range, bounces, radius } = tuning.saw;
    const { position, direction, struck } = saw;
    const strike: Strike = { damage, knockback, color: tuning.color, piercing: true, kind: 'saw', move: 'saw' };
    const start = position.clone();
    const distance = speed * dt;
    const stopped = battlefield.hitAlong(start, direction, distance, strike, 'enemies', struck);
    position.copy(stopped ?? start.clone().addScaledVector(direction, distance));
    battlefield.sweep(start, position, radius, strike, struck);
    saw.travelled += position.distanceTo(start);
    if (!stopped) {
      if (saw.travelled >= range) turnBack(saw);
      return;
    }
    const wall = battlefield.physics.raycast(start, direction, distance + WALL_GAP);
    // The edge of a safe zone, or it started inside something.
    if (!wall || wall.normal.lengthSq() < 0.5) {
      turnBack(saw);
      return;
    }
    position.addScaledVector(wall.normal, WALL_GAP);
    saw.wall.copy(wall.normal);
    if (saw.bounces < bounces) {
      saw.bounces++;
      direction.reflect(wall.normal).normalize();
      saw.struck = new Set();
      return;
    }
    saw.phase = 'stuck';
    const box = wall.movingBox;
    saw.stuckIn = box ? { box, place: box.center.clone() } : null;
  }

  private wait(saw: Saw, dt: number): void {
    saw.stuckFor += dt;
    // A door or a lift shakes it off.
    const shaken = saw.stuckIn !== null && !saw.stuckIn.box.center.equals(saw.stuckIn.place);
    if (shaken || saw.stuckFor >= this.tuning.saw.stay) turnBack(saw);
  }

  /** Returns true once you have it. */
  private comeBack(saw: Saw, dt: number, chest: Vector3): boolean {
    const { battlefield, tuning } = this;
    const { damage, speed, acceleration } = tuning.comeBack;
    saw.speed = Math.min(speed, saw.speed + acceleration * dt);
    const start = saw.position.clone();
    const way = chest.clone().sub(start);
    const left = way.length();
    const distance = Math.min(left, saw.speed * dt);
    saw.direction.copy(way.normalize());
    saw.position.addScaledVector(saw.direction, distance);

    const isFree = (reach: number) => !battlefield.physics.raycast(start, saw.direction, reach);
    if (!isFree(distance)) saw.behindWall = true;
    else if (saw.behindWall && isFree(left)) saw.behindWall = false;
    if (!saw.behindWall) {
      const { knockback, radius } = tuning.saw;
      battlefield.sweep(start, saw.position, radius, { damage, knockback, color: tuning.color, kind: 'saw', move: 'sawReturn' }, saw.struck);
    }
    if (left - distance > CATCH_DISTANCE) return false;
    this.catchAge = 0;
    battlefield.events.emit({ type: 'sawCaught' });
    return true;
  }

  private direction({ eyes, aim, body }: Wielder): Vector3 {
    const direction = aimDirection(this.battlefield.physics, aim, eyes, this.tuning.saw.range, body);
    return direction.lengthSq() > 0.5 ? direction : aim.direction.clone();
  }
}

function turnBack(saw: Saw): void {
  saw.phase = 'returning';
  saw.stuckIn = null;
  saw.speed = 0;
  saw.struck = new Set();
}
