import { MathUtils, Vector3, type Object3D } from 'three';
import { WEAPON_IDS, type Arsenal, type WeaponId } from '../combat/Arsenal';
import { WHIRL_SPEED } from '../combat/LaserSword';
import { recoilAt } from '../combat/recoil';
import { RifleParts } from '../combat/RifleParts';
import { isFullPower } from '../combat/SteamRifle';
import { SwordParts } from '../combat/SwordParts';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';

const MODEL = 'player';
const STRIDE_PER_METRE = 1.9;
const MAX_SWING = 0.8;
/**
 * How far the body leans when it is low, in radians. Forward to crawl, backward to slide. With
 * less, the hat would stick through a roof that you just fit under.
 */
const CRAWL_LEAN = -1.35;
const SLIDE_LEAN = 1.35;
/** The share of the lean that the head makes up for, to look ahead. */
const HEAD_LIFT = 0.35;
const LEAN_SPEED = 14;
/** From the feet to the middle of the body, which stays in place while the body leans. */
const BODY_MIDDLE = 0.9;
/** Keeps toes and backpack out of the floor. */
const LYING_HEIGHT = 0.15;
/** The hand, seen from the shoulder. */
const HAND = new Vector3(0, -0.56, 0);
/** Turns a weapon so that it points along the arm. */
const ALONG_ARM = -Math.PI / 2;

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
    this.rifleParts = new RifleParts(this.weapons.rifle, arsenal.rifle);
    for (const id of WEAPON_IDS) {
      this.weapons[id].position.copy(HAND);
      this.rightArm.add(this.weapons[id]);
    }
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
    if (this.arsenal.currentId === 'sword') this.holdSword(pose.crouch);
    else this.holdRifle(pose.pitch, pose.seconds);
    // The head and the weapon keep looking ahead.
    this.head.rotation.x = -lean * HEAD_LIFT;
    this.rightArm.rotation.x -= lean;
    if (this.arsenal.currentId === 'rifle') this.leftArm.rotation.x -= lean;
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
  private holdSword(crouch: number): void {
    const { progress, swingCount, blockAge } = this.arsenal.sword;
    const { sword } = this.weapons;
    if (blockAge !== null) {
      // The arm points ahead, and the blade whirls around it like a wheel.
      this.rightArm.rotation.set(1.5, 0.5, 0);
      sword.rotation.set(0, blockAge * WHIRL_SPEED, Math.PI);
      return;
    }
    if (progress === null) {
      // Higher when you are low, to keep the hand off the floor. The blade does not turn with it.
      const raised = 0.5 * crouch;
      this.rightArm.rotation.set(0.7 + raised, 0, 0);
      sword.rotation.set(ALONG_ARM + 1.3 - raised, 0, -Math.PI / 2);
      return;
    }
    const side = swingCount % 2 === 1 ? 1 : -1;
    sword.rotation.set(ALONG_ARM, 0, side === 1 ? Math.PI : 0);
    const across = 1 - 2 * MathUtils.smoothstep(progress, 0, 0.7);
    this.rightArm.rotation.set(1.45, -1.3 * side * across, 0);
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
