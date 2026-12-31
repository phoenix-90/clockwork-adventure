import {
  DirectionalLight,
  Euler,
  Group,
  HemisphereLight,
  MathUtils,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Vector3,
  type MeshStandardMaterial,
  type Object3D,
} from 'three';
import type { ArmorId, ArmorTuning } from '../player/armor';
import type { PlayerLook } from '../player/outfitLook';
import type { DrinkPose } from '../player/drinkPose';
import { DRINK_LOWERING, FirstPersonArms } from '../player/FirstPersonArms';
import { findMetal, turnReflections } from '../render/metal';
import type { ModelLibrary } from '../render/ModelLibrary';
import { WEAPON_IDS, type Arsenal, type WeaponId } from './Arsenal';
import type { BombLauncher } from './BombLauncher';
import { BombParts } from './BombParts';
import { BowParts } from './BowParts';
import { CannonParts } from './CannonParts';
import { ChainParts } from './ChainParts';
import { FIRST_PERSON_FISTS, FistsParts } from './FistsParts';
import { GauntletParts } from './GauntletParts';
import { GramophoneParts } from './GramophoneParts';
import { HammerParts } from './HammerParts';
import { LanceParts } from './LanceParts';
import { MagnetParts } from './MagnetParts';
import { poseBow, poseFists, poseGramophone, poseLance, poseMagnet, poseUmbrella } from './newWeaponPoses';
import { hammerAt, type HammerPoses } from './hammerPose';
import { JumpBounce } from './JumpBounce';
import { recoilAt } from './recoil';
import type { Revolver } from './Revolver';
import { RevolverParts } from './RevolverParts';
import { RifleParts } from './RifleParts';
import type { SawLauncher } from './SawLauncher';
import { SawParts } from './SawParts';
import type { ScatterCannon } from './ScatterCannon';
import { isFullPower, type SteamRifle } from './SteamRifle';
import { SwordMotion } from './SwordMotion';
import { SwordParts } from './SwordParts';
import { ThrowerParts } from './ThrowerParts';
import { UmbrellaParts } from './UmbrellaParts';
import { WrenchParts } from './WrenchParts';

/** Fixed, so a wide field of view does not stretch the weapon. */
const FIELD_OF_VIEW = 60;
const RECOIL_SECONDS = 0.22;
/** Where the rifle is held, relative to the eyes. */
const RIFLE_REST = new Vector3(0.34, -0.36, -0.72);
/** Brings the scope of the rifle in front of the eye. */
const RIFLE_SCOPED = new Vector3(0, -0.256, -0.4);
/** Held sideways for reloading, to show the batteries and the bolt. Below the crosshair. */
const RIFLE_RELOAD = { position: new Vector3(0.24, -0.46, -1.15), pitch: 0.24, yaw: 0.8, roll: -0.3 };
/** Turned to show its side while it unfolds. */
const RIFLE_UNFOLD = { position: new Vector3(0.3, -0.44, -1), pitch: 0.3, yaw: 0.6, roll: -0.2 };
/** The cannon at your hip, held up to reload, and while its barrels click into place. */
const CANNON_REST = { position: new Vector3(0.3, -0.33, -0.66), pitch: 0.03, yaw: 0.07, roll: 0 };
const CANNON_RELOAD = { position: new Vector3(0.2, -0.3, -0.78), pitch: 0.42, yaw: 0.5, roll: -0.3 };
const CANNON_DRAWN = { position: new Vector3(0.24, -0.36, -0.8), pitch: 0.35, yaw: 0.55, roll: -0.25 };
const CANNON_RECOIL_SECONDS = 0.3;
/** The saw launcher is held a bit tilted, to show the saws. It comes up like that when you draw it. */
const SAWS_REST = { position: new Vector3(0.32, -0.42, -0.7), pitch: 0.05, yaw: 0.1, roll: 0.1 };
const SAWS_DRAWN = { position: new Vector3(0.24, -0.4, -0.8), pitch: 0.4, yaw: 0.5, roll: 0.5 };
const SAWS_RECOIL_SECONDS = 0.25;
/** The handle of the chain blade: at rest, on the right and on the left during a sweep, and after a throw. */
const CHAIN_REST = { position: new Vector3(0.36, -0.36, -0.68), turn: new Quaternion().setFromEuler(new Euler(0.52, 0.2, 0.55, 'YXZ')) };
const CHAIN_RIGHT = { position: new Vector3(0.48, -0.26, -0.68), turn: new Quaternion().setFromEuler(new Euler(0.1, -0.85, 0, 'YXZ')) };
const CHAIN_LEFT = { position: new Vector3(-0.02, -0.32, -0.74), turn: new Quaternion().setFromEuler(new Euler(0, 0.95, 0, 'YXZ')) };
const CHAIN_THROWN = { position: new Vector3(0.2, -0.27, -0.84), turn: new Quaternion().setFromEuler(new Euler(0.08, 0.08, 0, 'YXZ')) };
/** The revolver in one hand, with its cylinder out for new rounds, and while you draw it. */
const REVOLVER_REST = { position: new Vector3(0.3, -0.34, -0.78), pitch: 0.03, yaw: 0.07, roll: 0 };
const REVOLVER_RELOAD = { position: new Vector3(0.12, -0.33, -0.86), pitch: 0.5, yaw: 0.35, roll: -0.35 };
const REVOLVER_DRAWN = { position: new Vector3(0.24, -0.34, -0.84), pitch: 0.75, yaw: 0.45, roll: -0.2 };
const REVOLVER_RECOIL_SECONDS = 0.26;
/** The furnace thrower at your hip, and shown from the side while you draw it. The bomb launcher is held the same way. */
const THROWER_REST = { position: new Vector3(0.34, -0.47, -0.82), pitch: 0.06, yaw: 0.1, roll: 0.05 };
const THROWER_DRAWN = { position: new Vector3(0.24, -0.42, -0.86), pitch: 0.35, yaw: 0.65, roll: 0.15 };
const BOMBS_REST = { position: new Vector3(0.33, -0.42, -0.68), pitch: 0.05, yaw: 0.09, roll: 0.04 };
const BOMBS_DRAWN = { position: new Vector3(0.24, -0.44, -0.86), pitch: 0.4, yaw: 0.6, roll: 0.2 };
const BOMBS_RECOIL_SECONDS = 0.3;
/** The fire shakes the thrower, in metres. */
const FIRE_SHIVER = 0.007;
/** Where your hands hold the hammer, where its head is, and where it strikes. */
const HAMMER: HammerPoses = {
  rest: hammerAt(new Vector3(0.36, -0.52, -0.74), new Vector3(0.24, 0.66, -0.7), new Vector3(-0.25, -0.5, -1)),
  raised: hammerAt(new Vector3(0.4, -0.2, -0.56), new Vector3(0.3, 0.88, 0.2), new Vector3(-0.25, 0.6, -0.8)),
  over: hammerAt(new Vector3(0.26, -0.12, -0.66), new Vector3(0.08, 0.8, -0.55), new Vector3(-0.3, -0.4, -0.9)),
  ahead: hammerAt(new Vector3(0.14, -0.26, -0.74), new Vector3(-0.12, 0.12, -0.98), new Vector3(-0.25, -1, -0.15)),
  struck: hammerAt(new Vector3(0.06, -0.42, -0.7), new Vector3(-0.2, -0.28, -0.93), new Vector3(-0.3, -0.95, 0.2)),
  steaming: hammerAt(new Vector3(0.34, -0.36, -0.66), new Vector3(0.34, 0.42, -0.84), new Vector3(-0.7, -0.6, -0.5)),
  flying: hammerAt(new Vector3(0.34, -0.3, -0.62), new Vector3(0.22, 0.86, -0.42), new Vector3(-0.25, 0.1, -1)),
};
/** The same for the wrench. It never flies, and goes to the floor to build. */
const WRENCH: HammerPoses = {
  rest: hammerAt(new Vector3(0.34, -0.46, -0.72), new Vector3(0.1, 0.72, -0.68), new Vector3(-0.45, -0.5, -0.8)),
  raised: hammerAt(new Vector3(0.42, -0.2, -0.56), new Vector3(0.42, 0.84, 0.16), new Vector3(-0.35, 0.5, -0.8)),
  over: hammerAt(new Vector3(0.28, -0.14, -0.66), new Vector3(0.14, 0.76, -0.6), new Vector3(-0.4, -0.4, -0.85)),
  ahead: hammerAt(new Vector3(0.14, -0.26, -0.74), new Vector3(-0.12, 0.14, -0.98), new Vector3(-0.3, -1, -0.15)),
  struck: hammerAt(new Vector3(0.05, -0.4, -0.7), new Vector3(-0.3, -0.24, -0.92), new Vector3(-0.35, -0.95, 0.2)),
  steaming: hammerAt(new Vector3(0.18, -0.38, -0.72), new Vector3(-0.14, -0.5, -0.85), new Vector3(-0.5, -0.8, 0.3)),
  flying: hammerAt(new Vector3(0.34, -0.3, -0.62), new Vector3(0.22, 0.86, -0.42), new Vector3(-0.25, 0.1, -1)),
};
/** Steam shakes the hammer, in metres. */
const HAMMER_SHIVER = 0.012;
/** The wrench is lighter than the hammer. */
const WRENCH_EFFORT = 0.5;
/** What you hold turns around this point when it bounces, close to where the right hand is. */
const GRIP = new Vector3(0.36, -0.36, -0.8);
/** The end of a weapon bounces more than the hand: radians for every metre. */
const BOUNCE_PITCH = 1.1;
/** Your breath moves the weapon this far, in metres. */
const BREATH = 0.006;
const BREATHS_PER_SECOND = 0.27;

/**
 * Your arms and the weapon in your hands in first person. They have their own scene, drawn on
 * top of the world, so they never stick into walls.
 */
export class FirstPersonWeapons {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.05, 10);
  private readonly models: Record<WeaponId, Object3D>;
  private readonly metal: MeshStandardMaterial[];
  private readonly swordParts: SwordParts;
  private readonly swordMotion: SwordMotion;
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
  private readonly arms: FirstPersonArms;
  /** Everything you see of yourself. It moves together when you jump and breathe. */
  private readonly hands = new Group();
  private readonly bounce = new JumpBounce();
  private time = 0;

  constructor(
    private readonly arsenal: Arsenal,
    library: ModelLibrary,
    potionModel: string,
    armorTuning: ArmorTuning,
  ) {
    this.models = Object.fromEntries(WEAPON_IDS.map((id) => [id, library.create(arsenal[id].tuning.model)])) as Record<WeaponId, Object3D>;
    this.swordParts = new SwordParts(this.models.sword, arsenal);
    this.swordMotion = new SwordMotion(this.models.sword, arsenal.sword, this.swordParts);
    this.rifleParts = new RifleParts(this.models.rifle, arsenal);
    this.gauntletParts = new GauntletParts(this.models.gauntlet, arsenal.gauntlet.tuning, arsenal.gauntlet);
    this.hammerParts = new HammerParts(this.models.hammer, arsenal);
    this.cannonParts = new CannonParts(this.models.cannon, arsenal);
    this.sawParts = new SawParts(this.models.saws, arsenal);
    this.chainParts = new ChainParts(this.models.chain, arsenal);
    this.revolverParts = new RevolverParts(this.models.revolver, arsenal);
    this.throwerParts = new ThrowerParts(this.models.thrower, arsenal);
    this.bombParts = new BombParts(this.models.bombs, arsenal);
    this.wrenchParts = new WrenchParts(this.models.wrench, arsenal);
    this.bowParts = new BowParts(this.models.bow, arsenal);
    this.umbrellaParts = new UmbrellaParts(this.models.umbrella, arsenal);
    this.lanceParts = new LanceParts(this.models.lance, arsenal);
    this.magnetParts = new MagnetParts(this.models.magnet, arsenal);
    this.fistsParts = new FistsParts(this.models.fists, arsenal);
    this.gramophoneParts = new GramophoneParts(this.models.gramophone, arsenal);
    const { rifleParts: rifle, gauntletParts: gauntlet, hammerParts: hammer, cannonParts: cannon, sawParts: saws, revolverParts: revolver, throwerParts: thrower, bombParts: bombs, wrenchParts: wrench, bowParts: bow, lanceParts: lance, magnetParts: magnet, fistsParts: fists, gramophoneParts: gramophone } = this;
    this.arms = new FirstPersonArms(library, arsenal, this.models, { rifle, gauntlet, hammer, cannon, saws, revolver, thrower, bombs, wrench, bow, lance, magnet, fists, gramophone }, potionModel, armorTuning);
    const held = WEAPON_IDS.filter((id) => id !== 'gauntlet').map((id) => this.models[id]);
    // The arms wear the gauntlet and the grapple.
    this.metal = [...held, this.arms.group].flatMap(findMetal);
    const light = new DirectionalLight('#ffdcae', 3.5);
    light.position.set(1, 3, 2);
    this.scene.add(light, new HemisphereLight('#ffeedd', '#5a4038', 3), this.hands);
    const { trail, shield } = this.swordMotion;
    this.hands.add(...held, trail.mesh, shield.mesh, hammer.motion.trail.mesh, wrench.motion.trail.mesh, this.arms.group);
  }

  applySettings(look: Readonly<PlayerLook>): void {
    this.arms.applyLook(look);
  }

  /** Shows the armor that is on your arms. */
  wear(armor: readonly ArmorId[]): void {
    this.arms.armor.wear(armor);
  }

  /**
   * `view` is where the player looks in the world. `climbing` is the player's speed upwards, in
   * m/s. `hook` is where the grappling hook is, seen from the eyes, or null if it is put away.
   * `drink` is null while you are not drinking.
   */
  update(seconds: number, view: Quaternion, climbing: number, hook: Vector3 | null, drink: DrinkPose | null): void {
    const { arsenal, models } = this;
    this.swordParts.update(seconds);
    this.rifleParts.update(seconds);
    this.gauntletParts.update(seconds, arsenal.currentId === 'gauntlet');
    for (const id of WEAPON_IDS) models[id].visible = id === arsenal.currentId;
    this.swordMotion.update();
    poseRifle(models.rifle, arsenal.rifle, this.rifleParts);
    this.hammerParts.update(seconds);
    this.poseHammer();
    this.cannonParts.update(seconds);
    poseCannon(models.cannon, arsenal.cannon, this.cannonParts);
    this.sawParts.update(seconds);
    poseSaws(models.saws, arsenal.saws, this.sawParts, arsenal.drawn);
    this.chainParts.update(seconds);
    poseChain(models.chain, this.chainParts);
    this.revolverParts.update(seconds);
    poseRevolver(models.revolver, arsenal.revolver, this.revolverParts);
    this.throwerParts.update(seconds);
    poseThrower(models.thrower, this.throwerParts, arsenal.drawn);
    this.bombParts.update(seconds);
    poseBombs(models.bombs, arsenal.bombs, this.bombParts, arsenal.drawn);
    this.wrenchParts.update(seconds);
    this.poseWrench();
    this.bowParts.update(seconds);
    poseBow(models.bow, arsenal.bow, this.bowParts, arsenal.drawn);
    this.umbrellaParts.update(seconds);
    poseUmbrella(models.umbrella, this.umbrellaParts, arsenal.drawn);
    this.lanceParts.update(seconds);
    poseLance(models.lance, this.lanceParts, arsenal.drawn);
    this.magnetParts.update(seconds);
    poseMagnet(models.magnet, this.magnetParts, arsenal.drawn);
    this.fistsParts.update(seconds, FIRST_PERSON_FISTS);
    poseFists(models.fists);
    this.gramophoneParts.update(seconds);
    poseGramophone(models.gramophone, this.gramophoneParts, arsenal.drawn);
    if (arsenal.currentId !== 'gauntlet') {
      models[arsenal.currentId].position.y -= (1 - arsenal.drawn) * 0.6 + (drink?.lowered ?? 0) * DRINK_LOWERING;
    }
    this.arms.update(seconds, hook, drink);
    this.moveHands(seconds, climbing);
    turnReflections(this.metal, view);
    this.scene.updateMatrixWorld();
  }

  private poseHammer(): void {
    const { models, hammerParts, arsenal } = this;
    const { position, turn } = hammerParts.pose(HAMMER);
    const shiver = HAMMER_SHIVER * (arsenal.hammer.steam ?? 0);
    models.hammer.position.copy(position);
    models.hammer.position.x += (Math.random() - 0.5) * shiver;
    models.hammer.position.y += (Math.random() - 0.5) * shiver;
    models.hammer.quaternion.copy(turn);
    hammerParts.motion.trail.mesh.visible &&= models.hammer.visible;
  }

  private poseWrench(): void {
    const { wrench } = this.models;
    const { position, turn } = this.wrenchParts.pose(WRENCH);
    wrench.position.copy(position);
    wrench.quaternion.copy(turn);
    this.wrenchParts.motion.trail.mesh.visible &&= wrench.visible;
  }

  /** How far you put your weight into a blow of the hammer or the wrench, from -1 (raised) to 1 (struck). */
  get effort(): number {
    const { currentId } = this.arsenal;
    if (currentId === 'wrench') return WRENCH_EFFORT * this.wrenchParts.motion.effort;
    return currentId === 'hammer' ? this.hammerParts.motion.effort : 0;
  }

  private moveHands(seconds: number, climbing: number): void {
    const { hands, bounce } = this;
    this.time += seconds;
    bounce.update(seconds, climbing);
    const breath = BREATH * Math.sin(this.time * BREATHS_PER_SECOND * 2 * Math.PI);
    // Held still at the eye, or the scope would not be in front of it.
    const lift = (bounce.offset + breath) * (1 - this.arsenal.rifle.scoped);
    hands.rotation.x = lift * BOUNCE_PITCH;
    hands.position.copy(GRIP).sub(GRIP.clone().applyQuaternion(hands.quaternion));
    hands.position.y += lift;
  }

  /** Where shots appear to come out of the weapon, as a point in the world. */
  muzzle(worldCamera: PerspectiveCamera): Vector3 {
    const { currentId } = this.arsenal;
    if (currentId === 'gauntlet') return toWorld(this.gauntletParts.muzzle, worldCamera);
    const gun = currentId === 'sword' || currentId === 'hammer' || currentId === 'wrench' || currentId === 'fists' ? 'rifle' : currentId;
    const point = this.models[gun].localToWorld(new Vector3(...this.arsenal[gun].tuning.muzzle));
    return toWorld(point, worldCamera);
  }

  /** Where the left hand appears to be, as a point in the world. */
  coinHand(worldCamera: PerspectiveCamera): Vector3 {
    return toWorld(this.arms.coinHand, worldCamera);
  }

  /** Where the rope appears to leave the launcher, as a point in the world. */
  ropeStart(worldCamera: PerspectiveCamera): Vector3 {
    return toWorld(this.arms.armor.ropeStart, worldCamera);
  }
}

/** From the scene of the weapon to the world. */
function toWorld(point: Vector3, worldCamera: PerspectiveCamera): Vector3 {
  // The two cameras have different fields of view: keep the same spot on screen.
  const halfAngle = (degrees: number) => Math.tan(MathUtils.degToRad(degrees) / 2);
  const stretch = halfAngle(worldCamera.fov) / halfAngle(FIELD_OF_VIEW);
  point.x *= stretch;
  point.y *= stretch;
  return worldCamera.localToWorld(point);
}

function poseRifle(model: Object3D, rifle: SteamRifle, parts: RifleParts): void {
  const { strength, age } = rifle.lastShot;
  const recoil = Math.max(0, 1 - age / RECOIL_SECONDS) * (0.7 + strength);
  const kick = isFullPower(strength) ? recoilAt(age, rifle.tuning.recoil.time) : 0;
  const shiver = rifle.poweringUp ? 0.002 + 0.006 * rifle.strength : 0;
  const { raised, press, snap } = parts;
  // Shown from the side at first, then put to the shoulder.
  const unfold = RIFLE_UNFOLD;
  const shown = (1 - parts.unfolding.share([0.68, 1])) * (1 - rifle.scoped);
  const reload = RIFLE_RELOAD;

  model.position.lerpVectors(RIFLE_REST, RIFLE_SCOPED, MathUtils.smoothstep(rifle.scoped, 0, 1));
  model.position.lerp(unfold.position, shown).lerp(reload.position, raised);
  model.position.x += (Math.random() - 0.5) * shiver;
  model.position.y += (Math.random() - 0.5) * shiver - press * 0.025 + snap * 0.03 - kick * 0.03;
  model.position.z += recoil * 0.14 + kick * 0.04;
  // Every battery that is pressed in rocks the rifle.
  model.rotation.set(
    MathUtils.lerp(unfold.pitch * shown, reload.pitch, raised) - press * 0.03 + snap * 0.14 + recoil * 0.16 + kick * 0.2,
    MathUtils.lerp(MathUtils.lerp(0.04 * (1 - rifle.scoped), unfold.yaw, shown), reload.yaw, raised),
    MathUtils.lerp(unfold.roll * shown, reload.roll, raised) + press * 0.1 + kick * 0.06,
  );
}

function poseSaws(model: Object3D, { shotAge }: SawLauncher, { jolt }: SawParts, drawn: number): void {
  const recoil = Math.max(0, 1 - shotAge / SAWS_RECOIL_SECONDS) ** 2;
  const shown = 1 - MathUtils.smoothstep(drawn, 0.5, 1);
  const mixed = (turn: 'pitch' | 'yaw' | 'roll') => MathUtils.lerp(SAWS_REST[turn], SAWS_DRAWN[turn], shown);
  model.position.lerpVectors(SAWS_REST.position, SAWS_DRAWN.position, shown);
  model.position.y += recoil * 0.012 - jolt * 0.015;
  model.position.z += recoil * 0.09 + jolt * 0.05;
  model.rotation.set(mixed('pitch') + recoil * 0.12 - jolt * 0.04, mixed('yaw'), mixed('roll'));
}

function poseThrower(model: Object3D, { roar, jolt }: ThrowerParts, drawn: number): void {
  poseDrawn(model, THROWER_REST, THROWER_DRAWN, drawn);
  const shiver = FIRE_SHIVER * roar;
  model.position.x += (Math.random() - 0.5) * shiver;
  model.position.y += (Math.random() - 0.5) * shiver;
  model.position.z += 0.035 * roar + 0.11 * jolt;
  model.rotation.x += 0.02 * roar + 0.16 * jolt;
}

function poseBombs(model: Object3D, { shotAge }: BombLauncher, { push }: BombParts, drawn: number): void {
  poseDrawn(model, BOMBS_REST, BOMBS_DRAWN, drawn);
  const recoil = recoilAt(shotAge, BOMBS_RECOIL_SECONDS);
  model.position.y -= 0.02 * push;
  model.position.z += 0.1 * recoil;
  model.rotation.x += 0.2 * recoil - 0.05 * push;
}

/** A gun that is shown from the side while you draw it. */
function poseDrawn(model: Object3D, rest: typeof SAWS_REST, side: typeof SAWS_DRAWN, drawn: number): void {
  const shown = 1 - MathUtils.smoothstep(drawn, 0.5, 1);
  const mixed = (turn: 'pitch' | 'yaw' | 'roll') => MathUtils.lerp(rest[turn], side[turn], shown);
  model.position.lerpVectors(rest.position, side.position, shown);
  model.rotation.set(mixed('pitch'), mixed('yaw'), mixed('roll'));
}

function poseChain(model: Object3D, { swing, reaching, snap }: ChainParts): void {
  const { raised, across } = swing;
  const { position, quaternion } = model;
  const share = (across + 1) / 2;
  position.lerpVectors(CHAIN_LEFT.position, CHAIN_RIGHT.position, share);
  quaternion.copy(CHAIN_LEFT.turn).slerp(CHAIN_RIGHT.turn, share);
  position.lerp(CHAIN_REST.position, 1 - raised).lerp(CHAIN_THROWN.position, reaching);
  quaternion.slerp(CHAIN_REST.turn, 1 - raised).slerp(CHAIN_THROWN.turn, reaching);
  position.z += 0.05 * snap;
}

function poseRevolver(model: Object3D, { shotAge }: Revolver, { raised, snap, unfolding }: RevolverParts): void {
  const recoil = recoilAt(shotAge, REVOLVER_RECOIL_SECONDS);
  const shown = 1 - unfolding.share([0.45, 1]);
  const [rest, reload, drawn] = [REVOLVER_REST, REVOLVER_RELOAD, REVOLVER_DRAWN];
  const mixed = (turn: 'pitch' | 'yaw' | 'roll') => MathUtils.lerp(MathUtils.lerp(rest[turn], drawn[turn], shown), reload[turn], raised);

  model.position.lerpVectors(rest.position, drawn.position, shown).lerp(reload.position, raised);
  model.position.y += snap * 0.02 + recoil * 0.025;
  model.position.z += recoil * 0.08;
  // It is light, so the barrel jumps up more than the hand goes back.
  model.rotation.set(mixed('pitch') + snap * 0.1 + recoil * 0.42, mixed('yaw'), mixed('roll') + snap * 0.08 + recoil * 0.06);
}

function poseCannon(model: Object3D, { lastShot }: ScatterCannon, { raised, snap, unfolding }: CannonParts): void {
  const recoil = Math.max(0, 1 - lastShot.age / CANNON_RECOIL_SECONDS) ** 2 * (lastShot.barrels > 1 ? 1.7 : 1);
  const shown = 1 - unfolding.share([0.7, 1]);
  const [rest, reload, drawn] = [CANNON_REST, CANNON_RELOAD, CANNON_DRAWN];
  const mixed = (turn: 'pitch' | 'yaw' | 'roll') => MathUtils.lerp(MathUtils.lerp(rest[turn], drawn[turn], shown), reload[turn], raised);

  model.position.lerpVectors(rest.position, drawn.position, shown).lerp(reload.position, raised);
  model.position.y += snap * 0.025 + recoil * 0.02;
  model.position.z += recoil * 0.13;
  model.rotation.set(mixed('pitch') + snap * 0.12 + recoil * 0.22, mixed('yaw'), mixed('roll') + recoil * 0.05);
}
