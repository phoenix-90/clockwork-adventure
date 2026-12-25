import {
  DirectionalLight,
  Euler,
  HemisphereLight,
  MathUtils,
  PerspectiveCamera,
  Scene,
  Vector3,
  type MeshStandardMaterial,
  Quaternion,
  type Object3D,
} from 'three';
import { findMetal, turnReflections } from '../render/metal';
import type { ModelLibrary } from '../render/ModelLibrary';
import { WEAPON_IDS, type Arsenal, type WeaponId } from './Arsenal';
import { WHIRL_SPEED, type LaserSword } from './LaserSword';
import { recoilAt } from './recoil';
import { RifleParts } from './RifleParts';
import { isFullPower, type SteamRifle } from './SteamRifle';
import { SwordParts } from './SwordParts';

/** Fixed, so a wide field of view does not stretch the weapon. */
const FIELD_OF_VIEW = 60;
const RECOIL_SECONDS = 0.22;
/** Where the weapons are held, relative to the eyes. */
const SWORD_REST = new Vector3(0.46, -0.46, -0.85);
/** Its turns around x, y and z. The cutting edge points away from you. */
const SWORD_REST_TURN = new Vector3(0.95, 0.35, 0.35 - Math.PI / 2);
/** Turned to show its side while it unfolds. */
const SWORD_UNFOLD = new Vector3(0.36, -0.52, -1);
const SWORD_UNFOLD_TURN = new Vector3(0.95, 0.35, 0.9 - Math.PI / 2);
/** Below the crosshair, so that you can see what you are blocking. */
const SWORD_BLOCK = new Vector3(0, -0.3, -1.5);
const RAISE_SECONDS = 0.12;
const RIFLE_REST = new Vector3(0.34, -0.36, -0.72);
/** Brings the scope of the rifle in front of the eye. */
const RIFLE_SCOPED = new Vector3(0, -0.256, -0.4);
/** Held sideways for reloading, to show the batteries and the bolt. Below the crosshair. */
const RIFLE_RELOAD = { position: new Vector3(0.24, -0.46, -1.15), pitch: 0.24, yaw: 0.8, roll: -0.3 };

/**
 * The weapon in your hands in first person. It has its own scene, drawn on top of
 * the world, so it never sticks into walls.
 */
export class FirstPersonWeapons {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.05, 10);
  private readonly models: Record<WeaponId, Object3D>;
  private readonly metal: MeshStandardMaterial[];
  private readonly swordParts: SwordParts;
  private readonly rifleParts: RifleParts;

  constructor(
    private readonly arsenal: Arsenal,
    library: ModelLibrary,
  ) {
    this.models = {
      sword: library.create(arsenal.sword.tuning.model),
      rifle: library.create(arsenal.rifle.tuning.model),
    };
    this.metal = WEAPON_IDS.flatMap((id) => findMetal(this.models[id]));
    this.swordParts = new SwordParts(this.models.sword, arsenal);
    this.rifleParts = new RifleParts(this.models.rifle, arsenal.rifle);
    const light = new DirectionalLight('#ffdcae', 3.5);
    light.position.set(1, 3, 2);
    this.scene.add(light, new HemisphereLight('#ffeedd', '#5a4038', 3), ...WEAPON_IDS.map((id) => this.models[id]));
  }

  /** `view` is where the player looks in the world. */
  update(seconds: number, view: Quaternion): void {
    const { arsenal, models } = this;
    this.swordParts.update(seconds);
    this.rifleParts.update(seconds);
    for (const id of WEAPON_IDS) models[id].visible = id === arsenal.currentId;
    poseSword(models.sword, arsenal.sword, this.swordParts);
    poseRifle(models.rifle, arsenal.rifle, this.rifleParts);
    models[arsenal.currentId].position.y -= (1 - arsenal.drawn) * 0.6;
    turnReflections(this.metal, view);
    this.scene.updateMatrixWorld();
  }

  /** Where the rifle's muzzle appears to be, as a point in the world. */
  muzzle(worldCamera: PerspectiveCamera): Vector3 {
    const point = this.models.rifle.localToWorld(new Vector3(...this.arsenal.rifle.tuning.muzzle));
    // The two cameras have different fields of view: keep the same spot on screen.
    const halfAngle = (degrees: number) => Math.tan(MathUtils.degToRad(degrees) / 2);
    const stretch = halfAngle(worldCamera.fov) / halfAngle(FIELD_OF_VIEW);
    point.x *= stretch;
    point.y *= stretch;
    return worldCamera.localToWorld(point);
  }
}

function poseSword(model: Object3D, sword: LaserSword, { unfolded, snap }: SwordParts): void {
  model.rotation.order = 'YXZ';
  if (sword.progress !== null) {
    poseSwing(model, sword.progress, sword.swingCount % 2 === 1 ? 1 : -1);
    return;
  }
  const ready = MathUtils.smoothstep(unfolded, 0.7, 1);
  const turn = SWORD_UNFOLD_TURN.clone().lerp(SWORD_REST_TURN, ready);
  model.position.lerpVectors(SWORD_UNFOLD, SWORD_REST, ready);
  // The blade jerks when it locks.
  model.position.y += snap * 0.03;
  model.rotation.set(turn.x - snap * 0.08, turn.y, turn.z);
  if (sword.blockAge !== null) poseBlock(model, sword.blockAge);
}

/**
 * From one side to the other and back, with the cutting edge first. `side` is 1 for right to
 * left, -1 for left to right.
 */
function poseSwing(model: Object3D, progress: number, side: number): void {
  const sweep = MathUtils.smoothstep(progress, 0, 0.7);
  const settle = MathUtils.smoothstep(progress, 0.7, 1);
  const across = side * (1 - 2 * sweep);
  const roll = side === 1 ? 0.5 - Math.PI : -0.5;
  model.position.set(
    MathUtils.lerp(0.36 * across, SWORD_REST.x, settle),
    MathUtils.lerp(-0.32, SWORD_REST.y, settle),
    SWORD_REST.z,
  );
  model.rotation.set(
    MathUtils.lerp(0.45 - 0.35 * sweep, SWORD_REST_TURN.x, settle),
    MathUtils.lerp(-1.25 * across, SWORD_REST_TURN.y, settle),
    MathUtils.lerp(roll, SWORD_REST_TURN.z, settle),
  );
}

/** From the resting pose into a wheel in front of you, with the cutting edge first. */
function poseBlock(model: Object3D, age: number): void {
  const raised = MathUtils.smoothstep(age / RAISE_SECONDS, 0, 1);
  const upright = new Quaternion().setFromEuler(new Euler(Math.PI / 2, 0, Math.PI));
  const whirl = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), age * WHIRL_SPEED);
  model.position.lerp(SWORD_BLOCK, raised);
  model.quaternion.slerp(whirl.multiply(upright), raised);
}

function poseRifle(model: Object3D, rifle: SteamRifle, parts: RifleParts): void {
  const { strength, age } = rifle.lastShot;
  const recoil = Math.max(0, 1 - age / RECOIL_SECONDS) * (0.7 + strength);
  const kick = isFullPower(strength) ? recoilAt(age, rifle.tuning.recoil.time) : 0;
  const shiver = rifle.poweringUp ? 0.002 + 0.006 * rifle.strength : 0;
  const { raised, press, snap } = parts;
  const reload = RIFLE_RELOAD;

  model.position.lerpVectors(RIFLE_REST, RIFLE_SCOPED, MathUtils.smoothstep(rifle.scoped, 0, 1));
  model.position.lerp(reload.position, raised);
  model.position.x += (Math.random() - 0.5) * shiver;
  model.position.y += (Math.random() - 0.5) * shiver - press * 0.025 + snap * 0.03 - kick * 0.03;
  model.position.z += recoil * 0.14 + kick * 0.04;
  // Every battery that is pressed in rocks the rifle.
  model.rotation.set(
    MathUtils.lerp(0, reload.pitch, raised) - press * 0.03 + snap * 0.14 + recoil * 0.16 + kick * 0.2,
    MathUtils.lerp(0.04 * (1 - rifle.scoped), reload.yaw, raised),
    MathUtils.lerp(0, reload.roll, raised) + press * 0.1 + kick * 0.06,
  );
}
