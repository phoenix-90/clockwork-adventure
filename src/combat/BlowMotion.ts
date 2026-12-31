import { MathUtils } from 'three';
import { blowOf, hammerPoseAt, mixPose, type Blow, type HammerPose, type HammerPoses, type HammerState } from './hammerPose';
import { HammerTrail, type TrailEnds } from './HammerTrail';

/** Moves something heavy that you swing with both hands: the hammer, or the wrench. */
export class BlowMotion {
  /** How far the body goes along with a blow, from -1 (raised) to 1 (struck). */
  effort = 0;
  readonly trail: HammerTrail;
  /** Where it was in the latest picture, and when the latest swing began. */
  private latest: HammerPose | null = null;
  private start: HammerPose | null = null;
  private startEffort = 0;
  private swingAge = Infinity;

  constructor(
    private readonly state: HammerState,
    /** For a swing, the right hand goes up the handle this far, in metres, and slides back on the way down. */
    private readonly slideLength: number,
    trailEnds?: TrailEnds,
  ) {
    this.trail = new HammerTrail(state, trailEnds);
  }

  /** The blow that is going on. */
  get blow(): Blow | null {
    return blowOf(this.state);
  }

  /** How far the right hand is up the handle, in metres. */
  get slide(): number {
    const { blow } = this;
    return blow && !blow.rocket ? this.slideLength * blow.raise * (1 - blow.strike) : 0;
  }

  /** Where it is held now. `ready` goes from 0 to 1 while it gets into the pose for its second attack. Call once for every picture. */
  pose(poses: HammerPoses, ready: number): HammerPose {
    const { swingAge } = this.state;
    // A swing can begin before the last blow is over.
    if (swingAge < this.swingAge) {
      this.start = this.latest;
      this.startEffort = this.effort;
    }
    this.swingAge = swingAge;
    const calm = mixPose(poses.rest, poses.steaming, ready);
    const poseOf = (blow: Blow | null) => hammerPoseAt(poses, blow, calm, blow?.rocket ? calm : (this.start ?? calm));
    this.trail.update((ago, points) => {
      const { position, turn } = poseOf(blowOf(this.state, ago));
      for (const point of points) point.applyQuaternion(turn).add(position);
    });
    const { blow } = this;
    this.effort = blow ? effortOf(blow, blow.rocket ? 0 : this.startEffort) : 0;
    this.latest = poseOf(blow);
    return this.latest;
  }
}

function effortOf({ raise, strike, bounce, recovery }: Blow, start: number): number {
  if (strike === 0) return MathUtils.lerp(start, -1, raise);
  return (2 * strike - 0.25 * bounce - 1) * (1 - recovery);
}
