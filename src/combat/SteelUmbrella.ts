import { MathUtils, Vector3 } from 'three';
import { aimDirection } from '../physics/aim';
import type { Battlefield, Strike } from './Battlefield';
import type { SwordAttack } from './LaserSword';
import type { Weapon, WeaponButtons, WeaponStatus, WeaponTuning, Wielder } from './Weapon';

export interface UmbrellaTuning extends WeaponTuning {
  color: string;
  /** Where the blast leaves the model, in metres from the grip. */
  muzzle: [number, number, number];
  stab: SwordAttack;
  shield: {
    /** Stops shots from within this arc in front of you. */
    arcDegrees: number;
    /** The most damage that it stores. */
    most: number;
  };
  /** What it stored comes back this many times as strong. */
  blast: { times: number; knockback: number; reach: number; arcDegrees: number };
}

/** How far in front of your eyes it catches shots. */
const CATCH_DISTANCE = 1.1;

/** Quick stabs, and a shield against shots. It keeps what they would have done, and gives it back when you close it. */
export class SteelUmbrella implements Weapon {
  /** How far the current stab is, from 0 to 1, or null when there is none. */
  progress: number | null = null;
  /** Seconds since the latest stab began. */
  swingAge = Infinity;
  /** Seconds since you opened it, or null while it is closed. */
  openAge: number | null = null;
  /** Seconds since it stopped a shot, and since it gave everything back. */
  catchAge = Infinity;
  blastAge = Infinity;
  /** The damage that it keeps. */
  stored = 0;
  private readonly eyes = new Vector3();
  private readonly facing = new Vector3();

  constructor(
    readonly tuning: UmbrellaTuning,
    private readonly battlefield: Battlefield,
  ) {}

  get open(): boolean {
    return this.openAge !== null;
  }

  get status(): WeaponStatus {
    const { color, shield } = this.tuning;
    return {
      level: this.stored / shield.most,
      spending: 0,
      color,
      cells: 4,
      amount: `${Math.round(this.stored)}`,
      block: { active: this.open, wait: 0, ready: 1 },
      hint: 'none',
    };
  }

  update(dt: number, buttons: Readonly<WeaponButtons>, wielder: Wielder): void {
    const quick = this.battlefield.quicken(dt);
    this.swingAge += quick;
    this.catchAge += dt;
    this.blastAge += dt;
    if (this.progress === null && buttons.secondary) {
      if (this.openAge === null) this.battlefield.events.emit({ type: 'umbrellaOpens' });
      this.openAge = (this.openAge ?? 0) + dt;
      this.eyes.copy(wielder.eyes);
      this.facing.copy(wielder.aim.direction).setY(0);
      return;
    }
    if (this.open) this.close(wielder);
    if (this.progress === null) {
      if (!buttons.attack) return;
      this.progress = 0;
      this.swingAge = 0;
      this.battlefield.events.emit({ type: 'umbrellaStabs' });
    }
    const { time, hitMoment, reach, arcDegrees, damage, knockback } = this.tuning.stab;
    const before = this.progress ?? 0;
    const after = before + quick / time;
    if (before < hitMoment && after >= hitMoment) {
      const strike: Strike = { damage, knockback, color: this.tuning.color, kind: 'stab', move: 'stab' };
      this.battlefield.hitArc(wielder.eyes, this.direction(wielder), reach, arcDegrees, strike);
    }
    this.progress = after >= 1 ? null : after;
  }

  canHit(wielder: Wielder): boolean {
    const { reach, arcDegrees } = this.tuning.stab;
    return this.battlefield.findInArc(wielder.eyes, this.direction(wielder), reach, arcDegrees).some(({ victim }) => !victim.disguised);
  }

  /** Only shots, and only from the front. Returns where it stopped one. */
  catches(from: Vector3, damage: number, isShot: boolean): Vector3 | null {
    if (!this.open || !isShot) return null;
    const toAttacker = from.clone().sub(this.eyes);
    const angle = toAttacker.clone().setY(0).angleTo(this.facing);
    const { arcDegrees, most } = this.tuning.shield;
    if (angle > MathUtils.degToRad(arcDegrees) / 2) return null;
    this.catchAge = 0;
    this.stored = Math.min(most, this.stored + damage);
    return toAttacker.setLength(CATCH_DISTANCE).add(this.eyes);
  }

  /** Put away, it closes without a blast, but keeps what it stored. */
  interrupt(): void {
    this.progress = null;
    this.swingAge = Infinity;
    this.openAge = null;
  }

  reset(): void {
    this.interrupt();
    this.stored = 0;
    this.catchAge = Infinity;
    this.blastAge = Infinity;
  }

  private close(wielder: Wielder): void {
    this.openAge = null;
    if (this.stored === 0) {
      this.battlefield.events.emit({ type: 'umbrellaCloses' });
      return;
    }
    const { times, knockback, reach, arcDegrees } = this.tuning.blast;
    const direction = this.direction(wielder);
    const strike: Strike = { damage: this.stored * times, knockback, color: this.tuning.color, kind: 'bomb', move: 'umbrellaBlast' };
    const strength = this.stored / this.tuning.shield.most;
    this.stored = 0;
    this.blastAge = 0;
    this.battlefield.hitArc(wielder.eyes, direction, reach, arcDegrees, strike);
    this.battlefield.events.emit({ type: 'umbrellaBlasts', direction, strength });
  }

  private direction({ eyes, aim, body }: Wielder): Vector3 {
    const direction = aimDirection(this.battlefield.physics, aim, eyes, this.tuning.stab.reach, body);
    return direction.lengthSq() > 0.5 ? direction : aim.direction.clone();
  }
}
