import { Vector3 } from 'three';
import { strikeOf, type HammerState } from './hammerPose';
import { SwingTrail, type TrailLook } from './SwingTrail';

const TRAIL_SECONDS = 0.09;

/** The part that leaves light, seen from the grip. */
export type TrailEnds = Pick<TrailLook, 'inner' | 'outer'>;
const ROCKET: TrailEnds = { inner: new Vector3(0, 0.25, -0.8), outer: new Vector3(0, 0.25, -1.02) };

/** The hot streak behind the rocket of the hammer when it comes down, and behind the wrench. */
export class HammerTrail extends SwingTrail {
  constructor(
    private readonly hammer: HammerState,
    ends = ROCKET,
  ) {
    super({
      color: hammer.tuning.color,
      ...ends,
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
