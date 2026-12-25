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
import { recoilAt } from './recoil';
import { RifleParts } from './RifleParts';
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
  private readonly swordMotion: SwordMotion;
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
    this.swordMotion = new SwordMotion(this.models.sword, arsenal.sword, this.swordParts);
    this.rifleParts = new RifleParts(this.models.rifle, arsenal);
    const light = new DirectionalLight('#ffdcae', 3.5);
    light.position.set(1, 3, 2);
    this.scene.add(light, new HemisphereLight('#ffeedd', '#5a4038', 3));
    const { trail, shield } = this.swordMotion;
    this.scene.add(this.models.sword, trail.mesh, shield.mesh, this.models.rifle);
  }

  /** `view` is where the player looks in the world. */
  update(seconds: number, view: Quaternion): void {
    const { arsenal, models } = this;
    this.swordParts.update(seconds);
    this.rifleParts.update(seconds);
    for (const id of WEAPON_IDS) models[id].visible = id === arsenal.currentId;
    this.swordMotion.update();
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
