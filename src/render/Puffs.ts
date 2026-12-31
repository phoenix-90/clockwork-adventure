import { Color, DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { makeGlow } from './glow';

interface Puff {
  position: Vector3;
  velocity: Vector3;
  turn: Quaternion;
  size: number;
  age: number;
  lifetime: number;
}

/** Speeds fall to this share within a second, because the air slows puffs down. */
const SLOWS_TO = 0.12;

/** Round clouds that grow and then vanish: smoke and dust, or fire. Decoration only. */
export class Puffs {
  readonly mesh: InstancedMesh;
  private readonly puffs: Puff[] = [];
  private next = 0;

  /** With more than `capacity` at once, the oldest disappear early. Fire is made of light. */
  constructor(
    private readonly capacity: number,
    kind: 'smoke' | 'fire',
  ) {
    const material =
      kind === 'fire' ? new MeshBasicMaterial({ fog: false }) : new MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false });
    this.mesh = new InstancedMesh(new IcosahedronGeometry(0.5, 1), material, capacity);
    if (kind === 'fire') makeGlow(this.mesh);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < capacity; i++) {
      this.puffs.push({ position: new Vector3(), velocity: new Vector3(), turn: new Quaternion().random(), size: 0, age: 1, lifetime: 1 });
      this.mesh.setColorAt(i, new Color());
    }
    this.update(0);
  }

  /** `size` is how wide it gets, in metres. */
  add(point: Vector3, velocity: Vector3, color: string, size: number, lifetime: number): void {
    const puff = this.puffs[this.next];
    puff.position.copy(point);
    puff.velocity.copy(velocity);
    puff.size = size * (0.75 + Math.random() * 0.5);
    puff.lifetime = lifetime * (0.75 + Math.random() * 0.5);
    puff.age = 0;
    this.mesh.setColorAt(this.next, new Color(color));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.next = (this.next + 1) % this.capacity;
  }

  /** Several at once, in all directions. */
  burst(point: Vector3, color: string, count: number, speed: number, size: number, lifetime: number): void {
    for (let i = 0; i < count; i++) {
      this.add(point, new Vector3().randomDirection().multiplyScalar(speed * (0.3 + Math.random() * 0.7)), color, size, lifetime);
    }
  }

  update(seconds: number): void {
    const slower = SLOWS_TO ** seconds;
    const matrix = new Matrix4();
    const scale = new Vector3();
    this.puffs.forEach((puff, i) => {
      puff.age += seconds;
      puff.velocity.multiplyScalar(slower);
      puff.position.addScaledVector(puff.velocity, seconds);
      const share = Math.min(1, puff.age / puff.lifetime);
      scale.setScalar(puff.size * (0.35 + 0.65 * Math.sqrt(share)) * Math.min(1, (1 - share) * 2.2));
      this.mesh.setMatrixAt(i, matrix.compose(puff.position, puff.turn, scale));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
