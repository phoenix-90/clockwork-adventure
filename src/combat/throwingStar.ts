import { ExtrudeGeometry, Mesh, Shape, type BufferGeometry } from 'three';
import { createMetal } from '../render/metal';

const POINTS = 6;
/** From the middle to a point, and to the dents between them. */
const REACH = 0.26;
const DENT = 0.075;
const THICKNESS = 0.02;

/** A flat star that lies level, for `createStar`. */
export function starShape(): BufferGeometry {
  const outline = new Shape();
  for (let i = 0; i < POINTS * 2; i++) {
    const angle = (i / (POINTS * 2)) * Math.PI * 2;
    const reach = i % 2 ? DENT : REACH;
    const [x, y] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
    if (i === 0) outline.moveTo(x, y);
    else outline.lineTo(x, y);
  }
  const bevel = { bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 };
  return new ExtrudeGeometry(outline, { depth: THICKNESS, ...bevel }).translate(0, 0, -THICKNESS / 2).rotateX(Math.PI / 2);
}

/** One of the ninja's throwing stars. */
export function createStar(shape: BufferGeometry): Mesh {
  const metal = createMetal(null);
  metal.color.set('#d9a044');
  return new Mesh(shape, metal);
}
