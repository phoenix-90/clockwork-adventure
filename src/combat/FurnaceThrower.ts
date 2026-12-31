import { Vector3 } from 'three';
import { aimDirection } from '../physics/aim';
import type { Battlefield, Hittable, Strike } from './Battlefield';
import type { Weapon, WeaponButtons, WeaponStatus, WeaponTuning, Wielder } from './Weapon';

export interface ThrowerTuning extends WeaponTuning {
  color: string;
  /** Where the fire leaves the model, in metres from the grip. */
  muzzle: [number, number, number];
  flame: {
    /** Damage of each lick of fire, and seconds between two of them. */
    damage: number;
    interval: number;
    knockback: number;
    range: number;
    arcDegrees: number;
  };
  /** What the fire touched burns on for `time` seconds, and is hurt every `interval` seconds. */
  burn: { damage: number; interval: number; time: number };
  /** Seconds of fire in a full tank, until it fills up again, and how long that takes. */
  fuel: { lasts: number; delay: number; refillTime: number };
  /** The second attack pushes away everyone in front of you. */
  steam: { damage: number; knockback: number; reach: number; arcDegrees: number; cooldown: number };
}

/** Somebody who burns. */
interface Burning {
  victim: Hittable;
  left: number;
  /** Seconds until it hurts again. */
  next: number;
}

/** So full the tank has to be before an empty one gives fire again. */
const RELIGHT = 0.2;
/** Whoever stops the fire with a blade only makes a noise at each of so many licks. */
const LICKS_PER_CLANG = 4;

/** A stream of fire for as long as you hold it. What it touches burns on by itself. */
export class FurnaceThrower implements Weapon {
  /** From 0 (empty) to 1 (full). */
  fuel = 1;
  /** Where the fire ends while it comes out. */
  tip: Vector3 | null = null;
  /** Seconds since the latest blast of steam. */
  steamAge = Infinity;
  burning: Burning[] = [];
  private untilLick = 0;
  private licks = 0;
  private restedFor = Infinity;
  private wait = 0;
  private ranDry = false;
  private triesToFire = false;
  private triesToBlast = false;

  constructor(
    readonly tuning: ThrowerTuning,
    private readonly battlefield: Battlefield,
  ) {}

  get status(): WeaponStatus {
    const { color, steam } = this.tuning;
    return {
      level: this.fuel,
      spending: 0,
      color,
      cells: 4,
      block: null,
      special: { kind: 'steam', wait: this.wait, ready: 1 - this.wait / steam.cooldown },
      hint: this.triesToFire ? 'no-fuel' : this.triesToBlast ? 'cannot-blast' : 'none',
    };
  }

  /** Fills the tank, and lets the fire burn on. Call this in every step, also while it is put away. */
  smoulder(dt: number): void {
    this.steamAge += dt;
    this.wait = Math.max(0, this.wait - dt);
    const quick = this.battlefield.quicken(dt);
    this.restedFor += quick;
    const { delay, refillTime } = this.tuning.fuel;
    if (this.restedFor > delay) this.fuel = Math.min(1, this.fuel + quick / refillTime);
    if (this.fuel >= RELIGHT) this.ranDry = false;

    const { damage, interval } = this.tuning.burn;
    const strike: Strike = { damage, knockback: 0, color: this.tuning.color, kind: 'fire' };
    for (const each of this.burning) {
      each.left -= dt;
      each.next -= dt;
      if (each.next > 0 || !each.victim.alive) continue;
      each.next += interval;
      this.battlefield.strike(strike, each.victim.hitBox.center.clone(), new Vector3(0, 1, 0), each.victim, true);
    }
    // Half a step more, so that rounding does not cost the last time that it hurts.
    this.burning = this.burning.filter(({ victim, left }) => victim.alive && left > -dt / 2);
  }

  update(dt: number, buttons: Readonly<WeaponButtons>, wielder: Wielder): void {
    this.triesToBlast = buttons.secondary && this.wait > 0 && this.steamAge > 0.5;
    if (buttons.secondary && this.wait === 0) this.blast(wielder);
    const flames = buttons.attack && this.fuel > 0 && !this.ranDry;
    this.triesToFire = buttons.attack && !flames;
    if (!flames) {
      this.tip = null;
      this.untilLick = 0;
      return;
    }
    this.tip = this.battlefield.endOf(wielder.eyes, this.direction(wielder), this.tuning.flame.range).point;
    this.restedFor = 0;
    const quick = this.battlefield.quicken(dt);
    this.fuel = Math.max(0, this.fuel - quick / this.tuning.fuel.lasts);
    if (this.fuel === 0) this.ranDry = true;
    this.untilLick -= quick;
    if (this.untilLick > 0) return;
    this.untilLick += this.tuning.flame.interval;
    this.lick(wielder);
  }

  /** True while fire comes out. */
  get flaming(): boolean {
    return this.tip !== null;
  }

  canHit(wielder: Wielder): boolean {
    return this.reached(wielder).some(({ victim }) => !victim.disguised);
  }

  interrupt(): void {
    this.tip = null;
    this.untilLick = 0;
    this.triesToFire = false;
    this.triesToBlast = false;
  }

  reset(): void {
    this.interrupt();
    this.fuel = 1;
    this.ranDry = false;
    this.restedFor = Infinity;
    this.wait = 0;
    this.steamAge = Infinity;
    this.burning = [];
  }

  private lick(wielder: Wielder): void {
    const { flame, color } = this.tuning;
    const strike: Strike = { damage: flame.damage, knockback: flame.knockback, color, kind: 'fire', move: 'flame' };
    this.licks++;
    this.reached(wielder).forEach(({ victim, point }, i) => {
      const away = victim.hitBox.center.clone().sub(wielder.eyes).setY(0).normalize();
      // Whoever stops the fire with a blade does not burn.
      const stopped = victim.wardsOff?.(away.clone().multiplyScalar(flame.knockback)) ?? false;
      if (stopped && this.licks % LICKS_PER_CLANG !== 0) return;
      this.battlefield.strike(strike, point, away, victim, i > 0);
      if (!stopped) this.setOnFire(victim);
    });
  }

  private setOnFire(victim: Hittable): void {
    if (!victim.alive || !victim.isMachine) return;
    const { time, interval } = this.tuning.burn;
    const known = this.burning.find((each) => each.victim === victim || (victim.partOf !== undefined && each.victim.partOf === victim.partOf));
    if (known) known.left = time;
    else this.burning.push({ victim, left: time, next: interval });
  }

  private blast(wielder: Wielder): void {
    const { steam } = this.tuning;
    this.wait = steam.cooldown;
    this.steamAge = 0;
    const direction = this.direction(wielder);
    const strike: Strike = { damage: steam.damage, knockback: steam.knockback, color: '#f2ece0', kind: 'steam', move: 'steam' };
    this.battlefield.hitArc(wielder.eyes, direction, steam.reach, steam.arcDegrees, strike);
    this.battlefield.events.emit({ type: 'steamBlasts', direction });
  }

  private reached(wielder: Wielder) {
    const { range, arcDegrees } = this.tuning.flame;
    return this.battlefield.findInArc(wielder.eyes, this.direction(wielder), range, arcDegrees);
  }

  private direction({ eyes, aim, body }: Wielder): Vector3 {
    const direction = aimDirection(this.battlefield.physics, aim, eyes, this.tuning.flame.range, body);
    return direction.lengthSq() > 0.5 ? direction : aim.direction.clone();
  }
}
