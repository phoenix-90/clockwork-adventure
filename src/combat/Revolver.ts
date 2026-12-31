import { Vector3 } from 'three';
import { aimDirection, type AimRay } from '../physics/aim';
import type { Battlefield, Move } from './Battlefield';
import type { Weapon, WeaponButtons, WeaponStatus, WeaponTuning, Wielder } from './Weapon';

export interface RevolverTuning extends WeaponTuning {
  color: string;
  /** Where the bullet leaves the model, in metres from the grip. */
  muzzle: [number, number, number];
  /** Rounds in the cylinder. */
  rounds: number;
  damage: number;
  /** Speed in m/s at which it pushes back what it hits. */
  knockback: number;
  range: number;
  /** Shortest time between two shots, in seconds. */
  shotInterval: number;
  reloadTime: number;
  /** How far a shot throws your view up, and for how long. */
  recoil: { degrees: number; time: number };
  coin: {
    /** File names in assets/models, without ".glb". */
    model: string;
    pouch: string;
    /** How many fit in the pouch. */
    count: number;
    /** Seconds until the next one is back in the pouch. */
    refillTime: number;
    /** Shortest time between two throws, in seconds. */
    throwInterval: number;
    /** Speed in m/s: up, and towards where you look. Your own speed comes on top. */
    up: number;
    ahead: number;
    /** In m/s². */
    gravity: number;
    /** A bullet that passes a coin this close hits it, in metres. */
    size: number;
    /** From a coin the bullet reaches enemies this far away. */
    reach: number;
    knockback: number;
  };
}

/** A coin starts here, seen from the eyes: a little ahead and below. In metres. */
const HAND = { ahead: 0.45, below: 0.28 };
/** The share of your own speed up or down that a coin takes along. */
const LIFT_SHARE = 0.5;
/** What is left of its speed when it bounces off a wall. */
const WALL_BOUNCE = 0.35;
/** So far it stays away from walls, in metres. */
const COIN_GAP = 0.06;
/** A coin that falls into a pit is gone after this many seconds. */
const LONGEST_FLIGHT = 4;
/** Without an enemy near, the bullet leaves the coin upwards. */
const STRAY_LIFT = 0.9;

/** A coin in the air. */
export class Coin {
  readonly position: Vector3;
  readonly previousPosition: Vector3;
  age = 0;

  constructor(
    origin: Vector3,
    readonly velocity: Vector3,
  ) {
    this.position = origin.clone();
    this.previousPosition = origin.clone();
  }

  drawPosition(blend: number): Vector3 {
    return this.previousPosition.clone().lerp(this.position, blend);
  }
}

/**
 * Six shots, one for each click. The second button throws a coin. A bullet that hits a coin goes on to the nearest
 * enemy that the coin can see, with more damage. With several coins in the air it goes to all of them first.
 */
export class Revolver implements Weapon {
  /** Rounds that you can still shoot. */
  loaded: number;
  /** From 0 to 1 while you reload, or null. */
  reload: number | null = null;
  /** Seconds since the latest shot, and since the latest throw. */
  shotAge = Infinity;
  throwAge = Infinity;
  /** Counts all shots, to turn the cylinder. */
  shots = 0;
  /** The coins in the pouch, and those in the air. */
  pouch: number;
  coins: Coin[] = [];
  /** Seconds that the next coin has been on its way to the pouch. */
  private refilled = 0;
  /** Something stopped the reload, so it does not begin again by itself. */
  private reloadStopped = false;
  private triesToThrow = false;
  private attackWasHeld = false;
  private secondaryWasHeld = false;

  constructor(
    readonly tuning: RevolverTuning,
    private readonly battlefield: Battlefield,
  ) {
    this.loaded = tuning.rounds;
    this.pouch = tuning.coin.count;
  }

  get status(): WeaponStatus {
    const { rounds, color, coin } = this.tuning;
    const filling = (this.reload ?? 0) * (rounds - this.loaded);
    const isEmpty = this.loaded === 0 && this.reloadStopped;
    return {
      level: (this.loaded + filling) / rounds,
      spending: 0,
      color,
      cells: rounds,
      amount: `${this.loaded} / ${rounds}`,
      block: null,
      coins: { count: this.pouch, most: Math.max(coin.count, this.pouch), next: this.pouch < coin.count ? this.refilled / coin.refillTime : 0 },
      hint: this.triesToThrow ? 'no-coins' : this.reload !== null ? 'reloading' : isEmpty ? 'empty' : 'none',
    };
  }

  update(dt: number, buttons: Readonly<WeaponButtons>, wielder: Wielder): void {
    const { rounds, shotInterval, reloadTime, coin } = this.tuning;
    const fires = buttons.attack && !this.attackWasHeld;
    const throws = buttons.secondary && !this.secondaryWasHeld;
    this.attackWasHeld = buttons.attack;
    this.secondaryWasHeld = buttons.secondary;

    const rested = this.shotAge >= shotInterval;
    const wantsToReload = buttons.reload && this.loaded < rounds;
    const isEmpty = this.loaded === 0 && (!this.reloadStopped || fires);
    if (this.reload === null && rested && (wantsToReload || isEmpty)) this.startReload();

    this.triesToThrow = buttons.secondary && this.pouch === 0 && (throws || this.triesToThrow);
    if (throws && this.pouch > 0 && this.throwAge >= coin.throwInterval) this.throwCoin(wielder);
    // Rounds that are left can still be shot while you reload.
    if (fires && rested && this.loaded > 0) this.shoot(wielder);
    if (this.reload !== null) this.goOnReloading(this.reload + this.battlefield.quicken(dt) / reloadTime);
  }

  /** Moves the coins and fills the pouch. Call this in every step, also while another weapon is in hand. */
  fly(dt: number): void {
    this.shotAge += this.battlefield.quicken(dt);
    this.throwAge += dt;
    const { count, refillTime } = this.tuning.coin;
    this.refilled = this.pouch < count ? this.refilled + dt : 0;
    if (this.refilled >= refillTime) {
      this.refilled = 0;
      this.pouch++;
    }
    this.coins = this.coins.filter((coin) => this.fall(coin, dt));
  }

  /** Also true for a coin that would send the bullet to somebody. */
  canHit(wielder: Wielder): boolean {
    const direction = this.direction(wielder);
    const coin = this.coinInLine(wielder, direction);
    if (coin) return this.findEnemy(this.route(coin).at(-1)!) !== null;
    return this.battlefield.seesEnemy(wielder.eyes, direction, this.tuning.range);
  }

  /** A reload that was started goes on once the revolver is back in use. */
  interrupt(): void {
    this.triesToThrow = false;
  }

  /** What is loaded already stays loaded. */
  stopReload(): void {
    if (this.reload !== null) this.reloadStopped = true;
    this.reload = null;
  }

  reset(): void {
    this.interrupt();
    this.loaded = this.tuning.rounds;
    this.reload = null;
    this.reloadStopped = false;
    this.pouch = this.tuning.coin.count;
    this.refilled = 0;
    this.coins = [];
    this.shotAge = Infinity;
    this.throwAge = Infinity;
  }

  private startReload(): void {
    this.reload = 0;
    this.reloadStopped = false;
    this.battlefield.events.emit({ type: 'revolverOpens' });
  }

  private goOnReloading(progress: number): void {
    this.reload = progress;
    if (progress < 1) return;
    this.reload = null;
    this.loaded = this.tuning.rounds;
    this.battlefield.events.emit({ type: 'revolverCloses' });
  }

  private throwCoin({ eyes, aim, mover }: Wielder): void {
    const { up, ahead } = this.tuning.coin;
    const { battlefield } = this;
    const { physics } = battlefield;
    this.throwAge = 0;
    this.pouch--;
    const hand = aim.direction.clone().multiplyScalar(HAND.ahead);
    hand.y -= HAND.below;
    // Close to a wall it starts on your side of it.
    const length = hand.length();
    const way = hand.normalize();
    const wall = physics.raycast(eyes, way, length + COIN_GAP);
    const origin = eyes.clone().addScaledVector(way, wall ? Math.max(0, wall.distance - COIN_GAP) : length);
    const velocity = aim.direction.clone().multiplyScalar(ahead);
    velocity.add(mover.velocity.clone().setY(Math.max(0, mover.velocity.y) * LIFT_SHARE));
    velocity.y += up;
    this.coins.push(new Coin(origin, velocity));
    battlefield.events.emit({ type: 'coinThrown' });
  }

  /** Returns false once it is on the floor. */
  private fall(coin: Coin, dt: number): boolean {
    const { battlefield, tuning } = this;
    const { position, velocity } = coin;
    coin.age += dt;
    coin.previousPosition.copy(position);
    velocity.y -= tuning.coin.gravity * dt;
    const distance = velocity.length() * dt;
    if (distance === 0) return true;
    const way = velocity.clone().normalize();
    const wall = battlefield.physics.raycast(position, way, distance + COIN_GAP);
    if (!wall) {
      position.addScaledVector(way, distance);
      return coin.age < LONGEST_FLIGHT;
    }
    if (wall.normal.y > 0.5 || wall.normal.lengthSq() < 0.5) {
      battlefield.events.emit({ type: 'coinLands', point: wall.point });
      return false;
    }
    position.copy(wall.point).addScaledVector(wall.normal, COIN_GAP);
    velocity.reflect(wall.normal).multiplyScalar(WALL_BOUNCE);
    return true;
  }

  private shoot(wielder: Wielder): void {
    const { battlefield, tuning } = this;
    this.loaded--;
    this.shots++;
    this.reload = null;
    this.reloadStopped = false;
    this.shotAge = 0;
    const direction = this.direction(wielder);
    const coin = this.coinInLine(wielder, direction);
    if (coin) {
      this.bounce(wielder.eyes, this.route(coin));
      return;
    }
    const { point, victim, stopped } = battlefield.trace(wielder.eyes, direction, tuning.range);
    battlefield.events.emit({ type: 'bulletFlies', points: [wielder.eyes.clone(), point], coins: 0 });
    if (stopped) this.hit(point, direction, victim ?? undefined, 0);
  }

  /** The bullet goes from coin to coin, and then to an enemy. Each coin adds the damage of another shot. */
  private bounce(eyes: Vector3, route: Coin[]): void {
    const { battlefield, tuning } = this;
    const points = [eyes.clone(), ...route.map(({ position }) => position.clone())];
    route.forEach(({ position }, i) => battlefield.events.emit({ type: 'coinHit', point: position.clone(), count: i + 1 }));
    this.coins = this.coins.filter((coin) => !route.includes(coin));
    const last = route.at(-1)!;
    const from = last.position;
    const target = this.findEnemy(last);
    if (target) {
      const way = target.point.clone().sub(from).normalize();
      battlefield.events.emit({ type: 'bulletFlies', points: [...points, target.point.clone()], coins: route.length });
      this.hit(target.point, way, target.victim, route.length);
      return;
    }
    const away = from.clone().sub(points[points.length - 2]).normalize();
    away.y = Math.abs(away.y) + STRAY_LIFT;
    const { point, stopped } = battlefield.endOf(from, away.normalize(), tuning.coin.reach);
    battlefield.events.emit({ type: 'bulletFlies', points: [...points, point], coins: route.length });
    if (stopped) this.hit(point, away, undefined, route.length);
  }

  private hit(point: Vector3, direction: Vector3, victim: Parameters<Battlefield['strike']>[3], coins: number): void {
    const { damage, knockback, color, coin } = this.tuning;
    const move: Move = coins > 0 ? 'ricochet' : 'revolver';
    const strike = { damage: damage * (1 + coins), knockback: coins > 0 ? coin.knockback : knockback, color, kind: 'bullet', move } as const;
    this.battlefield.strike(strike, point, direction, victim);
  }

  private findEnemy({ position }: Coin): ReturnType<Battlefield['findNearest']> {
    return this.battlefield.findNearest(position, this.tuning.coin.reach);
  }

  /** This coin, and then always the nearest one that is left and in view. */
  private route(first: Coin): Coin[] {
    const route = [first];
    const left = new Set(this.coins);
    left.delete(first);
    for (;;) {
      const from = route.at(-1)!.position;
      const next = [...left].filter(({ position }) => this.isFree(from, position)).sort((a, b) => a.position.distanceTo(from) - b.position.distanceTo(from))[0];
      if (!next) return route;
      left.delete(next);
      route.push(next);
    }
  }

  private isFree(from: Vector3, to: Vector3): boolean {
    const distance = from.distanceTo(to);
    return !this.battlefield.endOf(from, to.clone().sub(from).normalize(), distance).stopped;
  }

  /**
   * The nearest coin that the bullet passes, before it hits somebody. In third person a coin under the crosshair is
   * not exactly on the way of the bullet, so either of the two lines counts.
   */
  private coinInLine({ eyes, aim }: Wielder, direction: Vector3): Coin | null {
    if (this.coins.length === 0) return null;
    const { battlefield, tuning } = this;
    const { point, victim } = battlefield.trace(eyes, direction, tuning.range);
    const before = victim ? point.distanceTo(eyes) : tuning.range;
    const bullet = { origin: eyes, direction };
    const near = this.coins
      .map((coin) => ({ coin, distance: coin.position.distanceTo(eyes) }))
      .filter(({ coin: { position }, distance }) => {
        const passes = passesBy(bullet, position, tuning.coin.size) || passesBy(aim, position, tuning.coin.size);
        return passes && distance < before && this.isFree(eyes, position);
      });
    return near.sort((a, b) => a.distance - b.distance)[0]?.coin ?? null;
  }

  private direction({ eyes, aim, body }: Wielder): Vector3 {
    const direction = aimDirection(this.battlefield.physics, aim, eyes, this.tuning.range, body);
    // There is no way to somebody who stands right in you.
    return direction.lengthSq() > 0.5 ? direction : aim.direction.clone();
  }
}

/** Whether a line that goes on forever passes a point this close. */
function passesBy({ origin, direction }: AimRay, point: Vector3, size: number): boolean {
  const way = point.clone().sub(origin);
  const along = way.dot(direction);
  return along > 0 && way.addScaledVector(direction, -along).length() <= size;
}
