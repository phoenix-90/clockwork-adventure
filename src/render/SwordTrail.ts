import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { FLAT_LIGHT } from '../enemies/FloorMark';
import { makeGlow } from './glow';

interface Sample {
  root: Vector3;
  tip: Vector3;
  age: number;
}

const MOST_SAMPLES = 24;
/** A blade that moves slower than this, in m/s, leaves no light behind. */
const SLOWEST = 16;

/** The light that a fast blade leaves behind in the air. */
export class SwordTrail {
  readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
  private samples: Sample[] = [];
  private readonly color: Color;

  constructor(color: string, /** Seconds until it is gone. */ private readonly lifetime = 0.2) {
    this.color = new Color(color);
    const shape = new BufferGeometry();
    for (const [name, size] of [['position', 3], ['color', 3]] as const) {
      const values = new BufferAttribute(new Float32Array(MOST_SAMPLES * 2 * size), size);
      values.setUsage(DynamicDrawUsage);
      shape.setAttribute(name, values);
    }
    shape.setIndex(Array.from({ length: MOST_SAMPLES - 1 }, (_, i) => [0, 1, 2, 1, 3, 2].map((corner) => i * 2 + corner)).flat());
    this.mesh = makeGlow(new Mesh(shape, new MeshBasicMaterial({ ...FLAT_LIGHT, vertexColors: true, opacity: 0.75 })));
    this.mesh.frustumCulled = false;
  }

  /** Call for every picture with where the blade begins and ends. */
  update(root: Vector3, tip: Vector3, seconds: number, brightness = 1): void {
    if (seconds > 0) {
      for (const sample of this.samples) sample.age += seconds;
      const last = this.samples.at(-1);
      const speed = last ? last.tip.distanceTo(tip) / seconds : 0;
      // A slow blade only moves the end of the trail along with it.
      if (last && (speed < SLOWEST || brightness <= 0) && this.samples.length === 1) this.samples = [];
      this.samples = this.samples.filter(({ age }) => age < this.lifetime).slice(1 - MOST_SAMPLES);
      this.samples.push({ root: root.clone(), tip: tip.clone(), age: speed < SLOWEST ? this.lifetime * 0.99 : 0 });
    }
    const { position, color } = this.mesh.geometry.attributes;
    const count = this.samples.length;
    this.samples.forEach(({ root: from, tip: to, age }, i) => {
      const light = Math.max(0, 1 - age / this.lifetime) * brightness;
      position.setXYZ(i * 2, from.x, from.y, from.z);
      position.setXYZ(i * 2 + 1, to.x, to.y, to.z);
      color.setXYZ(i * 2, this.color.r * light * 0.3, this.color.g * light * 0.3, this.color.b * light * 0.3);
      color.setXYZ(i * 2 + 1, this.color.r * light, this.color.g * light, this.color.b * light);
    });
    position.needsUpdate = true;
    color.needsUpdate = true;
    this.mesh.geometry.setDrawRange(0, Math.max(0, count - 1) * 6);
  }

  clear(): void {
    this.samples = [];
    this.mesh.geometry.setDrawRange(0, 0);
  }
}
