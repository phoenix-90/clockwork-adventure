import { Color, MathUtils, type Vector3 } from 'three';
import { aimDirection } from '../physics/aim';
import type { Battlefield } from './Battlefield';
import type { LaserBolts } from './LaserBolts';
import type { Weapon, WeaponButtons, WeaponStatus, WeaponTuning, Wielder } from './Weapon';

/** Two values: for a quick shot, and for a shot at full power. */
export type PowerRange = [quick: number, full: number];

export interface RifleTuning extends WeaponTuning {
  /** Where the bolt leaves the model, in metres from the grip. */
  muzzle: [number, number, number];
  /** Seconds to reload from empty to full. */
  reloadTime: number;
  /** Shortest time between two shots, in seconds. */
  shotInterval: number;
  /** Share of a full charge that a quick shot uses. */
  quickShotCharge: number;
  /** Holding the trigger longer than this powers up the shot. */
  powerDelay: number;
  /** Seconds of holding until full power. */
  fullPowerTime: number;
  /** Colours from a quick shot to full power. */
  powerColors: string[];
  damage: PowerRange;
  knockback: PowerRange;
  boltSpeed: number;
  range: number;
  /** The kick of a shot at full power: how far it throws your view up, and for how long. */
  recoil: { degrees: number; time: number };
  scopeZoom: number;
  /** Seconds to raise the scope to the eye. */
  scopeTime: number;
  /** Effects when a shot hits a target. */
  impact: {
    /** Seconds the game stands still. */
    freezeTime: PowerRange;
    /** Seconds that the black and white impact frames last, and the star at each victim. */
    frameTime: PowerRange;
    shake: PowerRange;
    sparks: PowerRange;
  };
}

/** Rounding may leave a shot at full power just below 1. */
const FULL_STRENGTH = 0.9999;

/** A shot stronger than this is a heavy one: it sounds different, and counts as another attack. */
export const POWER_SHOT_STRENGTH = 0.35;

/** The charge is divided into this many batteries. Each holds enough for one quick shot. */
export const BATTERIES = 4;

export const isFullPower = (strength: number) => strength >= FULL_STRENGTH;

/** Picks the value for a shot strength between 0 (quick shot) and 1 (full power). */
export function atStrength([quick, full]: PowerRange, strength: number): number {
  return MathUtils.lerp(quick, full, strength);
}

/**
 * Shoots when the trigger is released. Holding the trigger powers up the shot, which
 * uses more of the charge, and never more than what is left. A shot at full power goes
 * through everyone in its way. R reloads.
 */
export class SteamRifle implements Weapon {
  /** From 0 (empty) to 1 (full). */
  charge = 1;
  reloading = false;
  /** From 0 (at the hip) to 1 (looking through the scope). */
  scoped = 0;
  /** Strength of the last shot, and the seconds since then. */
  lastShot = { strength: 0, age: Infinity };

  /** Seconds the trigger has been held, or null if it is not. */
  private heldFor: number | null = null;
  private released = false;
  private attackWasHeld = false;

  constructor(
    readonly tuning: RifleTuning,
    private readonly battlefield: Battlefield,
    private readonly bolts: LaserBolts,
  ) {}

  /** Share of a full charge that the coming shot will use, or null when not aiming one. */
  get power(): number | null {
    if (this.heldFor === null) return null;
    const { quickShotCharge, powerDelay, fullPowerTime } = this.tuning;
    const build = MathUtils.inverseLerp(powerDelay, fullPowerTime, this.heldFor);
    const wanted = MathUtils.lerp(quickShotCharge, 1, MathUtils.clamp(build, 0, 1));
    return Math.min(wanted, this.charge);
  }

  /** From 0 (quick shot) to 1 (full power). */
  get strength(): number {
    return this.strengthOf(this.power ?? 0);
  }

  get poweringUp(): boolean {
    return this.heldFor !== null && this.heldFor > this.tuning.powerDelay;
  }

  /** The colour for the current power. */
  get color(): string {
    return this.colorOf(this.strength);
  }

  get status(): WeaponStatus {
    const empty = this.charge <= 0;
    return {
      level: this.charge,
      spending: this.power ?? 0,
      color: this.color,
      cells: BATTERIES,
      block: null,
      hint: this.reloading ? 'reloading' : empty ? 'empty' : 'none',
    };
  }

  update(dt: number, buttons: Readonly<WeaponButtons>, wielder: Wielder): void {
    const quick = this.battlefield.quicken(dt);
    this.lastShot.age += quick;
    const scopeStep = dt / this.tuning.scopeTime;
    const scopeChange = buttons.secondary ? scopeStep : -scopeStep;
    this.scoped = MathUtils.clamp(this.scoped + scopeChange, 0, 1);

    if (buttons.reload && this.charge < 1) this.startReload();
    if (buttons.attack && !this.attackWasHeld) this.pullTrigger();
    this.attackWasHeld = buttons.attack;

    if (this.reloading) this.reload(quick);
    if (this.heldFor !== null) this.holdTrigger(this.heldFor, quick, buttons.attack, wielder);
  }

  canHit(wielder: Wielder): boolean {
    return this.battlefield.seesEnemy(wielder.eyes, this.direction(wielder), this.tuning.range);
  }

  /** A reload that was started goes on once the rifle is back in use. */
  interrupt(): void {
    this.heldFor = null;
    this.scoped = 0;
  }

  /** What is loaded already stays loaded. */
  stopReload(): void {
    this.reloading = false;
  }

  reset(): void {
    this.interrupt();
    this.stopReload();
    this.charge = 1;
  }

  private startReload(): void {
    this.heldFor = null;
    this.reloading = true;
  }

  private reload(dt: number): void {
    this.charge = Math.min(1, this.charge + dt / this.tuning.reloadTime);
    if (this.charge < 1) return;
    this.reloading = false;
    this.battlefield.events.emit({ type: 'reloaded' });
  }

  private pullTrigger(): void {
    // You can stop a reload early to shoot, once there is enough for a quick shot.
    if (this.reloading && this.charge < this.tuning.quickShotCharge) return;
    if (this.charge <= 0) {
      this.battlefield.events.emit({ type: 'empty' });
      return;
    }
    this.reloading = false;
    this.heldFor = 0;
    this.released = false;
  }

  private holdTrigger(heldFor: number, dt: number, held: boolean, wielder: Wielder): void {
    if (!held) this.released = true;
    if (!this.released) this.heldFor = heldFor + dt;
    else if (this.lastShot.age >= this.tuning.shotInterval) this.shoot(wielder);
  }

  private direction({ eyes, aim, body }: Wielder): Vector3 {
    return aimDirection(this.battlefield.physics, aim, eyes, this.tuning.range, body);
  }

  private shoot(wielder: Wielder): void {
    const { tuning } = this;
    const used = this.power ?? 0;
    const strength = this.strengthOf(used);
    // What is left can be less than a quick shot needs. Then the shot is weaker.
    const weaker = Math.min(1, used / tuning.quickShotCharge);
    this.bolts.shoot({
      origin: wielder.eyes,
      direction: this.direction(wielder),
      speed: tuning.boltSpeed,
      range: tuning.range,
      strike: {
        damage: Math.round(atStrength(tuning.damage, strength) * weaker),
        color: this.colorOf(strength),
        knockback: atStrength(tuning.knockback, strength),
        shotStrength: strength,
        piercing: isFullPower(strength),
        move: strength > POWER_SHOT_STRENGTH ? 'powerShot' : 'quickShot',
      },
      hits: 'enemies',
    });
    this.charge = Math.max(0, this.charge - used);
    // Rounding must not leave an amount that looks empty but is not.
    if (this.charge < 0.001) this.charge = 0;
    this.heldFor = null;
    this.lastShot = { strength, age: 0 };
    this.battlefield.events.emit({ type: 'shot', strength });
  }

  private strengthOf(used: number): number {
    return MathUtils.clamp(MathUtils.inverseLerp(this.tuning.quickShotCharge, 1, used), 0, 1);
  }

  private colorOf(strength: number): string {
    const colors = this.tuning.powerColors;
    const place = strength * (colors.length - 1);
    const from = Math.min(Math.floor(place), colors.length - 1);
    const to = Math.min(from + 1, colors.length - 1);
    const mixed = new Color(colors[from]).lerp(new Color(colors[to]), place - from);
    return `#${mixed.getHexString()}`;
  }
}
