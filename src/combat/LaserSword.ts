import { aimDirection } from '../physics/aim';
import type { Battlefield } from './Battlefield';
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
  /** Main attack: hits what is in front of you. */
  swing: SwordAttack;
  /** Second attack: slower and stronger, and hits all around you. */
  spin: SwordAttack;
}

export type SwordMove = 'swing' | 'spin';

/** Quick swings, and a spin for when you are surrounded. */
export class LaserSword implements Weapon {
  move: SwordMove = 'swing';
  /** How far the current move is, from 0 to 1, or null when not attacking. */
  progress: number | null = null;
  /** Number of moves so far. Swings alternate between left and right. */
  moveCount = 0;

  constructor(
    readonly tuning: SwordTuning,
    private readonly battlefield: Battlefield,
  ) {}

  get status(): WeaponStatus {
    return { level: this.progress ?? 1, spending: 0, color: this.tuning.color, hint: 'none' };
  }

  update(dt: number, buttons: Readonly<WeaponButtons>, wielder: Wielder): void {
    if (this.progress === null) {
      if (buttons.secondary) this.begin('spin');
      else if (buttons.attack) this.begin('swing');
      else return;
    }
    const { time, hitMoment } = this.tuning[this.move];
    const before = this.progress ?? 0;
    const after = before + dt / time;
    if (before < hitMoment && after >= hitMoment) this.hit(wielder);
    this.progress = after >= 1 ? null : after;
  }

  interrupt(): void {
    this.progress = null;
  }

  reset(): void {
    this.progress = null;
  }

  private begin(move: SwordMove): void {
    this.move = move;
    this.progress = 0;
    this.moveCount += 1;
    this.battlefield.events.emit({ type: move });
  }

  private hit({ eyes, aim, body }: Wielder): void {
    const { reach, arcDegrees, damage, knockback } = this.tuning[this.move];
    const direction = aimDirection(this.battlefield.physics, aim, eyes, reach, body);
    const strike = { damage, color: this.tuning.color, knockback };
    this.battlefield.hitArc(eyes, direction, reach, arcDegrees, strike);
  }
}
