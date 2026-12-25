import { DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { toVector, type SmokeData } from './roomData';

const PUFFS = 7;
/** Seconds from the chimney until a puff is gone. */
const LIFETIME = 3.2;

/** Puffs of steam that rise from chimneys. Only for show. */
export class SmokeView {
  readonly mesh: InstancedMesh;
  private time = 0;

  constructor(private readonly smoke: SmokeData[]) {
    this.mesh = new InstancedMesh(
      new IcosahedronGeometry(0.5),
      new MeshBasicMaterial({ color: '#f0dfd0', opacity: 0.6, transparent: true, depthWrite: false }),
      smoke.length * PUFFS,
    );
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.update(0);
  }

  update(seconds: number): void {
    this.time += seconds;
    const matrix = new Matrix4();
    this.smoke.forEach(({ at, push, size }, chimney) => {
      for (let i = 0; i < PUFFS; i++) {
        // Chimneys next to each other do not puff at the same time.
        const age = (this.time / LIFETIME + i / PUFFS + chimney * 0.37) % 1;
        const place = toVector(at).addScaledVector(toVector(push), age);
        place.x += Math.sin(i * 2.4 + chimney) * 0.35 * age;
        const grown = size * (0.6 + age * 2) * Math.min(1, (1 - age) * 3);
        const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), i * 1.3);
        matrix.compose(place, turn, new Vector3().setScalar(grown));
        this.mesh.setMatrixAt(chimney * PUFFS + i, matrix);
      }
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
