import { DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { toVector, type SmokeData } from './roomData';

/** `lifetime` is in seconds, from the chimney until a puff is gone. */
const LOOKS = {
  steam: { puffs: 7, lifetime: 3.2, color: '#f0dfd0', opacity: 0.6, detail: 0 },
  ash: { puffs: 34, lifetime: 15, color: '#4a3c3a', opacity: 0.55, detail: 1 },
};

/** Puffs of steam that rise from chimneys, or of ash from a volcano. Only for show. */
export class SmokeView {
  readonly mesh: InstancedMesh;
  private time = 0;

  constructor(
    private readonly smoke: SmokeData[],
    private readonly kind: keyof typeof LOOKS,
  ) {
    const { puffs, color, opacity, detail } = LOOKS[kind];
    this.mesh = new InstancedMesh(
      new IcosahedronGeometry(0.5, detail),
      new MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false }),
      smoke.length * puffs,
    );
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.update(0);
  }

  update(seconds: number): void {
    this.time += seconds;
    const { puffs, lifetime } = LOOKS[this.kind];
    const matrix = new Matrix4();
    this.smoke.forEach(({ at, push, size }, chimney) => {
      for (let i = 0; i < puffs; i++) {
        // Chimneys next to each other do not puff at the same time.
        const age = (this.time / lifetime + i / puffs + chimney * 0.37) % 1;
        const place = toVector(at).addScaledVector(toVector(push), age);
        place.x += Math.sin(i * 2.4 + chimney) * Math.max(0.35, size * 0.12) * age;
        const grown = size * (0.6 + age * 2) * Math.min(1, (1 - age) * 3);
        const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), i * 1.3);
        matrix.compose(place, turn, new Vector3().setScalar(grown));
        this.mesh.setMatrixAt(chimney * puffs + i, matrix);
      }
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
