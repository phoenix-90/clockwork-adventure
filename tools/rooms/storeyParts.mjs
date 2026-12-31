/** What the storeys of the clocktower have in common: how wide they are, their outer walls, and what is on those. */
import { floor } from './templeParts.mjs';

const SHOW_ONLY = { solid: false };
/** Half of the width of the tower, inside and outside. */
export const INSIDE = 14;
export const OUTSIDE = 15;
/** Between a floor and the ceiling above it, in the storeys that are 6 m high. */
export const HEADROOM = 5.5;
export const WHOLE = [-INSIDE, INSIDE, -INSIDE, INSIDE];
/** The hole in the floor where the stairs arrive, at the left side of the back, and the foot of the stairs that go on at the right. */
export const ARRIVAL = [-13.9, -11.3, -8, -2.5];
export const STAIRS_X = 12.6;
export const STAIRS_Z = 1;

/** The outer walls from `low` to `high`. `gap` is a doorway in the right one, as { z, width, height }. */
export function outerWalls(room, low, high, { gap, front = true, note } = {}) {
  const tall = high - low;
  if (front) room.box([0, low, 14.5], [2 * OUTSIDE, tall, 1], 'tower bronze', note ? { note } : {});
  room.box([0, low, -14.5], [2 * OUTSIDE, tall, 1], 'tower bronze');
  room.box([-14.5, low, 0], [1, tall, 2 * INSIDE], 'tower bronze');
  if (!gap) {
    room.box([14.5, low, 0], [1, tall, 2 * INSIDE], 'tower bronze');
    return;
  }
  for (const [from, to] of [[-INSIDE, gap.z - gap.width / 2], [gap.z + gap.width / 2, INSIDE]]) room.box([14.5, low, (from + to) / 2], [1, tall, to - from], 'tower bronze');
  room.box([14.5, low + gap.height, gap.z], [1, tall - gap.height, gap.width], 'tower bronze');
}

/** Wallpaper or wood on an outer wall. `side` is 'left', 'right', 'back' or 'front', and `span` where it is along that wall. */
export function lining(room, side, y, [from, to], material, high = HEADROOM) {
  const [middle, length, at] = [(from + to) / 2, to - from, INSIDE - 0.02];
  const alongX = side === 'back' || side === 'front';
  const sign = side === 'left' || side === 'back' ? -1 : 1;
  const put = (up, height, thick, of) => room.box(alongX ? [middle, y + up, sign * at] : [sign * at, y + up, middle], alongX ? [length, height, thick] : [thick, height, length], of, SHOW_ONLY);
  put(0, high, 0.04, material);
  put(0, 1, 0.1, 'dark wood');
  put(1, 0.12, 0.16, 'gold');
}

/** Lit windows in an outer wall, seen from inside. */
export function windows(room, side, y, places, [wide, high] = [1.5, 2.4]) {
  const alongX = side === 'back' || side === 'front';
  const sign = side === 'left' || side === 'back' ? -1 : 1;
  const put = (along, up, size, out, of) => {
    const at = sign * (INSIDE - out);
    room.box(alongX ? [along, y + up, at] : [at, y + up, along], alongX ? size : [size[2], size[1], size[0]], of, SHOW_ONLY);
  };
  for (const along of places) {
    put(along, 1.7, [wide, high, 0.1], 0.06, 'amber window');
    for (const up of [1.55, 1.7 + high]) put(along, up, [wide + 0.4, 0.18, 0.24], 0.08, 'gold');
  }
}

/** Wood with beams, against the bottom of the floor that is above a room. `hole` is that of the stairs in it. */
export function woodenCeiling(room, y, hole) {
  floor(room, y - 0.5, WHOLE, [hole], 'planks', { ...SHOW_ONLY, thickness: 0.04 });
  const [, , back, front] = hole;
  for (let z = -11.6; z < INSIDE; z += 3.3) if (z < back - 0.3 || z > front + 0.3) room.box([0, y - 0.82, z], [2 * INSIDE, 0.3, 0.4], 'dark wood', SHOW_ONLY);
}

export function rug(room, [x, y, z], [width, depth], material = 'wine wallpaper') {
  room.box([x, y, z], [width, 0.03, depth], 'gold', SHOW_ONLY);
  room.box([x, y, z], [width - 0.4, 0.045, depth - 0.4], material, SHOW_ONLY);
}

export function column(room, [x, y, z], height) {
  room.post([x, y, z], 0.42, height, 'dark bronze');
  room.post([x, y, z], 0.62, 0.5, 'gold');
  room.post([x, y + height - 0.5, z], 0.66, 0.5, 'gold');
}

/** Crates and barrels, which you can climb. */
export function crates(room, y, places) {
  for (const [x, z, size, up = 0, material = 'planks'] of places) room.box([x, y + up, z], [size, size, size], material);
}
