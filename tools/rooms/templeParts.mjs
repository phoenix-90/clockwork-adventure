/** Building blocks of the temple, for the level and for its sample in the sandbox. */

/** From one floor to the next. */
export const STOREY = 7;
/** How thick the upper floors are. */
export const SLAB = 0.5;
/** From a floor to the ceiling above it. */
const HEADROOM = STOREY - SLAB;

const STEPS = 20;
const STAIR_LENGTH = 10;
const STAIR_WIDTH = 5;
/** Space in front of the stairs, behind their door. */
const LANDING = 5;

/** A red gate that you walk through towards -Z. */
export function torii(room, z, width, height, more = {}) {
  for (const side of [-1, 1]) {
    room.post([(side * width) / 2, 0, z], 0.32, height, 'lacquer', side < 0 ? more : {});
    room.post([(side * width) / 2, 0, z], 0.45, 0.5, 'iron');
  }
  room.box([0, height * 0.76, z], [width + 1, 0.4, 0.35], 'lacquer');
  room.box([0, height, z], [width + 2.4, 0.5, 0.6], 'lacquer');
  room.box([0, height + 0.5, z], [width + 3, 0.22, 0.9], 'iron');
  room.cog([0, height * 0.88, z + 0.24], 0.55, 10, 30, 'brass');
}

export function cherryTree(room, x, z, size = 1, more = {}) {
  room.post([x, 0, z], 0.28 * size, 3.4 * size, 'dark wood', more);
  const crowns = [[0, 4.2, 0, 4.2], [1.5, 3.7, 0.6, 2.6], [-1.4, 3.8, -0.5, 2.8], [0.2, 5.3, -0.8, 2.6]];
  for (const [dx, y, dz, wide] of crowns) {
    room.ball([x + dx * size, y * size, z + dz * size], [wide * size, wide * 0.62 * size, wide * size], 'blossom', { solid: false });
  }
}

/** A stone lamp. Laser beams can turn around it. */
export function stoneLantern(room, [x, y, z], more = {}) {
  room.post([x, y, z], 0.5, 0.25, 'stone', more);
  room.post([x, y + 0.25, z], 0.24, 1.15, 'stone');
  room.box([x, y + 1.4, z], [0.7, 0.6, 0.7], 'paper window');
  room.taper([x, y + 2, z], [1.3, 0.5, 1.3], [0.2, 0.2], 'stone');
}

/**
 * A floor with its top at `y`. `span` is [left, right, back, front], and so is each of the `holes`.
 * It is made of strips from left to right, one for each stretch between the edges of the holes.
 */
export function floor(room, y, [left, right, back, front], holes, material, { note, thickness = SLAB } = {}) {
  const inside = (z) => z > back && z < front;
  const cuts = [...new Set([back, front, ...holes.flatMap((hole) => hole.slice(2)).filter(inside)])].sort((a, b) => a - b);
  let more = note ? { note } : {};
  for (let i = 1; i < cuts.length; i++) {
    const [from, to] = [cuts[i - 1], cuts[i]];
    const piece = (start, end) => {
      if (end - start < 0.001) return;
      room.box([(start + end) / 2, y - thickness, (from + to) / 2], [end - start, thickness, to - from], material, more);
      more = {};
    };
    let x = left;
    const here = holes.filter(([, , near, far]) => near < to && far > from).sort((a, b) => a[0] - b[0]);
    for (const [holeLeft, holeRight] of here) {
      piece(x, Math.max(x, holeLeft));
      x = Math.max(x, holeRight);
    }
    piece(x, right);
  }
}

/** Straw mats in two directions. They lie flat, so feet do not notice them. */
export function mats(room, y, [left, right, back, front], note) {
  const [columns, rows] = [Math.round((right - left) / 3.6), Math.round((front - back) / 3.6)];
  const [width, depth] = [(right - left) / columns, (front - back) / rows];
  for (let column = 0; column < columns; column++) {
    for (let row = 0; row < rows; row++) {
      const more = { ...(note && column + row === 0 ? { note } : {}), solid: false };
      const at = [left + (column + 0.5) * width, y, back + (row + 0.5) * depth];
      const lying = (column + row) % 2 === 0;
      for (const half of [-0.25, 0.25]) {
        const place = lying ? [at[0], y, at[2] + half * depth] : [at[0] + half * width, y, at[2]];
        const size = lying ? [width - 0.08, 0.04, depth / 2 - 0.08] : [width / 2 - 0.08, 0.04, depth - 0.08];
        room.box(place, size, 'tatami', more);
        delete more.note;
      }
    }
  }
}

/** A red pillar on a stone foot, with a wooden bracket under every ceiling in `ceilings`. */
export function pillar(room, [x, y, z], height, ceilings, more = {}) {
  room.post([x, y, z], 0.45, height, 'lacquer', more);
  room.post([x, y, z], 0.62, 0.35, 'stone');
  for (const ceiling of ceilings) {
    room.box([x, ceiling - 0.8, z], [2.2, 0.4, 0.5], 'dark wood');
    room.box([x, ceiling - 1.15, z], [1.3, 0.35, 0.56], 'brass');
  }
}

/** A railing along x or z, to keep you from walking over an edge. You can jump over it. */
export function railing(room, y, from, to, more = {}) {
  const alongX = from[1] === to[1];
  const length = Math.abs(alongX ? to[0] - from[0] : to[1] - from[1]);
  const middle = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
  const bar = (height, thick) => {
    room.box([middle[0], y + height, middle[1]], alongX ? [length, thick, thick] : [thick, thick, length], 'lacquer', more);
    more = {};
  };
  bar(0.88, 0.16);
  bar(0.42, 0.1);
  const gaps = Math.max(1, Math.round(length / 2.6));
  for (let i = 0; i <= gaps; i++) {
    const share = i / gaps;
    const [x, z] = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
    room.box([x, y, z], [0.2, 1.1, 0.2], 'lacquer');
    room.box([x, y + 1.1, z], [0.26, 0.12, 0.26], 'brass');
  }
}

/** Paper walls in wooden frames, along x or z. */
export function paperWall(room, y, from, to, height, more = {}) {
  const alongX = from[1] === to[1];
  const length = Math.abs(alongX ? to[0] - from[0] : to[1] - from[1]);
  const [x, z] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
  const sized = (long, high, thick) => (alongX ? [long, high, thick] : [thick, high, long]);
  room.box([x, y, z], sized(length - 0.04, height, 0.12), 'paper window', more);
  room.box([x, y, z], sized(length, 0.5, 0.2), 'dark wood');
  room.box([x, y + height, z], sized(length, 0.2, 0.26), 'dark wood');
}

/**
 * A golden folding screen. It is not solid, so nobody gets caught in its folds. The picture on
 * 'gold screen' is 2.6 m high, so give everything made of it that height.
 */
export function foldingScreen(room, [x, y, z], more = {}) {
  for (let i = 0; i < 4; i++) {
    const along = (i - 1.5) * 1.05;
    const bend = (i % 2 === 0 ? 1 : -1) * 22;
    room.box([x + along, y, z], [1.12, 2.6, 0.08], 'gold screen', { ...(i === 0 ? more : {}), solid: false, turn: [0, bend, 0] });
  }
}

/** A paper lantern on a rope. `ceiling` is where the rope is tied to. Only some of them give light, because lights cost speed. */
export function paperLantern(room, [x, y, z], ceiling, { light, ...more } = {}) {
  if (light) room.lamp([x, y, z], '#ffb45e', light.brightness, light.range);
  room.ball([x, y, z], [1, 1.25, 1], 'paper window', { ...more, solid: false });
  for (const end of [-0.62, 0.52]) room.post([x, y + end, z], 0.24, 0.1, 'dark wood', { solid: false });
  room.post([x, y + 0.6, z], 0.03, ceiling - y - 0.6, 'dark wood', { solid: false });
}

/** A drum on a stand. */
export function drum(room, [x, y, z], radius = 1, more = {}) {
  const middle = y + radius + 0.5;
  room.pipe([x, middle, z], radius * 1.5, 'z', radius, 'lacquer', more);
  room.pipe([x, middle, z], radius * 1.56, 'z', radius * 0.86, 'plaster');
  for (const side of [-1, 1]) room.box([x + side * radius * 0.8, y, z], [0.24, radius + 0.4, radius * 1.4], 'dark wood');
  room.cog([x, middle, z + radius * 0.8], radius * 0.4, 8, 12, 'brass');
}

/** A pot with burning incense. */
export function incenseBurner(room, [x, y, z], more = {}) {
  room.post([x, y, z], 0.5, 0.2, 'dark bronze', more);
  room.post([x, y + 0.2, z], 0.22, 0.5, 'dark bronze');
  room.post([x, y + 0.7, z], 0.6, 0.45, 'brass');
  room.add('smoke', { at: [x, y + 1.3, z], push: [0.2, 2.6, 0.1], size: 0.6 });
}

/** A seated guardian made of metal, with a cog like a halo behind its head. `facing` is 1 for +Z, -1 for -Z. */
export function guardian(room, [x, y, z], size, facing, more = {}) {
  const at = (dx, dy, dz) => [x + dx * size, y + dy * size, z + dz * size * facing];
  const by = (...lengths) => lengths.map((length) => length * size);
  room.taper(at(0, 0, 0), by(3, 0.7, 2.6), by(2.5, 2.1), 'stone', more);
  room.taper(at(0, 0.7, 0.1), by(2.5, 0.7, 2), by(1.9, 1.4), 'dark bronze');
  room.taper(at(0, 1.4, -0.1), by(1.2, 1.5, 0.9), by(1.7, 0.9), 'copper');
  room.cog(at(0, 2.2, 0.42), 0.36 * size, 8, 30, 'brass');
  room.ball(at(0, 3.4, 0), by(0.95, 1.1, 0.95), 'brass');
  room.ball(at(0, 4, 0), by(0.45, 0.4, 0.45), 'dark bronze');
  for (const side of [-1, 1]) {
    room.box(at(side * 0.2, 3.4, 0.45), by(0.2, 0.07, 0.1), 'turbine light', { solid: false });
    room.ball(at(side * 0.95, 2.6, -0.05), by(0.65, 0.65, 0.65), 'brass');
    room.taper(at(side * 0.95, 1.4, 0.15), by(0.4, 1.2, 0.7), by(0.45, 0.45), 'copper');
  }
  room.cog(at(0, 3.4, -0.7), 1.25 * size, 16, 10, 'brass');
}

/** A red carpet with golden edges, along z. */
export function carpet(room, y, [back, front], width, more = {}) {
  const [z, length] = [(back + front) / 2, front - back];
  room.box([0, y, z], [width, 0.04, length], 'lacquer', { ...more, solid: false });
  for (const side of [-1, 1]) room.box([side * (width / 2 - 0.3), y, z], [0.16, 0.05, length], 'brass', { solid: false });
}

/** Shelves with scrolls. The top holds you. It faces +Z. */
export function scrollShelf(room, [x, y, z], [width, height, depth], more = {}) {
  room.box([x, y, z], [width, height, depth], 'dark wood', more);
  const rows = Math.floor(height / 0.75);
  for (let row = 0; row < rows; row++) {
    room.box([x, y + 0.2 + (row * (height - 0.2)) / rows, z + depth / 2], [width - 0.4, 0.42, 0.08], row % 2 === 0 ? 'canvas' : 'red canvas', { solid: false });
  }
}

/**
 * A little shrine with a gong inside. The gong hangs beside the doorway, so it can only be hit from
 * inside. `front` is the side with the doorway: 1 for +Z, -1 for -Z.
 */
export function gongShrine(room, [x, y, z], name, front, note) {
  const half = 2.1;
  const height = 3;
  const wallZ = z + front * half;
  room.wallWithDoorway(wallZ, [x - half - 0.15, x + half + 0.15], [y, y + height], { x: x - 0.75, width: 2, height: 2.6, floor: y }, 'plaster', { note, thickness: 0.3 });
  room.box([x, y, z - front * half], [half * 2 + 0.3, height, 0.3], 'plaster');
  for (const side of [-1, 1]) {
    room.box([x + side * half, y, z], [0.3, height, half * 2 - 0.3], 'plaster');
    room.box([x + side * (half + 0.17), y + 0.8, z], [0.06, 1.6, 2.6], 'paper window');
    for (const end of [-1, 1]) room.box([x + side * half, y, z + end * half], [0.42, height, 0.42], 'lacquer');
  }
  room.box([x, y + height, z], [half * 2 + 0.9, 0.2, half * 2 + 0.9], 'dark wood');
  room.taper([x, y + height + 0.2, z], [6, 1.3, 6], [0.4, 0.4], 'roof tiles');
  room.ball([x, y + height + 1.6, z], [0.5, 0.6, 0.5], 'brass');
  room.add('switches', { note: `gong: ${name}`, name, kind: 'button', at: [x + 1.3, y + 1.4, wallZ - front * 0.15], turn: front > 0 ? 180 : 0 });
}

/** The hole that a stairwell needs in the floor above it, as [left, right, back, front]. */
export function stairHole([x, , z], climbs) {
  const ends = [x - climbs * 0.5, x + climbs * STAIR_LENGTH].sort((a, b) => a - b);
  return [...ends, z - STAIR_WIDTH / 2, z + STAIR_WIDTH / 2];
}

/**
 * Stairs to the next floor, behind a wall with a door. `at` is the middle of their foot, and they
 * climb towards +X or -X (`climbs` is 1 or -1). The wall is on the side `open`: 1 for +Z, -1 for -Z.
 * On the other sides there has to be a wall already. `lock` is what opens the door,
 * and `wall` the material of the walls.
 */
export function stairwell(room, at, climbs, open, lock, note, wall = 'plaster') {
  const [x, y, z] = at;
  const rise = STOREY / STEPS;
  const run = STAIR_LENGTH / STEPS;
  for (let i = 0; i < STEPS; i++) {
    room.box([x + climbs * (i + 0.5) * run, y, z], [run, (i + 1) * rise, STAIR_WIDTH], 'dark wood', i === 0 ? { note: `${note}: stairs` } : {});
  }
  const wallZ = z + open * (STAIR_WIDTH / 2 + 0.3);
  const top = x + climbs * (STAIR_LENGTH + 0.8);
  const doorX = x - climbs * (LANDING / 2);
  const span = [x - climbs * LANDING, top].sort((a, b) => a - b);
  const doorway = { x: doorX, width: 3, height: 3, floor: y };
  room.wallWithDoorway(wallZ, span, [y, y + HEADROOM], doorway, wall, { note: `${note}: wall`, thickness: 0.6 });
  room.box([top - climbs * 0.3, y, z], [0.6, HEADROOM, STAIR_WIDTH], wall);
  room.add('doors', { note, at: [doorX, y, wallZ], size: [3, 3, 0.3], material: 'lacquer', ...lock });
  for (const side of [-1, 1]) room.box([doorX + side * 1.7, y, wallZ + open * 0.32], [0.4, 3.3, 0.12], 'lacquer');
  room.box([doorX, y + 3.05, wallZ + open * 0.32], [4.4, 0.35, 0.2], 'lacquer');
  room.box([x + climbs * 4.6, y + 1.2, wallZ + open * 0.32], [7, 2.2, 0.08], 'paper window');

  const above = y + STOREY;
  const edgeZ = z + open * (STAIR_WIDTH / 2 + 0.15);
  const footX = x - climbs * 0.65;
  railing(room, above, [footX, edgeZ], [x + climbs * STAIR_LENGTH, edgeZ], { note: `${note}: railing above` });
  railing(room, above, [footX, z - STAIR_WIDTH / 2], [footX, z + STAIR_WIDTH / 2]);
}
