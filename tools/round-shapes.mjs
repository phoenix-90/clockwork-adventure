// Smooth shapes, as meshes that you can edit in Blockbench.
// Measurements are in Blockbench units: 16 units are 1 metre.
import { colors } from './shapes.mjs';

/** The edge of a texture cell is darker, so round shapes stay inside it. */
const CELL_USED = 0.8;
/** Enough to look round and still low-poly. */
const SIDES = 12;

const minus = (a, b) => a.map((value, i) => value - b[i]);
const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalize = (a) => a.map((value) => value / (Math.hypot(...a) || 1));
const average = (points) => [0, 1, 2].map((axis) => points.reduce((sum, p) => sum + p[axis], 0) / points.length);

/** A closed surface through rings of points. All rings need the same number of points. */
function surface(name, color, rings, turn) {
  const sides = rings[0].length;
  const points = [...rings.flat(), average(rings[0]), average(rings.at(-1))];
  const last = (rings.length - 1) * sides;
  const faces = [];
  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    for (let ring = 0; ring < last; ring += sides) {
      faces.push([ring + i, ring + next, ring + next + sides, ring + i + sides]);
    }
    faces.push([points.length - 2, next, i], [points.length - 1, last + i, last + next]);
  }
  // A negative volume means that the surface is inside out.
  const volume = faces.reduce((sum, [a, b, c, d = c]) => {
    const [p, q, r, s] = [a, b, c, d].map((i) => points[i]);
    return sum + dot(p, cross(q, r)) + dot(p, cross(r, s));
  }, 0);
  const uvs = points.map((_, i) => {
    const ring = Math.floor(i / sides) / rings.length;
    // Back and forth, so there is no seam.
    const side = Math.abs(((i % sides) / sides) * 2 - 1);
    return [0.1 + side * (CELL_USED - 0.1), 0.1 + Math.min(1, ring) * (CELL_USED - 0.1)];
  });
  return {
    name,
    color: colors[color],
    origin: average(points),
    points,
    uvs,
    faces: volume < 0 ? faces.map((face) => face.toReversed()) : faces,
    ...turn,
  };
}

/** A point on an ellipse, or on a rounded rectangle when `square` is more than 2. */
function onOutline(angle, radiusX, radiusZ, square) {
  const bend = (value) => Math.sign(value) * Math.abs(value) ** (2 / square);
  return [bend(Math.cos(angle)) * radiusX, bend(Math.sin(angle)) * radiusZ];
}

/**
 * A round shape around an upright line, such as an arm. `levels` go up or down:
 * [height, half width, half depth, forwards or back, left or right].
 */
export function loft(name, color, levels, { x = 0, z = 0, square = 2, sides = SIDES } = {}) {
  const rings = levels.map(([y, radiusX, radiusZ = radiusX, moveZ = 0, moveX = 0]) =>
    Array.from({ length: sides }, (_, i) => {
      const [dx, dz] = onOutline(((i + 0.5) / sides) * Math.PI * 2, radiusX, radiusZ, square);
      return [x + moveX + dx, y, z + moveZ + dz];
    }),
  );
  return surface(name, color, rings);
}

/** Where the outside of a `loft` is: the z at a height and an x. `side` is -1 (front) or 1. */
export function loftSurface(levels, square, y, x, side) {
  const at = levels.findIndex(([height], i) => i > 0 && (height - y) * (levels[i - 1][0] - y) <= 0);
  const [below, above] = [levels[at - 1], levels[at]];
  const share = (y - below[0]) / (above[0] - below[0]);
  const [radiusX, radiusZ, moveZ] = [1, 2, 3].map((i) => {
    const values = [below, above].map((level) => level[i] ?? 0);
    return values[0] + (values[1] - values[0]) * share;
  });
  const across = Math.min(1, Math.abs(x) / radiusX);
  return moveZ + side * radiusZ * (1 - across ** square) ** (1 / square);
}

/** A ball that can be longer in some directions. */
export function blob(name, color, centre, radii, turn, sides = 10) {
  const [rx, ry, rz] = typeof radii === 'number' ? [radii, radii, radii] : radii;
  const rings = [-80, -48, -16, 16, 48, 80].map((degrees) => {
    const angle = (degrees * Math.PI) / 180;
    return Array.from({ length: sides }, (_, i) => {
      const [dx, dz] = onOutline((i / sides) * Math.PI * 2, rx * Math.cos(angle), rz * Math.cos(angle), 2);
      return [centre[0] + dx, centre[1] + ry * Math.sin(angle), centre[2] + dz];
    });
  });
  return { ...surface(name, color, rings, turn), origin: centre };
}

/** Points on a smooth curve through `points`. */
function curve(points, steps) {
  if (steps === 1) return points;
  const at = (i) => points[Math.max(0, Math.min(points.length - 1, i))];
  const result = [];
  for (let i = 0; i < points.length - 1; i++) {
    for (let step = 0; step < steps; step++) {
      const t = step / steps;
      result.push(
        at(i).map((_, axis) => {
          const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)].map((p) => p[axis]);
          return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
        }),
      );
    }
  }
  return [...result, points.at(-1)];
}

/**
 * A strand along a curve, such as a finger, a strap or a lock of hair. `sizes` are half the
 * thickness at each point: one number, or [width, height] for a flat one. With `flat`, one
 * [width, height] counts for all points. The flat side looks away from the upright line at
 * `around`: [x, z].
 */
export function strand(name, color, points, sizes, { around = [0, 0], steps = 2, sides = 8, flat = false } = {}) {
  const size = points.map((_, i) => [Array.isArray(sizes) && !flat ? sizes[i] : sizes].flat());
  const line = curve(points.map((point, i) => [...point, size[i][0], size[i].at(-1)]), steps);
  const rings = line.map(([x, y, z, width, height], i) => {
    const before = line[Math.max(0, i - 1)];
    const after = line[Math.min(line.length - 1, i + 1)];
    const ahead = normalize(minus(after.slice(0, 3), before.slice(0, 3)));
    const out = [x - around[0], 0, z - around[1]];
    if (Math.hypot(...out) < 0.01) out[2] = 1;
    const across = normalize(cross(ahead, out));
    const up = cross(across, ahead);
    return Array.from({ length: sides }, (_, side) => {
      const angle = ((side + 0.5) / sides) * Math.PI * 2;
      const [a, b] = [Math.cos(angle) * Math.max(0.02, width), Math.sin(angle) * Math.max(0.02, height)];
      return [x, y, z].map((value, axis) => value + across[axis] * a + up[axis] * b);
    });
  });
  return surface(name, color, rings);
}
