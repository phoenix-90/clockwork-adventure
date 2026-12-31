import { Matrix4, Vector3, type Object3D } from 'three';
import { STARTING_WEAPONS, type ArsenalTuning, type Carried, type WeaponId } from '../combat/Arsenal';
import { GauntletParts } from '../combat/GauntletParts';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import { CoinPouch } from '../player/CoinPouch';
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

/**
 * These lie on the right shoulder: where the grip is, where they point and where their top is. Seen from the
 * body, which carries them. With two of them, the later one is on the left, mirrored.
 */
const ON_SHOULDER = {
  rifle: { grip: new Vector3(0.37, 0.39, -0.32), ahead: new Vector3(0.05, 0.72, 0.69), up: new Vector3(0.12, 0.69, -0.72) },
  // Shorter and thicker.
  cannon: { grip: new Vector3(0.36, 0.3, -0.34), ahead: new Vector3(0.1, 0.8, 0.59), up: new Vector3(0.12, 0.59, -0.8) },
  // With its saws to the front.
  saws: { grip: new Vector3(0.36, 0.28, -0.34), ahead: new Vector3(0.14, 0.82, 0.55), up: new Vector3(0.1, 0.55, -0.83) },
  thrower: { grip: new Vector3(0.38, 0.3, -0.36), ahead: new Vector3(0.14, 0.82, 0.55), up: new Vector3(0.1, 0.55, -0.83) },
  bombs: { grip: new Vector3(0.38, 0.28, -0.37), ahead: new Vector3(0.16, 0.84, 0.52), up: new Vector3(0.1, 0.52, -0.85) },
  // Its jaws are open to the outside.
  wrench: { grip: new Vector3(0.37, 0.36, -0.32), ahead: new Vector3(0.1, 0.74, 0.66), up: new Vector3(-0.9, 0.2, -0.3) },
  umbrella: { grip: new Vector3(0.36, 0.34, -0.33), ahead: new Vector3(0.12, 0.76, 0.64), up: new Vector3(0.1, 0.64, -0.76) },
  lance: { grip: new Vector3(0.38, 0.28, -0.36), ahead: new Vector3(0.18, 0.86, 0.48), up: new Vector3(0.1, 0.48, -0.86) },
  magnet: { grip: new Vector3(0.38, 0.28, -0.36), ahead: new Vector3(0.16, 0.84, 0.52), up: new Vector3(0.1, 0.52, -0.85) },
  // Both of them, one behind the other.
  fists: { grip: new Vector3(0.46, 0.16, -0.34), ahead: new Vector3(0.1, 0.3, 0.95), up: new Vector3(0.05, 0.95, -0.3) },
  gramophone: { grip: new Vector3(0.4, 0.3, -0.3), ahead: new Vector3(0.35, 0.25, 0.9), up: new Vector3(0, 0.97, -0.25) },
  // Upright in the hand, with its side to the viewer.
  bow: { grip: new Vector3(0.44, 0.14, -0.34), ahead: new Vector3(0.95, 0, -0.32), up: new Vector3(0.08, 1, 0.1) },
};
type ShoulderId = keyof typeof ON_SHOULDER;
const SHOULDER_IDS = Object.keys(ON_SHOULDER) as ShoulderId[];

/** The chain blade hangs in a hand next to the leg, and points down. Seen from the whole body. A bit shorter than in a fight, so that its tip stays off the floor. */
const CHAIN_SCALE = 0.86;
const CHAIN_GRIP = new Vector3(0.44, 0.93, -0.12);
const CHAIN_BACK = new Vector3(-0.2, 1, 0.42).normalize();
/** Its flat side is turned to the viewer. */
const CHAIN_FACE = new Vector3(0.1, 0.2, -1);

/** The revolver is held up next to a shoulder, with its side to the viewer. Seen from the body. */
const REVOLVER_GRIP = new Vector3(0.4, 0.4, -0.32);
const REVOLVER_AHEAD = new Vector3(0.12, 0.98, -0.14).normalize();
const REVOLVER_UP = new Vector3(-0.85, 0, 0.5);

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
const CHAIN_ELBOW = new Vector3(0.8, -0.4, 0.8);
const GAUNTLET_ELBOW = new Vector3(0.35, -1, 0.15);
/** The hand with the gauntlet is raised, to look at the sparks around its fingers. */
const GAUNTLET_HAND = new Vector3(0.56, 1.36, -0.2);

const BREATH_SECONDS = 4.2;
const LOOK_SECONDS = 11;

/**
 * Stands at ease with the two weapons you carry: a gun on a shoulder, one hand on the sword as if
 * it was a cane or on the hammer, the chain blade beside the leg, the revolver raised, and the gauntlet raised. The sword needs the left hand and the
 * gauntlet the right one, so everything else goes where a hand is free.
 */
export class RestingPose {
  private readonly sword: Object3D;
  private readonly hammer: Object3D;
  /** What lies on a shoulder. */
  private readonly shouldered: { id: ShoulderId; model: Object3D }[];
  private readonly chain: Object3D;
  private readonly revolver: Object3D;
  private readonly pouch: CoinPouch;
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

    this.shouldered = SHOULDER_IDS.map((id) => ({ id, model: library.create(arsenal[id].model) }));
    this.chain = library.create(arsenal.chain.model);
    this.chain.scale.setScalar(CHAIN_SCALE);
    this.revolver = library.create(arsenal.revolver.model);
    this.pouch = new CoinPouch(library, arsenal.revolver.coin.pouch, rig);
    this.hammer = library.create(arsenal.hammer.model);
    this.hammer.scale.setScalar(HAMMER_SCALE);
    this.gauntlet = library.create(arsenal.gauntlet.model);
    this.gauntletParts = new GauntletParts(this.gauntlet, arsenal.gauntlet);
    rig.group.add(sword, this.hammer, this.chain);
    rig.body.add(...this.shouldered.map(({ model }) => model), this.revolver);
    rig.arms.right.lower.add(this.gauntlet);
    this.equip(this.carried);
  }

  /** Shows these two weapons. */
  equip(carried: Carried): void {
    this.carried = carried;
    this.sword.visible = carried.includes('sword');
    this.gauntlet.visible = carried.includes('gauntlet');
    this.hammer.visible = carried.includes('hammer');
    this.chain.visible = carried.includes('chain');
    this.revolver.visible = carried.includes('revolver');
    this.pouch.update(this.revolver.visible, Infinity);
    for (const { id, model } of this.shouldered) {
      model.visible = carried.includes(id);
      const { grip, ahead, up } = ON_SHOULDER[id];
      const side = this.shoulderOf(id);
      model.position.copy(mirror(grip, side));
      turnTo(model, mirror(ahead, side).normalize().negate(), mirror(up, side));
    }
    this.revolver.position.copy(mirror(REVOLVER_GRIP, this.revolverSide));
    turnTo(this.revolver, mirror(REVOLVER_AHEAD, this.revolverSide).negate(), mirror(REVOLVER_UP, this.revolverSide));
    this.chain.position.copy(mirror(CHAIN_GRIP, this.chainSide));
    turnTo(this.chain, mirror(CHAIN_BACK, this.chainSide), mirror(CHAIN_FACE, this.chainSide));
    const up = mirror(HAMMER_UP, this.hammerSide);
    this.hammer.position.copy(mirror(HAMMER_HEAD, this.hammerSide)).addScaledVector(up, HAMMER_FRONT * HAMMER_SCALE);
    turnTo(this.hammer, up, mirror(HAMMER_TOP, this.hammerSide));
    this.update(0);
  }

  private shoulderOf(id: ShoulderId): Side {
    const before: WeaponId[] = SHOULDER_IDS.slice(0, SHOULDER_IDS.indexOf(id));
    return this.carried.some((other) => other === 'gauntlet' || before.includes(other)) ? 'left' : 'right';
  }

  private get chainSide(): Side {
    return this.carried.includes('sword') || this.carried.includes('hammer') ? 'right' : 'left';
  }

  /** The hand that the other weapon leaves free. */
  private get revolverSide(): Side {
    return (['sword', 'hammer', 'chain'] as const).some((id) => this.carried.includes(id)) ? 'right' : 'left';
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
    rig.swingCoat(seconds, 0);

    rig.body.updateMatrix();
    if (this.sword.visible) rig.reach('left', this.pommel.clone().add(HAND_ABOVE), CANE_ELBOW);
    const guns = this.shouldered.map(({ id, model }) => [model, this.shoulderOf(id)] as const);
    for (const [gun, side] of [...guns, [this.revolver, this.revolverSide] as const]) {
      if (!gun.visible) continue;
      rig.reach(side, gun.position.clone().applyMatrix4(rig.body.matrix), mirror(RIFLE_ELBOW, side));
    }
    if (this.hammer.visible) rig.reach(this.hammerSide, this.hammer.position, mirror(HAMMER_ELBOW, this.hammerSide));
    if (this.chain.visible) rig.reach(this.chainSide, this.chain.position, mirror(CHAIN_ELBOW, this.chainSide));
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
