import { BoxGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { makeGlow } from '../render/glow';
import { FLAT_LIGHT } from './FloorMark';
import { directionOf, WAVE_PIECES, type ShockWave, type WaveTuning } from './ShockWave';

/** More waves than this of most enemies never run at the same time. */
const MOST_WAVES = 2;
const FACING = new Vector3(0, 0, 1);

/** Draws the rings of light that one enemy sends over the floor. */
export class ShockWavesView {
  readonly mesh: InstancedMesh;

  constructor(
    private readonly tuning: Pick<WaveTuning, 'height' | 'thickness'>,
    color: string,
    private readonly most = MOST_WAVES,
  ) {
    this.mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ ...FLAT_LIGHT, color, opacity: 0.6 }), WAVE_PIECES * most);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    makeGlow(this.mesh);
  }

  update(waves: readonly ShockWave[], blend: number): void {
    const { mesh } = this;
    mesh.visible = waves.length > 0;
    if (!mesh.visible) return;
    const { height, thickness } = this.tuning;
    const matrix = new Matrix4();
    const nothing = new Matrix4().makeScale(0, 0, 0);
    for (let which = 0; which < this.most; which++) {
      const wave = waves[which];
      for (let i = 0; i < WAVE_PIECES; i++) {
        const at = which * WAVE_PIECES + i;
        if (!wave?.going[i]) {
          mesh.setMatrixAt(at, nothing);
          continue;
        }
        const radius = wave.previousRadius + (wave.radius - wave.previousRadius) * blend;
        const ahead = directionOf(i);
        const tall = height * (1 - 0.4 * wave.age);
        const place = wave.center.clone().addScaledVector(ahead, radius);
        place.y += tall / 2;
        const wide = (2 * Math.PI * radius) / WAVE_PIECES;
        mesh.setMatrixAt(at, matrix.compose(place, new Quaternion().setFromUnitVectors(FACING, ahead), new Vector3(wide * 1.04, tall, thickness * 0.5)));
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
}
