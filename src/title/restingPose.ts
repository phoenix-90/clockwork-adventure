import { Matrix4, Vector3, type Object3D } from 'three';
import { STARTING_WEAPONS, type ArsenalTuning, type Carried } from '../combat/Arsenal';
import { GauntletParts } from '../combat/GauntletParts';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import { SIDES, type PlayerRig, type Side } from '../player/PlayerRig';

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

/** The rifle lies on the right shoulder. Seen from the body, which carries it. On the left it is mirrored. */
const RIFLE_GRIP = new Vector3(0.37, 0.39, -0.32);
const RIFLE_AHEAD = new Vector3(0.05, 0.72, 0.69).normalize();
const RIFLE_UP = new Vector3(0.12, 0.69, -0.72);

/** The cannon lies on a shoulder too, but it is shorter and thicker. */
const CANNON_GRIP = new Vector3(0.36, 0.3, -0.34);
const CANNON_AHEAD = new Vector3(0.1, 0.8, 0.59).normalize();
const CANNON_UP = new Vector3(0.12, 0.59, -0.8);

/** The hammer stands on its head next to a foot, with a hand on its handle. Its rocket looks out. */
const HAMMER_SCALE = 0.86;
const HAMMER_HEAD = new Vector3(0.56, 0, -0.2);
const HAMMER_FRONT = 1.08;
const HAMMER_UP = new Vector3(0.02, 1, 0.1).normalize();
const HAMMER_TOP = new Vector3(1, 0, -0.45);

/** The elbow of a hand on the sword, on a gun, on the hammer, and with the gauntlet. */
const CANE_ELBOW = new Vector3(-1, -0.7, 0.4);
const RIFLE_ELBOW = new Vector3(0.7, -1, 0.1);
const HAMMER_ELBOW = new Vector3(1, -0.6, 0.5);
const GAUNTLET_ELBOW = new Vector3(0.35, -1, 0.15);
/** The hand with the gauntlet is raised, to look at the sparks around its fingers. */
const GAUNTLET_HAND = new Vector3(0.56, 1.36, -0.2);

const BREATH_SECONDS = 4.2;
const LOOK_SECONDS = 11;

/**
 * Stands at ease with the two weapons you carry: a gun on a shoulder, one hand on the sword as if
 * it was a cane or on the hammer, and the gauntlet raised. The sword needs the left hand and the
 * gauntlet the right one, so everything else goes where a hand is free.
 */
export class RestingPose {
  private readonly sword: Object3D;
  private readonly rifle: Object3D;
  private readonly hammer: Object3D;
  private readonly cannon: Object3D;
  private readonly gauntlet: Object3D;
  private readonly gauntletParts: GauntletParts;
  private carried: Carried = STARTING_WEAPONS;
  private readonly pommel: Vector3;
  private time = 0;

  constructor(
    private readonly rig: PlayerRig,
    library: ModelLibrary,
    arsenal: ArsenalTuning,
  ) {
    const sword = library.create(arsenal.sword.model);
    this.sword = sword;
    findPart(sword, 'blade_front', arsenal.sword.model).position.z += BLADE_FOLD;
    sword.scale.setScalar(SWORD_SCALE);
    // Models point to -Z, so the handle is towards +Z.
    turnTo(sword, SWORD_UP, SWORD_FACE);
    const along = (z: number) => SWORD_TIP.clone().addScaledVector(SWORD_UP, (z - POINT) * SWORD_SCALE);
    sword.position.copy(along(0));
    this.pommel = along(POMMEL);

    this.rifle = library.create(arsenal.rifle.model);
    this.cannon = library.create(arsenal.cannon.model);
    this.hammer = library.create(arsenal.hammer.model);
    this.hammer.scale.setScalar(HAMMER_SCALE);
    this.gauntlet = library.create(arsenal.gauntlet.model);
    this.gauntletParts = new GauntletParts(this.gauntlet, arsenal.gauntlet);
    rig.group.add(sword, this.hammer);
    rig.body.add(this.rifle, this.cannon);
    rig.arms.right.lower.add(this.gauntlet);
    this.equip(this.carried);
  }

  /** Shows these two weapons. */
  equip(carried: Carried): void {
    this.carried = carried;
    this.sword.visible = carried.includes('sword');
    this.rifle.visible = carried.includes('rifle');
    this.gauntlet.visible = carried.includes('gauntlet');
    this.hammer.visible = carried.includes('hammer');
    this.cannon.visible = carried.includes('cannon');
    this.rifle.position.copy(mirror(RIFLE_GRIP, this.rifleSide));
    turnTo(this.rifle, mirror(RIFLE_AHEAD, this.rifleSide).negate(), mirror(RIFLE_UP, this.rifleSide));
    this.cannon.position.copy(mirror(CANNON_GRIP, this.cannonSide));
    turnTo(this.cannon, mirror(CANNON_AHEAD, this.cannonSide).negate(), mirror(CANNON_UP, this.cannonSide));
    const up = mirror(HAMMER_UP, this.hammerSide);
    this.hammer.position.copy(mirror(HAMMER_HEAD, this.hammerSide)).addScaledVector(up, HAMMER_FRONT * HAMMER_SCALE);
    turnTo(this.hammer, up, mirror(HAMMER_TOP, this.hammerSide));
    this.update(0);
  }

  private get rifleSide(): Side {
    return this.carried.includes('gauntlet') ? 'left' : 'right';
  }

  private get cannonSide(): Side {
    return this.carried.includes('gauntlet') || this.carried.includes('rifle') ? 'left' : 'right';
  }

  private get hammerSide(): Side {
    return this.carried.includes('sword') ? 'right' : 'left';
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
    if (this.sword.visible) rig.reach('left', this.pommel.clone().add(HAND_ABOVE), CANE_ELBOW);
    for (const [gun, side] of [[this.rifle, this.rifleSide], [this.cannon, this.cannonSide]] as const) {
      if (!gun.visible) continue;
      rig.reach(side, gun.position.clone().applyMatrix4(rig.body.matrix), mirror(RIFLE_ELBOW, side));
    }
    if (this.hammer.visible) rig.reach(this.hammerSide, this.hammer.position, mirror(HAMMER_ELBOW, this.hammerSide));
    if (this.gauntlet.visible) {
      const lifted = GAUNTLET_HAND.clone().setY(GAUNTLET_HAND.y + 0.012 * breath);
      rig.reach('right', lifted, GAUNTLET_ELBOW);
      this.gauntletParts.update(seconds);
    }
  }
}

/** What is meant for the right side, on one of the sides. */
function mirror({ x, y, z }: Vector3, side: Side): Vector3 {
  return new Vector3(side === 'left' ? -x : x, y, z);
}

/** Turns a model so that its back looks along `back` and its top as close as possible to `up`. */
function turnTo(model: Object3D, back: Vector3, up: Vector3): void {
  const right = up.clone().cross(back).normalize();
  model.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(right, back.clone().cross(right), back));
}
