import {
  BoxGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Path,
  Shape,
  type BufferGeometry,
} from 'three';
import type { ShapeDetail } from '../core/Settings';
import type { CogData, Triple } from './roomData';

const ROUND_SIDES: Record<ShapeDetail, number> = { low: 8, medium: 14, high: 32 };

/** A box whose texture coordinates are in metres, so textures never stretch. */
export function boxShape([width, height, depth]: Triple): BufferGeometry {
  const geometry = new BoxGeometry(width, height, depth);
  const faceSizes = [
    [depth, height],
    [depth, height],
    [width, depth],
    [width, depth],
    [width, height],
    [width, height],
  ];
  scaleUv(geometry, (vertex) => faceSizes[Math.floor(vertex / 4)]);
  return geometry;
}

export function cylinderShape(radius: number, height: number, detail: ShapeDetail): BufferGeometry {
  const sides = ROUND_SIDES[detail];
  const geometry = new CylinderGeometry(radius, radius, height, sides);
  const sideVertices = (sides + 1) * 2;
  scaleUv(geometry, (vertex) =>
    vertex < sideVertices ? [2 * Math.PI * radius, height] : [2 * radius, 2 * radius],
  );
  return geometry;
}

/** A cog with a hole in the middle, lying in the XY plane. */
export function cogShape(cog: CogData, detail: ShapeDetail): BufferGeometry {
  const inner = cog.radius * 0.82;
  const shape = new Shape();
  const toothAngle = (Math.PI * 2) / cog.teeth;
  for (let tooth = 0; tooth < cog.teeth; tooth++) {
    const corners: [share: number, radius: number][] = [
      [0, inner],
      [0.12, cog.radius],
      [0.42, cog.radius],
      [0.54, inner],
    ];
    for (const [share, radius] of corners) {
      const angle = (tooth + share) * toothAngle;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (tooth === 0 && share === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
  }
  shape.closePath();
  shape.holes.push(new Path().absarc(0, 0, cog.radius * 0.3, 0, Math.PI * 2, true));

  const geometry = new ExtrudeGeometry(shape, {
    depth: cog.thickness,
    bevelEnabled: false,
    curveSegments: ROUND_SIDES[detail],
  });
  return geometry.translate(0, 0, -cog.thickness / 2);
}

function scaleUv(geometry: BufferGeometry, sizeOf: (vertex: number) => number[]): void {
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const [u, v] = sizeOf(i);
    uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
  }
}
