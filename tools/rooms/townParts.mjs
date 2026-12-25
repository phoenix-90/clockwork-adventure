/** Building blocks of the town around the temple: crooked, painted houses, stacked on top of each other. */
import { scatter } from './scenery.mjs';

export const PAINTS = ['yellow paint', 'green paint', 'red paint', 'teal paint', 'orange paint', 'violet paint'];

/** From one row of houses to the next. */
export const ROW = 4.4;
const ROOF_HEIGHT = 0.9;
/** Everything that is only for show can be walked through, so that nobody gets caught in it. */
const SHOW = { solid: false };

/**
 * One side of a building. Parts are placed on it with `along` (x or z in the world), `y`, and how
 * far they stick `out`, so the same house fits on every side.
 */
export class Face {
  /**
   * `side` is where the wall looks to: 'front' is +Z, 'back' -Z, 'right' +X and 'left' -X.
   * `distance` is how far the wall is from the middle of the world in that direction.
   */
  constructor(room, side, distance) {
    this.room = room;
    this.alongX = side === 'front' || side === 'back';
    this.sign = side === 'front' || side === 'right' ? 1 : -1;
    this.distance = distance;
  }

  at(along, y, out) {
    const across = this.sign * (this.distance + out);
    return this.alongX ? [along, y, across] : [across, y, along];
  }

  size([width, height, depth]) {
    return this.alongX ? [width, height, depth] : [depth, height, width];
  }

  /** A box whose back is `out` metres away from the wall. */
  box(along, y, out, size, material, more = {}) {
    this.room.box(this.at(along, y, out + size[2] / 2), this.size(size), material, more);
  }

  /** A roof with four slopes. `flat` is the width and depth of its top. */
  roof(along, y, out, size, flat, material, more = {}) {
    const top = this.alongX ? flat : [flat[1], flat[0]];
    this.room.taper(this.at(along, y, out + size[2] / 2), this.size(size), top, material, more);
  }

  /** A small roof that hangs down to the outside. */
  eave(along, y, out, width, depth, material) {
    const tilt = 24 * this.sign;
    const turn = this.alongX ? [tilt, 0, 0] : [0, 0, -tilt];
    this.box(along, y, out, [width, 0.14, depth], material, { ...SHOW, turn });
  }

  cog(along, y, out, radius, teeth, spin, material) {
    this.room.cog(this.at(along, y, out), radius, teeth, spin, material, this.alongX ? undefined : [0, 90, 0]);
  }

  /** A rope with lanterns between two places, each as [along, y, out]. */
  lanterns(from, to, more) {
    lanternString(this.room, this.at(...from), this.at(...to), more);
  }
}

/** An orange lantern that hangs `drop` metres below `at`. */
export function hangingLantern(room, [x, y, z], drop, size = 1, more = {}) {
  const top = y - drop;
  room.box([x, top, z], [0.05, drop, 0.05], 'iron', { ...more, ...SHOW });
  room.box([x, top - 0.12 * size, z], [0.4 * size, 0.12 * size, 0.4 * size], 'dark wood', SHOW);
  room.box([x, top - 0.72 * size, z], [0.62 * size, 0.6 * size, 0.62 * size], 'lantern', SHOW);
  room.box([x, top - 0.82 * size, z], [0.4 * size, 0.1 * size, 0.4 * size], 'dark wood', SHOW);
}

/** A rope along x or z that sags in the middle, with lanterns of different lengths on it. */
export function lanternString(room, from, to, { sag = 1.2, count = 5, size = 1, more = {} } = {}) {
  const pointAt = (share) => {
    const [x, y, z] = from.map((start, i) => start + (to[i] - start) * share);
    return [x, y - sag * 4 * share * (1 - share), z];
  };
  const alongX = Math.abs(to[0] - from[0]) > Math.abs(to[2] - from[2]);
  const axis = alongX ? 0 : 2;
  const pieces = count + 1;
  for (let i = 0; i < pieces; i++) {
    const [start, end] = [pointAt(i / pieces), pointAt((i + 1) / pieces)];
    const [run, rise] = [end[axis] - start[axis], end[1] - start[1]];
    const slope = (Math.atan2(rise, run) * 180) / Math.PI;
    const middle = start.map((value, j) => (value + end[j]) / 2);
    const long = Math.hypot(run, rise) + 0.04;
    const piece = alongX ? { size: [long, 0.07, 0.07], turn: [0, 0, slope] } : { size: [0.07, 0.07, long], turn: [-slope, 0, 0] };
    room.box([middle[0], middle[1] - 0.035, middle[2]], piece.size, 'iron', { ...(i === 0 ? more : {}), ...SHOW, turn: piece.turn });
    if (i > 0) hangingLantern(room, start, 0.25 + scatter(i, from[1] + from[2]) * 0.8, size);
  }
}

/** A window with a frame and maybe shutters. There is light behind it unless `lit` is false. */
export function litWindow(face, along, y, out, [width, height], { shutters, lit = true } = {}) {
  face.box(along, y - 0.12, out, [width + 0.3, height + 0.24, 0.06], 'dark wood', SHOW);
  face.box(along, y, out + 0.02, [width, height, 0.08], lit ? 'amber window' : 'iron', SHOW);
  if (!shutters) return;
  for (const side of [-1, 1]) face.box(along + side * (width / 2 + 0.42), y - 0.1, out, [0.5, height + 0.2, 0.12], shutters, SHOW);
}

/** Shutters that you can tell from the wall. */
const shuttersOn = (paint) => (paint === 'green paint' ? 'teal paint' : 'green paint');

/** A house that sticks out of a wall. The numbers behind `i` decide what it looks like. */
export function house(face, { along, y, width, height, depth, i, paint }, more = {}) {
  const chance = (salt) => scatter(i, salt);
  const walls = height - ROOF_HEIGHT;
  const tiles = chance(1) < 0.3 ? 'jade tiles' : 'roof tiles';
  face.box(along, y, 0, [width, walls, depth], paint, more);
  face.roof(along, y + walls, 0, [width + 1.6, ROOF_HEIGHT, depth + 1.1], [width - 0.6, Math.max(0.3, depth - 0.8)], tiles);

  // The timber around it.
  face.box(along, y - 0.12, 0, [width + 0.24, 0.32, depth + 0.12], 'dark wood', SHOW);
  face.box(along, y + walls - 0.24, 0, [width + 0.2, 0.28, depth + 0.1], 'dark wood', SHOW);
  for (const side of [-1, 1]) face.box(along + side * (width / 2 - 0.04), y, depth - 0.18, [0.26, walls, 0.28], 'dark wood', SHOW);

  const balcony = chance(2) < 0.4;
  const windows = width > 7 ? 2 : 1;
  const wide = Math.min(2.6, width / windows - 1.9);
  const floors = height > ROW * 1.5 ? 2 : 1;
  for (let floor = 0; floor < floors; floor++) {
    const low = y + floor * ROW;
    const open = balcony && floor === floors - 1;
    for (let n = 0; n < windows; n++) {
      const at = along + (n - (windows - 1) / 2) * (width / windows);
      const shutters = chance(3) < 0.45 ? shuttersOn(paint) : undefined;
      litWindow(face, at, low + (open ? 0.4 : 1), depth, [wide, open ? 2.3 : 1.4], { shutters, lit: chance(20 + floor * 2 + n) < 0.7 });
    }
    if (open) {
      face.box(along, low - 0.1, depth, [width + 0.3, 0.2, 1.4], 'dark wood');
      face.box(along, low + 0.86, depth + 1.24, [width + 0.3, 0.14, 0.14], 'yellow paint', SHOW);
      face.box(along, low + 0.4, depth + 1.26, [width + 0.3, 0.1, 0.1], 'yellow paint', SHOW);
      const posts = Math.round(width / 1.5);
      for (let n = 0; n <= posts; n++) face.box(along + (n / posts - 0.5) * (width + 0.1), low + 0.1, depth + 1.23, [0.14, 0.8, 0.14], 'dark wood', SHOW);
    } else if (floor < floors - 1 || chance(4) < 0.4) {
      face.eave(along, low + 2.8, depth - 0.05, width + 0.4, 1.1, tiles);
    }
  }
  // A house that sticks out far needs something to stand on.
  if (depth > 1.8) {
    for (const side of [-1, 1]) face.box(along + side * (width / 2 - 0.5), y - 0.7, 0, [0.3, 0.6, depth * 0.7], 'dark wood', SHOW);
  }
  if (chance(5) < 0.3) face.box(along + (chance(6) - 0.5) * (width - 1), y - 0.4, depth, [0.24, walls + 0.4, 0.24], 'copper', SHOW);
  if (chance(7) < 0.6) {
    const place = face.at(along + (chance(8) < 0.5 ? -1 : 1) * (width / 2 + 0.4), y + walls, depth + 0.4);
    hangingLantern(face.room, place, 0.3 + chance(9) * 0.9, 1.15);
  }
}

/** The parts of [from, to] that are not in any of `taken`. */
function leftOver([from, to], taken) {
  let parts = [[from, to]];
  for (const [start, end] of taken) {
    parts = parts.flatMap(([a, b]) => (end <= a || start >= b ? [[a, b]] : [[a, start], [end, b]]));
  }
  return parts.filter(([a, b]) => b - a > 2.6);
}

/**
 * Rows of houses all over a wall. `rows` are their heights, from the bottom to the top. `depthAt` says
 * how far a row sticks out at least, `width` is how wide a house is on average, and `free` are the places
 * without houses, as [from, to, bottom, top].
 */
export function houses(face, span, rows, { depthAt = () => 0.6, free = [], salt = 0, width = 7, more = {} } = {}) {
  let i = salt * 100;
  let note = more;
  let last = -1;
  // Houses with two floors also fill the row above them.
  let tall = [];
  rows.forEach((y, row) => {
    const taken = [...free.filter(([, , bottom, top]) => bottom < y + ROW && top > y - 0.8), ...tall];
    tall = [];
    for (const [from, to] of leftOver(span, taken)) {
      const count = Math.max(1, Math.round((to - from) / width));
      // Every edge between two houses is moved a little, but never the first and the last one.
      const edgeAt = (n) => from + ((to - from) * n) / count + (n % count === 0 ? 0 : (scatter(i + n, 11) - 0.5) * width * 0.55);
      const edges = Array.from({ length: count + 1 }, (_, n) => edgeAt(n));
      for (let n = 0; n < count; n++, i++) {
        // Never two of the same colour next to each other.
        let color = Math.floor(scatter(i, 12) * PAINTS.length);
        if (color === last) color = (color + 1) % PAINTS.length;
        last = color;
        const [start, end] = [edges[n], edges[n + 1]];
        const above = y + ROW;
        const hasSpace = row < rows.length - 1 && !free.some(([a, b, bottom, top]) => a < end && b > start && bottom < above + ROW && top > above - 0.8);
        const isTall = hasSpace && scatter(i, 14) < 0.28;
        if (isTall) tall.push([start, end]);
        house(face, {
          along: (start + end) / 2,
          y: y - scatter(i, 15) * 0.7,
          width: end - start - 0.15,
          height: isTall ? ROW * 2 : ROW,
          depth: depthAt(y) + scatter(i, 13) ** 1.5 * 3,
          paint: PAINTS[color],
          i,
        }, note);
        note = {};
      }
    }
  });
}

/** Paints a piece of a wall inside a building like the front of a house. It is flat, so it takes no space. */
export function paintedFront(face, along, y, [width, height], i, { window = true, more = {} } = {}) {
  const paint = PAINTS[((i % PAINTS.length) + PAINTS.length) % PAINTS.length];
  face.box(along, y, 0, [width, height, 0.06], paint, { ...more, ...SHOW });
  face.box(along, y, 0, [width, 0.4, 0.12], 'dark wood', SHOW);
  // It also covers the edge of the floor above, which you see where that floor has a hole.
  face.box(along, y + height - 0.3, 0, [width, 0.8, 0.14], 'dark wood', SHOW);
  if (!window) return;
  const wide = Math.min(4.2, width - 2.6);
  litWindow(face, along, y + 1.3, 0.06, [wide, 2.2], { shutters: i % 2 === 0 ? shuttersOn(paint) : undefined });
  face.eave(along, y + 4.1, 0.02, width - 0.9, 1.1, i % 3 === 0 ? 'jade tiles' : 'roof tiles');
  for (const side of [-1, 1]) hangingLantern(face.room, face.at(along + side * (width / 2 - 0.75), y + 4, 0.75), 0.2, 0.8);
}

/**
 * A block of dark timber with houses on its sides and a roof on top. `x` and `z` are where it begins
 * and ends. `sides` says which walls get houses, and from where to where: true for the whole wall.
 */
export function houseBlock(room, { x, z, y, storeys, sides, salt, tiles = 'roof tiles' }, more = {}) {
  const [width, depth] = [x[1] - x[0], z[1] - z[0]];
  const middle = [(x[0] + x[1]) / 2, (z[0] + z[1]) / 2];
  const height = storeys * ROW;
  room.box([middle[0], y, middle[1]], [width, height, depth], 'dark wood', more);
  room.taper([middle[0], y + height, middle[1]], [width + 3.4, 2.6, depth + 3.4], [width * 0.55, depth * 0.35], tiles);
  const rows = Array.from({ length: storeys }, (_, i) => y + i * ROW);
  const walls = { front: [z[1], x], back: [-z[0], x], right: [x[1], z], left: [-x[0], z] };
  Object.entries(sides).forEach(([side, span], i) => {
    const [distance, whole] = walls[side];
    houses(new Face(room, side, distance), span === true ? whole : span, rows, { salt: salt + i, depthAt: (at) => 0.4 + (at - y) * 0.1 });
  });
}
