import { Vector3 } from 'three';
import { strikeOf } from './hammerPose';
import type { SteamHammer } from './SteamHammer';
import { SwingTrail } from './SwingTrail';

const TRAIL_SECONDS = 0.09;

/** The hot streak behind the rocket of the hammer when it comes down. */
export class HammerTrail extends SwingTrail {
  constructor(private readonly hammer: SteamHammer) {
    super({
      color: hammer.tuning.color,
      inner: new Vector3(0, 0.25, -0.8),
      outer: new Vector3(0, 0.25, -1.02),
      innerLight: 0.25,
      outerLight: 0.5,
      seconds: TRAIL_SECONDS,
    });
  }

  /** `place` moves points on the hammer to where they were some seconds ago, as seen from the parent of the trail. */
  update(place: (ago: number, points: Vector3[]) => void): void {
    const strike = strikeOf(this.hammer);
    this.draw(strike && strike.age < strike.time + TRAIL_SECONDS ? strike.age : null, place);
  }
}
