import {
  BoxGeometry,
  BufferAttribute,
  CylinderGeometry,
  ExtrudeGeometry,
  Path,
  Shape,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import type { ShapeDetail } from '../core/Settings';
import type { CogData, PropellerData, TaperData, Triple } from './roomData';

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
export function cogShape(cog: Pick<CogData, 'radius' | 'teeth' | 'thickness' | 'spokes'>, detail: ShapeDetail): BufferGeometry {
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
  if (cog.spokes) shape.holes.push(...gapsBetweenSpokes(cog.radius, cog.spokes));
  else shape.holes.push(new Path().absarc(0, 0, cog.radius * 0.3, 0, Math.PI * 2, true));

  const geometry = new ExtrudeGeometry(shape, {
    depth: cog.thickness,
    bevelEnabled: false,
    curveSegments: ROUND_SIDES[detail],
  });
  return geometry.translate(0, 0, -cog.thickness / 2);
}

/** The openings of a cog between its hub, its rim and its spokes. */
function gapsBetweenSpokes(radius: number, spokes: number): Path[] {
  const [hub, rim] = [radius * 0.2, radius * 0.64];
  const half = radius * 0.05;
  return Array.from({ length: spokes }, (_, i) => {
    const [from, to] = [(i / spokes) * Math.PI * 2, ((i + 1) / spokes) * Math.PI * 2];
    // The spokes are as wide at the hub as at the rim.
    const [atHub, atRim] = [Math.asin(half / hub), Math.asin(half / rim)];
    return new Path().absarc(0, 0, rim, from + atRim, to - atRim, false).absarc(0, 0, hub, to - atHub, from + atHub, true);
  });
}

/** The four corners of the underside and then of the top, around the middle of the shape. */
export function taperCorners({ size: [width, height, depth], top }: Pick<TaperData, 'size' | 'top'>): Vector3[] {
  const ring = (across: number, along: number, y: number) => [
    new Vector3(-across / 2, y, along / 2),
    new Vector3(across / 2, y, along / 2),
    new Vector3(across / 2, y, -along / 2),
    new Vector3(-across / 2, y, -along / 2),
  ];
  return [...ring(width, depth, -height / 2), ...ring(top[0], top[1], height / 2)];
}

export function taperShape(taper: Pick<TaperData, 'size' | 'top'>): BufferGeometry {
  const corners = taperCorners(taper);
  // Starts as a box, whose corners then move to where they belong.
  const geometry = new BoxGeometry(1, 1, 1);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const inRing = z > 0 ? (x < 0 ? 0 : 1) : x > 0 ? 2 : 3;
    const corner = corners[inRing + (y > 0 ? 4 : 0)];
    position.setXYZ(i, corner.x, corner.y, corner.z);
    const face = Math.floor(i / 4);
    // Sides measure the texture along the slope, so that it does not stretch.
    if (face === 2 || face === 3) uv.setXY(i, corner.x, corner.z);
    else uv.setXY(i, face < 2 ? corner.z : corner.x, y > 0 ? slopeLength(taper, face < 2) : 0);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function slopeLength({ size, top }: Pick<TaperData, 'size' | 'top'>, sideways: boolean): number {
  const inwards = sideways ? size[0] - top[0] : size[2] - top[1];
  return Math.hypot(size[1], inwards / 2);
}

const BALL_SIDES: Record<ShapeDetail, [around: number, upwards: number]> = {
  low: [12, 8],
  medium: [18, 12],
  high: [32, 20],
};

export function ballShape(size: Triple, detail: ShapeDetail): BufferGeometry {
  const geometry = new SphereGeometry(0.5, ...BALL_SIDES[detail]).scale(...size);
  geometry.computeVertexNormals();
  const around = Math.PI * Math.max(size[0], size[2]);
  scaleUv(geometry, () => [around, size[1] * 1.5]);
  return geometry;
}

/** Points on the surface of a ball. The collision stays the same at every level of detail. */
export function ballCorners(size: Triple): Vector3[] {
  const { position } = new SphereGeometry(0.5, ...BALL_SIDES.low).scale(...size).attributes;
  return Array.from({ length: position.count }, (_, i) => new Vector3().fromBufferAttribute(position as BufferAttribute, i));
}

/** Twisted blades around a hub, facing +Z. */
export function propellerShapes({ radius, blades, beams }: PropellerData): BufferGeometry[] {
  if (beams) {
    return Array.from({ length: blades }, (_, i) => {
      const beam = new CylinderGeometry(radius * 0.09, radius * 0.012, radius, 14, 8, true).translate(0, radius / 2, 0);
      fadeAlong(beam, radius);
      return beam.rotateZ((i / blades) * Math.PI * 2);
    });
  }
  const hub = new CylinderGeometry(radius * 0.14, radius * 0.14, radius * 0.3, 8).rotateX(Math.PI / 2);
  const all: BufferGeometry[] = [hub];
  for (let i = 0; i < blades; i++) {
    const blade = boxShape([radius * 0.26, radius * 0.9, radius * 0.05]);
    all.push(blade.rotateY(0.6).translate(0, radius * 0.52, 0).rotateZ((i / blades) * Math.PI * 2));
  }
  return all;
}

/** Makes a beam of light weaker the farther it goes. Its material has to have `fades`. */
function fadeAlong(beam: BufferGeometry, length: number): void {
  const place = beam.getAttribute('position');
  const colors = new Float32Array(place.count * 4).fill(1);
  for (let i = 0; i < place.count; i++) colors[i * 4 + 3] = Math.max(0, 1 - place.getY(i) / length);
  beam.setAttribute('color', new BufferAttribute(colors, 4));
}

function scaleUv(geometry: BufferGeometry, sizeOf: (vertex: number) => number[]): void {
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const [u, v] = sizeOf(i);
    uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
  }
}
