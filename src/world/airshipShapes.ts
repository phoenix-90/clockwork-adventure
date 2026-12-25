import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, Quaternion, TorusGeometry, Vector3 } from 'three';
import type { ShapeDetail } from '../core/Settings';
import type { BalloonData, HullData, RingData } from './roomData';

interface Fineness {
  /** Pieces from one end to the other. */
  along: number;
  /** Hull: pieces from one side to the other. */
  across: number;
  /** Balloon: pieces between two ribs. */
  betweenRibs: number;
  /** Ring: pieces around it. */
  around: number;
}

const FINENESS: Record<ShapeDetail, Fineness> = {
  low: { along: 12, across: 8, betweenRibs: 1, around: 12 },
  medium: { along: 18, across: 12, betweenRibs: 2, around: 18 },
  high: { along: 30, across: 20, betweenRibs: 3, around: 32 },
};
const ROD_SIDES = 5;
const UP = new Vector3(0, 1, 0);

type HullSize = Pick<HullData, 'size' | 'bow'>;
type BalloonSize = Pick<BalloonData, 'size' | 'ribCount'>;

/** The ribs of a hull at its height, from left over the keel to right. The first one is the stern. */
function hullSections({ size: [width, height, length], bow }: HullSize, { along, across }: Fineness): Vector3[][] {
  const total = length + bow;
  return Array.from({ length: along + 1 }, (_, i) => {
    const share = i / along;
    const inBow = Math.max(0, (share * total - length) / bow);
    const halfWidth = Math.max(0.05, (width / 2) * (1 - inBow ** 1.7));
    // The keel rises a bit at the stern, and all the way up in the bow.
    const atStern = 0.6 + 0.4 * Math.sin(Math.min(1, share / 0.35) * (Math.PI / 2));
    const atBow = 1 - 0.9 * Math.max(0, (share - 0.55) / 0.45) ** 2.2;
    const depth = height * atStern * atBow;
    return Array.from({ length: across + 1 }, (_, j) => {
      const angle = (j / across - 0.5) * Math.PI;
      const x = Math.sign(angle) * halfWidth * Math.abs(Math.sin(angle)) ** 0.7;
      const y = height / 2 - depth * Math.max(0, Math.cos(angle)) ** 0.8;
      return new Vector3(x, y, length / 2 - share * total);
    });
  });
}

/** The round hull of a ship that sails towards -Z, closed at the stern and on top. */
export function hullShape(hull: HullSize, detail: ShapeDetail): BufferGeometry {
  const sections = hullSections(hull, FINENESS[detail]);
  const surface = new Surface();
  surface.addGrid(sections);
  const middleOfStern = new Vector3(0, hull.size[1] / 2, sections[0][0].z);
  surface.addFan(middleOfStern, sections[0]);
  surface.addGrid([sections.map((section) => section[0]), sections.map((section) => section[section.length - 1])], true);
  return surface.finish();
}

/** Rods along the edge, the sides and the keel of a hull, and around it like ribs. */
export function hullTrimShapes(hull: HullSize, detail: ShapeDetail): BufferGeometry[] {
  const fineness = FINENESS[detail];
  const sections = hullSections(hull, fineness);
  const { across, along } = fineness;
  const lines = [
    { place: 0, radius: 0.16 },
    { place: across / 4, radius: 0.09 },
    { place: across / 2, radius: 0.22 },
    { place: (across * 3) / 4, radius: 0.09 },
    { place: across, radius: 0.16 },
  ];
  const every = along / 6;
  const ribs = Array.from({ length: 6 }, (_, i) => sections[i * every]);
  return [
    ...lines.flatMap(({ place, radius }) => rodShapes(sections.map((section) => section[place]), radius)),
    ...ribs.flatMap((section) => rodShapes(section, 0.09)),
  ];
}

/** Points on the surface of a hull. The collision stays the same at every level of detail. */
export function hullCorners(hull: HullSize): Vector3[] {
  return hullSections(hull, FINENESS.low).flat();
}

/** Rings of points around a balloon, from its back to its front. */
function balloonRings({ size: [width, height, length], ribCount }: BalloonSize, { along, betweenRibs }: Fineness): Vector3[][] {
  const around = ribCount * betweenRibs;
  return Array.from({ length: along + 1 }, (_, i) => {
    const place = Math.cos((i / along) * Math.PI);
    // Fuller than an egg, like a gas bag.
    const wide = Math.max(0, 1 - Math.abs(place) ** 2.3) ** 0.62 / 2;
    return Array.from({ length: around + 1 }, (_, j) => {
      const angle = (j / around) * Math.PI * 2;
      return new Vector3(Math.cos(angle) * wide * width, Math.sin(angle) * wide * height, (place * length) / 2);
    });
  });
}

/** The long gas bag of an airship, lying along Z. */
export function balloonShape(balloon: BalloonSize, detail: ShapeDetail): BufferGeometry {
  const surface = new Surface();
  surface.addGrid(balloonRings(balloon, FINENESS[detail]));
  return surface.finish();
}

/** The frame around a balloon: ribs from end to end, and hoops around it. */
export function balloonRibShapes(balloon: BalloonSize & Pick<BalloonData, 'ribSize'>, detail: ShapeDetail): BufferGeometry[] {
  const fineness = FINENESS[detail];
  const rings = balloonRings(balloon, fineness);
  const ribs = Array.from({ length: balloon.ribCount }, (_, i) => rings.map((ring) => ring[i * fineness.betweenRibs]));
  const hoops = [1, 2, 3, 4, 5].map((i) => rings[(i * fineness.along) / 6]);
  return [...ribs, ...hoops].flatMap((line) => rodShapes(line, balloon.ribSize));
}

/** Points on the surface of a balloon. The collision stays the same at every level of detail. */
export function balloonCorners(balloon: BalloonSize): Vector3[] {
  return balloonRings(balloon, FINENESS.low).flat();
}

/** A round frame, facing +Z. */
export function ringShape({ radius, thickness }: Pick<RingData, 'radius' | 'thickness'>, detail: ShapeDetail): BufferGeometry {
  return new TorusGeometry(radius, thickness, ROD_SIDES, FINENESS[detail].around);
}

/** Straight round rods from each point to the next one. */
function rodShapes(points: Vector3[], radius: number): BufferGeometry[] {
  return points.slice(1).flatMap((to, i) => {
    const from = points[i];
    const length = from.distanceTo(to);
    if (length < 0.01) return [];
    const rod = new CylinderGeometry(radius, radius, length, ROD_SIDES, 1);
    const direction = to.clone().sub(from).divideScalar(length);
    rod.applyQuaternion(new Quaternion().setFromUnitVectors(UP, direction));
    const middle = from.clone().lerp(to, 0.5);
    return [rod.translate(middle.x, middle.y, middle.z)];
  });
}

/** Builds a curved surface whose texture is measured in metres. */
class Surface {
  private readonly positions: number[] = [];
  private readonly uvs: number[] = [];
  private readonly indices: number[] = [];

  /** Connects lines of equally many points. `flat` measures the texture from above. */
  addGrid(lines: Vector3[][], flat = false): void {
    const first = this.positions.length / 3;
    const columns = lines[0].length;
    const longest = lines.map(lengthOf).reduce((a, b) => Math.max(a, b));
    lines.forEach((line, i) => {
      line.forEach((point, j) => {
        this.positions.push(...point.toArray());
        // As many tiles on every line, so that they get smaller towards the ends.
        if (flat) this.uvs.push(point.x, point.z);
        else this.uvs.push((j / (columns - 1)) * longest, point.z);
        if (i === 0 || j === 0) return;
        const here = first + i * columns + j;
        const before = here - columns;
        this.indices.push(before - 1, here - 1, before, before, here - 1, here);
      });
    });
  }

  /** Connects a line of points with one point in the middle. */
  addFan(middle: Vector3, line: Vector3[]): void {
    const first = this.positions.length / 3;
    for (const { x, y, z } of [middle, ...line]) {
      this.positions.push(x, y, z);
      this.uvs.push(x, y);
    }
    for (let i = 1; i < line.length; i++) this.indices.push(first, first + i, first + i + 1);
  }

  finish(): BufferGeometry {
    const shape = new BufferGeometry();
    shape.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    shape.setAttribute('normal', new Float32BufferAttribute(new Float32Array(this.positions.length), 3));
    shape.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2));
    shape.setIndex(this.indices);
    shape.computeVertexNormals();
    return shape;
  }
}

function lengthOf(line: Vector3[]): number {
  return line.slice(1).reduce((sum, point, i) => sum + point.distanceTo(line[i]), 0);
}
