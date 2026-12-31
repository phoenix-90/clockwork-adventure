import { Vector3 } from 'three';
import type { Battlefield } from './Battlefield';
import type { LaserBolts } from './LaserBolts';

export interface MirrorTuning {
  /** Seconds until it can send the next shot back. */
  wait: number;
  /** The shot comes back this many times as strong, because enemies can take more than you. */
  times: number;
  knockback: number;
  /** In m/s, and in metres. */
  speed: number;
  range: number;
  /** It finds the shooter within this angle around the way it came from. */
  arcDegrees: number;
  color: string;
}

/** The sparks fly this far ahead of you in metres, so that they do not fill your view. */
const SPARKS_AHEAD = 1.2;

/** The mirror plates: a shot that hits you flies back to whoever shot it. */
export class MirrorPlates {
  private waitLeft = 0;

  constructor(
    private readonly tuning: MirrorTuning,
    private readonly battlefield: Battlefield,
    private readonly bolts: LaserBolts,
  ) {}

  get ready(): boolean {
    return this.waitLeft <= 0;
  }

  /** From 0 (just used) to 1. */
  get charge(): number {
    return 1 - this.waitLeft / this.tuning.wait;
  }

  /** Returns true if it stopped a shot of this damage, which hit you at `point` and came `from` there. */
  reflect(damage: number, point: Vector3, from: Vector3): boolean {
    if (!this.ready) return false;
    const { wait, times, knockback, speed, range, arcDegrees, color } = this.tuning;
    const back = from.clone().sub(point).normalize();
    const angle = (place: Vector3) => place.clone().sub(point).angleTo(back);
    const [shooter] = this.battlefield
      .findInArc(point, back, range, arcDegrees)
      .filter(({ victim }) => !victim.disguised)
      .sort((a, b) => angle(a.victim.hitBox.center) - angle(b.victim.hitBox.center));
    const direction = shooter ? shooter.victim.hitBox.center.clone().sub(point).normalize() : back;
    this.waitLeft = wait;
    this.bolts.shoot({ origin: point.clone(), direction, speed, range, hits: 'enemies', strike: { damage: damage * times, knockback, color, move: 'mirror' } });
    this.battlefield.events.emit({ type: 'mirrorsFlash', point: point.clone().addScaledVector(back, SPARKS_AHEAD) });
    return true;
  }

  step(dt: number, worn: boolean): void {
    const waited = !this.ready;
    this.waitLeft = Math.max(0, this.waitLeft - dt);
    if (waited && this.ready && worn) this.battlefield.events.emit({ type: 'mirrorsReady' });
  }

  reset(): void {
    this.waitLeft = 0;
  }
}
