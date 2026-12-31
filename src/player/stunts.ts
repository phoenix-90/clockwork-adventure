import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
import type { Stunt, StuntPose } from '../mech/PilotPath';
import type { Triple } from '../world/roomData';
import { SIDES, type PlayerRig, type Side } from './PlayerRig';

/** The middle of the body, which a somersault goes around. */
const MIDDLE = 0.95;

/**
 * How the whole body is held. All places are in metres from the point between the feet: x to the right, y up,
 * and -z ahead. Angles are in radians, and negative ones bend forwards.
 */
interface BodyPose {
  /** How much lower the hips are than while standing, and how far they are ahead of the feet. */
  drop: number;
  ahead: number;
  lean: number;
  /** Turns the shoulders to the left, and tips them down to the left. */
  twist: number;
  tip: number;
  /** Where the head looks, whatever the body does. Up is positive. */
  look: number;
  /** How far the heels are up. */
  heels: number;
  feet: Record<Side, Triple>;
  knees: Record<Side, Triple>;
  hands: Record<Side, Triple>;
  elbows: Record<Side, Triple>;
}

/** The same on both sides, given for the right one. */
const both = ([x, y, z]: Triple): Record<Side, Triple> => ({ left: [-x, y, z], right: [x, y, z] });

const POSES: Record<Exclude<StuntPose, 'run'>, BodyPose> = {
  stand: {
    drop: 0.02, ahead: 0, lean: -0.04, twist: 0, tip: 0, look: 0, heels: 0,
    feet: both([0.17, 0.1, 0]), knees: both([0.25, 0, -1]), hands: both([0.42, 0.78, -0.06]), elbows: both([0.5, -0.2, 1]),
  },
  // Low, with the arms back, before a jump and after a landing.
  ready: {
    drop: 0.33, ahead: -0.1, lean: -0.85, twist: 0, tip: 0, look: 0.25, heels: 0.35,
    feet: both([0.17, 0.14, 0.02]), knees: both([0.4, 0.1, -1]), hands: both([0.5, 0.72, 0.28]), elbows: both([0.7, 0.4, 0.8]),
  },
  // Stretched out, just off the ground.
  reach: {
    drop: 0, ahead: 0, lean: 0.12, twist: 0, tip: 0, look: 0.3, heels: 1,
    feet: { left: [-0.14, 0.42, -0.2], right: [0.14, 0.13, 0.2] },
    knees: both([0.1, 0.2, -1]),
    hands: { left: [-0.4, 1.86, -0.24], right: [0.44, 1.78, -0.1] },
    elbows: both([1, -0.2, 0.2]),
  },
  // Rolled up like a ball, with the hands on the shins.
  tuck: {
    drop: 0, ahead: 0, lean: -0.95, twist: 0, tip: 0, look: -1.2, heels: 0.7,
    feet: both([0.13, 0.66, -0.1]), knees: both([0.25, 0.9, -1]), hands: both([0.27, 0.86, -0.44]), elbows: both([1, 0, 0.1]),
  },
  // Falling with the arms out, one knee ahead.
  spread: {
    drop: 0, ahead: 0, lean: -0.3, twist: 0.15, tip: 0, look: -0.45, heels: 0.6,
    feet: { left: [-0.2, 0.2, 0.22], right: [0.24, 0.42, -0.16] },
    knees: both([0.5, 0.2, -1]),
    hands: { left: [-0.82, 1.5, -0.12], right: [0.84, 1.62, 0.02] },
    elbows: both([0.2, -1, 0.5]),
  },
  // In the cockpit, with a hand on each lever.
  seat: {
    drop: 0.14, ahead: -0.05, lean: -0.12, twist: 0, tip: 0, look: 0, heels: 0,
    feet: both([0.2, 0.1, -0.06]), knees: both([0.4, 0, -1]), hands: both([0.5, 1.1, -0.32]), elbows: both([1, -0.8, 0.4]),
  },
  // As low as possible between wide knees. The left hand is flat on the ground, and the other arm rests on its knee.
  hero: {
    drop: 0.47, ahead: 0, lean: -1.02, twist: -0.12, tip: 0.22, look: -0.02, heels: 0.55,
    feet: both([0.13, 0.17, 0.04]),
    knees: { left: [-1, 1, -0.45], right: [1, 1, -0.45] },
    hands: { left: [-0.08, 0.08, -0.52], right: [0.4, 0.43, -0.46] },
    elbows: { left: [-1, 0.2, 0.2], right: [1, 0.35, 0.3] },
  },
};

/** Holds the body as on the way into the mech, or out of it. The legs are already running if that is what it does. */
export function poseStunt(rig: PlayerRig, { from, to, share }: Stunt): void {
  if (from === 'run' || to === 'run') return;
  const [a, b] = [POSES[from], POSES[to]];
  const mix = (key: 'drop' | 'ahead' | 'lean' | 'twist' | 'tip' | 'look' | 'heels') => MathUtils.lerp(a[key], b[key], share);
  const place = (key: 'feet' | 'knees' | 'hands' | 'elbows', side: Side) => new Vector3(...a[key][side]).lerp(new Vector3(...b[key][side]), share);
  const { hips, body, head, legs, arms } = rig;
  rig.lift(-mix('drop'));
  rig.shiftAhead(mix('ahead'));
  hips.position.x = body.position.x = 0;
  hips.rotation.set(mix('lean') * 0.35, 0, 0);
  body.rotation.set(mix('lean'), mix('twist'), mix('tip'));
  const ahead = new Quaternion().setFromEuler(new Euler(mix('look'), 0, 0));
  head.quaternion.copy(body.quaternion).invert().multiply(ahead);
  for (const side of SIDES) {
    rig.step(side, place('feet', side), place('knees', side));
    legs[side].end.rotateX(-mix('heels'));
    rig.reach(side, place('hands', side), place('elbows', side));
    arms[side].end.rotation.set(0, 0, 0);
  }
}

/** Puts the whole body in its place, and turns it over in a somersault. */
export function placeStunt(rig: PlayerRig, { position, yaw, flip }: Stunt): void {
  const { group } = rig;
  group.rotation.set(flip, yaw, 0);
  const middle = new Vector3(0, MIDDLE, 0);
  const turned = middle.clone().applyEuler(group.rotation);
  group.position.copy(position).add(middle).sub(turned);
}
