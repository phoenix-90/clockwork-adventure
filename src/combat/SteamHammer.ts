import { Vector3 } from 'three';
import { aimDirection } from '../physics/aim';
import type { Battlefield } from './Battlefield';
import type { SwordAttack } from './LaserSword';
import { atStrength, type PowerRange } from './SteamRifle';
import type { Weapon, WeaponButtons, WeaponStatus, WeaponTuning, Wielder } from './Weapon';

export interface HammerTuning extends WeaponTuning {
  color: string;
  /** Hits everyone in front of you. */
  swing: SwordAttack;
  /** The second attack throws you ahead. Pairs are for no steam, and for as much as possible. */
  rocket: {
    /** Seconds of holding until there is as much steam as possible. */
    buildTime: number;
    /** Your speed ahead and up, in m/s. */
    forward: PowerRange;
    up: PowerRange;
    /** For enemies where you land. Less towards the edge. */
    damage: PowerRange;
    radius: PowerRange;
    /** Speed in m/s at which it pushes them away. */
    push: PowerRange;
    cooldown: number;
  };
}

/** You have to leave the floor before you can land on it. */
const LIFT_OFF_SECONDS = 0.1;
/** Without a landing after this time, for example on the rope, nothing happens any more. */
const LONGEST_LEAP = 4;

/** Slow and heavy. Steam in its head turns it into a rocket that takes you along. */
export class SteamHammer implements Weapon {
  /** How far the current swing is, from 0 to 1, or null when not swinging. */
  progress: number | null = null;
  /** Seconds since the latest swing began. */
  swingAge = Infinity;
  /** From 0 to 1 while steam builds up, or null. */
  steam: number | null = null;
  /** The rocket is on its way: how strong it is, and seconds since it started. */
  leap: { strength: number; age: number } | null = null;
  /** Seconds since the rocket landed. */
  landAge = Infinity;
  /** Seconds until the next rocket. */
  private wait = 0;
  private triesToLaunch = false;

  constructor(
    readonly tuning: HammerTuning,
    private readonly battlefield: Battlefield,
  ) {}

  get status(): WeaponStatus {
    return {
      level: 1,
      spending: this.steam ?? 0,
      color: this.tuning.color,
      cells: 0,
      block: null,
      special: { kind: 'rocket', wait: this.wait, ready: 1 - this.wait / this.tuning.rocket.cooldown },
      hint: this.triesToLaunch ? 'cannot-launch' : 'none',
    };
  }

  /** Call this in every step, also while the hammer is put away. */
  coolDown(dt: number): void {
    this.wait = Math.max(0, this.wait - dt);
  }

  update(dt: number, buttons: Readonly<WeaponButtons>, wielder: Wielder): void {
    const quick = this.battlefield.quicken(dt);
    this.swingAge += quick;
    this.landAge += dt;
    this.triesToLaunch = buttons.secondary && this.wait > 0 && !this.leap;
    if (this.leap) {
      this.fly(this.leap, dt, wielder);
      return;
    }
    if (this.progress === null && this.steam === null) {
      if (buttons.secondary && this.wait === 0) this.steam = 0;
      else if (buttons.attack) this.begin();
    }
    if (this.steam !== null) this.build(this.steam, dt, buttons.secondary, wielder);
    if (this.progress !== null) this.swing(this.progress, quick, wielder);
  }

  canHit(wielder: Wielder): boolean {
    const { reach, arcDegrees } = this.tuning.swing;
    return this.battlefield.findInArc(wielder.eyes, this.direction(wielder), reach, arcDegrees).length > 0;
  }

  interrupt(): void {
    this.progress = null;
    this.swingAge = Infinity;
    this.steam = null;
    this.triesToLaunch = false;
    this.endLeap();
  }

  /** You were put somewhere else, so there is no landing. */
  endLeap(): void {
    this.leap = null;
  }

  reset(): void {
    this.interrupt();
    this.wait = 0;
    this.landAge = Infinity;
  }

  private begin(): void {
    this.progress = 0;
    this.swingAge = 0;
    this.battlefield.events.emit({ type: 'hammerSwings' });
  }

  private swing(before: number, dt: number, wielder: Wielder): void {
    const { time, hitMoment, reach, arcDegrees, damage, knockback } = this.tuning.swing;
    const after = before + dt / time;
    if (before < hitMoment && after >= hitMoment) {
      const strike = { damage, color: this.tuning.color, knockback, kind: 'hammer', move: 'smash' } as const;
      this.battlefield.hitArc(wielder.eyes, this.direction(wielder), reach, arcDegrees, strike);
    }
    this.progress = after >= 1 ? null : after;
  }

  /** Lets go of the steam together with the button. */
  private build(before: number, dt: number, held: boolean, { aim, mover }: Wielder): void {
    if (held) {
      this.steam = Math.min(1, before + dt / this.tuning.rocket.buildTime);
      return;
    }
    const { rocket } = this.tuning;
    const ahead = aim.direction.clone().setY(0).normalize();
    // Whoever is faster already stays that fast.
    const speed = Math.max(atStrength(rocket.forward, before), mover.velocity.dot(ahead));
    mover.launch(ahead.multiplyScalar(speed).setY(atStrength(rocket.up, before)));
    this.steam = null;
    this.wait = rocket.cooldown;
    this.leap = { strength: before, age: 0 };
    this.battlefield.events.emit({ type: 'rocketStarts' });
  }

  private fly(leap: { strength: number; age: number }, dt: number, { body, mover }: Wielder): void {
    leap.age += dt;
    if (leap.age >= LONGEST_LEAP) this.endLeap();
    if (leap.age < LIFT_OFF_SECONDS || !mover.grounded) return;
    const { damage, radius, push } = this.tuning.rocket;
    const { strength } = leap;
    this.endLeap();
    this.landAge = 0;
    this.battlefield.slam(
      body.position,
      { damage: atStrength(damage, strength), radius: atStrength(radius, strength), push: atStrength(push, strength) },
      'rocketLands',
    );
  }

  private direction({ eyes, aim, body }: Wielder): Vector3 {
    return aimDirection(this.battlefield.physics, aim, eyes, this.tuning.swing.reach, body);
  }
}
