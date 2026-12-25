import { Group, type Mesh } from 'three';
import { createBeam } from './beams';
import type { Jet } from './Jet';

const THICKNESS = 0.09;
/** Metres between two beams. */
const SPACING = 0.45;

/** Draws a laser jet: level beams above each other, along the longer side of its box. */
export class LaserFenceView {
  readonly group = new Group();
  private readonly beams: Mesh[] = [];

  constructor(private readonly jet: Jet) {
    const { at, size } = jet.data;
    const [width, height, depth] = size;
    const length = Math.max(width, depth);
    const count = Math.max(1, Math.round(height / SPACING));
    for (let i = 0; i < count; i++) {
      const beam = createBeam(length, THICKNESS);
      beam.position.set(-length / 2, ((i + 0.5) / count) * height, 0);
      this.beams.push(beam);
    }
    this.group.add(...this.beams);
    this.group.position.set(...at);
    if (depth > width) this.group.rotation.y = Math.PI / 2;
  }

  update(time: number): void {
    const { on, warning } = this.jet;
    // Thin and flickering before it starts.
    const flickers = warning > 0 && (time * 14) % 1 < 0.6;
    const thickness = on ? 1 : flickers ? 0.25 : 0;
    this.group.visible = thickness > 0;
    for (const beam of this.beams) beam.scale.set(1, thickness || 1, thickness || 1);
  }
}
