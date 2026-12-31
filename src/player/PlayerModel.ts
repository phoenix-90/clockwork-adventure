import { Euler, MathUtils, Quaternion, Vector3, type Object3D } from 'three';
import { WEAPON_IDS, type Arsenal, type WeaponId } from '../combat/Arsenal';
import { BombParts } from '../combat/BombParts';
import { BowParts } from '../combat/BowParts';
import { CannonParts } from '../combat/CannonParts';
import { ChainParts } from '../combat/ChainParts';
import { FistsParts, type FistPoses } from '../combat/FistsParts';
import { GauntletParts } from '../combat/GauntletParts';
import { GramophoneParts } from '../combat/GramophoneParts';
import { turnSword } from '../combat/guardPose';
import { HammerParts } from '../combat/HammerParts';
import type { BlowMotion } from '../combat/BlowMotion';
import { hammerAt, mixPose, type HammerPose, type HammerPoses } from '../combat/hammerPose';
import { recoilAt } from '../combat/recoil';
import { RevolverParts } from '../combat/RevolverParts';
import { RifleParts } from '../combat/RifleParts';
import { SawParts } from '../combat/SawParts';
import { isFullPower } from '../combat/SteamRifle';
import { swingAt, swingSide } from '../combat/swing';
import { SwordParts } from '../combat/SwordParts';
import { SwordShield } from '../combat/SwordShield';
import { SwordTrail } from '../combat/SwordTrail';
import { ThrowerParts } from '../combat/ThrowerParts';
import { LanceParts } from '../combat/LanceParts';
import { MagnetParts } from '../combat/MagnetParts';
import { UmbrellaParts } from '../combat/UmbrellaParts';
import { WrenchParts } from '../combat/WrenchParts';
import { heldAt, mixHeld, turnOf, type HeldPose } from '../render/heldPose';
import type { ModelLibrary } from '../render/ModelLibrary';
import type { ArmorTuning } from './armor';
import { ArmorParts } from './ArmorParts';
import { BodyMotion, type Movement } from './BodyMotion';
import type { PlayerLook } from './outfitLook';
import type { DrinkPose } from './drinkPose';
import { HAND, PlayerRig } from './PlayerRig';
import { CoinPouch } from './CoinPouch';
import { PotionBottle } from './PotionBottle';
import { placeStunt, poseStunt } from './stunts';
import type { Stunt } from '../mech/PilotPath';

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
/** Each saw kicks this much, in radians, for so many seconds. */
const SAW_KICK = 0.16;
const SAW_KICK_SECONDS = 0.25;
/**
 * Where the hand with the chain blade is, seen from the middle of the shoulders: ready, at ease, on both sides
 * of a sweep, and after a throw. `pitch` and `yaw` are how the handle is turned, in radians.
 */
const CHAIN_READY = { place: new Vector3(0.34, -0.34, -0.28), pitch: 0.35, yaw: 0.2 };
const CHAIN_EASE = { place: new Vector3(0.36, -0.5, -0.06), pitch: -0.75, yaw: 0 };
const CHAIN_RIGHT = { place: new Vector3(0.56, -0.06, -0.22), pitch: 0.05, yaw: -1.1 };
const CHAIN_LEFT = { place: new Vector3(-0.14, -0.12, -0.5), pitch: 0, yaw: 1.1 };
const CHAIN_THROWN = { place: new Vector3(0.2, -0.04, -0.58), pitch: 0, yaw: 0 };
/** How far the body turns along with a sweep of the chain, in radians. */
const CHAIN_TWIST = 0.45;
/** Where the hand with the revolver is, seen from the middle of the shoulders: aimed, at ease, and while you reload. */
const REVOLVER_AIMED = { place: new Vector3(0.2, -0.1, -0.5), pitch: 0, yaw: 0, roll: 0 };
const REVOLVER_EASE = { place: new Vector3(0.34, -0.44, -0.2), pitch: -0.55, yaw: 0.1, roll: 0 };
const REVOLVER_RELOAD = { place: new Vector3(0.14, -0.26, -0.34), pitch: 0.45, yaw: 0.45, roll: -0.35 };
const REVOLVER_KICK = 0.45;
/** With the revolver, the right shoulder is turned a little ahead. In radians. */
const REVOLVER_STANCE = 0.3;
/** The left hand right after it flicked a coin up, seen from the middle of the shoulders. */
const COIN_TOSSED = new Vector3(-0.2, 0.02, -0.42);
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
/** The wrench is swung in the same way, and goes to the floor to build. */
const WRENCH: HammerPoses = { ...HAMMER, steaming: hammerAt(new Vector3(0.1, -0.42, -0.36), new Vector3(-0.05, -0.66, -0.75), new Vector3(-0.3, -0.8, 0.5)) };
/** A bomb kicks this much, in radians, for so many seconds. The steam and the fire of the thrower do, too. */
const BOMB_KICK = 0.25;
const BOMB_KICK_SECONDS = 0.3;
const STEAM_KICK = 0.25;
const FIRE_KICK = 0.03;
/**
 * One hand holds the umbrella, seen from the middle of the shoulders: ready, at ease with its tip down, stretched out,
 * and open.
 */
const UMBRELLA = { ready: heldAt(0.32, -0.36, -0.28, 0.3, 0.25), ease: heldAt(0.36, -0.44, -0.14, -0.78, 0.1), thrust: heldAt(0.14, -0.08, -0.62), open: heldAt(0.14, -0.2, -0.36, 0.05, 0.05) };
/** The left hand holds the bow: drawn or ready, and at ease. */
const BOW = { ready: heldAt(-0.04, -0.05, -0.52, 0, 0, -0.18), ease: heldAt(-0.34, -0.5, -0.2, -0.75, 0.25, -0.3) };
const DRILL_KICK = 0.05;
/** These kick so much, in radians. */
const MAGNET_KICK = 0.2;
const GRAMOPHONE_KICK = 0.1;
/** Both fists are up in front of the chest, seen from the middle of the shoulders. At ease they hang down. */
const FISTS: FistPoses & { ease: HeldPose } = {
  guard: heldAt(0.2, -0.14, -0.36, 0.5, 0.25, -0.15),
  ease: heldAt(0.36, -0.52, -0.1, -0.9, 0.05, 0.05),
  out: heldAt(0.08, -0.02, -0.68, 0, 0.05, -0.9),
  low: heldAt(0.24, -0.44, -0.24, -0.3, 0.1, 0.1),
  up: heldAt(0.1, 0.26, -0.5, 1.2, 0.05, 0),
};
/** How far the body turns along with a punch, in radians. */
const PUNCH_TWIST = 0.42;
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
  /** What you do on the way into the mech or out of it. Your weapon is put away then. */
  stunt?: Stunt | null;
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
  private readonly sawParts: SawParts;
  private readonly chainParts: ChainParts;
  private readonly revolverParts: RevolverParts;
  private readonly throwerParts: ThrowerParts;
  private readonly bombParts: BombParts;
  private readonly wrenchParts: WrenchParts;
  private readonly bowParts: BowParts;
  private readonly umbrellaParts: UmbrellaParts;
  private readonly lanceParts: LanceParts;
  private readonly magnetParts: MagnetParts;
  private readonly fistsParts: FistsParts;
  private readonly gramophoneParts: GramophoneParts;
  private readonly pouch: CoinPouch;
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

    this.weapons = Object.fromEntries(WEAPON_IDS.map((id) => [id, library.create(arsenal[id].tuning.model)])) as Record<WeaponId, Object3D>;
    this.swordParts = new SwordParts(this.weapons.sword, arsenal);
    this.rifleParts = new RifleParts(this.weapons.rifle, arsenal);
    this.gauntletParts = new GauntletParts(this.weapons.gauntlet, arsenal.gauntlet.tuning, arsenal.gauntlet);
    this.hammerParts = new HammerParts(this.weapons.hammer, arsenal);
    this.cannonParts = new CannonParts(this.weapons.cannon, arsenal);
    this.sawParts = new SawParts(this.weapons.saws, arsenal);
    this.chainParts = new ChainParts(this.weapons.chain, arsenal);
    this.revolverParts = new RevolverParts(this.weapons.revolver, arsenal);
    this.throwerParts = new ThrowerParts(this.weapons.thrower, arsenal);
    this.bombParts = new BombParts(this.weapons.bombs, arsenal);
    this.wrenchParts = new WrenchParts(this.weapons.wrench, arsenal);
    this.bowParts = new BowParts(this.weapons.bow, arsenal);
    this.umbrellaParts = new UmbrellaParts(this.weapons.umbrella, arsenal);
    this.lanceParts = new LanceParts(this.weapons.lance, arsenal);
    this.magnetParts = new MagnetParts(this.weapons.magnet, arsenal);
    this.fistsParts = new FistsParts(this.weapons.fists, arsenal);
    this.gramophoneParts = new GramophoneParts(this.weapons.gramophone, arsenal);
    this.pouch = new CoinPouch(library, arsenal.revolver.tuning.coin.pouch, this.rig);
    this.trail = new SwordTrail(arsenal.sword);
    this.shield = new SwordShield(arsenal.sword.tuning.color, SHIELD_SIZE);
    this.group.add(this.trail.mesh, this.shield.mesh, this.hammerParts.motion.trail.mesh, this.wrenchParts.motion.trail.mesh);
    // The sword moves with the hand. The guns follow your aim, and the hands follow them and the hammer.
    this.weapons.sword.position.copy(HAND);
    this.rig.arms.right.lower.add(this.weapons.sword, this.weapons.gauntlet);
    const { sword, gauntlet, ...others } = this.weapons;
    this.group.add(...Object.values(others));
    this.bottle = new PotionBottle(library, potionModel);
    this.group.add(this.bottle.model);
  }

  applySettings(look: Readonly<PlayerLook>): void {
    this.rig.applyLook(look);
  }

  /** Where bolts and lightning come out, in world space. */
  get muzzle(): Vector3 {
    const { currentId } = this.arsenal;
    if (currentId === 'gauntlet') return this.gauntletParts.muzzle;
    const gun = currentId === 'sword' || currentId === 'hammer' || currentId === 'wrench' || currentId === 'fists' ? 'rifle' : currentId;
    return this.weapons[gun].localToWorld(new Vector3(...this.arsenal[gun].tuning.muzzle));
  }

  /** The middle of the hand that throws the coins, in world space. */
  get coinHand(): Vector3 {
    return this.rig.hand('left');
  }

  update(pose: PlayerPose): void {
    const { rig, motion } = this;
    this.pouch.update(this.arsenal.carried.includes('revolver'), this.arsenal.revolver.pouch);
    if (pose.stunt) {
      this.perform(pose, pose.stunt);
      return;
    }
    const { currentId } = this.arsenal;
    const lean = this.lean(pose);
    const hasGun = currentId === 'rifle' || currentId === 'cannon' || currentId === 'saws' || currentId === 'thrower' || currentId === 'bombs' || currentId === 'bow' || currentId === 'lance' || currentId === 'magnet' || currentId === 'gramophone';
    this.gunHold = MathUtils.damp(this.gunHold, Number(hasGun), STANCE_SPEED, pose.seconds);
    motion.update({ ...pose, busy: pose.busy || this.handlesWeapon(pose) }, this.gunHold);
    rig.body.rotation.y += RIFLE_STANCE * this.gunHold * (1 - 0.7 * pose.crouch) * (1 - 0.4 * motion.idle.ease);

    for (const id of WEAPON_IDS) this.weapons[id].visible = id === currentId;
    this.swordParts.update(pose.seconds);
    this.gauntletParts.update(pose.seconds, currentId === 'gauntlet');
    this.armor.gauntletOn = currentId === 'gauntlet';
    this.hammerParts.update(pose.seconds);
    this.cannonParts.update(pose.seconds);
    this.sawParts.update(pose.seconds);
    this.chainParts.update(pose.seconds);
    this.revolverParts.update(pose.seconds);
    this.throwerParts.update(pose.seconds);
    this.bombParts.update(pose.seconds);
    this.wrenchParts.update(pose.seconds);
    this.bowParts.update(pose.seconds);
    this.umbrellaParts.update(pose.seconds);
    this.lanceParts.update(pose.seconds);
    this.magnetParts.update(pose.seconds);
    this.gramophoneParts.update(pose.seconds);
    this.hideTrails();
    this.shield.update(this.swordParts);
    let twist = 0;
    if (currentId === 'sword') twist = this.holdSword(pose.crouch, lean);
    else if (currentId === 'rifle') this.holdRifle(pose, lean);
    else if (currentId === 'cannon') this.holdCannon(pose, lean);
    else if (currentId === 'hammer') this.holdHeavy(pose, lean, this.weapons.hammer, this.hammerParts, HAMMER);
    else if (currentId === 'wrench') this.holdHeavy(pose, lean, this.weapons.wrench, this.wrenchParts, WRENCH);
    else if (currentId === 'thrower') this.holdThrower(pose, lean);
    else if (currentId === 'bombs') this.holdBombs(pose, lean);
    else if (currentId === 'saws') this.holdSaws(pose, lean);
    else if (currentId === 'chain') this.holdChain(pose, lean);
    else if (currentId === 'revolver') this.holdRevolver(pose, lean);
    else if (currentId === 'bow') this.holdBow(pose, lean);
    else if (currentId === 'umbrella') this.holdUmbrella(pose, lean);
    else if (currentId === 'lance') this.holdLance(pose, lean);
    else if (currentId === 'magnet') this.holdMagnet(pose, lean);
    else if (currentId === 'fists') this.holdFists(pose, lean);
    else if (currentId === 'gramophone') this.holdGramophone(pose, lean);
    else this.holdGauntlet(pose, lean);
    this.lookAhead(pose, lean, twist);
    rig.swingCoat(pose.seconds, Math.hypot(pose.right, pose.forward) * (1 - pose.crouch), pose.crouch);
    this.group.updateMatrixWorld();
    this.holdPotion(pose);
  }

  private hideTrails(): void {
    for (const { mesh } of [this.trail, this.hammerParts.motion.trail, this.wrenchParts.motion.trail]) mesh.visible = false;
  }

  /** Runs, hops, somersaults and lands, with empty hands. */
  private perform(pose: PlayerPose, stunt: Stunt): void {
    const { rig, motion, armor } = this;
    this.gunHold = 0;
    const running = { right: 0, forward: stunt.speed, climbing: 0, grounded: true, crouch: 0, sliding: false };
    motion.update({ ...pose, ...running, busy: true }, 0);
    for (const id of WEAPON_IDS) this.weapons[id].visible = false;
    armor.gauntletOn = false;
    this.hideTrails();
    this.bottle.update(null);
    this.swordParts.update(pose.seconds);
    this.shield.update(this.swordParts);
    poseStunt(rig, stunt);
    rig.swingCoat(pose.seconds, stunt.speed);
    placeStunt(rig, stunt);
    this.group.updateMatrixWorld();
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
    const reloads = (currentId === 'rifle' && this.rifleParts.raised > 0.01) || (currentId === 'cannon' && this.cannonParts.raised > 0.01) || (currentId === 'revolver' && this.revolverParts.raised > 0.01);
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

  /** Both hands swing the hammer or the wrench, and the body turns along. */
  private holdHeavy({ crouch }: PlayerPose, lean: number, model: Object3D, parts: { motion: BlowMotion; pose(poses: HammerPoses): HammerPose }, all: HammerPoses): void {
    const { rig } = this;
    const { body } = rig;
    const { ease, breath } = this.motion.idle;
    const poses = { ...all, rest: mixPose(all.rest, HAMMER_EASE, ease) };
    const { position, turn } = mixPose(parts.pose(poses), HAMMER_LOW, 0.8 * crouch);
    const { effort, slide, trail } = parts.motion;
    const share = ([raised, struck]: readonly [number, number]) => (effort < 0 ? -effort * raised : effort * struck) * (1 - crouch);
    this.motion.brace(share(HAMMER_DROP), share(HAMMER_AHEAD));
    body.rotation.y += share(HAMMER_TWIST);
    body.rotation.x += share(HAMMER_BEND);
    body.updateMatrix();
    const shoulders = new Vector3(0, SHOULDER_HEIGHT, 0).applyMatrix4(body.matrix);
    position.y += 0.012 * breath * ease;
    position.z -= 0.05 * this.motion.sway;
    const upright = new Quaternion().setFromEuler(new Euler(-lean, 0, 0));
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

  private holdSaws(pose: PlayerPose, lean: number): void {
    const kick = SAW_KICK * Math.max(0, 1 - this.arsenal.saws.shotAge / SAW_KICK_SECONDS) ** 2;
    this.holdGun(pose, lean, { model: this.weapons.saws, kick, raised: 0, foregrip: this.sawParts.foregrip, atBelt: 0 });
  }

  private holdThrower(pose: PlayerPose, lean: number): void {
    const { roar, jolt, foregrip } = this.throwerParts;
    this.holdGun(pose, lean, { model: this.weapons.thrower, kick: STEAM_KICK * jolt + FIRE_KICK * roar * Math.random(), raised: 0, foregrip, atBelt: 0 });
  }

  private holdBombs(pose: PlayerPose, lean: number): void {
    const kick = BOMB_KICK * recoilAt(this.arsenal.bombs.shotAge, BOMB_KICK_SECONDS);
    this.holdGun(pose, lean, { model: this.weapons.bombs, kick, raised: 0, foregrip: this.bombParts.foregrip, atBelt: 0 });
  }

  private holdLance(pose: PlayerPose, lean: number): void {
    const { biting, turning, foregrip } = this.lanceParts;
    this.holdGun(pose, lean, { model: this.weapons.lance, kick: DRILL_KICK * (biting + 0.3 * turning) * (Math.random() - 0.5), raised: 0, foregrip, atBelt: 0 });
  }

  private holdMagnet(pose: PlayerPose, lean: number): void {
    const { jolt, foregrip } = this.magnetParts;
    this.holdGun(pose, lean, { model: this.weapons.magnet, kick: MAGNET_KICK * jolt, raised: 0, foregrip, atBelt: 0 });
  }

  private holdGramophone(pose: PlayerPose, lean: number): void {
    const { pulse, foregrip } = this.gramophoneParts;
    this.holdGun(pose, lean, { model: this.weapons.gramophone, kick: GRAMOPHONE_KICK * pulse, raised: 0, foregrip, atBelt: 0 });
  }

  /** One fist in each hand. The body turns along with every punch. */
  private holdFists(pose: PlayerPose, lean: number): void {
    const { rig, fistsParts } = this;
    const { ease, breath } = this.motion.idle;
    const { crouch, pitch } = pose;
    const guard = mixHeld(FISTS.guard, FISTS.ease, ease * (1 - crouch));
    guard.place.y += 0.015 * breath + 0.2 * crouch;
    fistsParts.update(pose.seconds, { ...FISTS, guard });
    rig.body.rotation.y += PUNCH_TWIST * fistsParts.twist * (1 - crouch);
    const { body } = rig;
    body.updateMatrix();
    const model = this.weapons.fists;
    model.position.set(0, SHOULDER_HEIGHT, 0).applyMatrix4(body.matrix);
    model.quaternion.setFromEuler(new Euler(pitch * Math.max(fistsParts.busy, 1 - ease) - lean, 0, 0));
    model.updateMatrix();
    for (const side of ['left', 'right'] as const) rig.reach(side, fistsParts.part(side).position.clone().applyMatrix4(model.matrix), ELBOWS[side]);
  }

  /** One hand stabs, or holds the umbrella open ahead. */
  private holdUmbrella(pose: PlayerPose, lean: number): void {
    const { thrust, open, jolt, kick } = this.umbrellaParts;
    const attack = mixHeld(UMBRELLA.thrust, UMBRELLA.open, open);
    attack.place.z += 0.08 * jolt + 0.14 * kick;
    this.rig.body.rotation.y += 0.45 * thrust * (1 - pose.crouch);
    const { model } = this.holdAt(pose, lean, this.weapons.umbrella, UMBRELLA, attack, Math.max(thrust, open));
    this.rig.reach('right', model.position, ELBOWS.right);
  }

  /** The left hand holds the bow, and the right one the string. At ease the bow hangs beside the leg. */
  private holdBow(pose: PlayerPose, lean: number): void {
    const { rig, bowParts } = this;
    const { model } = this.holdAt(pose, lean, this.weapons.bow, BOW, BOW.ready, Math.min(1, bowParts.drawn * 4));
    rig.reach('left', model.position, ELBOWS.left);
    const ready = 1 - this.motion.idle.ease;
    if (ready < 0.01) return;
    this.group.updateMatrixWorld();
    const rest = this.group.worldToLocal(rig.hand('right'));
    rig.reach('right', rest.lerp(bowParts.nock.clone().applyMatrix4(model.matrix), ready), ELBOWS.right);
  }

  /** Puts something between its poses. The closer it is to the attack, the more it goes with your aim. */
  private holdAt({ pitch, crouch }: PlayerPose, lean: number, model: Object3D, { ready, ease: relaxed }: { ready: HeldPose; ease: HeldPose }, attack: HeldPose, share: number): { model: Object3D; aim: Quaternion; shoulders: Vector3 } {
    const { body } = this.rig;
    body.updateMatrix();
    const shoulders = new Vector3(0, SHOULDER_HEIGHT, 0).applyMatrix4(body.matrix);
    const { ease, breath } = this.motion.idle;
    const calm = ease * (1 - crouch);
    const rest = mixHeld(ready, relaxed, calm);
    // Higher when you are low, to keep it off the floor.
    rest.place.y += 0.02 * breath * ease + 0.35 * crouch;
    rest.place.z -= 0.1 * this.motion.sway;
    const held = mixHeld(rest, attack, share);
    const aim = new Quaternion().setFromEuler(new Euler(pitch * Math.max(share, 1 - calm) - lean, 0, 0));
    model.position.copy(held.place.applyQuaternion(aim)).add(shoulders);
    model.quaternion.copy(aim).multiply(turnOf(held));
    model.updateMatrix();
    return { model, aim, shoulders };
  }

  /** One hand swings the chain from side to side, and the body turns along. */
  private holdChain({ pitch, crouch }: PlayerPose, lean: number): void {
    const { rig, chainParts } = this;
    const { body } = rig;
    const { ease, breath } = this.motion.idle;
    const { swing: { raised, across }, reaching } = chainParts;
    body.rotation.y -= CHAIN_TWIST * across * raised * (1 - crouch);
    body.updateMatrix();
    const shoulders = new Vector3(0, SHOULDER_HEIGHT, 0).applyMatrix4(body.matrix);
    const mix = (from: typeof CHAIN_READY, to: typeof CHAIN_READY, share: number) => ({
      place: from.place.clone().lerp(to.place, share),
      pitch: MathUtils.lerp(from.pitch, to.pitch, share),
      yaw: MathUtils.lerp(from.yaw, to.yaw, share),
    });
    const rest = mix(CHAIN_READY, CHAIN_EASE, ease * (1 - crouch));
    rest.place.y += 0.02 * breath * ease + 0.35 * crouch;
    rest.place.z -= 0.1 * this.motion.sway;
    const attack = mix(mix(CHAIN_LEFT, CHAIN_RIGHT, (across + 1) / 2), CHAIN_THROWN, reaching);
    const share = Math.max(raised, reaching);
    const held = mix(rest, attack, share);
    const aim = new Quaternion().setFromEuler(new Euler(pitch * share - lean, 0, 0));
    const model = this.weapons.chain;
    model.position.copy(held.place.applyQuaternion(aim)).add(shoulders);
    model.quaternion.copy(aim).multiply(new Quaternion().setFromEuler(new Euler(held.pitch, held.yaw, 0, 'YXZ')));
    model.updateMatrix();
    rig.reach('right', model.position, ELBOWS.right);
  }

  /** One hand aims, and the other one brings new rounds and throws the coins. */
  private holdRevolver({ pitch, crouch }: PlayerPose, lean: number): void {
    const { rig, revolverParts } = this;
    const { body } = rig;
    const { ease, breath } = this.motion.idle;
    const { raised, reach, roundsPlace, toss } = revolverParts;
    body.rotation.y += REVOLVER_STANCE * (1 - ease) * (1 - crouch);
    body.updateMatrix();
    const shoulders = new Vector3(0, SHOULDER_HEIGHT, 0).applyMatrix4(body.matrix);
    const mix = (from: typeof REVOLVER_AIMED, to: typeof REVOLVER_AIMED, share: number) => ({
      place: from.place.clone().lerp(to.place, share),
      pitch: MathUtils.lerp(from.pitch, to.pitch, share),
      yaw: MathUtils.lerp(from.yaw, to.yaw, share),
      roll: MathUtils.lerp(from.roll, to.roll, share),
    });
    const calm = ease * (1 - crouch) * (1 - raised);
    const held = mix(mix(REVOLVER_AIMED, REVOLVER_EASE, calm), REVOLVER_RELOAD, raised);
    held.place.y += 0.02 * breath * ease + 0.2 * crouch;
    const kick = REVOLVER_KICK * recoilAt(this.arsenal.revolver.shotAge, this.arsenal.revolver.tuning.recoil.time);
    const aim = new Quaternion().setFromEuler(new Euler(pitch * (1 - calm) - lean, 0, 0));
    const model = this.weapons.revolver;
    model.position.copy(held.place.applyQuaternion(aim)).add(shoulders);
    model.quaternion.copy(aim).multiply(new Quaternion().setFromEuler(new Euler(held.pitch + kick, held.yaw, held.roll, 'YXZ')));
    model.updateMatrix();
    rig.reach('right', model.position, ELBOWS.right);
    const busy = Math.max(reach, toss);
    if (busy < 0.01) return;
    this.group.updateMatrixWorld();
    const rest = this.group.worldToLocal(rig.hand('left'));
    const loading = rest.lerp(roundsPlace.applyMatrix4(model.matrix), reach);
    const tossed = COIN_TOSSED.clone().applyQuaternion(aim).add(shoulders);
    rig.reach('left', loading.lerp(tossed, toss), ELBOWS.left);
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
