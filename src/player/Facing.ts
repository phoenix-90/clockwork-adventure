import { MathUtils, type Vector3 } from 'three';
import { dampTurn } from '../core/angles';

/** How quickly your character turns to where it walks, and to where you aim. */
const WALK_TURN = 12;
const AIM_TURN = 30;
/** Slower than this, in m/s, it stays turned as it is. */
const LEAST_SPEED = 0.5;
/** It keeps facing your aim for this long after an attack. */
const AIM_SECONDS = 0.7;

export interface FacingInput {
  /** Where the camera looks. */
  viewYaw: number;
  /** The camera turns freely around your character. Otherwise your character turns with it. */
  free: boolean;
  /** You attack, block or use the hook. */
  aims: boolean;
  velocity: Vector3;
  seconds: number;
}

/** Which way your character faces in third person. Only for show: attacks always go where you aim. */
export class Facing {
  yaw = 0;
  /** From 0 (looks where it walks) to 1 (looks where you aim). */
  aiming = 1;
  private sinceAim = Infinity;

  update({ viewYaw, free, aims, velocity, seconds }: FacingInput): void {
    if (!free) {
      this.yaw = viewYaw;
      this.aiming = 1;
      return;
    }
    this.sinceAim = aims ? 0 : this.sinceAim + seconds;
    const aiming = this.sinceAim < AIM_SECONDS;
    this.aiming = MathUtils.damp(this.aiming, Number(aiming), aiming ? AIM_TURN : WALK_TURN, seconds);
    if (aiming) {
      this.yaw = dampTurn(this.yaw, viewYaw, AIM_TURN, seconds);
    } else if (Math.hypot(velocity.x, velocity.z) > LEAST_SPEED) {
      this.yaw = dampTurn(this.yaw, Math.atan2(-velocity.x, -velocity.z), WALK_TURN, seconds);
    }
  }
}
