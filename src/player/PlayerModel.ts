import { Euler, MathUtils, Quaternion, Vector3, type Object3D } from 'three';
import { WEAPON_IDS, type Arsenal, type WeaponId } from '../combat/Arsenal';
import { CannonParts } from '../combat/CannonParts';
import { GauntletParts } from '../combat/GauntletParts';
import { turnSword } from '../combat/guardPose';
import { HammerParts } from '../combat/HammerParts';
import { hammerAt, mixPose, type HammerPoses } from '../combat/hammerPose';
import { recoilAt } from '../combat/recoil';
import { RifleParts } from '../combat/RifleParts';
import { isFullPower } from '../combat/SteamRifle';
import { swingAt, swingSide } from '../combat/swing';
import { SwordParts } from '../combat/SwordParts';
import { SwordShield } from '../combat/SwordShield';
import { SwordTrail } from '../combat/SwordTrail';
import type { ModelLibrary } from '../render/ModelLibrary';
import type { ArmorTuning } from './armor';
import { ArmorParts } from './ArmorParts';
import { BodyMotion, type Movement } from './BodyMotion';
import type { CharacterLook } from './characterLook';
import type { DrinkPose } from './drinkPose';
import { HAND, PlayerRig } from './PlayerRig';
import { PotionBottle } from './PotionBottle';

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
/**
 * How far the arm and the blade are raised, in radians: 0 is straight down. Ready to fight, at
 * ease, and while you look at the blade.
 */
const SWORD_READY = { arm: 0.7, blade: 2 };
const SWORD_EASE = { arm: 0.3, blade: 1.05 };
const SWORD_CHECK = { arm: 1.15, blade: 2.65 };
/** Turns the blade to see both sides. */
const CHECK_ROLL = 0.9;
/** With the rifle, the left shoulder is turned ahead. */
const RIFLE_STANCE = -0.8;
/** Added to your aim at ease, with the muzzle down to the left, and while you look at the rifle. */
const RIFLE_EASE = { pitch: -0.5, yaw: 0.5, roll: 0 };
const RIFLE_CHECK = { pitch: 0.35, yaw: 0.75, roll: -0.5 };
const STANCE_SPEED = 12;
/** Where the rifle is held, seen from the middle of the shoulders. It turns with your aim. */
const RIFLE_PLACE = new Vector3(0.15, -0.16, -0.27);
const SHOULDER_HEIGHT = 0.56;
/** Where the left hand holds the rifle, seen from its grip, and where the belt is. */
const FOREGRIP = new Vector3(-0.02, -0.01, -0.27);
const BELT = new Vector3(-0.16, 0.05, -0.2);
/** A single barrel of the cannon kicks this much, in radians. */
const CANNON_KICK = 0.3;
/** Where the hammer is held, seen from the middle of the shoulders, with its head and where it strikes. */
const HAMMER: HammerPoses = {
  rest: hammerAt(new Vector3(0.16, -0.36, -0.3), new Vector3(0.3, 0.8, -0.35), new Vector3(-0.3, -0.2, -1)),
  raised: hammerAt(new Vector3(0.2, 0.14, -0.16), new Vector3(0.3, 0.5, 0.8), new Vector3(-0.2, 0.8, -0.6)),
  over: hammerAt(new Vector3(0.12, 0.18, -0.38), new Vector3(0.15, 0.9, -0.4), new Vector3(-0.3, -0.4, -0.9)),
  ahead: hammerAt(new Vector3(0.05, -0.08, -0.48), new Vector3(0, 0.1, -1), new Vector3(-0.25, -1, -0.1)),
  struck: hammerAt(new Vector3(0, -0.36, -0.42), new Vector3(-0.15, -0.55, -0.82), new Vector3(-0.3, -0.9, 0.3)),
  steaming: hammerAt(new Vector3(0.26, -0.3, -0.18), new Vector3(0.45, 0.35, 0.75), new Vector3(-0.1, -0.9, 0.4)),
  flying: hammerAt(new Vector3(0.22, 0.08, -0.24), new Vector3(0.35, 0.75, 0.55), new Vector3(-0.2, 0.6, -0.8)),
};
/** At ease its head is up at the shoulder, and when you are low it points ahead. */
const HAMMER_EASE = hammerAt(new Vector3(0.18, -0.34, -0.24), new Vector3(0.25, 0.85, 0.42), new Vector3(0.1, -0.4, 1));
const HAMMER_LOW = hammerAt(new Vector3(0.14, 0.05, -0.36), new Vector3(0.05, 0.12, -1), new Vector3(-0.2, -1, 0));
/** Where the left hand holds it, seen from its grip. */
const HAMMER_END = new Vector3(0, 0, 0.26);
/**
 * The body goes along with a blow: how far it turns and bends, in radians, and how far the hips go
 * down and ahead, in metres. The first number is for the raised hammer, the second for the end.
 */
const HAMMER_TWIST = [-0.55, 0.35] as const;
const HAMMER_BEND = [0.2, -0.6] as const;
const HAMMER_DROP = [0.02, 0.16] as const;
const HAMMER_AHEAD = [-0.07, 0.12] as const;
/** Where the hand with the gauntlet is, seen from the middle of the shoulders: ready, at ease, looked at, and striking. */
const GAUNTLET_READY = new Vector3(0.36, -0.3, -0.3);
const GAUNTLET_EASE = new Vector3(0.42, -0.5, -0.1);
const GAUNTLET_CHECK = new Vector3(0.12, -0.08, -0.34);
const GAUNTLET_STRIKE = new Vector3(0.26, -0.02, -0.56);
const STRIKE_SPEED = 20;
const STRIKE_SECONDS = 0.35;
const ELBOWS = { left: new Vector3(-0.5, -1, 0.1), right: new Vector3(0.7, -1, 0.3) };
const REACHING_ELBOW = new Vector3(-0.6, -1, 0);
/** The mouth, seen from the neck. The bottle's neck goes there, along this way, seen from the head. */
const MOUTH = new Vector3(0, 0.1, -0.16);
const TO_MOUTH = new Vector3(0.38, -0.1, 0.9).normalize();
/** From the hand to the opening of the bottle, in metres. */
const BOTTLE_NECK = 0.19;
/** Where the left hand holds the potion up, seen from the middle of the shoulders. */
const POTION_SHOWN = new Vector3(-0.12, -0.08, -0.36);
const DRINKING_ELBOW = new Vector3(-0.7, -1, -0.1);
/** The head goes back to drink, in radians. */
const HEAD_BACK = 0.3;
const GRAB_SPEED = 22;
/** The share of your aim up or down that the head follows. */
const NOD = 0.5;
/** Turning faster than this, in radians per second, you are not at ease. */
const CALM_TURN = 0.15;

export interface PlayerPose extends Movement {
  position: Vector3;
  yaw: number;
  pitch: number;
  /** Null while you are not drinking. */
  drink: DrinkPose | null;
}

/** Your character as seen in third person. */
export class PlayerModel {
  readonly group: Object3D;
  readonly armor: ArmorParts;
  private readonly rig: PlayerRig;
  private readonly motion: BodyMotion;
  private readonly weapons: Record<WeaponId, Object3D>;
  private readonly swordParts: SwordParts;
  private readonly rifleParts: RifleParts;
  private readonly gauntletParts: GauntletParts;
  private readonly hammerParts: HammerParts;
  private readonly cannonParts: CannonParts;
  /** From 0 (at rest) to 1 (stretched out to attack). */
  private striking = 0;
  private readonly trail: SwordTrail;
  private readonly shield: SwordShield;
  private swings = 0;
  /** The turns of the arm and of the sword when the latest swing began. */
  private readonly startArm = new Vector3();
  private readonly startTurn = new Vector3();
  /** The arm with the sword as if its elbow was straight. */
  private readonly swordArm = new Euler(0, 0, 0, 'YXZ');
  /** From 0 (sword) to 1 (a gun is held with both hands). */
  private gunHold = 0;
  private lowLean = CRAWL_LEAN;
  private lastYaw = 0;
  private lastPitch = 0;
  private readonly bottle: PotionBottle;
  /** From 0 (the left hand does something else) to 1 (it has the potion). */
  private onPotion = 0;

  constructor(
    private readonly arsenal: Arsenal,
    library: ModelLibrary,
    potionModel: string,
    armorTuning: ArmorTuning,
  ) {
    this.rig = new PlayerRig(library);
    this.armor = new ArmorParts(this.rig, library, armorTuning);
    this.motion = new BodyMotion(this.rig);
    this.group = this.rig.group;
    this.group.rotation.order = 'YXZ';

    this.weapons = {
      sword: library.create(arsenal.sword.tuning.model),
      rifle: library.create(arsenal.rifle.tuning.model),
      gauntlet: library.create(arsenal.gauntlet.tuning.model),
      hammer: library.create(arsenal.hammer.tuning.model),
      cannon: library.create(arsenal.cannon.tuning.model),
    };
    this.swordParts = new SwordParts(this.weapons.sword, arsenal);
    this.rifleParts = new RifleParts(this.weapons.rifle, arsenal);
    this.gauntletParts = new GauntletParts(this.weapons.gauntlet, arsenal.gauntlet.tuning, arsenal.gauntlet);
    this.hammerParts = new HammerParts(this.weapons.hammer, arsenal);
    this.cannonParts = new CannonParts(this.weapons.cannon, arsenal);
    this.trail = new SwordTrail(arsenal.sword);
    this.shield = new SwordShield(arsenal.sword.tuning.color, SHIELD_SIZE);
    this.group.add(this.trail.mesh, this.shield.mesh, this.hammerParts.trail.mesh);
    // The sword moves with the hand. The guns follow your aim, and the hands follow them and the hammer.
    this.weapons.sword.position.copy(HAND);
    this.rig.arms.right.lower.add(this.weapons.sword, this.weapons.gauntlet);
    this.group.add(this.weapons.rifle, this.weapons.hammer, this.weapons.cannon);
    this.bottle = new PotionBottle(library, potionModel);
    this.group.add(this.bottle.model);
  }

  applySettings(look: Readonly<CharacterLook>): void {
    this.rig.applyLook(look);
  }

  /** Where the rope leaves the left hand, in world space. */
  get hand(): Vector3 {
    return this.rig.hand('left');
  }

  /** Where bolts and lightning come out, in world space. */
  get muzzle(): Vector3 {
    if (this.arsenal.currentId === 'gauntlet') return this.gauntletParts.muzzle;
    const gun = this.arsenal.currentId === 'cannon' ? 'cannon' : 'rifle';
    return this.weapons[gun].localToWorld(new Vector3(...this.arsenal[gun].tuning.muzzle));
  }

  update(pose: PlayerPose): void {
    const { rig, motion } = this;
    const { currentId } = this.arsenal;
    const lean = this.lean(pose);
    const hasGun = currentId === 'rifle' || currentId === 'cannon';
    this.gunHold = MathUtils.damp(this.gunHold, Number(hasGun), STANCE_SPEED, pose.seconds);
    motion.update({ ...pose, busy: pose.busy || this.handlesWeapon(pose) }, this.gunHold);
    rig.body.rotation.y += RIFLE_STANCE * this.gunHold * (1 - 0.7 * pose.crouch) * (1 - 0.4 * motion.idle.ease);

    for (const id of WEAPON_IDS) this.weapons[id].visible = id === currentId;
    this.swordParts.update(pose.seconds);
    this.gauntletParts.update(pose.seconds, currentId === 'gauntlet');
    this.hammerParts.update(pose.seconds);
    this.cannonParts.update(pose.seconds);
    this.trail.mesh.visible = false;
    this.hammerParts.trail.mesh.visible = false;
    this.shield.update(this.swordParts);
    let twist = 0;
    if (currentId === 'sword') twist = this.holdSword(pose.crouch, lean);
    else if (currentId === 'rifle') this.holdRifle(pose, lean);
    else if (currentId === 'cannon') this.holdCannon(pose, lean);
    else if (currentId === 'hammer') this.holdHammer(pose, lean);
    else this.holdGauntlet(pose, lean);
    this.lookAhead(pose, lean, twist);
    this.group.updateMatrixWorld();
    this.holdPotion(pose);
  }

  /** The left hand takes a potion from the belt to the mouth, and puts the empty bottle back. */
  private holdPotion({ drink, seconds }: PlayerPose): void {
    const { rig, group, bottle } = this;
    this.onPotion = MathUtils.damp(this.onPotion, Number(drink !== null), GRAB_SPEED, seconds);
    bottle.update(drink);
    if (this.onPotion < 0.01) return;
    const seenFromGroup = (part: Object3D, point: Vector3) => group.worldToLocal(part.localToWorld(point.clone()));
    const { raised, tipped, gulp } = drink ?? { raised: 0, tipped: 0, gulp: 0 };
    rig.head.rotateX(HEAD_BACK * tipped);
    rig.head.updateMatrixWorld();

    const toMouth = TO_MOUTH.clone();
    toMouth.y -= 0.12 * gulp;
    const atMouth = seenFromGroup(rig.head, MOUTH.clone().addScaledVector(toMouth, -BOTTLE_NECK));
    const shown = seenFromGroup(rig.body, POTION_SHOWN.clone().add(new Vector3(0, SHOULDER_HEIGHT, 0)));
    const hand = seenFromGroup(rig.body, BELT).lerp(shown, raised).lerp(atMouth, tipped * raised);
    const before = group.worldToLocal(rig.hand('left'));
    rig.reach('left', before.lerp(hand, this.onPotion), DRINKING_ELBOW);
    group.updateMatrixWorld();

    const neck = seenFromGroup(rig.head, MOUTH).sub(atMouth).normalize();
    const upright = new Vector3(0, 1, 0);
    const tip = new Quaternion().setFromUnitVectors(upright, neck);
    bottle.model.quaternion.identity().slerp(tip, tipped);
    bottle.model.position.copy(group.worldToLocal(rig.hand('left')));
    bottle.model.updateMatrixWorld();
  }

  /** True while you aim somewhere else, reload or draw a weapon. */
  private handlesWeapon({ yaw, pitch, seconds }: PlayerPose): boolean {
    const turned = Math.abs(yaw - this.lastYaw) + Math.abs(pitch - this.lastPitch);
    this.lastYaw = yaw;
    this.lastPitch = pitch;
    const { currentId } = this.arsenal;
    const reloads = (currentId === 'rifle' && this.rifleParts.raised > 0.01) || (currentId === 'cannon' && this.cannonParts.raised > 0.01);
    return turned > CALM_TURN * seconds || reloads || this.arsenal.drawn < 1;
  }

  /** Points the left arm at the hook. Call after `update`. */
  reachFor(target: Vector3): void {
    this.rig.reach('left', this.group.worldToLocal(target.clone()), REACHING_ELBOW);
    this.group.updateMatrixWorld();
  }

  /** The head keeps looking where you aim, however the body turns. At ease it looks around. */
  private lookAhead({ pitch, crouch }: PlayerPose, lean: number, twist: number): void {
    const { head, body } = this.rig;
    const { x: down, y: aside } = head.rotation;
    const nod = pitch * NOD * (1 - crouch) - lean * HEAD_LIFT;
    const ahead = new Quaternion().setFromEuler(new Euler(nod + down, aside - twist, 0, 'YXZ'));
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
    const { ease, check, breath } = this.motion.idle;
    const held = (part: 'arm' | 'blade') =>
      MathUtils.lerp(MathUtils.lerp(SWORD_READY[part], SWORD_EASE[part], ease), SWORD_CHECK[part], check);
    // Higher when you are low, to keep the hand off the floor. The blade does not turn with it.
    const raised = 0.5 * crouch;
    const restArm = new Vector3(held('arm') + raised + SWORD_SWAY * this.motion.sway + 0.03 * breath * ease - lean, 0, 0);
    const roll = CHECK_ROLL * this.motion.idle.turnOver;
    const restTurn = new Vector3(ALONG_ARM + held('blade') - held('arm') - raised, 0, roll - Math.PI / 2);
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

  /** The arm with the gauntlet is half raised, and reaches to where you aim when it strikes. */
  private holdGauntlet({ pitch, crouch, seconds }: PlayerPose, lean: number): void {
    const { rig } = this;
    const { gauntlet } = this.arsenal;
    const strikes = gauntlet.zapping || gauntlet.strikeAge < STRIKE_SECONDS;
    this.striking = MathUtils.damp(this.striking, Number(strikes), STRIKE_SPEED, seconds);
    const { body } = rig;
    body.updateMatrix();
    const shoulders = new Vector3(0, SHOULDER_HEIGHT, 0).applyMatrix4(body.matrix);
    const { ease, check, breath } = this.motion.idle;
    const kick = 0.08 * Math.max(0, 1 - gauntlet.strikeAge / 0.14);
    const aim = new Quaternion().setFromEuler(new Euler(pitch - lean, 0, 0));
    const strike = GAUNTLET_STRIKE.clone().setZ(GAUNTLET_STRIKE.z + kick).applyQuaternion(aim);
    // Higher when you are low, to keep the hand off the floor.
    const rest = GAUNTLET_READY.clone().lerp(GAUNTLET_EASE, ease * (1 - check)).lerp(GAUNTLET_CHECK, check);
    rest.y += 0.02 * breath * ease + 0.35 * crouch;
    rest.z -= 0.1 * this.motion.sway;
    rest.applyQuaternion(new Quaternion().setFromEuler(new Euler(-lean, 0, 0)));
    rig.reach('right', rest.lerp(strike, this.striking).add(shoulders), ELBOWS.right);
  }

  /** Both hands swing the hammer, and the body turns along. */
  private holdHammer({ crouch }: PlayerPose, lean: number): void {
    const { rig, hammerParts } = this;
    const { body } = rig;
    const { ease, breath } = this.motion.idle;
    const poses = { ...HAMMER, rest: mixPose(HAMMER.rest, HAMMER_EASE, ease) };
    const { position, turn } = mixPose(hammerParts.pose(poses), HAMMER_LOW, 0.8 * crouch);
    const { effort, slide, trail } = hammerParts;
    const share = ([raised, struck]: readonly [number, number]) => (effort < 0 ? -effort * raised : effort * struck) * (1 - crouch);
    this.motion.brace(share(HAMMER_DROP), share(HAMMER_AHEAD));
    body.rotation.y += share(HAMMER_TWIST);
    body.rotation.x += share(HAMMER_BEND);
    body.updateMatrix();
    const shoulders = new Vector3(0, SHOULDER_HEIGHT, 0).applyMatrix4(body.matrix);
    position.y += 0.012 * breath * ease;
    position.z -= 0.05 * this.motion.sway;
    const upright = new Quaternion().setFromEuler(new Euler(-lean, 0, 0));
    const model = this.weapons.hammer;
    model.position.copy(position.applyQuaternion(upright)).add(shoulders);
    model.quaternion.copy(upright).multiply(turn);
    model.updateMatrix();
    trail.mesh.position.copy(shoulders);
    trail.mesh.quaternion.copy(upright);
    rig.reach('right', new Vector3(0, 0, -slide).applyMatrix4(model.matrix), ELBOWS.right);
    rig.reach('left', HAMMER_END.clone().applyMatrix4(model.matrix), ELBOWS.left);
  }

  private holdRifle(pose: PlayerPose, lean: number): void {
    const { rifle } = this.arsenal;
    const { strength, age } = rifle.lastShot;
    const kick = isFullPower(strength) ? 0.5 * recoilAt(age, rifle.tuning.recoil.time) : 0;
    this.rifleParts.update(pose.seconds);
    const { raised, reach } = this.rifleParts;
    // The left hand goes down to the belt for each battery.
    this.holdGun(pose, lean, { model: this.weapons.rifle, kick, raised, foregrip: FOREGRIP, atBelt: raised * (1 - reach) });
  }

  private holdCannon(pose: PlayerPose, lean: number): void {
    const { barrels, age } = this.arsenal.cannon.lastShot;
    const kick = CANNON_KICK * barrels * recoilAt(age, this.arsenal.cannon.tuning.recoil.time);
    const { raised, reach, foregrip, shellPlace } = this.cannonParts;
    this.holdGun(pose, lean, { model: this.weapons.cannon, kick, raised, foregrip: foregrip.lerp(shellPlace, reach), atBelt: 0 });
  }

  /**
   * A gun points where you aim, and both hands go where it is held. `foregrip` is where the left
   * one goes, seen from the gun, and `atBelt` how far it is at the belt instead, from 0 to 1.
   */
  private holdGun(
    { pitch, crouch }: PlayerPose,
    lean: number,
    { model, kick, raised, foregrip, atBelt }: { model: Object3D; kick: number; raised: number; foregrip: Vector3; atBelt: number },
  ): void {
    const { rig } = this;
    const { body } = rig;
    body.updateMatrix();
    const shoulders = new Vector3(0, SHOULDER_HEIGHT, 0).applyMatrix4(body.matrix);
    // Higher when you are low, to keep it off the floor.
    const place = RIFLE_PLACE.clone().setY(RIFLE_PLACE.y * (1 - crouch));
    const { ease, check } = this.motion.idle;
    const relaxed = (turn: 'pitch' | 'yaw' | 'roll') => MathUtils.lerp(RIFLE_EASE[turn] * ease, RIFLE_CHECK[turn], check);
    const up = pitch * (1 - ease) + kick - lean + relaxed('pitch');
    const aim = new Quaternion().setFromEuler(new Euler(up, relaxed('yaw'), relaxed('roll'), 'YXZ'));
    model.position.copy(place.applyQuaternion(aim)).add(shoulders);
    model.quaternion.copy(aim).multiply(new Quaternion().setFromEuler(new Euler(-raised * 0.3, raised * 0.35, -raised * 0.5, 'YXZ')));
    model.updateMatrix();

    rig.reach('right', model.position, ELBOWS.right);
    const left = foregrip.clone().applyMatrix4(model.matrix);
    const belt = BELT.clone().applyMatrix4(body.matrix);
    rig.reach('left', left.lerp(belt, atBelt), ELBOWS.left);
  }
}
