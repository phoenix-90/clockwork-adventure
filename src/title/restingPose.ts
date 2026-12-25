import { Matrix4, Vector3, type Object3D } from 'three';
import type { ArsenalTuning } from '../combat/Arsenal';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import { SIDES, type PlayerRig } from '../player/PlayerRig';

/** Where the ankles stand. x is right, y up and -z forwards, in metres. */
const FEET = { left: new Vector3(-0.17, 0.1, -0.05), right: new Vector3(0.15, 0.1, 0.06) };
/** The knees and toes point a little outwards. */
const KNEES = { left: new Vector3(-0.35, 0, -1), right: new Vector3(0.45, 0, -1) };
/** A little lower than standing straight, so the knees are not stiff. */
const HIP_DROP = -0.022;

/** The sword stands on its point, a bit shorter than in a fight. */
const SWORD_SCALE = 0.72;
const BLADE_FOLD = 0.35;
const SWORD_TIP = new Vector3(-0.5, 0, -0.32);
/** From the grip to the end of the handle, and to the point while it is folded. */
const POMMEL = 0.46;
const POINT = -1.02;
const SWORD_UP = new Vector3(0.09, 1, 0.09).normalize();
/** Its flat side is turned to the viewer. */
const SWORD_FACE = new Vector3(-0.25, 0, -1);
/** The middle of the hand that rests on the end of the handle. */
const HAND_ABOVE = new Vector3(0, 0.05, 0.02);

/** The rifle lies on the shoulder. Seen from the body, which carries it. */
const RIFLE_GRIP = new Vector3(0.37, 0.39, -0.32);
const RIFLE_AHEAD = new Vector3(0.05, 0.72, 0.69).normalize();
const RIFLE_UP = new Vector3(0.12, 0.69, -0.72);

const ELBOWS = { left: new Vector3(-1, -0.7, 0.4), right: new Vector3(0.7, -1, 0.1) };

const BREATH_SECONDS = 4.2;
const LOOK_SECONDS = 11;

/** Stands at ease: the rifle on the shoulder, and one hand on the sword as if it was a cane. */
export class RestingPose {
  private readonly rifle: Object3D;
  private readonly pommel: Vector3;
  private time = 0;

  constructor(
    private readonly rig: PlayerRig,
    library: ModelLibrary,
    arsenal: ArsenalTuning,
  ) {
    const sword = library.create(arsenal.sword.model);
    findPart(sword, 'blade_front', arsenal.sword.model).position.z += BLADE_FOLD;
    sword.scale.setScalar(SWORD_SCALE);
    // Models point to -Z, so the handle is towards +Z.
    turnTo(sword, SWORD_UP, SWORD_FACE);
    const along = (z: number) => SWORD_TIP.clone().addScaledVector(SWORD_UP, (z - POINT) * SWORD_SCALE);
    sword.position.copy(along(0));
    this.pommel = along(POMMEL);

    this.rifle = library.create(arsenal.rifle.model);
    this.rifle.position.copy(RIFLE_GRIP);
    turnTo(this.rifle, RIFLE_AHEAD.clone().negate(), RIFLE_UP);
    rig.group.add(sword);
    rig.body.add(this.rifle);
    this.update(0);
  }

  update(seconds: number): void {
    const { rig } = this;
    this.time += seconds;
    const breath = Math.sin((this.time / BREATH_SECONDS) * 2 * Math.PI);
    // The weight goes slowly from one leg to the other, and the head looks around.
    const weight = Math.sin((this.time / LOOK_SECONDS) * 2 * Math.PI);
    rig.lift(HIP_DROP + 0.002 * breath);
    rig.hips.position.x = -0.02 + 0.012 * weight;
    rig.body.position.x = rig.hips.position.x;
    rig.hips.rotation.set(0, 0.05, -0.03 - 0.015 * weight);
    rig.body.rotation.set(0.02 + 0.012 * breath, -0.06, 0.025 + 0.012 * weight);
    rig.head.rotation.set(-0.03 - 0.012 * breath, 0.1 + 0.16 * Math.sin(this.time * 0.43), 0.03);
    for (const side of SIDES) rig.step(side, FEET[side], KNEES[side]);

    rig.body.updateMatrix();
    rig.reach('right', this.rifle.position.clone().applyMatrix4(rig.body.matrix), ELBOWS.right);
    rig.reach('left', this.pommel.clone().add(HAND_ABOVE), ELBOWS.left);
  }
}

/** Turns a model so that its back looks along `back` and its top as close as possible to `up`. */
function turnTo(model: Object3D, back: Vector3, up: Vector3): void {
  const right = up.clone().cross(back).normalize();
  model.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(right, back.clone().cross(right), back));
}
