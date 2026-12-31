import { Vector3 } from 'three';
import type { Battlefield } from './Battlefield';

export interface SteamTrailTuning {
  /** Damage each time that it burns somebody, and the seconds between two times. */
  damage: number;
  interval: number;
  /** Seconds that the steam stays. */
  time: number;
  radius: number;
  /** Metres between two clouds. */
  gap: number;
  color: string;
}

export interface SteamCloud {
  readonly position: Vector3;
  left: number;
}

/** The middle of a cloud is this far above the floor, in metres. */
const HEIGHT = 0.45;

/** The steam skates leave hot steam behind when you slide. It burns every enemy that stands in it. */
export class SteamTrail {
  clouds: SteamCloud[] = [];
  private untilBurn = 0;

  constructor(
    private readonly tuning: SteamTrailTuning,
    private readonly battlefield: Battlefield,
  ) {}

  /** `sliding` is false if you do not wear the skates. */
  step(dt: number, sliding: boolean, feet: Vector3): void {
    const { damage, interval, time, radius, gap, color } = this.tuning;
    for (const cloud of this.clouds) cloud.left -= dt;
    this.clouds = this.clouds.filter(({ left }) => left > 0);
    if (sliding && !this.battlefield.playerIsSafe) {
      const position = feet.clone().setY(feet.y + HEIGHT);
      const last = this.clouds.at(-1);
      if (!last || last.position.distanceTo(position) >= gap) this.clouds.push({ position, left: time });
    }
    this.untilBurn = Math.max(0, this.untilBurn - dt);
    if (this.untilBurn > 0 || this.clouds.length === 0) return;
    // However many clouds somebody stands in, it burns only once.
    const burnt = this.battlefield.strikeWhere({ damage, knockback: 0, color, kind: 'fire', move: 'steamTrail' }, ({ hitBox }) => {
      for (const { position } of this.clouds) {
        const point = hitBox.nearestPointTo(position);
        if (this.battlefield.shareAt(point, position, radius) > 0) return { point, share: 1, away: new Vector3(0, 1, 0) };
      }
      return null;
    });
    if (burnt > 0) this.untilBurn = interval;
  }

  reset(): void {
    this.clouds = [];
    this.untilBurn = 0;
  }
}
