import { MathUtils, type Vector3 } from 'three';
import { aimDirection } from '../physics/aim';
import type { Battlefield, Freeze, Hittable, Strike } from './Battlefield';
import type { Weapon, WeaponButtons, WeaponStatus, WeaponTuning, Wielder } from './Weapon';

export interface GauntletTuning extends WeaponTuning {
  color: string;
  /** Where lightning leaves the hand, in metres from the wrist. The hand points down (-y). */
  muzzle: [number, number, number];
  zap: {
    damage: number;
    /** Speed in m/s at which it pushes back what it hits. */
    knockback: number;
    /** Seconds from one zap to the next. */
    time: number;
    range: number;
    /** Lightning finds its own way to enemies this far around the crosshair. */
    aimDegrees: number;
    /** The share of all energy that one zap uses. */
    energy: number;
  };
  /** From everyone it hits, a zap goes on to somebody else. */
  jumps: {
    count: number;
    range: number;
    /** What is left of the damage after each jump. */
    damageShare: number;
  };
  /** The second attack hits one enemy and holds it still. It needs no energy. */
  shock: {
    damage: number;
    /** Seconds that it holds small and big enemies. */
    freezeSmall: number;
    freezeBig: number;
    cooldown: number;
  };
  /** Energy comes back by itself. */
  recharge: {
    /** Seconds after the latest zap. */
    delay: number;
    /** Seconds from empty to full. */
    time: number;
  };
}

/** The energy is shown as this many batteries. */
const CELLS = 5;
/** Rounding must not cost the last zap. */
const ROUNDING = 1e-6;

/** Lightning that jumps from one enemy to the next, and a shock that holds one still. */
export class TeslaGauntlet implements Weapon {
  /** From 0 (empty) to 1 (full). */
  energy = 1;
  /** Seconds since the latest attack of any kind. */
  strikeAge = Infinity;
  /** True if that was a shock. */
  lastWasShock = false;
  /** Attack is held, and there is energy for it. */
  zapping = false;
  /** Seconds since the latest zap. */
  private zapAge = Infinity;
  /** Seconds until the next shock. */
  private shockWait = 0;
  private attackWasHeld = false;
  private secondaryWasHeld = false;
  /** Runs dry while you hold on: it has to fill up a little before it goes on by itself. */
  private drained = false;
  private triesToShock = false;

  constructor(
    readonly tuning: GauntletTuning,
    private readonly battlefield: Battlefield,
  ) {}

  get status(): WeaponStatus {
    const { color, shock } = this.tuning;
    return {
      level: this.energy,
      spending: 0,
      color,
      cells: CELLS,
      block: null,
      special: { kind: 'shock', wait: this.shockWait, ready: 1 - this.shockWait / shock.cooldown },
      hint: this.triesToShock ? 'cannot-shock' : this.drained ? 'drained' : 'none',
    };
  }

  /** Call this in every step, also while another weapon is in hand. */
  coolDown(dt: number): void {
    const { delay, time } = this.tuning.recharge;
    const quick = this.battlefield.quicken(dt);
    this.strikeAge += quick;
    this.zapAge += quick;
    this.shockWait = Math.max(0, this.shockWait - dt);
    if (this.zapAge >= delay) this.energy = Math.min(1, this.energy + quick / time);
    if (this.energy >= this.tuning.zap.energy * 2) this.drained = false;
  }

  update(_dt: number, buttons: Readonly<WeaponButtons>, wielder: Wielder): void {
    const pressed = buttons.attack && !this.attackWasHeld;
    const shocks = buttons.secondary && !this.secondaryWasHeld;
    this.attackWasHeld = buttons.attack;
    this.secondaryWasHeld = buttons.secondary;
    this.triesToShock = buttons.secondary && this.shockWait > 0 && (shocks || this.triesToShock);
    if (shocks && this.shockWait === 0) {
      this.shock(wielder);
      return;
    }
    const { time, energy } = this.tuning.zap;
    const enough = this.energy >= energy - ROUNDING && !this.drained;
    this.zapping = buttons.attack && enough;
    if (pressed && !enough) this.battlefield.events.emit({ type: 'empty' });
    if (this.zapping && this.zapAge >= time - ROUNDING) this.zap(wielder);
  }

  canHit(wielder: Wielder): boolean {
    return this.findTarget(wielder) !== null;
  }

  interrupt(): void {
    this.zapping = false;
    this.triesToShock = false;
  }

  reset(): void {
    this.interrupt();
    this.energy = 1;
    this.drained = false;
    this.shockWait = 0;
    this.strikeAge = Infinity;
    this.zapAge = Infinity;
  }

  private zap(wielder: Wielder): void {
    const { zap, jumps, color } = this.tuning;
    this.energy = Math.max(0, this.energy - zap.energy);
    if (this.energy < zap.energy - ROUNDING) this.drained = true;
    this.zapAge = 0;
    this.release(wielder, { damage: zap.damage, color, knockback: zap.knockback, move: 'zap' }, jumps.count, false);
  }

  private shock(wielder: Wielder): void {
    const { shock, zap, color } = this.tuning;
    this.shockWait = shock.cooldown;
    this.zapping = false;
    const freeze: Freeze = { small: shock.freezeSmall, big: shock.freezeBig };
    this.release(wielder, { damage: shock.damage, color, knockback: zap.knockback, freeze, move: 'shock' }, 0, true);
  }

  /** Lightning from the hand to the first victim, and on from there. */
  private release(wielder: Wielder, first: Strike, jumps: number, shock: boolean): void {
    const { battlefield, tuning } = this;
    this.strikeAge = 0;
    this.lastWasShock = shock;
    const points = [wielder.eyes.clone()];
    const target = this.findTarget(wielder);
    if (!target) {
      const direction = this.direction(wielder);
      const { point, stopped } = battlefield.endOf(wielder.eyes, direction, tuning.zap.range);
      points.push(point);
      battlefield.events.emit({ type: 'lightning', points, shock });
      if (stopped) battlefield.strike(first, point, direction);
      return;
    }
    const struck = new Set<Hittable>();
    let victim: Hittable | null = target.victim;
    let point = target.point;
    let strike = first;
    while (victim) {
      const from = points[points.length - 1];
      const direction = point.clone().sub(from).normalize();
      points.push(point);
      const middle: Vector3 = victim.hitBox.center.clone();
      struck.add(victim);
      battlefield.strike(strike, point, direction, victim, struck.size > 1);
      victim = struck.size > jumps ? null : battlefield.findNext(middle, tuning.jumps.range, struck);
      if (victim) point = victim.hitBox.center.clone();
      strike = { ...strike, damage: strike.damage * tuning.jumps.damageShare };
    }
    battlefield.events.emit({ type: 'lightning', points, shock });
  }

  /** Whoever is closest to the crosshair, and not behind anything. */
  private findTarget(wielder: Wielder): { victim: Hittable; point: Vector3 } | null {
    const { range, aimDegrees } = this.tuning.zap;
    const direction = this.direction(wielder);
    const angleTo = ({ point }: { point: Vector3 }) => point.clone().sub(wielder.eyes).angleTo(direction);
    const found = this.battlefield.findInArc(wielder.eyes, direction, range, aimDegrees);
    return found.sort((a, b) => angleTo(a) - angleTo(b) || distance(a) - distance(b))[0] ?? null;

    function distance({ point }: { point: Vector3 }): number {
      return point.distanceTo(wielder.eyes);
    }
  }

  private direction({ eyes, aim, body }: Wielder): Vector3 {
    return aimDirection(this.battlefield.physics, aim, eyes, this.tuning.zap.range, body);
  }
}

/** How bright the coil is: at rest, and right after a strike. */
export function coilLight({ energy, strikeAge }: Pick<TeslaGauntlet, 'energy' | 'strikeAge'>): number {
  return MathUtils.lerp(0.25, 1, energy) + 1.2 * Math.max(0, 1 - strikeAge / 0.18);
}
