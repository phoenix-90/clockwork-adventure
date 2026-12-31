import { AdditiveBlending, CircleGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, RingGeometry, type Vector3 } from 'three';
import { makeGlow } from '../render/glow';

/** Keeps flat things out of the floor. */
const ABOVE_FLOOR = 0.05;
export const FLAT_LIGHT = { transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false, side: DoubleSide } as const;

/** A circle on the floor that warns you: something will land there when it is full. */
export class FloorMark {
  readonly group = new Group();
  private readonly fill: Mesh;
  private readonly above: number;

  constructor(
    radius: number,
    color: string,
    /** Keeps marks that overlap apart. */
    private readonly layer: number,
    /** How wide its line is, and how high above the floor it lies. Big ones that you see from far away need more. */
    { line, above }: { line: number; above: number } = { line: 0.14, above: ABOVE_FLOOR },
  ) {
    this.above = above;
    const ring = new Mesh(new RingGeometry(radius - line, radius, 28).rotateX(-Math.PI / 2), new MeshBasicMaterial({ ...FLAT_LIGHT, color, opacity: 0.95 }));
    this.fill = new Mesh(new CircleGeometry(radius, 28).rotateX(-Math.PI / 2), new MeshBasicMaterial({ ...FLAT_LIGHT, color, opacity: 0.35 }));
    makeGlow(this.group.add(ring, this.fill)).visible = false;
  }

  /** `share` goes from 0 to 1. Null hides it. */
  show(at: Vector3 | null, share = 0): void {
    this.group.visible = at !== null;
    if (!at) return;
    this.group.position.copy(at).y += this.above * (1 + this.layer * 0.08);
    this.fill.scale.setScalar(Math.max(0.01, share));
  }
}
