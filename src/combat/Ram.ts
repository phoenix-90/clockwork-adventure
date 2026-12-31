import { Vector3 } from 'three';
import type { Battlefield, Hittable, Strike } from './Battlefield';

export interface RamTuning {
  /** You have to be this fast, in m/s. A dash always is. */
  speed: number;
  /** From the middle of your body, in metres. */
  reach: number;
  damage: number;
  knockback: number;
  /** Seconds until the same enemy can be rammed again. */
  wait: number;
  color: string;
}

/** The share of the knockback that big enemies feel. They only stumble. */
const STUMBLE = 0.3;
/** Only who is ahead of you is rammed: the cosine of the widest angle. */
const AHEAD = 0.35;

/** The ram shoulders: whoever you run into gets hurt and flies away. */
export class Ram {
  /** Seconds until each can be rammed again. */
  private readonly waits = new Map<object, number>();

  constructor(
    private readonly tuning: RamTuning,
    private readonly battlefield: Battlefield,
  ) {}

  /** `charging` is true while you sprint or dash. Returns true if it struck somebody. */
  step(dt: number, charging: boolean, chest: Vector3, velocity: Vector3): boolean {
    for (const [who, left] of this.waits) {
      if (left > dt) this.waits.set(who, left - dt);
      else this.waits.delete(who);
    }
    const way = velocity.clone().setY(0);
    if (!charging || way.length() < this.tuning.speed) return false;
    way.normalize();
    const { damage, knockback, color } = this.tuning;
    const strike: Strike = { damage, knockback, color, kind: 'ram', move: 'ram' };
    const small = this.strike(strike, chest, way, false);
    const big = this.strike({ ...strike, knockback: knockback * STUMBLE }, chest, way, true);
    if (small + big === 0) return false;
    this.battlefield.events.emit({ type: 'ramHits', point: chest.clone().addScaledVector(way, 0.5) });
    return true;
  }

  reset(): void {
    this.waits.clear();
  }

  private strike(strike: Strike, chest: Vector3, way: Vector3, big: boolean): number {
    const { reach, wait } = this.tuning;
    const struck: Hittable[] = [];
    const count = this.battlefield.strikeWhere(strike, (victim) => {
      if ((victim.small === false) !== big || this.waits.has(ownerOf(victim))) return null;
      const point = victim.hitBox.nearestPointTo(chest);
      if (this.battlefield.shareAt(point, chest, reach) === 0) return null;
      const away = victim.hitBox.center.clone().sub(chest).setY(0);
      if (away.lengthSq() > 0 && away.normalize().dot(way) < AHEAD) return null;
      struck.push(victim);
      // Mostly the way you run, and a little to the side.
      return { point, share: 1, away: away.add(way).normalize() };
    });
    for (const victim of struck) this.waits.set(ownerOf(victim), wait);
    return count;
  }
}

/** Big enemies have several hit boxes, but are only rammed once. */
const ownerOf = (victim: Hittable): object => victim.partOf ?? victim;
