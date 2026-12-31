import { Vector3 } from 'three';
import { aimDirection } from '../physics/aim';
import type { MovingBox } from '../physics/PhysicsWorld';
import type { Battlefield, Hittable, Strike } from './Battlefield';
import type { Mover, Weapon, WeaponButtons, WeaponStatus, WeaponTuning, Wielder } from './Weapon';

export interface BombsTuning extends WeaponTuning {
  color: string;
  /** Where the bombs leave the model, in metres from the grip. */
  muzzle: [number, number, number];
  /** How many you have. */
  count: number;
  /** Seconds until an exploded bomb is replaced, one after the other. */
  reloadTime: number;
  /** Shortest time between two shots, in seconds. */
  shotInterval: number;
  /** Speed in m/s, and how it falls in m/s². */
  speed: number;
  gravity: number;
  blast: { damage: number; radius: number; knockback: number };
  /** Seconds from one bomb to the next when they all go off. */
  fuse: number;
  /** Your speed in m/s when you stand right on one: up, and away from it. It does not hurt you. */
  toss: { up: number; away: number };
}

/** So far the middle of a bomb is from what it clings to, in metres. */
const GAP = 0.12;
/** One that falls into a pit is gone after this many seconds. */
const LONGEST_FLIGHT = 5;
const AIM_RANGE = 60;
/** From the feet of the player to the middle of the body. */
const MIDDLE = 0.9;

/** What a bomb clings to, and where that was in the last step. */
interface Hold {
  victim?: Hittable;
  box?: MovingBox;
  place: Vector3;
}

export class Bomb {
  readonly position: Vector3;
  readonly previousPosition: Vector3;
  /** Points away from what it clings to. */
  readonly normal = new Vector3(0, 1, 0);
  readonly start: Vector3;
  stuck = false;
  hold: Hold | null = null;
  age = 0;
  /** Seconds until it goes off, once you gave the sign. */
  fuse: number | null = null;

  constructor(
    origin: Vector3,
    readonly velocity: Vector3,
  ) {
    this.start = origin.clone();
    this.position = origin.clone();
    this.previousPosition = origin.clone();
  }

  drawPosition(blend: number): Vector3 {
    return this.previousPosition.clone().lerp(this.position, blend);
  }
}

/** Shoots bombs that cling to walls and enemies. They all go off when you say so, and throw you as well. */
export class BombLauncher implements Weapon {
  /** Every bomb that is out. */
  bombs: Bomb[] = [];
  loaded: number;
  shotAge = Infinity;
  /** Seconds since you pressed the plunger. */
  signalAge = Infinity;
  private refilled = 0;
  private triesToShoot = false;
  private attackWasHeld = false;

  constructor(
    readonly tuning: BombsTuning,
    private readonly battlefield: Battlefield,
  ) {
    this.loaded = tuning.count;
  }

  get status(): WeaponStatus {
    const { count, color, reloadTime } = this.tuning;
    const refilling = this.missing > 0 ? this.refilled / reloadTime : 0;
    return {
      level: Math.min(1, (this.loaded + refilling) / count),
      spending: 0,
      color,
      cells: count,
      amount: `${this.loaded} / ${count}`,
      block: null,
      hint: this.triesToShoot ? (this.bombs.length > 0 ? 'bombs-out' : 'reloading') : 'none',
    };
  }

  /** Bombs that exploded and were not replaced yet. */
  private get missing(): number {
    return Math.max(0, this.tuning.count - this.loaded - this.bombs.length);
  }

  update(_dt: number, buttons: Readonly<WeaponButtons>, wielder: Wielder): void {
    const pressed = buttons.attack && !this.attackWasHeld;
    this.attackWasHeld = buttons.attack;
    this.triesToShoot = buttons.attack && this.loaded === 0;
    if (buttons.secondary) this.lightAll();
    if (pressed && this.loaded === 0) this.battlefield.events.emit({ type: 'empty' });
    if (buttons.attack && this.loaded > 0 && this.shotAge >= this.tuning.shotInterval) this.shoot(wielder);
  }

  /** Moves the bombs and loads new ones. Call this in every step, also while another weapon is in hand. */
  fly(dt: number, { body, mover }: Pick<Wielder, 'body' | 'mover'>): void {
    const quick = this.battlefield.quicken(dt);
    this.shotAge += quick;
    this.signalAge += dt;
    this.refilled = this.missing > 0 ? this.refilled + quick : 0;
    if (this.refilled >= this.tuning.reloadTime) {
      this.refilled = 0;
      this.loaded++;
    }
    const exploding: Bomb[] = [];
    this.bombs = this.bombs.filter((bomb) => {
      bomb.age += dt;
      bomb.previousPosition.copy(bomb.position);
      if (bomb.stuck) this.cling(bomb);
      else if (!this.fall(bomb, dt)) return false;
      if (bomb.fuse === null) return true;
      bomb.fuse -= dt;
      if (bomb.fuse > 0) return true;
      exploding.push(bomb);
      return false;
    });
    for (const bomb of exploding) this.explode(bomb, body.position, mover);
  }

  canHit(wielder: Wielder): boolean {
    return this.battlefield.seesEnemy(wielder.eyes, this.direction(wielder), AIM_RANGE / 2);
  }

  interrupt(): void {
    this.triesToShoot = false;
  }

  reset(): void {
    this.interrupt();
    this.bombs = [];
    this.loaded = this.tuning.count;
    this.refilled = 0;
    this.shotAge = Infinity;
    this.signalAge = Infinity;
  }

  private shoot(wielder: Wielder): void {
    this.shotAge = 0;
    this.loaded--;
    const { speed } = this.tuning;
    this.bombs.push(new Bomb(wielder.eyes, this.direction(wielder).multiplyScalar(speed)));
    this.battlefield.events.emit({ type: 'bombFlies' });
  }

  private lightAll(): void {
    const waiting = this.bombs.filter(({ fuse }) => fuse === null);
    if (waiting.length === 0) return;
    this.signalAge = 0;
    waiting.forEach((bomb, i) => (bomb.fuse = i * this.tuning.fuse));
    this.battlefield.events.emit({ type: 'bombsLit' });
  }

  /** Returns false once it is gone. */
  private fall(bomb: Bomb, dt: number): boolean {
    const { battlefield, tuning } = this;
    const { position, velocity } = bomb;
    velocity.y -= tuning.gravity * dt;
    const distance = velocity.length() * dt;
    const way = velocity.clone().normalize();
    const edge = battlefield.safeZones.findEdge(position, way, distance);
    const reach = edge ? edge.distanceTo(position) : distance + GAP;
    const hit = battlefield.physics.raycast(position, way, reach, undefined, 'enemies', (hitBox) => battlefield.isAlive(hitBox));
    if (hit) {
      // Inside something there is no way out of it.
      if (hit.normal.lengthSq() > 0.5) bomb.normal.copy(hit.normal);
      position.copy(hit.point).addScaledVector(bomb.normal, GAP);
      const victim = hit.hitBox && battlefield.hittableOf(hit.hitBox);
      const center = victim?.hitBox.center ?? hit.movingBox?.center;
      bomb.hold = center ? { victim, box: hit.movingBox, place: center.clone() } : null;
      bomb.stuck = true;
      battlefield.events.emit({ type: 'bombSticks', point: position.clone() });
      return true;
    }
    // Nothing gets into a safe zone.
    if (edge) return false;
    position.addScaledVector(way, distance);
    return bomb.age < LONGEST_FLIGHT;
  }

  /** Goes along with whatever it clings to, and falls when that is destroyed. */
  private cling(bomb: Bomb): void {
    const { hold } = bomb;
    if (!hold) return;
    if (hold.victim && !hold.victim.alive) {
      bomb.stuck = false;
      bomb.hold = null;
      bomb.age = 0;
      bomb.velocity.set(0, 0, 0);
      return;
    }
    const center = hold.victim?.hitBox.center ?? hold.box?.center;
    if (!center) return;
    bomb.position.add(center).sub(hold.place);
    hold.place.copy(center);
  }

  private explode({ position, normal }: Bomb, feet: Vector3, mover: Mover): void {
    const { battlefield, tuning } = this;
    const { damage, radius, knockback } = tuning.blast;
    // A little away from the wall, so that the wall is not in its way.
    const center = position.clone().addScaledVector(normal, GAP);
    battlefield.events.emit({ type: 'bombExplodes', point: center.clone(), radius });
    const strike: Strike = { damage, knockback, color: tuning.color, kind: 'bomb', move: 'bomb' };
    battlefield.strikeAround(center, radius, strike);
    const middle = feet.clone().setY(feet.y + MIDDLE);
    const share = battlefield.shareAt(middle, center, radius);
    if (share === 0) return;
    const { up, away } = tuning.toss;
    const push = middle.clone().sub(center).setY(0);
    if (push.lengthSq() > 0) push.normalize().multiplyScalar(away * share);
    const velocity = mover.velocity.clone().add(push);
    // Several at once do not throw you higher than one.
    velocity.y = Math.max(mover.velocity.y, up * share);
    mover.launch(velocity);
  }

  private direction({ eyes, aim, body }: Wielder): Vector3 {
    const direction = aimDirection(this.battlefield.physics, aim, eyes, AIM_RANGE, body);
    return direction.lengthSq() > 0.5 ? direction : aim.direction.clone();
  }
}
