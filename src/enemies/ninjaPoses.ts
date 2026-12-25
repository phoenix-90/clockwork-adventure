import { MathUtils, type Object3D } from 'three';
import { findPart } from '../render/ModelLibrary';
import type { Triple } from '../world/roomData';

/** How an arm is held, as turns of its two parts. */
interface ArmPose {
  arm: Triple;
  forearm: Triple;
}

/** A foot, seen from where it stands: how far ahead, and how far off the ground. */
type FootPose = [ahead: number, up: number];

export interface NinjaPose {
  /** Holds the dagger. */
  right: ArmPose;
  /** Throws the blades. */
  left: ArmPose;
  rightFoot: FootPose;
  leftFoot: FootPose;
  /** How far it is down on its knees, in metres. */
  crouch: number;
  /** How far the body leans back, and turns to the left. The head looks ahead anyway. */
  lean: number;
  twist: number;
  nod: number;
  /** Higher is quicker. */
  speed: number;
}

// A railing is narrow, so the feet stay close together.
/** Waits on its perch, low and ready. */
export const WATCHING: NinjaPose = {
  right: { arm: [0.15, 0, 0.4], forearm: [0.75, 0, 0] }, left: { arm: [0.55, 0, 0.25], forearm: [0.8, 0, -0.35] },
  rightFoot: [-0.05, 0], leftFoot: [0.05, 0], crouch: 0.2, lean: -0.25, twist: -0.15, nod: 0.18, speed: 7,
};
/** The blades are drawn, in front of its right shoulder. */
export const DRAWN: NinjaPose = {
  right: { arm: [-0.45, 0, 0.55], forearm: [0.7, 0, 0] }, left: { arm: [1.25, 0, -0.55], forearm: [1.05, 0, -0.75] },
  rightFoot: [-0.07, 0], leftFoot: [0.07, 0], crouch: 0.16, lean: 0, twist: -0.6, nod: 0.02, speed: 13,
};
export const THROWN: NinjaPose = {
  right: { arm: [-0.75, 0, 0.6], forearm: [0.5, 0, 0] }, left: { arm: [1.5, 0, 0.45], forearm: [0.08, 0, 0] },
  rightFoot: [-0.07, 0], leftFoot: [0.07, 0], crouch: 0.2, lean: -0.32, twist: 0.45, nod: 0.2, speed: 26,
};
/** Right before a leap, and right after it. */
export const CROUCHED: NinjaPose = {
  right: { arm: [-0.7, 0, 0.5], forearm: [0.5, 0, 0] }, left: { arm: [-0.6, 0, 0.5], forearm: [0.5, 0, 0] },
  rightFoot: [-0.05, 0], leftFoot: [0.05, 0], crouch: 0.32, lean: -0.6, twist: 0, nod: 0.45, speed: 18,
};
export const IN_THE_AIR: NinjaPose = {
  right: { arm: [-0.5, 0, 1.1], forearm: [0.5, 0, 0] }, left: { arm: [0.9, 0, 0.8], forearm: [0.5, 0, 0] },
  rightFoot: [-0.38, 0.22], leftFoot: [0.3, 0.42], crouch: 0, lean: -0.4, twist: 0, nod: 0.3, speed: 14,
};
/** Finds its balance with both arms. */
export const LANDED: NinjaPose = {
  right: { arm: [0.2, 0, 1.15], forearm: [0.35, 0, 0] }, left: { arm: [0.35, 0, 1.05], forearm: [0.35, 0, 0] },
  rightFoot: [-0.05, 0], leftFoot: [0.06, 0], crouch: 0.3, lean: -0.38, twist: 0, nod: 0.25, speed: 20,
};
export const DAZED: NinjaPose = {
  right: { arm: [0.5, 0, 0.8], forearm: [0.3, 0, 0] }, left: { arm: [0.6, 0, 0.7], forearm: [0.3, 0, 0] },
  rightFoot: [-0.1, 0.05], leftFoot: [0.12, 0.08], crouch: 0.1, lean: 0.28, twist: 0, nod: -0.45, speed: 12,
};

/** From the hip to the knee, from there to the ankle, and from there to the sole. In metres, like in the model. */
const LEG = { thigh: 0.4, shin: 0.375, foot: 0.1 };
/** The plates over the shoulders follow the arms this much. */
const PLATES_FOLLOW = 0.35;

interface Limbs {
  side: number;
  arm: Object3D;
  forearm: Object3D;
  plates: Object3D;
  leg: Object3D;
  shin: Object3D;
  foot: Object3D;
}

/** The parts of a ninja model that move. */
export class NinjaRig {
  /** The blades in its hand. */
  readonly fan: Object3D;
  private readonly body: Object3D;
  private readonly head: Object3D;
  private readonly frontCloth: Object3D;
  private readonly backCloth: Object3D;
  private readonly hipHeight: number;
  private readonly right: Limbs;
  private readonly left: Limbs;
  private readonly rightFoot: FootPose = [0, 0];
  private readonly leftFoot: FootPose = [0, 0];
  private crouch = 0;

  constructor(model: Object3D, modelName: string) {
    const find = (name: string) => findPart(model, name, modelName);
    this.body = find('body');
    this.head = find('head');
    this.fan = find('fan');
    this.frontCloth = find('front_cloth');
    this.backCloth = find('back_cloth');
    this.hipHeight = this.body.position.y;
    const limbs = (name: string, side: number): Limbs => ({
      side,
      arm: find(`${name}_arm`),
      forearm: find(`${name}_forearm`),
      plates: find(`${name}_plates`),
      leg: find(`${name}_leg`),
      shin: find(`${name}_shin`),
      foot: find(`${name}_foot`),
    });
    this.right = limbs('right', 1);
    this.left = limbs('left', -1);
  }

  /** Moves everything towards a pose. A `share` of 1 is all the way. `breath` leans it a little. */
  pose(pose: NinjaPose, share: number, breath = 0): void {
    const { body, head, right, left } = this;
    turnArm(right, pose.right, share);
    turnArm(left, pose.left, share);
    body.rotation.x = MathUtils.lerp(body.rotation.x, pose.lean + breath, share);
    body.rotation.y = MathUtils.lerp(body.rotation.y, pose.twist, share);
    head.rotation.x = MathUtils.lerp(head.rotation.x, pose.nod - breath, share);
    head.rotation.y = -body.rotation.y * 0.8;

    this.crouch = MathUtils.lerp(this.crouch, pose.crouch, share);
    const hip = this.hipHeight - this.crouch;
    body.position.y = hip;
    for (const [limbs, now, goal] of [[right, this.rightFoot, pose.rightFoot], [left, this.leftFoot, pose.leftFoot]] as const) {
      now[0] = MathUtils.lerp(now[0], goal[0], share);
      now[1] = MathUtils.lerp(now[1], goal[1], share);
      bendLeg(limbs, hip, now);
    }
    // The legs push the cloth out of their way, whichever way the body leans.
    const turns = [right, left].map(({ leg }) => leg.rotation.x);
    this.frontCloth.rotation.x = Math.max(0, ...turns) * 0.85 - body.rotation.x;
    this.backCloth.rotation.x = Math.min(0, ...turns) * 0.85 - body.rotation.x;
  }
}

function turnArm({ side, arm, forearm, plates }: Limbs, pose: ArmPose, share: number): void {
  for (const [{ rotation }, [x, y, z]] of [[arm, pose.arm], [forearm, pose.forearm]] as const) {
    rotation.x = MathUtils.lerp(rotation.x, x, share);
    rotation.y = MathUtils.lerp(rotation.y, y * side, share);
    rotation.z = MathUtils.lerp(rotation.z, z * side, share);
  }
  plates.rotation.x = arm.rotation.x * PLATES_FOLLOW;
  plates.rotation.z = arm.rotation.z * PLATES_FOLLOW;
}

/** Bends hip and knee so that the foot gets to its place, and stays level. */
function bendLeg({ leg, shin, foot }: Limbs, hip: number, [ahead, up]: FootPose): void {
  const down = hip - LEG.foot - up;
  const reach = Math.min(Math.hypot(ahead, down), LEG.thigh + LEG.shin - 0.001);
  const corner = (beside: number, other: number, opposite: number) =>
    Math.acos(MathUtils.clamp((beside ** 2 + other ** 2 - opposite ** 2) / (2 * beside * other), -1, 1));
  leg.position.y = hip;
  leg.rotation.x = Math.atan2(ahead, down) + corner(LEG.thigh, reach, LEG.shin);
  shin.rotation.x = corner(LEG.thigh, LEG.shin, reach) - Math.PI;
  foot.rotation.x = -(leg.rotation.x + shin.rotation.x);
}
