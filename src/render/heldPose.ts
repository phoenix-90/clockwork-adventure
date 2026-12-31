import { Euler, MathUtils, Quaternion, Vector3 } from 'three';

/** Where something is held, in metres, and how it is turned, in radians. */
export interface HeldPose {
  place: Vector3;
  pitch: number;
  yaw: number;
  roll: number;
}

export const heldAt = (x: number, y: number, z: number, pitch = 0, yaw = 0, roll = 0): HeldPose => ({ place: new Vector3(x, y, z), pitch, yaw, roll });

/** A pose between two others. `share` goes from 0 to 1. */
export function mixHeld(from: HeldPose, to: HeldPose, share: number): HeldPose {
  const mixed = (turn: 'pitch' | 'yaw' | 'roll') => MathUtils.lerp(from[turn], to[turn], share);
  return { place: from.place.clone().lerp(to.place, share), pitch: mixed('pitch'), yaw: mixed('yaw'), roll: mixed('roll') };
}

export const turnOf = ({ pitch, yaw, roll }: HeldPose): Quaternion => new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, 'YXZ'));
