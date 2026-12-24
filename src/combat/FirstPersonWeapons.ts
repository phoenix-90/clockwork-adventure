import {
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  PerspectiveCamera,
  Scene,
  Vector3,
  type Object3D,
} from 'three';
import type { ModelLibrary } from '../render/ModelLibrary';
import { WEAPON_IDS, type Arsenal, type WeaponId } from './Arsenal';
import type { LaserSword, SteamRifle } from './weapons';

/** Fixed, so a wide field of view does not stretch the weapon. */
const FIELD_OF_VIEW = 60;
const RECOIL_SHARE = 0.12;
/** Where the sword is held between swings, relative to the eyes. */
const SWORD_REST = new Vector3(0.46, -0.46, -0.85);

/**
 * The weapon in your hands in first person. It has its own scene, drawn on top of
 * the world, so it never sticks into walls.
 */
export class FirstPersonWeapons {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.05, 10);
  private readonly models: Record<WeaponId, Object3D>;

  constructor(
    private readonly arsenal: Arsenal,
    library: ModelLibrary,
  ) {
    this.models = {
      sword: library.create(arsenal.sword.tuning.model),
      rifle: library.create(arsenal.rifle.tuning.model),
    };
    const light = new DirectionalLight('#ffdcae', 3.5);
    light.position.set(1, 3, 2);
    this.scene.add(light, new HemisphereLight('#ffeedd', '#5a4038', 3), ...WEAPON_IDS.map((id) => this.models[id]));
  }

  update(): void {
    const { arsenal, models } = this;
    for (const id of WEAPON_IDS) models[id].visible = id === arsenal.currentId;
    poseSword(models.sword, arsenal.sword);
    poseRifle(models.rifle, arsenal.rifle);
    models[arsenal.currentId].position.y -= (1 - arsenal.drawn) * 0.6;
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
  if (sword.swing === null) {
    model.position.copy(SWORD_REST);
    model.rotation.set(0.95, 0.35, 0);
    return;
  }
  // From one side to the other and back, alternating with every swing.
  const side = sword.swingCount % 2 === 1 ? 1 : -1;
  const sweep = MathUtils.smoothstep(sword.swing, 0, 0.7);
  const settle = MathUtils.smoothstep(sword.swing, 0.7, 1);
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

function poseRifle(model: Object3D, rifle: SteamRifle): void {
  const recoil = Math.max(0, 1 - rifle.readiness / RECOIL_SHARE);
  const loading = Math.sin(MathUtils.smoothstep(rifle.readiness, RECOIL_SHARE, 1) * Math.PI);
  model.position.set(0.34, -0.36 - loading * 0.1, -0.72 + recoil * 0.14);
  model.rotation.set(recoil * 0.16 - loading * 0.35, 0.04 + loading * 0.25, loading * 0.35);
}
