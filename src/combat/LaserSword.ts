import { MathUtils, Vector3 } from 'three';
import { aimDirection } from '../physics/aim';
import type { Battlefield, Guard } from './Battlefield';
import type { Weapon, WeaponButtons, WeaponStatus, WeaponTuning, Wielder } from './Weapon';

export interface SwordAttack {
  damage: number;
  /** Speed in m/s at which it pushes back what it hits. */
  knockback: number;
  /** Seconds for the whole move. */
  time: number;
  /** When the blade hits, as a share of the move (0 to 1). */
  hitMoment: number;
  reach: number;
  arcDegrees: number;
}

export interface SwordTuning extends WeaponTuning {
  color: string;
  /** Hits what is in front of you. */
  swing: SwordAttack;
  /** Stops attacks from within this arc in front of you. 360 is all around. */
  block: { arcDegrees: number };
}

/** How far in front of your eyes the blade catches attacks. */
const GUARD_DISTANCE = 1.6;

/** Quick swings, and a block: a shield of light in front of you lets no attack through. */
export class LaserSword implements Weapon, Guard {
  /** How far the current swing is, from 0 to 1, or null when not swinging. */
  progress: number | null = null;
  /** Number of swings so far. They alternate between left and right. */
  swingCount = 0;
  /** Seconds since the latest swing began. */
  swingAge = Infinity;
  /** Seconds since you started to block, or null when not blocking. */
  blockAge: number | null = null;
  /** Seconds since the block stopped an attack. */
  catchAge = Infinity;
  private readonly eyes = new Vector3();
  private readonly facing = new Vector3();

  constructor(
    readonly tuning: SwordTuning,
    private readonly battlefield: Battlefield,
  ) {}

  get blocking(): boolean {
    return this.blockAge !== null;
  }

  get status(): WeaponStatus {
    return { level: this.progress ?? 1, spending: 0, color: this.tuning.color, cells: 0, hint: 'none' };
  }

  update(dt: number, buttons: Readonly<WeaponButtons>, wielder: Wielder): void {
    this.swingAge += dt;
    this.catchAge += dt;
    // A swing that has begun is finished first. Else a block would be a way to swing faster.
    if (this.progress === null && buttons.secondary) {
      this.blockAge = (this.blockAge ?? 0) + dt;
      this.eyes.copy(wielder.eyes);
      this.facing.copy(wielder.aim.direction).setY(0);
      return;
    }
    this.blockAge = null;
    if (this.progress === null) {
      if (!buttons.attack) return;
      this.begin();
    }
    const { time, hitMoment } = this.tuning.swing;
    const before = this.progress ?? 0;
    const after = before + dt / time;
    if (before < hitMoment && after >= hitMoment) this.hit(wielder);
    this.progress = after >= 1 ? null : after;
  }

  canHit(wielder: Wielder): boolean {
    const { reach, arcDegrees } = this.tuning.swing;
    const found = this.battlefield.findInArc(wielder.eyes, this.direction(wielder), reach, arcDegrees);
    return found.length > 0;
  }

  /** Only the level direction counts, so you also block what comes from above. */
  catches(from: Vector3): Vector3 | null {
    if (!this.blocking) return null;
    const toAttacker = from.clone().sub(this.eyes);
    const angle = toAttacker.clone().setY(0).angleTo(this.facing);
    if (angle > MathUtils.degToRad(this.tuning.block.arcDegrees) / 2) return null;
    this.catchAge = 0;
    return toAttacker.setLength(GUARD_DISTANCE).add(this.eyes);
  }

  interrupt(): void {
    this.progress = null;
    this.swingAge = Infinity;
    this.blockAge = null;
  }

  reset(): void {
    this.interrupt();
  }

  private begin(): void {
    this.progress = 0;
    this.swingAge = 0;
    this.swingCount += 1;
    this.battlefield.events.emit({ type: 'swing' });
  }

  private hit(wielder: Wielder): void {
    const { reach, arcDegrees, damage, knockback } = this.tuning.swing;
    const strike = { damage, color: this.tuning.color, knockback };
    this.battlefield.hitArc(wielder.eyes, this.direction(wielder), reach, arcDegrees, strike);
  }

  private direction({ eyes, aim, body }: Wielder): Vector3 {
    return aimDirection(this.battlefield.physics, aim, eyes, this.tuning.swing.reach, body);
  }
}
