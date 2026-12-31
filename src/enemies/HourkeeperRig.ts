import { MathUtils, Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import { bend, type Limb } from '../render/limb';
import { findPart } from '../render/ModelLibrary';
import { bodyTurn, type HourkeeperPose } from './hourkeeperPose';

const SIDES = ['left', 'right'] as const;
const NUMBERS = ['drop', 'ahead', 'lean', 'twist', 'headYaw', 'headPitch'] as const;
const LEVEL = new Quaternion();
/** How far the flaps of its chest open, in radians. */
const FLAP_OPENS = 2.1;

interface Arm extends Limb {
  hand: Object3D;
  sword: Object3D;
}

/** The parts of its model that move. */
export class HourkeeperRig {
  readonly body: Object3D;
  readonly head: Object3D;
  /** The short one and the huge one. */
  readonly swords: [Object3D, Object3D];
  private readonly hips: Object3D;
  private readonly mane: Object3D;
  private readonly sashes: Object3D[];
  private readonly flaps: Object3D[];
  private readonly arms: Arm[];
  private readonly legs: Limb[];
  private readonly hipsAt: Vector3;
  private readonly shown: HourkeeperPose;
  /** How fast it goes ahead, softly. Hair and cloth stay behind. */
  private flow = 0;

  constructor(model: Object3D, name: string, start: HourkeeperPose) {
    const find = (part: string) => findPart(model, part, name);
    this.hips = find('hips');
    this.hipsAt = this.hips.position.clone();
    this.body = find('body');
    this.head = find('head');
    this.head.rotation.order = 'YXZ';
    this.mane = find('mane');
    this.sashes = [find('front_sash'), find('back_sash')];
    this.flaps = SIDES.map((side) => find(`${side}_flap`));
    this.swords = [find('short_sword'), find('great_sword')];
    this.arms = SIDES.map((side, i) => {
      const [upper, lower, hand] = ['arm', 'forearm', 'hand'].map((part) => find(`${side}_${part}`));
      const sword = this.swords[i];
      // The limb ends where the hand holds the sword.
      const lowerRest = hand.position.clone().add(sword.position);
      return { upper, lower, end: null, hand, sword, upperRest: lower.position.clone(), lowerRest, bend: new Vector3(i ? 1 : -1, -0.35, 0.7) };
    });
    this.legs = SIDES.map((side, i) => {
      const [upper, lower, end] = ['leg', 'shin', 'foot'].map((part) => find(`${side}_${part}`));
      return { upper, lower, end, upperRest: lower.position.clone(), lowerRest: end.position.clone(), bend: new Vector3(i ? 0.35 : -0.35, 0, -1) };
    });
    this.shown = copyPose(start);
  }

  /** Moves everything towards a pose. `opened` from 0 to 1 is how far its chest is open. */
  pose(wanted: HourkeeperPose, seconds: number, time: number, opened = 0, speed = 0): void {
    const { shown } = this;
    const share = seconds < 0 ? 1 : 1 - Math.exp(-wanted.speed * seconds);
    for (const key of NUMBERS) shown[key] += (wanted[key] - shown[key]) * share;
    for (const i of [0, 1] as const) {
      shown.grips[i].lerp(wanted.grips[i], share);
      shown.feet[i].lerp(wanted.feet[i], share);
      turnTo(shown.blades[i], wanted.blades[i], share);
      turnTo(shown.edges[i], wanted.edges[i], share);
    }
    this.flow = MathUtils.damp(this.flow, speed, 6, Math.max(0, seconds));

    const { hips, body, head } = this;
    hips.position.copy(this.hipsAt).add(new Vector3(0, -shown.drop, -shown.ahead));
    body.quaternion.copy(bodyTurn(shown));
    head.rotation.set(shown.lean - shown.headPitch, shown.headYaw - shown.twist * 0.6, 0);
    this.legs.forEach((leg, i) => bend(leg, shown.feet[i].clone().sub(hips.position), LEVEL));

    body.updateMatrix();
    const toBody = new Matrix4().makeTranslation(hips.position).multiply(body.matrix).invert();
    this.arms.forEach((arm, i) => {
      bend(arm, shown.grips[i].clone().applyMatrix4(toBody), LEVEL);
      this.hold(arm, shown.blades[i], shown.edges[i]);
    });

    this.flaps.forEach((flap, i) => (flap.rotation.y = (i ? -1 : 1) * FLAP_OPENS * opened));
    // What hangs down moves in the wind and when it runs.
    const wind = Math.sin(time * 1.7) * 0.05 + Math.sin(time * 4.3) * 0.025;
    // The head looks ahead while the body is bent, so the hair has to lie along the back.
    this.mane.rotation.set(Math.min(0, shown.headPitch - shown.lean) * 1.1 + wind - MathUtils.clamp(this.flow * 0.04, 0, 0.6), 0, wind);
    const knees = this.legs.map(({ upper }) => Math.asin(MathUtils.clamp(-new Vector3(0, -1, 0).applyQuaternion(upper.quaternion).z, -1, 1)));
    this.sashes[0].rotation.x = Math.max(0, Math.max(...knees) * 0.75) + wind;
    this.sashes[1].rotation.x = Math.min(0, Math.min(...knees) * 0.75) - MathUtils.clamp(this.flow * 0.04, 0, 0.7) + wind;
  }

  /** Turns the hand around the forearm towards the sword, and the sword to where it has to point. */
  private hold({ upper, lower, hand, sword }: Arm, blade: Vector3, edge: Vector3): void {
    const forearm = this.body.quaternion.clone().multiply(upper.quaternion).multiply(lower.quaternion);
    const seen = blade.clone().applyQuaternion(forearm.clone().invert());
    hand.rotation.set(0, Math.hypot(seen.x, seen.z) > 0.12 ? Math.atan2(-seen.x, -seen.z) : 0, 0);
    // In the model the sword points towards -Z, and its edge is below.
    const back = blade.clone().negate();
    const up = edge.clone().addScaledVector(blade, -edge.dot(blade)).negate();
    if (up.lengthSq() < 1e-4) up.set(1, 0, 0);
    up.normalize();
    const wanted = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(up.clone().cross(back), up, back));
    sword.quaternion.copy(forearm.multiply(hand.quaternion).invert().multiply(wanted));
  }
}

/** Like `lerp`, but the length stays 1. */
function turnTo(direction: Vector3, wanted: Vector3, share: number): void {
  if (direction.dot(wanted) < -0.98) direction.x += 0.2;
  direction.lerp(wanted, share).normalize();
}

function copyPose(pose: HourkeeperPose): HourkeeperPose {
  const copy = ([left, right]: [Vector3, Vector3]): [Vector3, Vector3] => [left.clone(), right.clone()];
  return { ...pose, grips: copy(pose.grips), blades: copy(pose.blades), edges: copy(pose.edges), feet: copy(pose.feet) };
}
