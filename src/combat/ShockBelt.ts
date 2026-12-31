import type { Vector3 } from 'three';
import type { Battlefield } from './Battlefield';

export interface ShockBeltTuning {
  /** Everyone this near to you is struck, in metres. */
  radius: number;
  damage: number;
  knockback: number;
  /** For how many seconds small and big enemies cannot move. */
  freezeSmall: number;
  freezeBig: number;
  /** Seconds until it can strike again. */
  wait: number;
  color: string;
}

/** The belt that strikes back when an enemy hurts you. If nobody is near enough, it stays charged. */
export class ShockBelt {
  private waitLeft = 0;
  private wasHurt = false;

  constructor(
    private readonly tuning: ShockBeltTuning,
    private readonly battlefield: Battlefield,
  ) {}

  get ready(): boolean {
    return this.waitLeft <= 0;
  }

  /** From 0 (just used) to 1 (ready). */
  get charge(): number {
    return 1 - Math.max(0, this.waitLeft) / this.tuning.wait;
  }

  /** An enemy hurt you. It strikes in the next step, because now that enemy is still in the middle of its attack. */
  feel(): void {
    this.wasHurt = true;
  }

  /** `center` is the middle of your body. */
  step(dt: number, worn: boolean, center: Vector3): void {
    const { battlefield, tuning } = this;
    const charging = !this.ready;
    this.waitLeft = Math.max(0, this.waitLeft - dt);
    if (charging && this.ready && worn) battlefield.events.emit({ type: 'beltReady' });
    const strikes = this.wasHurt && worn && this.ready;
    this.wasHurt = false;
    if (!strikes) return;
    const { radius, damage, color, knockback, freezeSmall, freezeBig } = tuning;
    const ends = battlefield.zapAround(center, radius, { damage, color, knockback, freeze: { small: freezeSmall, big: freezeBig } });
    if (ends.length === 0) return;
    this.waitLeft = tuning.wait;
    battlefield.events.emit({ type: 'beltZaps', point: center.clone(), ends });
  }

  reset(): void {
    this.waitLeft = 0;
    this.wasHurt = false;
  }
}
