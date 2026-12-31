// Smooth shapes, as meshes that you can edit in Blockbench.
// Measurements are in Blockbench units: 16 units are 1 metre.
import { box, colors, degrees } from './shapes.mjs';

/** The edge of a texture cell is darker, so round shapes stay inside it. */
const CELL_USED = 0.8;
/** Enough to look round and still low-poly. */
const SIDES = 12;

const minus = (a, b) => a.map((value, i) => value - b[i]);
const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalize = (a) => a.map((value) => value / (Math.hypot(...a) || 1));
const average = (points) => [0, 1, 2].map((axis) => points.reduce((sum, p) => sum + p[axis], 0) / points.length);

/**
 * A closed surface through rings of points. All rings need the same number of points. When it is
 * `hollow`, the first half of each ring is the outside of a shell, and the rest is the way back.
 */
function surface(name, color, rings, turn, hollow = false) {
  const sides = rings[0].length;
  const points = [...rings.flat(), ...(hollow ? [] : [average(rings[0]), average(rings.at(-1))])];
  const last = (rings.length - 1) * sides;
  const faces = [];
  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    for (let ring = 0; ring < last; ring += sides) {
      faces.push([ring + i, ring + next, ring + next + sides, ring + i + sides]);
    }
    if (!hollow) faces.push([points.length - 2, next, i], [points.length - 1, last + i, last + next]);
    else if (i < sides / 2 - 1) {
      const [across, beside] = [sides - 1 - i, sides - 2 - i];
      faces.push([next, i, across, beside], [last + i, last + next, last + beside, last + across]);
    }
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

/**
 * A ring around `centre` that you see from the front (axis 'z'), the side ('x') or above ('y'). Its metal is `wide` across
 * and `deep` along the axis, both from the middle outwards. `oval` makes it higher or lower.
 */
export function torus(name, color, axis, centre, radius, wide, deep = wide, { oval = 1, sides = 24 } = {}) {
  const rings = Array.from({ length: sides + 1 }, (_, i) => {
    const turn = (i / sides) * Math.PI * 2;
    return Array.from({ length: 8 }, (_, side) => {
      const angle = ((side + 0.5) / 8) * Math.PI * 2;
      const out = radius + Math.cos(angle) * wide;
      const [a, b, along] = [Math.cos(turn) * out, Math.sin(turn) * out * oval, Math.sin(angle) * deep];
      const point = { z: [a, b, along], x: [along, b, a], y: [a, along, b] }[axis];
      return point.map((value, i) => value + centre[i]);
    });
  });
  return surface(name, color, rings);
}

/** Any closed shape through rings with the same number of points, such as a blade. */
export const solid = (name, color, rings) => surface(name, color, rings);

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

/**
 * A part of a `loft` with nothing inside, such as an open coat. `levels` go up or down:
 * [height, half width, half depth, forwards or back, start, end]. It goes around from start to
 * end in degrees: 0 is the front, 90 the right, 180 the back.
 */
export function shell(name, color, levels, { square = 2, sides = 16, thickness = 0.3 } = {}) {
  const rings = levels.map(([y, radiusX, radiusZ, moveZ, start, end]) => {
    const arc = (inwards) =>
      Array.from({ length: sides + 1 }, (_, i) => {
        const angle = ((start + ((end - start) * i) / sides - 90) * Math.PI) / 180;
        const [x, z] = onOutline(angle, radiusX - inwards, radiusZ - inwards, square);
        return [x, y, moveZ + z];
      });
    return [...arc(0), ...arc(thickness).reverse()];
  });
  return surface(name, color, rings, undefined, true);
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

/**
 * Like `loft`, but with straight sides and cut corners, for armor. `cut` is the share of a side that a corner
 * takes, and with a `keel` the front has an edge in the middle that stands out this far.
 */
export function slab(name, color, levels, { x = 0, z = 0, cut = 0.4, keel = 0 } = {}) {
  const rings = levels.map(([y, w, d = w, moveZ = 0, moveX = 0]) => {
    const [a, b] = [w * (1 - cut), d * (1 - cut)];
    const outline = [[a, d], [-a, d], [-w, b], [-w, -b], [-a, -d], [0, -d - keel], [a, -d], [w, -b], [w, b]];
    return outline.map(([dx, dz]) => [x + moveX + dx, y, z + moveZ + dz]);
  });
  return surface(name, color, rings);
}

/**
 * A plate of armor with a sloped edge. `points` go around its outside, and it looks towards `out`. It is `thick`
 * behind them. `inset` is the share that the slope takes, and the middle stands out by `rise`.
 */
export function panel(name, color, points, { out = [0, 0, -1], thick = 5, inset = 0.24, rise = 3 } = {}) {
  const way = normalize(out);
  const middle = average(points);
  const back = points.map((point) => point.map((value, axis) => value - way[axis] * thick));
  const front = points.map((point) => point.map((value, axis) => value + (middle[axis] - value) * inset + way[axis] * rise));
  return surface(name, color, [back, points, front]);
}

/** Moves a shape, or a group with everything in it. */
export function shift(part, move) {
  const by = (point) => point.map((value, axis) => value + move[axis]);
  if (part.boxes) return { ...part, pivot: by(part.pivot), boxes: part.boxes.map((each) => shift(each, move)) };
  const origin = by(part.origin ?? [0, 0, 0]);
  if (part.points) return { ...part, origin, points: part.points.map(by) };
  return { ...part, origin, from: by(part.from), to: by(part.to) };
}

/** Makes a shape, or a group with everything in it, larger or smaller. `centre` stays where it is. */
export function resize(part, centre, size) {
  const by = (point) => point.map((value, axis) => centre[axis] + (value - centre[axis]) * size);
  if (part.boxes) return { ...part, pivot: by(part.pivot), boxes: part.boxes.map((each) => resize(each, centre, size)) };
  const origin = by(part.origin ?? [0, 0, 0]);
  if (part.points) return { ...part, origin, points: part.points.map(by) };
  return { ...part, origin, from: by(part.from), to: by(part.to) };
}

/** Cloth, leather, skin and hair do not shine. */
export const soft = (make) => (name, ...rest) => make(`matte_${name}`, ...rest);

/** A round piece of metal with softened edges, along the x, y or z axis. */
export function drum(name, color, axis, centre, radius, length) {
  const [x, y, z] = centre;
  const edge = Math.min(0.14, length * 0.3, radius * 0.3);
  const half = length / 2;
  const levels = [[y - half, radius - edge], [y - half + edge, radius], [y + half - edge, radius], [y + half, radius - edge]];
  const rotation = { x: [0, 0, 90], y: [0, 0, 0], z: [90, 0, 0] }[axis];
  return { ...loft(name, color, levels, { x, z, sides: radius > 1 ? 16 : 10 }), origin: centre, rotation };
}

/** A cog with teeth and a hub, that you see from the side, or from the front if its axis is 'z'. */
export function gear(color, [x, y, z], radius, thickness, teeth = 10, axis = 'x') {
  const [thick, wide] = [(thickness / 2) * 0.9, radius * 0.13];
  const [dx, dz] = axis === 'x' ? [thick, wide] : [wide, thick];
  return [
    drum('gear', color, axis, [x, y, z], radius * 0.82, thickness),
    drum('gear_hub', 'oldCopper', axis, [x, y, z], radius * 0.36, thickness * 1.7),
    ...Array.from({ length: teeth }, (_, i) => {
      const angle = degrees((i / teeth) * Math.PI * 2);
      return box('gear_tooth', color, [x - dx, y + radius * 0.7, z - dz], [x + dx, y + radius, z + dz], {
        origin: [x, y, z],
        rotation: axis === 'x' ? [angle, 0, 0] : [0, 0, angle],
      });
    }),
  ];
}
