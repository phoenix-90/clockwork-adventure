import { BoxGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { centreOf, toVector } from '../world/roomData';
import type { Jet } from './Jet';

interface FlowStyle {
  color: string;
  opacity: number;
  /** Puffs for each cubic metre. */
  density: number;
  /** Metres. Wind is drawn as streaks along its way. */
  width: number;
  length: number;
  speed: number;
}

const STYLES: Record<'steam' | 'wind', FlowStyle> = {
  steam: { color: '#f2ece0', opacity: 0.75, density: 2.6, width: 0.42, length: 0.42, speed: 9 },
  wind: { color: '#ffffff', opacity: 0.4, density: 0.35, width: 0.05, length: 1.5, speed: 13 },
};
const MOST_PUFFS = 140;
const FORWARD = new Vector3(0, 0, 1);

/** Draws steam and wind as puffs that flow through the box and start again at its beginning. */
export class FlowView {
  readonly mesh: InstancedMesh;
  private readonly style: FlowStyle;
  private readonly direction: Vector3;
  private readonly places: { across: Vector3; along: number; size: number }[] = [];
  private readonly middle: Vector3;
  private readonly length: number;
  /** From 0 (off) to 1 (on). */
  private strength = 0;
  private time = 0;

  constructor(private readonly jet: Jet) {
    const { kind, at, size, push } = jet.data;
    this.style = STYLES[kind === 'steam' ? 'steam' : 'wind'];
    this.direction = toVector(push).normalize();
    this.middle = centreOf(at, size[1]);
    const extent = toVector(size);
    this.length = Math.abs(extent.dot(this.direction));

    const { density, width, length, color, opacity } = this.style;
    const count = Math.min(MOST_PUFFS, Math.ceil(size[0] * size[1] * size[2] * density));
    for (let i = 0; i < count; i++) {
      const across = new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiply(extent);
      across.projectOnPlane(this.direction);
      this.places.push({ across, along: Math.random(), size: 0.5 + Math.random() * 0.8 });
    }
    this.mesh = new InstancedMesh(
      new BoxGeometry(width, width, length),
      new MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false }),
      count,
    );
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
  }

  update(seconds: number): void {
    const { jet, style, direction, length } = this;
    this.time += seconds;
    const goal = jet.on ? 1 : jet.warning * 0.25;
    this.strength += (goal - this.strength) * (1 - Math.exp(-14 * seconds));
    this.mesh.visible = this.strength > 0.02;
    if (!this.mesh.visible) return;

    const turn = new Quaternion().setFromUnitVectors(FORWARD, direction);
    const matrix = new Matrix4();
    this.places.forEach(({ across, along, size }, i) => {
      // Before it starts, only a little comes out at the beginning.
      const share = (along + (this.time * style.speed) / length) % 1;
      const reach = jet.on ? 1 : 0.3;
      const place = across.clone().add(this.middle);
      place.addScaledVector(direction, (share * reach - 0.5) * length);
      const fade = Math.min(1, share * 5, (1 - share) * 4);
      matrix.compose(place, turn, new Vector3().setScalar(size * this.strength * fade));
      this.mesh.setMatrixAt(i, matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
