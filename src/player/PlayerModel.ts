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
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import { applyLook, PLAYER_MODEL as MODEL, type CharacterLook } from './characterLook';

const STRIDE_PER_METRE = 1.9;
const MAX_SWING = 0.8;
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
/** The hand, seen from the shoulder. */
const HAND = new Vector3(0, -0.56, 0);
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
const GUARD_TURN = turnSword(new Vector3(-0.85, 0.5, -0.1), new Vector3(0, 0.3, -1));
const CHEST = new Vector3(0, 1.25, 0);
/** Seen from the chest. It is higher when you lie down, to keep it off the floor. */
const SHIELD = new Vector3(0, -0.1, -1.05);
const SHIELD_LIFT = 0.5;
const SHIELD_SIZE = 0.85;

export interface PlayerPose {
  position: Vector3;
  yaw: number;
  pitch: number;
  speed: number;
  grounded: boolean;
  /** From 0 (upright) to 1 (as low as possible). */
  crouch: number;
  sliding: boolean;
  /** Seconds since the last picture. 0 while paused. */
  seconds: number;
}

/** Your character as seen in third person. */
export class PlayerModel {
  readonly group: Object3D;
  private readonly head: Object3D;
  private readonly leftLeg: Object3D;
  private readonly rightLeg: Object3D;
  private readonly leftArm: Object3D;
  private readonly rightArm: Object3D;
  private readonly weapons: Record<WeaponId, Object3D>;
  private readonly swordParts: SwordParts;
  private readonly rifleParts: RifleParts;
  private readonly trail: SwordTrail;
  private readonly shield: SwordShield;
  private swings = 0;
  /** The turns of the arm and of the sword when the latest swing began. */
  private readonly startArm = new Vector3();
  private readonly startTurn = new Vector3();
  private stride = 0;
  private lowLean = CRAWL_LEAN;

  constructor(
    private readonly arsenal: Arsenal,
    library: ModelLibrary,
  ) {
    this.group = library.create(MODEL);
    this.group.rotation.order = 'YXZ';
    this.head = findPart(this.group, 'head', MODEL);
    this.leftLeg = findPart(this.group, 'left_leg', MODEL);
    this.rightLeg = findPart(this.group, 'right_leg', MODEL);
    this.leftArm = findPart(this.group, 'left_arm', MODEL);
    this.rightArm = findPart(this.group, 'right_arm', MODEL);
    this.leftArm.rotation.order = 'YXZ';
    this.rightArm.rotation.order = 'YXZ';

    this.weapons = {
      sword: library.create(arsenal.sword.tuning.model),
      rifle: library.create(arsenal.rifle.tuning.model),
    };
    this.swordParts = new SwordParts(this.weapons.sword, arsenal);
    this.rifleParts = new RifleParts(this.weapons.rifle, arsenal);
    this.trail = new SwordTrail(arsenal.sword);
    this.shield = new SwordShield(arsenal.sword.tuning.color, SHIELD_SIZE);
    this.group.add(this.trail.mesh, this.shield.mesh);
    for (const id of WEAPON_IDS) {
      this.weapons[id].position.copy(HAND);
      this.rightArm.add(this.weapons[id]);
    }
  }

  applySettings(look: Readonly<CharacterLook>): void {
    applyLook(this.group, look);
  }

  /** Where the rope leaves the left hand, in world space. */
  get hand(): Vector3 {
    return this.leftArm.localToWorld(HAND.clone());
  }

  /** Where the rifle's bolts come out, in world space. */
  get muzzle(): Vector3 {
    return this.weapons.rifle.localToWorld(new Vector3(...this.arsenal.rifle.tuning.muzzle));
  }

  update(pose: PlayerPose): void {
    const lean = this.lean(pose);

    this.stride += pose.speed * STRIDE_PER_METRE * pose.seconds;
    const swing = pose.grounded
      ? Math.sin(this.stride) * Math.min(MAX_SWING, pose.speed * 0.12)
      : MAX_SWING * 0.5;
    const step = pose.sliding ? 0 : swing * (1 - 0.7 * pose.crouch);
    this.leftLeg.rotation.x = step;
    this.rightLeg.rotation.x = -step;
    this.leftArm.rotation.set(-step, 0, 0);

    for (const id of WEAPON_IDS) this.weapons[id].visible = id === this.arsenal.currentId;
    this.swordParts.update(pose.seconds);
    this.trail.mesh.visible = false;
    this.shield.update(this.swordParts);
    this.head.rotation.y = 0;
    if (this.arsenal.currentId === 'sword') this.holdSword(pose.crouch, lean);
    else this.holdRifle(pose.pitch, pose.seconds);
    // The head and the weapon keep looking ahead.
    this.head.rotation.x = -lean * HEAD_LIFT;
    if (this.arsenal.currentId === 'rifle') {
      this.rightArm.rotation.x -= lean;
      this.leftArm.rotation.x -= lean;
    }
    this.group.updateMatrixWorld();
  }

  /** Points the left arm at the hook. Call after `update`. */
  reachFor(target: Vector3): void {
    const local = this.group.worldToLocal(target.clone()).sub(this.leftArm.position);
    this.leftArm.rotation.set(Math.atan2(-local.z, -local.y), 0, 0);
    this.group.updateMatrixWorld();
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

  /** The cutting edge points away from the body, and goes first in every move. */
  private holdSword(crouch: number, lean: number): void {
    const { swingAge, swingCount } = this.arsenal.sword;
    const { sword } = this.weapons;
    if (swingCount !== this.swings) {
      this.swings = swingCount;
      this.startArm.setFromEuler(this.rightArm.rotation);
      this.startTurn.setFromEuler(sword.rotation);
    }
    // The body turns along, but the head keeps looking ahead.
    const twist = this.twist(swingAge);
    this.group.rotation.y += twist;
    this.head.rotation.y = -twist;
    const [arm, turn] = this.swingPose(swingAge, crouch, lean);
    this.trail.update((age, points) => {
      const [armThen, turnThen] = this.swingPose(age, crouch, lean);
      this.rightArm.rotation.copy(armThen);
      sword.rotation.copy(turnThen);
      sword.updateWorldMatrix(true, false);
      for (const point of points) {
        this.group.worldToLocal(sword.localToWorld(point));
        // The body was turned less at that time.
        point.applyAxisAngle(UP, this.twist(age) - this.twist(swingAge));
      }
    });
    this.rightArm.rotation.copy(arm);
    sword.rotation.copy(turn);
    this.raiseGuard(crouch, lean);
  }

  /** From where the arms and the sword are into the guard. */
  private raiseGuard(crouch: number, lean: number): void {
    const { leftArm, rightArm, shield } = this;
    const { sword } = this.weapons;
    const { guarding, jolt } = this.swordParts;
    if (guarding === 0) return;
    const raise = (arm: Object3D, guard: Vector3) => {
      const from = new Vector3().setFromEuler(arm.rotation);
      // An attack that is stopped pushes the arms back.
      const to = new Vector3(guard.x - lean - 0.25 * jolt, guard.y, guard.z);
      arm.rotation.setFromVector3(from.lerp(to, guarding));
    };
    raise(rightArm, GUARD_RIGHT_ARM);
    raise(leftArm, GUARD_LEFT_ARM);
    const upright = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -lean);
    const turn = rightArm.quaternion.clone().invert().multiply(upright).multiply(GUARD_TURN);
    sword.quaternion.slerp(turn, guarding);
    // The shield stands upright, however the body leans.
    const place = SHIELD.clone().setY(SHIELD.y + SHIELD_LIFT * crouch);
    shield.mesh.position.copy(place.applyQuaternion(upright)).add(CHEST);
    shield.mesh.rotation.x = -lean;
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
    const restArm = new Vector3(0.7 + raised - lean, 0, 0);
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

  private holdRifle(pitch: number, seconds: number): void {
    const { rifle } = this.arsenal;
    const { strength, age } = rifle.lastShot;
    const kick = isFullPower(strength) ? 0.5 * recoilAt(age, rifle.tuning.recoil.time) : 0;
    this.rifleParts.update(seconds);
    const { raised, reach } = this.rifleParts;
    this.rightArm.rotation.set(Math.PI / 2 + pitch + kick - raised * 0.3, raised * 0.35, 0);
    this.weapons.rifle.rotation.set(ALONG_ARM, 0, -raised * 0.5);
    // The left hand goes down to the belt for each battery.
    this.leftArm.rotation.set(1.3 + pitch + kick - raised * 0.3 - raised * (1 - reach) * 0.8, -0.6, 0);
  }
}
