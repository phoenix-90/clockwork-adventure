import {
  DirectionalLight,
  Group,
  HemisphereLight,
  MathUtils,
  PerspectiveCamera,
  Scene,
  Vector3,
  type MeshStandardMaterial,
  type Object3D,
  type Quaternion,
} from 'three';
import type { CharacterLook } from '../player/characterLook';
import type { DrinkPose } from '../player/drinkPose';
import { DRINK_LOWERING, FirstPersonArms } from '../player/FirstPersonArms';
import { findMetal, turnReflections } from '../render/metal';
import type { ModelLibrary } from '../render/ModelLibrary';
import { WEAPON_IDS, type Arsenal, type WeaponId } from './Arsenal';
import { CannonParts } from './CannonParts';
import { GauntletParts } from './GauntletParts';
import { HammerParts } from './HammerParts';
import { hammerAt, type HammerPoses } from './hammerPose';
import { JumpBounce } from './JumpBounce';
import { recoilAt } from './recoil';
import { RifleParts } from './RifleParts';
import type { ScatterCannon } from './ScatterCannon';
import { isFullPower, type SteamRifle } from './SteamRifle';
import { SwordMotion } from './SwordMotion';
import { SwordParts } from './SwordParts';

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
/** Steam shakes the hammer, in metres. */
const HAMMER_SHIVER = 0.012;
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
  private readonly arms: FirstPersonArms;
  /** Everything you see of yourself. It moves together when you jump and breathe. */
  private readonly hands = new Group();
  private readonly bounce = new JumpBounce();
  private time = 0;

  constructor(
    private readonly arsenal: Arsenal,
    library: ModelLibrary,
    potionModel: string,
  ) {
    this.models = {
      sword: library.create(arsenal.sword.tuning.model),
      rifle: library.create(arsenal.rifle.tuning.model),
      gauntlet: library.create(arsenal.gauntlet.tuning.model),
      hammer: library.create(arsenal.hammer.tuning.model),
      cannon: library.create(arsenal.cannon.tuning.model),
    };
    this.swordParts = new SwordParts(this.models.sword, arsenal);
    this.swordMotion = new SwordMotion(this.models.sword, arsenal.sword, this.swordParts);
    this.rifleParts = new RifleParts(this.models.rifle, arsenal);
    this.gauntletParts = new GauntletParts(this.models.gauntlet, arsenal.gauntlet.tuning, arsenal.gauntlet);
    this.hammerParts = new HammerParts(this.models.hammer, arsenal);
    this.cannonParts = new CannonParts(this.models.cannon, arsenal);
    const { rifleParts: rifle, gauntletParts: gauntlet, hammerParts: hammer, cannonParts: cannon } = this;
    this.arms = new FirstPersonArms(library, arsenal, this.models, { rifle, gauntlet, hammer, cannon }, potionModel);
    const held = [this.models.sword, this.models.rifle, this.models.hammer, this.models.cannon];
    // The arms wear the gauntlet.
    this.metal = [...held, this.arms.group].flatMap(findMetal);
    const light = new DirectionalLight('#ffdcae', 3.5);
    light.position.set(1, 3, 2);
    this.scene.add(light, new HemisphereLight('#ffeedd', '#5a4038', 3), this.hands);
    const { trail, shield } = this.swordMotion;
    this.hands.add(...held, trail.mesh, shield.mesh, hammer.trail.mesh, this.arms.group);
  }

  applySettings(look: Readonly<CharacterLook>): void {
    this.arms.applyLook(look);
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
    hammerParts.trail.mesh.visible &&= models.hammer.visible;
  }

  /** How far you put your weight into a blow of the hammer, from -1 (raised) to 1 (struck). */
  get effort(): number {
    return this.arsenal.currentId === 'hammer' ? this.hammerParts.effort : 0;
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
    if (this.arsenal.currentId === 'gauntlet') return toWorld(this.gauntletParts.muzzle, worldCamera);
    const gun = this.arsenal.currentId === 'cannon' ? 'cannon' : 'rifle';
    const point = this.models[gun].localToWorld(new Vector3(...this.arsenal[gun].tuning.muzzle));
    return toWorld(point, worldCamera);
  }

  /** Where the rope appears to leave the left hand, as a point in the world. */
  ropeHand(worldCamera: PerspectiveCamera): Vector3 {
    return toWorld(this.arms.ropeHand, worldCamera);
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
