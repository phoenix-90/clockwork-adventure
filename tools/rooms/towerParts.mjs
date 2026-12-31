/** Building blocks for the rooms and the outside of the clocktower. */
import { Euler, MathUtils, Quaternion, Vector3 } from 'three';

const BOTH_SIDES = [-1, 1];
const SHOW_ONLY = { solid: false };
const DOOR = { width: 2.6, height: 3.3 };
/** Each step of the stairs. Feet climb it without a jump. */
const STEP = { rise: 0.334, run: 0.5 };
export const STAIR_WIDTH = 2.6;

/**
 * An inner wall with doorways, along x or z. `at` is where it is on the other axis, `doors` are the middles of the
 * doorways along the wall, or `{ at, width, height }`.
 */
export function innerWall(room, along, at, [from, to], [low, high], doors, material, more = {}) {
  const thick = 0.5;
  const piece = (start, end, bottom, top) => {
    if (end - start < 0.001 || top - bottom < 0.001) return;
    const middle = (start + end) / 2;
    room.box(along === 'x' ? [middle, bottom, at] : [at, bottom, middle], along === 'x' ? [end - start, top - bottom, thick] : [thick, top - bottom, end - start], material, more);
    more = {};
  };
  let start = from;
  for (const door of doors) {
    const { at: middle, width, height } = { ...DOOR, ...(typeof door === 'number' ? { at: door } : door) };
    piece(start, middle - width / 2, low, high);
    piece(middle - width / 2, middle + width / 2, low + height, high);
    doorFrame(room, along, [middle, low, at], width, height, thick);
    start = middle + width / 2;
  }
  piece(start, to, low, high);
  // A skirting on both sides.
  let left = from;
  for (const door of [...doors, null]) {
    const { at: middle, width } = door === null ? { at: to, width: 0 } : { ...DOOR, ...(typeof door === 'number' ? { at: door } : door) };
    const right = middle - width / 2;
    if (right - left > 0.3) {
      const [length, mid] = [right - left - 0.2, (left + right) / 2];
      room.box(along === 'x' ? [mid, low, at] : [at, low, mid], along === 'x' ? [length, 0.3, thick + 0.1] : [thick + 0.1, 0.3, length], 'dark wood', SHOW_ONLY);
    }
    left = middle + width / 2;
  }
}

/** Golden posts and a beam around a doorway. `at` is the middle of its threshold, as [along, height, across]. */
export function doorFrame(room, along, [middle, y, at], width, height, thick) {
  const place = (offset, up) => (along === 'x' ? [middle + offset, y + up, at] : [at, y + up, middle + offset]);
  const sized = (long, high, deep) => (along === 'x' ? [long, high, deep] : [deep, high, long]);
  for (const side of BOTH_SIDES) room.box(place(side * (width / 2 + 0.1), 0), sized(0.24, height, thick + 0.16), 'gold', SHOW_ONLY);
  room.box(place(0, height), sized(width + 0.7, 0.3, thick + 0.24), 'gold', SHOW_ONLY);
}

/**
 * Stairs up from `foot`, the middle of their lower edge. `way` is where they climb: 'x+', 'x-', 'z+' or 'z-'.
 * `rail` is the side with a handrail, as -1 or 1 on the other axis. Returns the hole for the floor above, as
 * [left, right, back, front].
 */
export function stairs(room, [x, y, z], way, { rise = 6, rail, holeFrom = 3.5, note } = {}) {
  const count = Math.round(rise / STEP.rise);
  const [up, run] = [rise / count, STEP.run];
  const [axis, sign] = [way[0], way[1] === '+' ? 1 : -1];
  const place = (forward, across, height) => (axis === 'x' ? [x + sign * forward, height, z + across] : [x + across, height, z + sign * forward]);
  const sized = (forward, high, across) => (axis === 'x' ? [forward, high, across] : [across, high, forward]);
  for (let i = 0; i < count; i++) {
    room.box(place((i + 0.5) * run, 0, y), sized(run, (i + 1) * up, STAIR_WIDTH), 'dark wood', i === 0 && note ? { note } : {});
    room.box(place((i + 0.03) * run, 0, y + (i + 1) * up - 0.07), sized(0.05, 0.07, STAIR_WIDTH - 0.1), 'brass', SHOW_ONLY);
  }
  const length = count * run;
  if (rail) {
    const slope = MathUtils.radToDeg(Math.atan2(rise, length));
    const turn = axis === 'x' ? [0, 0, sign * slope] : [-sign * slope, 0, 0];
    const across = rail * (STAIR_WIDTH / 2 - 0.08);
    room.box(place(length / 2, across, y + rise / 2 + 1.05), sized(Math.hypot(length, rise), 0.12, 0.12), 'brass', { ...SHOW_ONLY, turn });
    for (let i = 0; i < count; i += 3) room.box(place((i + 0.5) * run, across, y + (i + 1) * up), sized(0.08, 0.95, 0.08), 'dark bronze', SHOW_ONLY);
  }
  const ends = [place(holeFrom, 0, 0), place(length, 0, 0)].map((at) => at[axis === 'x' ? 0 : 2]).sort((a, b) => a - b);
  const sides = [(axis === 'x' ? z : x) - STAIR_WIDTH / 2, (axis === 'x' ? z : x) + STAIR_WIDTH / 2];
  return axis === 'x' ? [...ends, ...sides] : [...sides, ...ends];
}

/** An iron railing along x or z that keeps you from walking over an edge. You can jump over it. */
export function railing(room, y, from, to, { solid, ...more } = {}) {
  const alongX = from[1] === to[1];
  const length = Math.abs(alongX ? to[0] - from[0] : to[1] - from[1]);
  const [x, z] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
  const sized = (high, thick) => (alongX ? [length, high, thick] : [thick, high, length]);
  room.box([x, y + 0.92, z], sized(0.12, 0.14), 'brass', { ...more, solid });
  for (const height of [0.12, 0.5]) room.box([x, y + height, z], sized(0.07, 0.07), 'dark bronze', { solid });
  const gaps = Math.max(1, Math.round(length / 1.6));
  for (let i = 0; i <= gaps; i++) {
    const [postX, postZ] = [MathUtils.lerp(from[0], to[0], i / gaps), MathUtils.lerp(from[1], to[1], i / gaps)];
    room.box([postX, y, postZ], [0.14, 1.12, 0.14], 'dark bronze', { solid });
    if (i % 2 === 0) room.ball([postX, y + 1.18, postZ], [0.2, 0.2, 0.2], 'brass', SHOW_ONLY);
  }
}

/** A railing around the hole of some stairs. `sides` are the open ones that are not where the stairs arrive. */
export function holeRailing(room, y, [left, right, back, front], sides) {
  const lines = { left: [[left, back], [left, front]], right: [[right, back], [right, front]], back: [[left, back], [right, back]], front: [[left, front], [right, front]] };
  for (const side of sides) railing(room, y, ...lines[side]);
}

/** A shelf full of books. `faces` is where you see them: 'x+', 'x-', 'z+' or 'z-'. */
export function bookshelf(room, [x, y, z], width, height, faces, more = {}) {
  const depth = 0.6;
  const [alongX, sign] = [faces[0] === 'z', faces[1] === '+' ? 1 : -1];
  const sized = (long, high, deep) => (alongX ? [long, high, deep] : [deep, high, long]);
  const inFront = (out) => (alongX ? [x, y + 0.25, z + sign * out] : [x + sign * out, y + 0.25, z]);
  room.box([x, y, z], sized(width, height, depth), 'dark wood', more);
  room.box(inFront(depth / 2 + 0.01), sized(width - 0.3, height - 0.5, 0.05), 'books', SHOW_ONLY);
  room.box([x, y + height, z], sized(width + 0.14, 0.14, depth + 0.16), 'gold', SHOW_ONLY);
}

export function table(room, [x, y, z], [width, depth], material = 'planks', height = 0.95) {
  room.box([x, y + height - 0.14, z], [width, 0.14, depth], material);
  for (const sideX of BOTH_SIDES) for (const sideZ of BOTH_SIDES) room.box([x + sideX * (width / 2 - 0.16), y, z + sideZ * (depth / 2 - 0.16)], [0.16, height - 0.14, 0.16], 'dark wood');
}

/** `turn` 0 looks to +Z. Not solid, so nobody gets caught on it. */
export function chair(room, [x, y, z], turn = 0, cloth = 'red canvas') {
  const angle = MathUtils.degToRad(turn);
  const place = (across, up, forward) => [x + Math.cos(angle) * across + Math.sin(angle) * forward, y + up, z - Math.sin(angle) * across + Math.cos(angle) * forward];
  const more = { ...SHOW_ONLY, turn: [0, turn, 0] };
  room.box(place(0, 0, 0), [0.8, 0.42, 0.8], 'dark wood', more);
  room.box(place(0, 0.42, 0), [0.74, 0.16, 0.74], cloth, more);
  room.box(place(0, 0.42, -0.36), [0.8, 1, 0.12], cloth, more);
}

/** A ring of lights on a chain. Only it gives light, not each of its flames. */
export function chandelier(room, [x, y, z], ceiling, { radius = 1.3, brightness = 1.4, range = 20, color = '#ffc878' } = {}) {
  room.add('rings', { at: [x, y, z], radius, thickness: 0.09, material: 'brass', turn: [90, 0, 0] });
  room.post([x, y, z], 0.05, ceiling - y, 'dark bronze', SHOW_ONLY);
  room.post([x, y - 0.15, z], 0.24, 0.5, 'brass', SHOW_ONLY);
  for (let i = 0; i < 4; i++) {
    const turn = i * 45;
    if (i < 2) room.box([x, y - 0.03, z], [radius * 2, 0.07, 0.07], 'brass', { ...SHOW_ONLY, turn: [0, turn * 2, 0] });
  }
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    room.ball([x + Math.cos(angle) * radius, y + 0.2, z + Math.sin(angle) * radius], [0.24, 0.34, 0.24], 'lantern', SHOW_ONLY);
  }
  room.lamp([x, y - 0.45, z], color, brightness, range);
}

/** A pressure gauge on a wall. `faces` as with the shelves. */
export function gauge(room, [x, y, z], radius, faces, needle = 40, more = {}) {
  const [axis, sign] = [faces[0], faces[1] === '+' ? 1 : -1];
  const out = (far) => (axis === 'z' ? [x, y, z + sign * far] : [x + sign * far, y, z]);
  const turn = axis === 'z' ? 0 : 90;
  room.pipe(out(0.1), 0.2, axis, radius, 'clock cream', { ...SHOW_ONLY, ...more });
  room.add('rings', { at: out(0.14), radius, thickness: radius * 0.14, material: 'brass', turn: [0, turn, 0] });
  const [nx, ny, nz] = out(0.23);
  room.box([nx, ny - radius * 0.1, nz], [0.07, radius * 0.8, 0.05], 'dark bronze', { ...SHOW_ONLY, turn: [0, turn, needle] });
}

/** A copper coil around an upright core. */
export function coil(room, [x, y, z], radius, height, { gap = 0.55, core = 'dark bronze', material = 'copper', ...more } = {}) {
  room.post([x, y, z], radius * 0.86, height, core, more);
  const count = Math.max(2, Math.round(height / gap));
  for (let i = 0; i < count; i++) {
    room.add('rings', { at: [x, y + ((i + 0.5) / count) * height, z], radius, thickness: Math.min(0.24, (height / count) * 0.4), material, turn: [90, 0, 0] });
  }
}

/** A pipe straight up a wall, with rings where its pieces meet. */
export function wallPipe(room, [x, y, z], height, radius = 0.22, material = 'copper') {
  room.post([x, y, z], radius, height, material, SHOW_ONLY);
  for (let at = 0.8; at < height; at += 3.2) room.post([x, y + at, z], radius * 1.4, 0.24, 'brass', SHOW_ONLY);
}

/** A big cog with spokes. It is thicker than `room.cog` makes them. */
export function spokedCog(room, at, radius, spin, material = 'brass', turn = [0, 0, 0], more = {}) {
  room.add('cogs', { ...more, at, radius, teeth: Math.round(radius * 5.4), thickness: Math.max(0.24, radius * 0.13), spokes: radius > 2 ? 8 : 5, turn, spin, material });
}

/** A round balcony outside, only to look at. */
export function balcony(room, [x, y, z], radius, more = {}) {
  room.post([x, y - 0.5, z], radius, 0.5, 'dark bronze', { ...SHOW_ONLY, ...more });
  room.post([x, y - 0.75, z], radius * 1.03, 0.26, 'gold', SHOW_ONLY);
  room.post([x, y - 1.7, z], radius * 0.72, 1, 'tower bronze', SHOW_ONLY);
  room.post([x, y - 2.8, z], radius * 0.45, 1.2, 'dark bronze', SHOW_ONLY);
  for (const [up, thickness] of [[1.1, 0.09], [0.55, 0.05]]) room.add('rings', { at: [x, y + up, z], radius: radius * 0.96, thickness, material: 'brass', turn: [90, 0, 0] });
  const posts = Math.round(radius * 5);
  for (let i = 0; i < posts; i++) {
    const angle = (i / posts) * Math.PI * 2;
    room.box([x + Math.cos(angle) * radius * 0.96, y, z + Math.sin(angle) * radius * 0.96], [0.1, 1.1, 0.1], 'dark bronze', SHOW_ONLY);
  }
}

/**
 * A dome of glass panes in golden bars. `rings` are its [radius, height] from the bottom to the top. The panes for
 * which `isOpen(degrees)` is true are left out of the lowest row. 0 degrees is +X.
 */
export function glassDome(room, [x, y, z], rings, isOpen = () => false, { sides = 12, more = {} } = {}) {
  const half = Math.PI / sides;
  const put = (degrees, [lowRadius, low], [highRadius, high], width, thick, material, extra = {}) => {
    const angle = MathUtils.degToRad(degrees);
    const tilt = Math.atan2(lowRadius - highRadius, high - low);
    const [middle, up] = [(lowRadius + highRadius) / 2, (low + high) / 2];
    const length = Math.hypot(lowRadius - highRadius, high - low);
    const whole = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2 - angle).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -tilt));
    const turned = new Euler().setFromQuaternion(whole);
    room.box([x + Math.cos(angle) * middle, y + up - length / 2, z + Math.sin(angle) * middle], [width, length, thick], material, { ...extra, turn: [turned.x, turned.y, turned.z].map(MathUtils.radToDeg) });
  };
  for (let row = 1; row < rings.length; row++) {
    const [low, high] = [rings[row - 1], rings[row]];
    for (let i = 0; i < sides; i++) {
      const degrees = (i / sides) * 360;
      const flat = ([radius, height]) => [radius * Math.cos(half), height];
      const open = row === 1 && isOpen(degrees);
      if (!open) put(degrees, flat(low), flat(high), 2 * Math.max(low[0], high[0]) * Math.sin(half), 0.1, 'dome glass', more);
      put(degrees + 180 / sides, low, high, 0.16, 0.2, 'gold', SHOW_ONLY);
    }
  }
  for (const [radius, height] of rings) if (radius > 0.4) room.add('rings', { at: [x, y + height, z], radius, thickness: 0.13, material: 'gold', turn: [90, 0, 0] });
}

/** A spire of the city far away, on its own floating rock. */
export function distantSpire(room, [x, y, z], [wide, high], i, more = {}) {
  room.taper([x, y - wide * 1.6, z], [wide * 0.5, wide * 1.6, wide * 0.5], [wide * 2.6, wide * 2.4], 'mountain rock', { ...SHOW_ONLY, ...more });
  room.box([x, y, z], [wide, high * 0.55, wide], 'tower bronze', SHOW_ONLY);
  room.box([x, y + high * 0.55, z], [wide * 1.14, 0.7, wide * 1.14], 'gold', SHOW_ONLY);
  room.box([x, y + high * 0.55, z], [wide * 0.74, high * 0.2, wide * 0.74], 'tower bronze', SHOW_ONLY);
  room.taper([x, y + high * 0.75, z], [wide * 0.86, high * 0.36, wide * 0.86], [0.1, 0.1], i % 2 ? 'copper' : 'dark bronze', SHOW_ONLY);
  for (const side of BOTH_SIDES) {
    const [sideX, low] = [x + side * wide * 0.85, high * (0.28 + (i % 3) * 0.06)];
    room.box([sideX, y, z + wide * 0.1], [wide * 0.6, low, wide * 0.6], 'dark bronze', SHOW_ONLY);
    if (i % 3 === 0) room.ball([sideX, y + low, z + wide * 0.1], [wide * 0.66, wide * 0.7, wide * 0.66], 'copper', SHOW_ONLY);
    else room.taper([sideX, y + low, z + wide * 0.1], [wide * 0.7, high * 0.16, wide * 0.7], [0.1, 0.1], 'copper', SHOW_ONLY);
  }
  for (const up of [0.2, 0.36, 0.48]) room.box([x, y + high * up, z + wide / 2], [wide * 0.16, high * 0.05, 0.1], 'amber window', SHOW_ONLY);
  if (i % 2 === 0) room.pipe([x, y + high * 0.65, z + wide * 0.38], 0.2, 'z', wide * 0.26, 'clock cream', SHOW_ONLY);
}
