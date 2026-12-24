import {
  BoxGeometry,
  Color,
  DynamicDrawUsage,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from 'three';
import type { FireColors } from './FireBlob';
import type { LavaBits } from './LavaBits';

const MAX_SHOWN = 400;
/** They keep their size until this share of their life, then shrink away. */
const SHRINK_FROM = 0.6;
/** They are red after this share of their life, and then go dark. */
const RED_AT = 0.3;

/** Draws the lava bits, which turn from bright orange to dark red while they cool down. */
export class LavaBitsView {
  readonly mesh = new InstancedMesh(
    new BoxGeometry(1, 1, 1),
    new MeshBasicMaterial({ fog: false }),
    MAX_SHOWN,
  );
  private readonly hot: Color;
  private readonly red: Color;
  private readonly cold: Color;

  constructor(
    private readonly lava: LavaBits,
    colors: FireColors,
  ) {
    this.hot = new Color(colors.center);
    this.red = new Color(colors.rim);
    this.cold = this.red.clone().multiplyScalar(0.25);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  update(blend: number): void {
    const { mesh, hot, red, cold } = this;
    const matrix = new Matrix4();
    const upright = new Quaternion();
    const { bits } = this.lava;
    bits.forEach(({ position, previousPosition, size, age, lifetime }, i) => {
      const life = age / lifetime;
      const shown = size * Math.min(1, (1 - life) / (1 - SHRINK_FROM));
      const place = previousPosition.clone().lerp(position, blend);
      mesh.setMatrixAt(i, matrix.compose(place, upright, new Vector3().setScalar(shown)));
      const color =
        life < RED_AT
          ? hot.clone().lerp(red, life / RED_AT)
          : red.clone().lerp(cold, (life - RED_AT) / (1 - RED_AT));
      mesh.setColorAt(i, color);
    });
    mesh.count = bits.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}
