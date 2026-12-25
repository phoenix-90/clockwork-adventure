import { Euler, MathUtils, Quaternion, Vector3, type Object3D } from 'three';
import { WEAPON_IDS, type Arsenal, type WeaponId } from '../combat/Arsenal';
import { turnSword } from '../combat/guardPose';
import { recoilAt } from '../combat/recoil';
import { RifleParts } from '../combat/RifleParts';
import { isFullPower } from '../combat/SteamRifle';
import { swingAt, swingSide } from '../combat/swing';
import { SwordParts } from '../combat/SwordParts';
import { SwordShield } from '../combat/SwordShield';
import { SwordTrail } from '../combat/SwordTrail';
import type { ModelLibrary } from '../render/ModelLibrary';
import { BodyMotion, type Movement } from './BodyMotion';
import type { CharacterLook } from './characterLook';
import { HAND, PlayerRig } from './PlayerRig';

/**
 * How far the body leans when it is low, in radians. Forward to crawl, backward to slide. With
 * less, the head would stick through a roof that you just fit under.
 */
const CRAWL_LEAN = -1.35;
const SLIDE_LEAN = 1.35;
/** The share of the lean that the head makes up for, to look ahead. */
const HEAD_LIFT = 0.35;
const LEAN_SPEED = 14;
/** From the feet to the middle of the body, which stays in place while the body leans. */
const BODY_MIDDLE = 0.9;
/** Keeps the toes and the back out of the floor. */
const LYING_HEIGHT = 0.15;
/** Turns a weapon so that it points along the arm. */
const ALONG_ARM = -Math.PI / 2;
/** How far the body turns along with a swing of the sword, in radians. */
const SWING_TWIST = 0.4;
/** How far the arm turns to each side, and how much more to the right, to stay out of the body. */
const ARM_TURN = 1.1;
const ARM_OUTWARDS = 0.25;
const UP = new Vector3(0, 1, 0);
/** To block, both arms reach ahead, and the sword is held across the body with its edge ahead. */
const GUARD_RIGHT_ARM = new Vector3(1.25, 0.3, 0);
const GUARD_LEFT_ARM = new Vector3(1.5, -0.3, 0);
const GUARD_ELBOW = 0.35;
const GUARD_TURN = turnSword(new Vector3(-0.85, 0.5, -0.1), new Vector3(0, 0.3, -1));
const CHEST = new Vector3(0, 1.25, 0);
/** Seen from the chest. It is higher when you lie down, to keep it off the floor. */
const SHIELD = new Vector3(0, -0.1, -1.05);
const SHIELD_LIFT = 0.5;
const SHIELD_SIZE = 0.85;

/** How much the elbow is bent while the sword is at rest, in radians. */
const REST_ELBOW = 0.65;
/** How far the arm with the sword moves with each step. */
const SWORD_SWAY = 0.16;
/** With the rifle, the left shoulder is turned ahead. */
const RIFLE_STANCE = -0.8;
const STANCE_SPEED = 12;
/** Where the rifle is held, seen from the middle of the shoulders. It turns with your aim. */
const RIFLE_PLACE = new Vector3(0.15, -0.16, -0.27);
const SHOULDER_HEIGHT = 0.56;
/** Where the left hand holds the rifle, seen from its grip, and where the belt is. */
const FOREGRIP = new Vector3(-0.02, -0.01, -0.27);
const BELT = new Vector3(-0.16, 0.05, -0.2);
const ELBOWS = { left: new Vector3(-0.5, -1, 0.1), right: new Vector3(0.7, -1, 0.3) };
const REACHING_ELBOW = new Vector3(-0.6, -1, 0);
/** The share of your aim up or down that the head follows. */
const NOD = 0.5;

export interface PlayerPose extends Movement {
  position: Vector3;
  yaw: number;
  pitch: number;
}

/** Your character as seen in third person. */
export class PlayerModel {
  readonly group: Object3D;
  private readonly rig: PlayerRig;
  private readonly motion: BodyMotion;
  private readonly weapons: Record<WeaponId, Object3D>;
  private readonly swordParts: SwordParts;
  private readonly rifleParts: RifleParts;
  private readonly trail: SwordTrail;
  private readonly shield: SwordShield;
  private swings = 0;
  /** The turns of the arm and of the sword when the latest swing began. */
  private readonly startArm = new Vector3();
  private readonly startTurn = new Vector3();
  /** The arm with the sword as if its elbow was straight. */
  private readonly swordArm = new Euler(0, 0, 0, 'YXZ');
  /** From 0 (sword) to 1 (the rifle is held with both hands). */
  private rifleHold = 0;
  private lowLean = CRAWL_LEAN;

  constructor(
    private readonly arsenal: Arsenal,
    library: ModelLibrary,
  ) {
    this.rig = new PlayerRig(library);
    this.motion = new BodyMotion(this.rig);
    this.group = this.rig.group;
    this.group.rotation.order = 'YXZ';

    this.weapons = {
      sword: library.create(arsenal.sword.tuning.model),
      rifle: library.create(arsenal.rifle.tuning.model),
    };
    this.swordParts = new SwordParts(this.weapons.sword, arsenal);
    this.rifleParts = new RifleParts(this.weapons.rifle, arsenal);
    this.trail = new SwordTrail(arsenal.sword);
    this.shield = new SwordShield(arsenal.sword.tuning.color, SHIELD_SIZE);
    this.group.add(this.trail.mesh, this.shield.mesh);
    // The sword moves with the hand. The rifle follows your aim, and the hands follow the rifle.
    this.weapons.sword.position.copy(HAND);
    this.rig.arms.right.lower.add(this.weapons.sword);
    this.group.add(this.weapons.rifle);
  }

  applySettings(look: Readonly<CharacterLook>): void {
    this.rig.applyLook(look);
  }

  /** Where the rope leaves the left hand, in world space. */
  get hand(): Vector3 {
    return this.rig.hand('left');
  }

  /** Where the rifle's bolts come out, in world space. */
  get muzzle(): Vector3 {
    return this.weapons.rifle.localToWorld(new Vector3(...this.arsenal.rifle.tuning.muzzle));
  }

  update(pose: PlayerPose): void {
    const { rig, motion } = this;
    const { currentId } = this.arsenal;
    const lean = this.lean(pose);
    this.rifleHold = MathUtils.damp(this.rifleHold, Number(currentId === 'rifle'), STANCE_SPEED, pose.seconds);
    motion.update(pose, this.rifleHold);
    rig.body.rotation.y += RIFLE_STANCE * this.rifleHold * (1 - 0.7 * pose.crouch);

    for (const id of WEAPON_IDS) this.weapons[id].visible = id === currentId;
    this.swordParts.update(pose.seconds);
    this.trail.mesh.visible = false;
    this.shield.update(this.swordParts);
    let twist = 0;
    if (currentId === 'sword') twist = this.holdSword(pose.crouch, lean);
    else this.holdRifle(pose, lean);
    this.lookAhead(pose, lean, twist);
    this.group.updateMatrixWorld();
  }

  /** Points the left arm at the hook. Call after `update`. */
  reachFor(target: Vector3): void {
    this.rig.reach('left', this.group.worldToLocal(target.clone()), REACHING_ELBOW);
    this.group.updateMatrixWorld();
  }

  /** The head keeps looking where you aim, however the body turns. */
  private lookAhead({ pitch, crouch }: PlayerPose, lean: number, twist: number): void {
    const { head, body } = this.rig;
    const nod = pitch * NOD * (1 - crouch) - lean * HEAD_LIFT;
    const ahead = new Quaternion().setFromEuler(new Euler(nod, -twist, 0, 'YXZ'));
    head.quaternion.copy(body.quaternion).invert().multiply(ahead);
  }

  /** Puts the body in its place. Returns how far it leans. */
  private lean({ position, yaw, crouch, sliding, seconds }: PlayerPose): number {
    const goal = sliding ? SLIDE_LEAN : CRAWL_LEAN;
    // Nobody sees it turn while it stands up straight.
    this.lowLean = crouch > 0.1 ? MathUtils.damp(this.lowLean, goal, LEAN_SPEED, seconds) : goal;
    const lean = this.lowLean * crouch;
    const ahead = new Vector3(0, LYING_HEIGHT * crouch, -BODY_MIDDLE * Math.sin(lean));
    this.group.rotation.set(lean, yaw, 0);
    this.group.position.copy(position).add(ahead.applyAxisAngle(new Vector3(0, 1, 0), yaw));
    return lean;
  }

  /**
   * The cutting edge points away from the body, and goes first in every move. Returns how far
   * the body turns along.
   */
  private holdSword(crouch: number, wholeLean: number): number {
    // The arm makes up for everything above it that leans.
    const lean = wholeLean + this.motion.lean;
    const rightArm = this.rig.arms.right.upper;
    const forearm = this.rig.arms.right.lower;
    const { swingAge, swingCount } = this.arsenal.sword;
    const { sword } = this.weapons;
    if (swingCount !== this.swings) {
      this.swings = swingCount;
      this.startArm.setFromEuler(this.swordArm);
      this.startTurn.setFromEuler(sword.rotation);
    }
    const twist = this.twist(swingAge);
    this.group.rotation.y += twist;
    this.rig.body.updateMatrix();
    forearm.rotation.set(0, 0, 0);
    const [arm, turn] = this.swingPose(swingAge, crouch, lean);
    this.trail.update((age, points) => {
      const [armThen, turnThen] = this.swingPose(age, crouch, lean);
      rightArm.rotation.copy(armThen);
      sword.rotation.copy(turnThen);
      sword.updateWorldMatrix(true, false);
      for (const point of points) {
        this.group.worldToLocal(sword.localToWorld(point));
        // The body was turned less at that time.
        point.applyAxisAngle(UP, this.twist(age) - this.twist(swingAge));
      }
    });
    rightArm.rotation.copy(arm);
    sword.rotation.copy(turn);
    this.raiseGuard(crouch, wholeLean);
    this.swordArm.copy(rightArm.rotation);
    // A bent elbow moves the hand, but does not turn it. The arm is straight while it swings.
    const { windUp, recovery } = swingAt(swingAge, this.arsenal.sword.tuning.swing);
    // When you are low, a straight arm keeps the handle off the floor.
    const rest = REST_ELBOW * (1 - crouch) * (1 - windUp * (1 - recovery));
    const elbow = MathUtils.lerp(rest, GUARD_ELBOW, this.swordParts.guarding);
    rightArm.rotation.x -= elbow;
    forearm.rotation.x = elbow;
    return twist;
  }

  /** From where the arms and the sword are into the guard. */
  private raiseGuard(crouch: number, wholeLean: number): void {
    const { shield } = this;
    const { left, right } = this.rig.arms;
    const lean = wholeLean + this.motion.lean;
    const { sword } = this.weapons;
    const { guarding, jolt } = this.swordParts;
    if (guarding === 0) return;
    const raise = (arm: Object3D, guard: Vector3) => {
      const from = new Vector3().setFromEuler(arm.rotation);
      // An attack that is stopped pushes the arms back.
      const to = new Vector3(guard.x - lean - 0.25 * jolt, guard.y, guard.z);
      arm.rotation.setFromVector3(from.lerp(to, guarding));
    };
    raise(right.upper, GUARD_RIGHT_ARM);
    left.upper.rotation.x += left.lower.rotation.x;
    raise(left.upper, GUARD_LEFT_ARM);
    left.lower.rotation.x = MathUtils.lerp(left.lower.rotation.x, GUARD_ELBOW, guarding);
    left.upper.rotation.x -= left.lower.rotation.x;
    const upright = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -lean);
    const turn = right.upper.quaternion.clone().invert().multiply(upright).multiply(GUARD_TURN);
    sword.quaternion.slerp(turn, guarding);
    // The shield stands upright, however the body leans.
    upright.setFromAxisAngle(new Vector3(1, 0, 0), -wholeLean);
    const place = SHIELD.clone().setY(SHIELD.y + SHIELD_LIFT * crouch);
    shield.mesh.position.copy(place.applyQuaternion(upright)).add(CHEST);
    shield.mesh.rotation.x = -wholeLean;
  }

  /** How far the body turns along with a swing. */
  private twist(swingAge: number): number {
    const { sword } = this.arsenal;
    const { windUp, sweep, recovery } = swingAt(swingAge, sword.tuning.swing);
    return SWING_TWIST * swingSide(sword) * (2 * sweep - 1) * windUp * (1 - recovery);
  }

  /** The turns of the arm and of the sword in the hand. */
  private swingPose(swingAge: number, crouch: number, lean: number): [Euler, Euler] {
    const { sword } = this.arsenal;
    // Higher when you are low, to keep the hand off the floor. The blade does not turn with it.
    const raised = 0.5 * crouch;
    const restArm = new Vector3(0.7 + raised + SWORD_SWAY * this.motion.sway - lean, 0, 0);
    const restTurn = new Vector3(ALONG_ARM + 1.3 - raised, 0, -Math.PI / 2);
    const { windUp, sweep, recovery } = swingAt(swingAge, sword.tuning.swing);
    const side = swingSide(sword);
    const across = side * (2 * sweep - 1);
    // From high on the right to low on the left, and the same way back.
    const swingArm = new Vector3(1.45 - 0.45 * across - lean, ARM_TURN * across - ARM_OUTWARDS, 0);
    const swingTurn = new Vector3(ALONG_ARM, 0, side === 1 ? -Math.PI : 0);
    const arm = this.startArm.clone().lerp(swingArm, windUp).lerp(restArm, recovery);
    const turn = this.startTurn.clone().lerp(swingTurn, windUp).lerp(restTurn, recovery);
    return [new Euler(arm.x, arm.y, arm.z, 'YXZ'), new Euler(turn.x, turn.y, turn.z)];
  }

  /** The rifle points where you aim, and both hands go where it is held. */
  private holdRifle({ pitch, crouch, seconds }: PlayerPose, lean: number): void {
    const { rig } = this;
    const { rifle } = this.arsenal;
    const { strength, age } = rifle.lastShot;
    const kick = isFullPower(strength) ? 0.5 * recoilAt(age, rifle.tuning.recoil.time) : 0;
    this.rifleParts.update(seconds);
    const { raised, reach } = this.rifleParts;

    const { body } = rig;
    body.updateMatrix();
    const shoulders = new Vector3(0, SHOULDER_HEIGHT, 0).applyMatrix4(body.matrix);
    // Higher when you are low, to keep it off the floor.
    const place = RIFLE_PLACE.clone().setY(RIFLE_PLACE.y * (1 - crouch));
    const aim = new Quaternion().setFromEuler(new Euler(pitch + kick - lean, 0, 0));
    const model = this.weapons.rifle;
    model.position.copy(place.applyQuaternion(aim)).add(shoulders);
    model.quaternion.copy(aim).multiply(new Quaternion().setFromEuler(new Euler(-raised * 0.3, raised * 0.35, -raised * 0.5, 'YXZ')));
    model.updateMatrix();

    rig.reach('right', model.position, ELBOWS.right);
    // The left hand goes down to the belt for each battery.
    const foregrip = FOREGRIP.clone().applyMatrix4(model.matrix);
    const belt = BELT.clone().applyMatrix4(body.matrix);
    rig.reach('left', foregrip.lerp(belt, raised * (1 - reach)), ELBOWS.left);
  }
}
