import {
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  PerspectiveCamera,
  Scene,
  Vector3,
  type MeshStandardMaterial,
  type Object3D,
  type Quaternion,
} from 'three';
import { findMetal, turnReflections } from '../render/metal';
import type { ModelLibrary } from '../render/ModelLibrary';
import { WEAPON_IDS, type Arsenal, type WeaponId } from './Arsenal';
import type { LaserSword } from './LaserSword';
import { RifleGlow } from './RifleGlow';
import type { SteamRifle } from './SteamRifle';

/** Fixed, so a wide field of view does not stretch the weapon. */
const FIELD_OF_VIEW = 60;
const RECOIL_SECONDS = 0.22;
/** How quickly the rifle tilts for reloading. Higher is quicker. */
const RELOAD_TILT_SPEED = 12;
/** Where the weapons are held, relative to the eyes. */
const SWORD_REST = new Vector3(0.46, -0.46, -0.85);
const RIFLE_REST = new Vector3(0.34, -0.36, -0.72);
/** Brings the scope of the rifle in front of the eye. */
const RIFLE_SCOPED = new Vector3(0, -0.175, -0.4);

/**
 * The weapon in your hands in first person. It has its own scene, drawn on top of
 * the world, so it never sticks into walls.
 */
export class FirstPersonWeapons {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.05, 10);
  private readonly models: Record<WeaponId, Object3D>;
  private readonly metal: MeshStandardMaterial[];
  private readonly glow: RifleGlow;
  private reloadTilt = 0;

  constructor(
    private readonly arsenal: Arsenal,
    library: ModelLibrary,
  ) {
    this.models = {
      sword: library.create(arsenal.sword.tuning.model),
      rifle: library.create(arsenal.rifle.tuning.model),
    };
    this.metal = WEAPON_IDS.flatMap((id) => findMetal(this.models[id]));
    this.glow = new RifleGlow(this.models.rifle, arsenal.rifle);
    const light = new DirectionalLight('#ffdcae', 3.5);
    light.position.set(1, 3, 2);
    this.scene.add(light, new HemisphereLight('#ffeedd', '#5a4038', 3), ...WEAPON_IDS.map((id) => this.models[id]));
  }

  /** `view` is where the player looks in the world. */
  update(seconds: number, view: Quaternion): void {
    const { arsenal, models } = this;
    const reloading = Number(arsenal.rifle.reloading);
    this.reloadTilt = MathUtils.damp(this.reloadTilt, reloading, RELOAD_TILT_SPEED, seconds);

    for (const id of WEAPON_IDS) models[id].visible = id === arsenal.currentId;
    poseSword(models.sword, arsenal.sword);
    poseRifle(models.rifle, arsenal.rifle, this.reloadTilt);
    models[arsenal.currentId].position.y -= (1 - arsenal.drawn) * 0.6;
    this.glow.update(seconds);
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

function poseSword(model: Object3D, sword: LaserSword): void {
  model.rotation.order = 'YXZ';
  if (sword.progress === null) {
    model.position.copy(SWORD_REST);
    model.rotation.set(0.95, 0.35, 0);
  } else if (sword.move === 'spin') {
    poseSpin(model, sword.progress);
  } else {
    poseSwing(model, sword.progress, sword.moveCount % 2 === 1 ? 1 : -1);
  }
}

/** From one side to the other and back. `side` is 1 for right to left, -1 for left to right. */
function poseSwing(model: Object3D, progress: number, side: number): void {
  const sweep = MathUtils.smoothstep(progress, 0, 0.7);
  const settle = MathUtils.smoothstep(progress, 0.7, 1);
  const across = side * (1 - 2 * sweep);
  model.position.set(
    MathUtils.lerp(0.36 * across, SWORD_REST.x, settle),
    MathUtils.lerp(-0.32, SWORD_REST.y, settle),
    SWORD_REST.z,
  );
  model.rotation.set(
    MathUtils.lerp(0.45 - 0.35 * sweep, 0.95, settle),
    MathUtils.lerp(-1.25 * across, 0.35, settle),
    MathUtils.lerp(0.5 * side, 0, settle),
  );
}

/** Held out flat while it circles around you, passing in front twice. */
function poseSpin(model: Object3D, progress: number): void {
  const turn = MathUtils.smoothstep(progress, 0.05, 0.8) * Math.PI * 4;
  const out = Math.min(1, progress / 0.1) * (1 - MathUtils.smoothstep(progress, 0.8, 1));
  const circle = new Vector3(-Math.sin(turn) * 0.5, -0.34, -Math.cos(turn) * 0.7 - 0.1);
  model.position.lerpVectors(SWORD_REST, circle, out);
  model.rotation.set(MathUtils.lerp(0.95, 0.08, out), 0.35 * (1 - out) + turn, 0);
}

function poseRifle(model: Object3D, rifle: SteamRifle, reloadTilt: number): void {
  const { strength, age } = rifle.lastShot;
  const recoil = Math.max(0, 1 - age / RECOIL_SECONDS) * (0.7 + strength);
  const shiver = rifle.poweringUp ? 0.002 + 0.006 * rifle.strength : 0;

  model.position.lerpVectors(RIFLE_REST, RIFLE_SCOPED, MathUtils.smoothstep(rifle.scoped, 0, 1));
  model.position.x += (Math.random() - 0.5) * shiver;
  model.position.y += (Math.random() - 0.5) * shiver - reloadTilt * 0.1;
  model.position.z += recoil * 0.14;
  model.rotation.set(
    recoil * 0.16 - reloadTilt * 0.35,
    0.04 * (1 - rifle.scoped) + reloadTilt * 0.25,
    reloadTilt * 0.35,
  );
}
