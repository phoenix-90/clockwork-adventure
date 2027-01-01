import { piece } from './pieces.mjs';
import { RoomBuilder } from './RoomBuilder.mjs';
import { cloud } from './scenery.mjs';
import { buildClockGarden, buildCogFloor, buildTheatre } from './templeFloors.mjs';
import { buildArmory, buildBladeBridge, buildDrumHall, buildLanternMaze, buildTeaHouse } from './templeHalls.mjs';
import {
  carpet,
  cherryTree,
  drum,
  floor,
  foldingScreen,
  gongShrine,
  guardian,
  incenseBurner,
  mats,
  paperLantern,
  paperWall,
  pillar,
  railing,
  scrollShelf,
  SLAB,
  stairHole,
  stairwell,
  stoneLantern,
  STOREY,
  torii,
} from './templeParts.mjs';
import { Face, hangingLantern, houseBlock, houses, lanternString, litWindow, paintedFront, PAINTS, ROW } from './townParts.mjs';

/** The temple reaches this far to the sides, and to the back and the front. */
const WIDE = 20;
const LONG = 30;
/** Half the size of the open middle, which goes through all floors. */
export const OPEN_X = 8;
export const OPEN_Z = 12;
const WHOLE = [-WIDE, WIDE, -LONG, LONG];
const MIDDLE = [-OPEN_X, OPEN_X, -OPEN_Z, OPEN_Z];

/** How many floors there are between the hall and the bell loft. */
const BETWEEN = 6;
/** All floors. The dojo and the works are built on the first two of those in between. */
const FLOORS = Array.from({ length: BETWEEN + 2 }, (_, storey) => storey * STOREY);
const [HALL, DOJO, WORKS] = FLOORS;
const LOFT = FLOORS.at(-1);
const CEILING = LOFT + 8;
/** The houses on top of the temple stand here. */
const ROOF = CEILING + 0.6;
export const PILLAR_X = OPEN_X + 0.6;
const PILLARS = [-20.5, -12.6, -4.3, 4.3, 12.6, 20.5];
/** The middle of the halls to the left and right of the open middle, and how wide they are. */
export const AISLE = 14.35;
export const AISLE_WIDTH = 11.3;
/** Lanterns that light up a hall. */
export const BRIGHT = { brightness: 1.5, range: 22 };
export const DIM = { brightness: 1.2, range: 18 };
/** The part of the third floor that is missing. */
const GAP = [-WIDE, -OPEN_X, -8, 8];

/** Where the stairs begin, and in which direction they climb. They are at the back, the front, and the back again. */
const STAIRS = {
  hall: { at: [15, HALL, -27.5], climbs: -1 },
  dojo: { at: [-15, DOJO, 27.5], climbs: 1 },
  works: { at: [15, WORKS, -27.5], climbs: -1 },
};

/** Openings in the side walls, with a balcony outside. The shrine at the front of the loft has none, because its door has to be the only way in. */
const BALCONY = { half: 2.7, height: 3.4, depth: 3.2, z: 16.5 };
const hasBalcony = (y, z) => Math.abs(z) === BALCONY.z && y > HALL && !(y === LOFT && z > 0);
const BALCONIES = FLOORS.slice(1).flatMap((y) => [-BALCONY.z, BALCONY.z].filter((z) => hasBalcony(y, z)).map((z) => ({ y, z })));

const holeAbove = ({ at, climbs }) => stairHole(at, climbs);

/**
 * Level 3: a town of crooked houses, stacked around and on top of a temple that floats in the sky. The
 * way through it is inside: eight floors full of clockwork around an open middle. The hall is always at the bottom and
 * the bell loft at the top, and between them are six of ten floors. You arrive on each of them at the right side of
 * its back, and leave at the left side of its front. Every second one is turned around, so that this fits together.
 */
export function buildTemple() {
  const room = new RoomBuilder({
    name: 'The Clockwork Temple',
    spawn: { at: [0, 0, 78], facing: 0 },
    killHeight: -2.7,
    sky: { color: '#a6d6ee', top: '#2c68ba', light: '#e4f0ff', ground: '#a07c62', brightness: 1.9 },
    sun: { from: [20, 27, 36], color: '#fff0d2', brightness: 4.6 },
    shuffle: {
      from: [0, DOJO, 0],
      pick: { floor: BETWEEN },
      pieces: { floor: ['dojo', 'works', 'garden', 'theatre', 'cog-floor', 'armory', 'blade-bridge', 'drum-hall', 'lantern-maze', 'tea-house'] },
      flip: 'turned',
      end: 'bell-loft',
      usual: ['dojo', 'works', 'tea-house', 'drum-hall', 'armory', 'blade-bridge'],
    },
  });
  buildSky(room);
  buildApproach(room);
  buildShell(room);
  buildTown(room);
  houseFronts(room, HALL, STOREY - SLAB, 0, { ground: true, balconies: [] });
  buildHall(room);
  room.pieces = {
    dojo: piece({ from: [0, DOJO, 0], to: [0, WORKS, 0], opens: ['fire gong'] }, buildDojo),
    works: piece({ from: [0, WORKS, 0], to: [0, WORKS + STOREY, 0], opens: ['wind gong'], flip: 'turned' }, buildWorks),
    garden: buildClockGarden(),
    theatre: buildTheatre(),
    'cog-floor': buildCogFloor(),
    armory: buildArmory(),
    'blade-bridge': buildBladeBridge(),
    'drum-hall': buildDrumHall(),
    'lantern-maze': buildLanternMaze(),
    'tea-house': buildTeaHouse(),
    'bell-loft': piece({ from: [0, LOFT, 0], exit: { at: [0, LOFT, 28.6], size: [4, 3.4, 0.6], turn: 180 } }, buildLoft),
  };
  return room;
}

/**
 * What every upper floor has: the floor itself, the beams, cloths and lanterns below it, and the walls around it.
 * `gap` is a hole that takes away the whole left side, and `machines` stand along both walls.
 */
export function storeyShell(room, y, name, { holes, storey, gap, machines, height, balconies }) {
  floor(room, y, WHOLE, [MIDDLE, ...(gap ? [gap] : []), ...holes], 'planks', { note: `floor of the ${name}` });
  beams(room, y - SLAB, { gap: Boolean(gap), note: `${name}: beams below it` });
  cloths(room, y, storey - 1, { gap: Boolean(gap), note: `${name}: cloths and lanterns around the open middle` });
  houseFronts(room, y, height ?? STOREY - SLAB, storey, { machines, balconies });
}

function buildSky(room) {
  const clouds = [[-62, 6, 40, 1.5], [70, 14, 20, 1.7], [-78, 30, -20, 1.8], [84, 40, -50, 1.6], [-46, -14, 78, 1.2], [44, -10, 70, 1.3], [-34, 46, -64, 1.6], [30, 58, -40, 1.3], [60, -22, 110, 1.6], [-70, 20, 120, 1.7], [-66, 62, 10, 1.6], [72, 70, -10, 1.7], [-50, 84, -50, 1.4], [52, 46, 60, 1.4], [-58, 44, 84, 1.3]];
  clouds.forEach(([x, y, z, size], i) => cloud(room, [x, y, z], size, i === 0 ? { note: 'clouds' } : {}));
}

/** A floating island, and a bridge from there to the terrace in front of the temple. */
function buildApproach(room) {
  room.add('safeZones', { note: 'island, bridge and terrace, the start', at: [0, -0.5, 58], size: [34.5, 6, 49] });
  room.add('shops', { note: 'on the island', at: [6.6, 0, 71.4], turn: 90 });
  room.add('workbenches', { note: 'on the island', at: [6.6, 0, 68.7], turn: 90 });
  room.box([0, -1, 74.5], [20, 1, 16], 'moss', { note: 'island: ground, path and rock below' });
  room.box([0, -0.35, 72], [5, 0.38, 11], 'stone');
  room.taper([0, -9, 74.5], [6, 8, 5], [19, 15], 'stone');
  room.taper([-5, -6, 72], [2, 5, 2], [7, 7], 'stone');
  torii(room, 68, 5, 5, { note: 'torii gate' });
  cherryTree(room, -7, 73, 1.2, { note: 'cherry trees' });
  cherryTree(room, 7.4, 76, 1.1);
  cherryTree(room, -12, 41, 1.2);
  cherryTree(room, 12.6, 38, 1.3);

  const [near, far] = [66.5, 46];
  const middle = (near + far) / 2;
  room.box([0, -0.5, middle], [6, 0.5, near - far], 'planks', { note: 'bridge' });
  for (const side of [-1, 1]) {
    room.box([side * 2.4, -1.1, middle], [0.5, 0.6, near - far], 'dark wood');
    railing(room, 0, [side * 2.9, far], [side * 2.9, near], side < 0 ? { note: 'bridge: railings' } : {});
    const posts = [65.6, 56.3, 47];
    posts.forEach((z, i) => {
      room.box([side * 3.2, -1.2, z], [0.3, 5.6, 0.3], 'dark wood', side < 0 && i === 0 ? { note: 'bridge: posts with lanterns' } : {});
      room.box([side * 3.2, 4.4, z], [0.5, 0.2, 0.5], 'brass');
      if (i > 0) lanternString(room, [side * 3.2, 4.4, posts[i - 1]], [side * 3.2, 4.4, z], { count: 4, sag: 1 });
    });
    lanternString(room, [side * 3.2, 4.4, 47], [side * 3.2, 7.6, 33], { count: 5, sag: 1.4 });
  }

  room.box([0, -0.6, 38.5], [34, 0.6, 15], 'planks', { note: 'terrace: floor, path and railings' });
  room.box([0, -0.35, 38.5], [5, 0.38, 15], 'stone');
  room.box([0, -6, 37.5], [31, 5.4, 13], 'dark wood');
  houses(new Face(room, 'front', 44), [-15.5, 15.5], [-5.4], { salt: 40, more: { note: 'terrace: houses below it' } });
  for (const side of [-1, 1]) {
    railing(room, 0, [side * 16.9, 31.6], [side * 16.9, 45.9]);
    railing(room, 0, [side * 3, 45.9], [side * 16.9, 45.9]);
    room.box([side * 12.2, 0, side < 0 ? 41 : 38], [3.4, 0.5, 3.4], 'stone');
    stoneLantern(room, [side * 3.8, 0, 42], side < 0 ? { note: 'stone lanterns' } : {});
    stoneLantern(room, [side * 3.8, 0, 35.5]);
  }
  room.lamp([0, 5.4, 34], '#ffd08a', 1.4, 20);
}

/** One layer of a side wall, with the openings to the balconies. `x` is the middle of the layer. */
function sideWall(room, x, thickness, material) {
  const piece = (from, to, bottom, top, of = material) => {
    room.box([x, bottom, (from + to) / 2], [thickness, top - bottom, to - from], of);
  };
  const edges = [-LONG, -BALCONY.z - BALCONY.half, -BALCONY.z + BALCONY.half, BALCONY.z - BALCONY.half, BALCONY.z + BALCONY.half, LONG];
  for (const i of [0, 2, 4]) piece(edges[i], edges[i + 1], -6, CEILING);
  for (const side of [-1, 1]) {
    const z = side * BALCONY.z;
    let bottom = -6;
    for (const { y } of BALCONIES.filter((each) => each.z === z)) {
      piece(z - BALCONY.half, z + BALCONY.half, bottom, y, 'dark wood');
      bottom = y + BALCONY.height;
    }
    piece(z - BALCONY.half, z + BALCONY.half, bottom, CEILING, 'dark wood');
  }
}

/** Outer walls, roof, floors, and the pillars that go through all of them. */
function buildShell(room) {
  const height = CEILING + 6;
  const doorway = { width: 5, height: 4.4 };
  // Two layers, or the sun would shine through the seams on the inside.
  for (const [layer, material] of [[0.75, 'dark wood'], [0.25, 'plaster']]) {
    const note = layer > 0.5 ? 'temple: outer walls' : undefined;
    room.wallWithDoorway(LONG + layer, [-WIDE - 1, WIDE + 1], [-6, CEILING], doorway, material, { note, thickness: 0.5, step: 'stone' });
    room.box([0, -6, -LONG - layer], [WIDE * 2 + 2, height, 0.5], material);
    for (const side of [-1, 1]) sideWall(room, side * (WIDE + layer), 0.5, material);
  }

  floor(room, ROOF, [-WIDE - 1, WIDE + 1, -LONG - 1, LONG + 1], [MIDDLE], 'dark wood', { note: 'temple: roof, open in the middle', thickness: ROOF - CEILING });

  floor(room, HALL, WHOLE, [MIDDLE], 'planks', { note: 'floor of the hall', thickness: 6 });

  const ceilings = [...FLOORS.slice(1).map((y) => y - SLAB), CEILING];
  for (const side of [-1, 1]) {
    PILLARS.forEach((z, i) => {
      const more = i === 0 && side < 0 ? { note: 'pillars through all floors, and posts along the walls' } : {};
      pillar(room, [side * PILLAR_X, HALL, z], CEILING, ceilings, more);
      room.box([side * (WIDE - 0.15), HALL, z], [0.3, CEILING, 0.6], 'lacquer');
    });
  }
  beams(room, CEILING, { note: 'beams below the roof' });
  cloths(room, CEILING + SLAB, 3);
}

/** Beams under a ceiling, and along the edges of the open middle. */
function beams(room, ceiling, { gap = false, note } = {}) {
  for (const z of PILLARS) {
    if (Math.abs(z) > OPEN_Z) {
      room.box([0, ceiling - 0.4, z], [WIDE * 2, 0.4, 0.4], 'dark wood', z === PILLARS[0] ? { note } : {});
      continue;
    }
    for (const side of [-1, 1]) {
      if (!(gap && side < 0)) room.box([side * AISLE, ceiling - 0.4, z], [AISLE_WIDTH, 0.4, 0.4], 'dark wood');
    }
  }
}

/** A balcony with a roof, outside of an opening in the wall. */
function balcony(room, side, { y, z }, more = {}) {
  const face = new Face(room, side < 0 ? 'left' : 'right', WIDE + 1);
  const { half, depth } = BALCONY;
  const width = half * 2 + 1.2;
  face.box(z, y - 0.4, 0, [width, 0.4, depth], 'planks', more);
  face.box(z, y - 0.75, 0, [width + 0.3, 0.35, depth + 0.15], 'dark wood');
  const outside = side * (WIDE + 1 + depth - 0.15);
  const ends = [z - width / 2 + 0.15, z + width / 2 - 0.15];
  railing(room, y, [outside, ends[0]], [outside, ends[1]]);
  for (const end of ends) {
    railing(room, y, [side * (WIDE + 1.1), end], [outside, end]);
    room.box([outside, y, end], [0.3, BALCONY.height + 0.2, 0.3], 'dark wood');
  }
  face.roof(z, y + BALCONY.height + 0.2, 0, [width + 1.6, 1, depth + 1], [width - 1, 0.6], 'jade tiles');
  face.lanterns([ends[0], y + 3.5, depth + 0.1], [ends[1], y + 3.5, depth + 0.1], { count: 3, sag: 0.4, size: 0.8 });
}

/** The houses all over the temple, on top of it and below it. */
function buildTown(room) {
  const front = new Face(room, 'front', LONG + 1);
  const rows = (from, count) => Array.from({ length: count }, (_, i) => from + i * ROW);
  /** The higher, the further they stick out. */
  const depthAt = (y) => 0.4 + (Math.max(0, y - 4) / ROOF) * 2.4;
  const entrance = [-4.8, 4.8, -20, 11.5];

  room.box([0, -15, 0], [WIDE * 2 + 2, 9, LONG * 2 + 2], 'dark wood', { note: 'town: what it stands on' });
  // It is not solid, because the shadows are sharper if the solid part of the level is small.
  room.box([0, -70, 0], [34, 55, 52], 'dark wood', { solid: false });
  // Whole blocks that hang out over the edge, each with its place on the wall behind it.
  const [outX, outZ] = [WIDE + 1, LONG + 1];
  const storeys = (count) => count * ROW + 2.4;
  houseBlock(room, { x: [8.5, 21], z: [outZ, outZ + 5], y: 12.4, storeys: 2, sides: { front: true, left: true, right: true }, salt: 50, tiles: 'jade tiles' }, { note: 'town: blocks that hang out over the edge' });
  houseBlock(room, { x: [-24, -9], z: [outZ, outZ + 4], y: 21.2, storeys: 1, sides: { front: true, left: true, right: true }, salt: 54 });
  houseBlock(room, { x: [7, 20], z: [outZ, outZ + 4], y: 38.4, storeys: 2, sides: { front: true, left: true, right: true }, salt: 66 });
  houseBlock(room, { x: [-21, -10], z: [outZ, outZ + 5], y: 42.8, storeys: 1, sides: { front: true, left: true, right: true }, salt: 70, tiles: 'jade tiles' });
  houseBlock(room, { x: [outX, outX + 5], z: [-6, 10], y: 16.8, storeys: 2, sides: { front: true, back: true, right: true }, salt: 58 });
  houseBlock(room, { x: [-outX - 5, -outX], z: [-9, 8], y: 8, storeys: 2, sides: { front: true, back: true, left: true }, salt: 62, tiles: 'jade tiles' });
  houseBlock(room, { x: [outX, outX + 5], z: [-9, 7], y: 42, storeys: 2, sides: { front: true, back: true, right: true }, salt: 74, tiles: 'jade tiles' });
  houseBlock(room, { x: [-outX - 5, -outX], z: [-7, 9], y: 32, storeys: 2, sides: { front: true, back: true, left: true }, salt: 78 });
  const hanging = {
    front: [[8, 21.5, 11.6, 12.4 + storeys(2)], [-24.5, -8.5, 20.4, 21.2 + storeys(1)], [6.5, 20.5, 37.6, 38.4 + storeys(2)], [-21.5, -9.5, 42, 42.8 + storeys(1)]],
    right: [[-6.5, 10.5, 16, 16.8 + storeys(2)], [-9.5, 7.5, 41.2, 42 + storeys(2)]],
    left: [[-9.5, 8.5, 7.2, 8 + storeys(2)], [-7.5, 9.5, 31.2, 32 + storeys(2)]],
  };
  houses(front, [-22, 22], rows(-12.8, 16), { depthAt, free: [entrance, ...hanging.front], salt: 1, more: { note: 'town: houses at the front' } });
  for (const side of [-1, 1]) {
    const face = new Face(room, side < 0 ? 'left' : 'right', WIDE + 1);
    const free = [...BALCONIES.map(({ y, z }) => [z - 4.3, z + 4.3, y - 0.8, y + 4.7]), ...hanging[side < 0 ? 'left' : 'right']];
    houses(face, [-LONG, LONG + 0.8], rows(-4, 14), { depthAt, free, salt: 5 + side, width: 9, more: side < 0 ? { note: 'town: houses at the sides' } : {} });
    BALCONIES.forEach((each, i) => balcony(room, side, each, side < 0 && i === 0 ? { note: 'town: balconies' } : {}));
  }

  // Above the door: a clockwork, and a roof of its own.
  front.box(0, 4.4, 0, [9.4, 7.6, 0.12], 'red paint', { note: 'town: the entrance', solid: false });
  for (const side of [-1, 1]) {
    front.box(side * 3.6, 0, 0, [2.2, 4.4, 0.12], 'red paint', { solid: false });
    front.box(side * 2.8, 0, 0.1, [0.6, 4.8, 0.4], 'lacquer');
    front.box(side * 4.7, 0, 0, [0.4, 12, 0.5], 'dark wood');
    litWindow(front, side * 3.4, 7.2, 0.12, [1.3, 3]);
  }
  front.box(0, 4.36, 0.1, [6.2, 0.5, 0.5], 'lacquer');
  front.roof(0, 5, 0, [10.4, 1.3, 3.2], [7, 0.8], 'jade tiles');
  front.cog(0, 8.8, 0.45, 1.9, 14, 14, 'brass');
  front.cog(1.9, 10.9, 0.45, 1.1, 9, -21.8, 'copper');

  // On top, around the open middle.
  const edge = [OPEN_X + 1.6, OPEN_Z + 1.6];
  houseBlock(room, { x: [-outX, 2], z: [edge[1], outZ], y: ROOF, storeys: 3, sides: { front: [-23, 2], back: [-9, 2], left: true, right: true }, salt: 10 }, { note: 'town: houses on the roof' });
  houseBlock(room, { x: [2, outX], z: [edge[1], outZ], y: ROOF, storeys: 1, sides: { front: [2, 23], back: [2, 9], right: true }, salt: 14, tiles: 'jade tiles' });
  houseBlock(room, { x: [-outX, outX], z: [-outZ, -edge[1]], y: ROOF, storeys: 3, sides: { front: [-9, 9], left: true, right: true }, salt: 16, tiles: 'jade tiles' });
  houseBlock(room, { x: [-outX, -edge[0]], z: [-edge[1], edge[1]], y: ROOF, storeys: 2, sides: { left: true, right: true }, salt: 22 });
  houseBlock(room, { x: [edge[0], outX], z: [-edge[1], edge[1]], y: ROOF, storeys: 3, sides: { left: true, right: true }, salt: 26, tiles: 'jade tiles' });
  houseBlock(room, { x: [-17, -6], z: [17, 28], y: ROOF + 3 * ROW, storeys: 2, sides: { front: true, left: true, right: true }, salt: 30, tiles: 'jade tiles' }, { note: 'town: the highest houses' });
  houseBlock(room, { x: [9, 19], z: [17, 28], y: ROOF + ROW, storeys: 3, sides: { front: true, right: true, left: true }, salt: 34 });
  [[-2, ROOF + 3 * ROW, 25], [5, ROOF + ROW, 26], [-17, ROOF + 2 * ROW, 4]].forEach(([x, y, z], i) => {
    room.post([x, y, z], 0.5, 5.4, 'copper', i === 0 ? { note: 'town: chimneys' } : {});
    room.post([x, y + 5.4, z], 0.7, 0.4, 'brass');
    room.add('smoke', { at: [x, y + 6.2, z], push: [2.4, 5, 0.6], size: 1.4 });
  });

  const ropes = [
    [[-21, 11, 3], [-5, 12, 3], 6], [[5, 12, 3], [21, 10.4, 3], 6],
    [[-22, 19.6, 5.4], [-1, 18.6, 5.4], 7], [[-1, 18.6, 9.2], [22, 20.4, 9.2], 7],
    [[-22, 34, 6.4], [3, 35.4, 6.4], 7], [[-4, 50.6, 7.4], [22, 49, 7.4], 7],
    [[-23, ROOF - 0.6, 8.2], [21, ROOF + 0.4, 8.2], 11], [[-15, ROOF + 11.4, 6], [18, ROOF + 9.4, 6], 9],
  ];
  ropes.forEach(([from, to, count], i) => front.lanterns(from, to, { count, sag: 1 + count * 0.14, more: i === 0 ? { note: 'town: lanterns on ropes' } : {} }));
  for (let i = 0; i < 9; i++) hangingLantern(room, front.at(i * 5 - 20, -14, 1.6), 0.8 + ((i * 7) % 5) * 0.6);

  // Across the open middle, where nobody flies into them.
  const between = FLOORS.slice(1, -1).flatMap((floor, i) => (i % 2 === 0 ? [[floor + 6.2, -10.6, 1.1]] : [[floor + 6.2, -10.6, 1.2], [floor + 6.2, 11.2, 1.2]]));
  for (const [y, z, sag] of [[6.2, 9.6, 1], [6.2, -9.6, 1], ...between, [CEILING - 0.2, -4, 1.4], [CEILING - 0.2, -9.6, 1.2], [ROOF + 4.4, 2, 2], [ROOF + 6.8, 8, 2], [ROOF + 6.4, -7, 2]]) {
    const more = y < 7 && z > 0 ? { note: 'town: lanterns across the open middle' } : {};
    lanternString(room, [-OPEN_X, y, z], [OPEN_X, y, z], { count: 5, sag, more });
  }
}

/**
 * The walls around a floor, painted like a street of house fronts. `machines` are the sides that have some along them,
 * and `balconies` where the walls are open.
 */
function houseFronts(room, y, height, storey, { machines = [], balconies = [-BALCONY.z, BALCONY.z], ground = false } = {}) {
  const bays = [-LONG, ...PILLARS, LONG];
  for (const side of [-1, 1]) {
    const wall = new Face(room, side < 0 ? 'right' : 'left', -WIDE);
    for (let i = 1; i < bays.length; i++) {
      const [middle, width] = [(bays[i - 1] + bays[i]) / 2, bays[i] - bays[i - 1] - 0.6];
      const color = i + storey * 2 + (side < 0 ? 0 : 3);
      const z = Math.sign(middle) * BALCONY.z;
      if (Math.abs(middle - z) < 0.2 && balconies.includes(z)) {
        wall.box(z, y + BALCONY.height, 0, [width, height - BALCONY.height, 0.06], PAINTS[color % PAINTS.length], { solid: false });
        wall.box(z, y + BALCONY.height, 0, [width, 0.4, 0.3], 'lacquer', { solid: false });
        const jamb = width / 2 - BALCONY.half;
        for (const end of [-1, 1]) wall.box(z + end * (BALCONY.half + jamb / 2), y, 0, [jamb, BALCONY.height, 0.12], 'dark wood', { solid: false });
        continue;
      }
      // No little roofs over the stairs, behind the hammers, and behind the machines.
      const inCorner = i === 1 || i === bays.length - 1;
      const behindMachines = Math.abs(middle) < OPEN_Z && machines.includes(side);
      const more = side < 0 && i === 1 ? { note: 'house fronts along the walls inside' } : {};
      paintedFront(wall, middle, y, [width, height], color, { window: !inCorner && !behindMachines, more });
    }
  }
  const [back, front] = [new Face(room, 'front', -LONG), new Face(room, 'back', -LONG)];
  for (const [i, x] of [-16, -7.4, 7.4, 16].entries()) {
    const width = i === 0 || i === 3 ? 8 : 8.8;
    paintedFront(back, x, y, [width, height], i + storey + 1, { window: false });
    paintedFront(front, x, y, [width, height], i + storey + 4, { window: ground });
  }
  paintedFront(back, 0, y, [5.8, height], storey + 5, { window: false });
  if (!ground) paintedFront(front, 0, y, [5.8, height], storey + 2, { window: false });
}

/** Cloths and lanterns under the edges of the floor whose top is at `y`. */
function cloths(room, y, storey, { gap = false, note } = {}) {
  let more = { note };
  for (const side of [-1, 1]) {
    // Nothing hangs from a floor that is missing.
    if (gap && side < 0) continue;
    const edge = new Face(room, side < 0 ? 'right' : 'left', -OPEN_X);
    for (const [i, z] of [-8.4, 0, 8.4].entries()) {
      const cloth = (i + storey + (side > 0 ? 1 : 0)) % 2 === 0 ? 'red canvas' : 'blue canvas';
      for (const part of [-2, -1, 0, 1, 2]) {
        edge.box(z + part * 1.3, y - SLAB - 1.1, -0.1, [1.2, 1.1, 0.05], cloth, { ...more, solid: false });
        more = {};
      }
      for (const end of [-1, 1]) hangingLantern(room, edge.at(z + end * 3.4, y - SLAB, 0.1), 0.5);
    }
  }
}

/** A railing around the open middle. `leaveOut` are the parts without one, such as 'front' or 'left'. */
export function edgeRailing(room, y, leaveOut, note) {
  const [x, z] = [OPEN_X + 0.1, OPEN_Z + 0.1];
  const parts = {
    front: [[-2.4, z], [2.4, z]],
    frontLeft: [[-x, z], [-2.4, z]],
    frontRight: [[2.4, z], [x, z]],
    back: [[-x, -z], [x, -z]],
  };
  // Open in its middle, like the front.
  if (leaveOut.includes('back')) Object.assign(parts, { backLeft: [[-x, -z], [-2.4, -z]], backRight: [[2.4, -z], [x, -z]] });
  for (const [name, side] of [['left', -1], ['right', 1]]) {
    parts[`${name}Back`] = [[side * x, -z], [side * x, -4.3]];
    parts[name] = [[side * x, -4.3], [side * x, 4.3]];
    parts[`${name}Front`] = [[side * x, 4.3], [side * x, z]];
  }
  let more = { note };
  for (const [name, [from, to]] of Object.entries(parts)) {
    if (leaveOut.includes(name)) continue;
    railing(room, y, from, to, more);
    more = {};
  }
}

/**
 * A ninja on the railings at the back and the front of the open middle, between their posts. The first of the
 * `places` is its home, and it leaps between all of them.
 */
export function railingNinja(room, y, places, more) {
  const [at, ...perches] = places.map(([x, side]) => [x, y + 1.5, side * (OPEN_Z + 0.1)]);
  room.add('enemies', { ...more, kind: 'ninja', at, perches });
}

/** Ground floor: a hot spring in the middle, with a shrine on an island. */
function buildHall(room) {
  const y = HALL;
  room.box([0, -4, 0], [OPEN_X * 2, 1, OPEN_Z * 2], 'hot water', { note: 'hall: hot spring, and the ground below it' });
  room.box([0, -6, 0], [OPEN_X * 2, 2, OPEN_Z * 2], 'stone');
  room.box([0, -3, 0], [6.4, 3, 6.4], 'stone', { note: 'hall: island' });
  gongShrine(room, [0, y, 0], 'water gong', 1, 'hall: shrine on the island');
  [[-1, 10], [1.2, 7.4], [-0.8, 4.9]].forEach(([x, z], i) => {
    for (const side of [1, -1]) {
      const more = i === 0 && side > 0 ? { note: 'hall: loose stepping stones' } : {};
      room.add('crumbling', { ...more, at: [side * x, -0.4, side * z], size: [2, 0.4, 2], material: 'stone', holds: 0.7, returns: 4 });
    }
  });
  [[-5.4, 0], [5.4, 1.6]].forEach(([x, delay], i) => {
    room.add('jets', { ...(i === 0 ? { note: 'hall: geysers' } : {}), kind: 'steam', at: [x, -3, 0], size: [2, 7, 2.4], push: [0, 10, 0], damage: 12, on: 1.4, off: 2, delay });
  });

  stoneLantern(room, [-AISLE, y, 0], { note: 'hall: laser lanterns' });
  stoneLantern(room, [AISLE, y, 0]);
  room.add('sweepers', { note: 'hall, left, low: jump', at: [-AISLE, y + 0.5, 0], length: 5.4, beams: 3, spin: 60, damage: 15 });
  room.add('sweepers', { note: 'hall, right, high: crouch', at: [AISLE, y + 1.3, 0], length: 5.4, beams: 2, spin: -75, damage: 15 });

  carpet(room, y, [13, 30], 4, { note: 'hall: carpet' });
  mats(room, y, [-19, -10, 14, 24], 'hall: mats');
  mats(room, y, [10, 19, 14, 24]);
  foldingScreen(room, [-15, y, 25.5], { note: 'hall: folding screens' });
  foldingScreen(room, [15, y, 25.5]);
  drum(room, [-16, y, 28], 1.1, { note: 'hall: drums' });
  drum(room, [16, y, 28], 1.1);
  for (const side of [-1, 1]) incenseBurner(room, [side * 4.4, y, 14.5], side < 0 ? { note: 'hall: incense' } : {});
  guardian(room, [-9, y, -27.4], 1.25, 1, { note: 'hall: guardians at the back' });
  guardian(room, [-1, y, -27.4], 1.25, 1);

  stairwell(room, STAIRS.hall.at, STAIRS.hall.climbs, 1, { switches: ['water gong'] }, 'hall to the next floor', 'teal paint');
  paperLantern(room, [0, 4.4, 21], DOJO - SLAB, { note: 'hall: paper lanterns', light: BRIGHT });
  for (const side of [-1, 1]) {
    paperLantern(room, [side * AISLE, 4.6, 17], DOJO - SLAB);
    paperLantern(room, [side * AISLE, 4.6, -17], DOJO - SLAB);
  }
  paperLantern(room, [0, 4.4, -18], DOJO - SLAB, { light: BRIGHT });
  for (const [x, z] of [[-4.6, 9.4], [5, 8.4], [-4, -9], [5.4, -6.6]]) {
    room.box([x, -3, z], [0.9, 0.12, 0.9], 'dark wood', { ...(x === -4.6 ? { note: 'hall: lanterns on the water' } : {}), solid: false });
    room.box([x, -2.88, z], [0.6, 0.6, 0.6], 'paper window', { solid: false });
  }
  room.lamp([-4.6, -2.6, 9.4], '#7fe6d8', 0.9, 16);
  room.add('checkpoints', { note: 'hall', at: [0, y, 26], radius: 4 });
  room.add('checkpoints', { at: [0, y, 15.5], radius: 3 });
  room.add('checkpoints', { at: [0, y, -16], radius: 4 });
  room.add('checkpoints', { at: [17.5, y, -21.5], radius: 3 });
  room.add('enemies', { note: 'hall', kind: 'spider', at: [-14, 6, 19] });
  room.add('enemies', { kind: 'spider', at: [12, 6, -18] });
  room.add('enemies', { note: 'on the way to the stairs', kind: 'samurai', at: [5, y + 1, -23], turn: 0 });
}

/** Second floor: laser training. You arrive at the back, and the stairs are at the front. */
function buildDojo(room) {
  const y = DOJO;
  storeyShell(room, y, 'dojo', { holes: [holeAbove(STAIRS.hall)], storey: 1 });
  for (const side of [-1, 1]) {
    for (const [from, to] of [[-12.1, -4.8], [-3.8, 3.8], [4.8, 12.1]]) {
      const more = side < 0 && from < -10 ? { note: 'dojo: paper walls along the open middle' } : {};
      paperWall(room, y, [side * PILLAR_X, from], [side * PILLAR_X, to], 3.4, more);
    }
    mats(room, y, side < 0 ? [-19.6, -9.2, -12, 12] : [9.2, 19.6, -12, 12], side < 0 ? 'dojo: mats' : undefined);
  }
  edgeRailing(room, y, ['left', 'leftBack', 'leftFront', 'right', 'rightBack', 'rightFront'], 'dojo: railing');

  // Right: the way to the front.
  const fence = { kind: 'laser', push: [0, 1, -5], damage: 15 };
  const half = AISLE_WIDTH / 2;
  room.add('jets', { note: 'dojo: a fence that goes on and off', ...fence, at: [AISLE, y, -9], size: [AISLE_WIDTH, 3.4, 0.2], on: 1.4, off: 1.5 });
  room.add('jets', { note: 'two halves that take turns', ...fence, at: [AISLE - half / 2, y, -4], size: [half, 3.4, 0.2], on: 1.6, off: 1.6 });
  room.add('jets', { ...fence, at: [AISLE + half / 2, y, -4], size: [half, 3.4, 0.2], on: 1.6, off: 1.6, delay: 1.6 });
  room.add('jets', { note: 'always on: jump over it', ...fence, at: [AISLE, y, 1.5], size: [AISLE_WIDTH, 0.9, 0.2] });
  room.add('jets', { note: 'always on: crouch under it', ...fence, at: [AISLE, y + 1.15, 7], size: [AISLE_WIDTH, 4.2, 0.2] });
  for (const z of [-9, -4, 1.5, 7]) {
    for (const x of [PILLAR_X + 0.2, WIDE - 0.2]) room.box([x, y, z], [0.3, 5.4, 0.5], 'brass', z === -9 && x < 10 ? { note: 'dojo: posts of the fences' } : {});
  }

  // Left: a hall of its own. Its gong hangs behind a wall, so that nobody hits it from the entrance.
  room.box([-14.3, y, -12.6], [11.4, STOREY - SLAB, 0.5], 'plaster', { note: 'dojo: left hall, its back wall' });
  room.box([-14.3, y + 0.6, -12.36], [5.2, 2.6, 0.1], 'gold screen');
  room.box([-14, y, -8], [7.4, 4, 0.3], 'plaster', { note: 'dojo: wall in front of the gong' });
  room.box([-14, y + 0.6, -7.8], [6.4, 2.6, 0.1], 'gold screen');
  room.box([-14, y + 4, -8], [7.8, 0.25, 0.5], 'dark wood');
  room.add('switches', { note: 'gong: opens the way to the next floor', name: 'fire gong', kind: 'button', at: [-14.3, y + 1.5, -12.31], turn: 0 });
  stoneLantern(room, [-AISLE, y, 3], { note: 'dojo: laser lantern' });
  room.add('sweepers', { note: 'dojo, low: jump', at: [-AISLE, y + 0.5, 3], length: 5.4, beams: 3, spin: 85, damage: 15 });
  room.add('sweepers', { note: 'dojo, at the gong, high: crouch', at: [-AISLE, y + 1.3, -3.6], length: 3.6, beams: 2, spin: -95, damage: 15 });
  room.post([-AISLE, y, -3.6], 0.2, 1.8, 'brass');

  guardian(room, [-15, y, -26.6], 1.3, 1, { note: 'dojo: guardian where you arrive' });
  incenseBurner(room, [-15, y, -23.4], { note: 'dojo: incense' });
  foldingScreen(room, [-7, y, -28.6], { note: 'dojo: folding screens' });
  foldingScreen(room, [15, y, 28.6]);
  drum(room, [9.4, y, 27.6], 1.2, { note: 'dojo: drums' });
  drum(room, [5.4, y, 27.6], 0.9);

  stairwell(room, STAIRS.dojo.at, STAIRS.dojo.climbs, -1, { switches: ['fire gong'] }, 'dojo to the next floor', 'yellow paint');
  paperLantern(room, [0, y + 4.4, 20], WORKS - SLAB, { note: 'dojo: paper lanterns', light: BRIGHT });
  paperLantern(room, [0, y + 4.4, -19], WORKS - SLAB, { light: BRIGHT });
  for (const side of [-1, 1]) paperLantern(room, [side * AISLE, y + 5, side < 0 ? 8.6 : 4.3], WORKS - SLAB, { light: DIM });
  room.add('checkpoints', { note: 'dojo', at: [2, y, -27.5], radius: 3 });
  room.add('checkpoints', { at: [14, y, -15.5], radius: 3 });
  room.add('checkpoints', { at: [14, y, 15.5], radius: 3.4 });
  room.add('checkpoints', { at: [-17.5, y, 21.5], radius: 3 });
  room.add('enemies', { note: 'dojo', kind: 'spider', at: [14, y + 6, 20] });
  room.add('enemies', { note: 'on the way to the stairs', kind: 'samurai', at: [2, y + 1, 20], turn: 90 });
  railingNinja(room, y, [[-4.05, -1], [6.75, -1], [-3.825, 1], [6.675, 1]], { turn: 180 });
}

/** The machines of the temple. Built the way it is on the third floor: you arrive at the front, and the stairs are at the back. */
function buildWorks(room) {
  const y = WORKS;
  storeyShell(room, y, 'works', { holes: [holeAbove(STAIRS.dojo)], storey: 2, gap: GAP, machines: [-1, 1] });
  edgeRailing(room, y, ['front', 'left', 'leftBack', 'leftFront', 'right'], 'works: railing');

  // The middle: a shrine that hangs on chains, and a lantern that takes you there.
  room.box([0, y - 0.5, -3.9], [5.6, 0.5, 7], 'planks', { note: 'works: hanging platform with a shrine' });
  room.box([0, y - 0.8, -3.9], [6, 0.3, 7.4], 'lacquer');
  gongShrine(room, [0, y, -5], 'wind gong', 1, 'works: hanging shrine');
  // It hangs from a beam between two of the pillars, because the floor above it may need the space.
  room.box([0, y + 5.7, -4.3], [PILLAR_X * 2, 0.5, 0.5], 'dark wood');
  for (const side of [-1, 1]) {
    room.box([side * 2.65, y + 5.5, -3.9], [0.3, 0.2, 7], 'brass');
    for (const z of [-7.2, -0.6]) room.post([side * 2.65, y, z], 0.07, 5.5, 'iron');
  }
  room.add('lifts', {
    note: 'works: floating lantern to the shrine', at: [0, y - 0.4, 10.4], to: [0, y - 0.4, 1.2], size: [3, 0.4, 3],
    time: 3, pause: 1.4, material: 'lacquer', balloon: 'paper window',
  });

  // Left: rotten planks. Whoever falls is back on the floor below.
  for (let i = 0; i < 7; i++) {
    const more = i === 0 ? { note: 'works: rotten planks over the gap' } : {};
    room.add('crumbling', { ...more, at: [-AISLE, y - 0.3, 6.84 - i * 2.28], size: [3, 0.3, 2.22], material: 'planks', holds: 0.7, returns: 4 });
  }
  // Right: a belt that runs against you, between steam pipes.
  room.add('belts', { note: 'works: belt, against you', at: [AISLE, y, 0], size: [AISLE_WIDTH, 0.25, 18], speed: [0, 5], material: 'rubber' });
  [[-1, 6], [1, 1], [-1, -4]].forEach(([side, z], i) => {
    const more = i === 0 ? { note: 'works: steam pipes over the belt' } : {};
    room.add('jets', { ...more, kind: 'steam', at: [AISLE, y + 0.25, z], size: [10.6, 2.2, 1.3], push: [-side * 6, 1.5, 0], damage: 12, on: 1.3, off: 1.9, delay: i * 1.1 });
    room.pipe([side < 0 ? PILLAR_X + 0.4 : WIDE - 0.5, y + 1.3, z], 0.9, 'x', 0.55, 'brass');
  });

  const wall = LONG - 0.35;
  room.cog([-6, y + 3.4, -wall], 2.6, 14, 14, 'brass');
  room.cog([-1.9, y + 3, -wall], 1.7, 9, -21.8, 'copper');
  room.cog([10, y + 3.2, wall], 2.7, 14, 12, 'brass');
  room.cog([14.3, y + 3.6, wall], 1.8, 9, -18.7, 'copper');
  for (const z of [-5, 5]) room.cog([-WIDE + 0.4, y + 3.2, z], 2.5, 14, z * 2.4, z < 0 ? 'brass' : 'copper', [0, 90, 0]);
  room.post([17.6, y, 26.6], 1.5, 5, 'copper', { note: 'works: boilers and pipes' });
  room.post([17.6, y + 5, 26.6], 0.4, STOREY - SLAB - 5, 'brass');
  room.post([13.4, y, 27.4], 1.1, 3.6, 'copper');
  room.pipe([15.6, y + 4.2, 26.8], 5, 'x', 0.2, 'brass');
  room.pipe([18.8, y + 5.6, 0], 36, 'z', 0.2, 'copper');

  room.box([-4.6, y, -28.4], [2.4, 1.4, 2.4], 'planks', { note: 'works: chest and shelves up to the key' });
  scrollShelf(room, [-8.4, y, -28.4], [3, 2.7, 2.4]);
  scrollShelf(room, [-13, y, -28.6], [3.8, 4, 2]);
  scrollShelf(room, [-17.8, y, -28.8], [3, 3.6, 1.6]);
  room.add('keys', { note: 'on the highest shelf', name: 'jade key', at: [-13, y + 4.8, -28.4], color: '#4fd68c' });

  stairwell(room, STAIRS.works.at, STAIRS.works.climbs, 1, { key: 'jade key' }, 'works to the next floor', 'green paint');
  paperLantern(room, [0, y + 4.6, 20], WORKS + STOREY - SLAB, { note: 'works: paper lanterns', light: BRIGHT });
  paperLantern(room, [-2, y + 4.6, -19], WORKS + STOREY - SLAB, { light: BRIGHT });
  paperLantern(room, [-AISLE, y + 5, -2], WORKS + STOREY - SLAB, { light: DIM });
  room.add('checkpoints', { note: 'works', at: [-2, y, 27.5], radius: 3 });
  room.add('checkpoints', { at: [0, y, 14.4], radius: 2.4 });
  room.add('checkpoints', { at: [14, y, -14.5], radius: 3 });
  room.add('checkpoints', { at: [-14, y, -14.5], radius: 3 });
  room.add('checkpoints', { at: [17.5, y, -21.5], radius: 3 });
  room.add('enemies', { note: 'works', kind: 'spider', at: [-6, y + 6, -20] });
  railingNinja(room, y, [[6.675, 1], [-6.675, 1], [-4.05, -1], [6.75, -1]], { turn: 0 });
}

/** Top floor: the great bell over the open middle, and the shrine with the exit at the front. */
function buildLoft(room) {
  const y = LOFT;
  storeyShell(room, y, 'bell loft', { holes: [holeAbove(STAIRS.works)], storey: 3, machines: [-1], height: CEILING - LOFT, balconies: [-BALCONY.z] });
  edgeRailing(room, y, [], 'bell loft: railing');

  const bellZ = 5.4;
  room.box([0, CEILING - 1, bellZ], [PILLAR_X * 2, 0.6, 0.8], 'dark wood', { note: 'bell loft: the great bell' });
  room.post([0, CEILING - 2, bellZ], 0.25, 1.2, 'iron');
  room.ball([0, CEILING - 2.3, bellZ], [3, 1.6, 3], 'dark bronze');
  room.post([0, CEILING - 4.6, bellZ], 1.5, 2.3, 'dark bronze');
  room.post([0, CEILING - 4.9, bellZ], 1.72, 0.45, 'brass');
  room.post([0, CEILING - 3.1, bellZ], 1.56, 0.2, 'brass');
  room.cog([0, CEILING - 3.7, bellZ + 1.62], 0.7, 10, 20, 'brass');

  // Left: the hammers that ring the bell. Right: laser lanterns.
  [7, 0, -7].forEach((z, i) => {
    const more = i === 0 ? { note: 'bell loft: hammers' } : {};
    room.add('hammers', { ...more, at: [-AISLE, y, z], size: [AISLE_WIDTH - 0.6, 2.4, 2.8], material: 'iron', rise: 4.4, every: 2.8, delay: i * 0.8, damage: 30 });
  });
  stoneLantern(room, [AISLE, y, -5.6], { note: 'bell loft: laser lanterns' });
  stoneLantern(room, [AISLE, y, 5.6]);
  room.add('sweepers', { note: 'bell loft, low: jump', at: [AISLE, y + 0.5, -5.6], length: 5.4, beams: 3, spin: 80, damage: 15 });
  room.add('sweepers', { note: 'bell loft, high: crouch', at: [AISLE, y + 1.3, 5.6], length: 5.4, beams: 2, spin: -80, damage: 15 });

  // The shrine at the front.
  const wallZ = 17;
  room.wallWithDoorway(wallZ, [-WIDE, WIDE], [y, CEILING], { width: 4, height: 3.8, floor: y }, 'plaster', { note: 'shrine: its wall', thickness: 0.8 });
  room.add('doors', { note: 'bell loft to the shrine', at: [0, y, wallZ], size: [4, 3.8, 0.4], material: 'lacquer', switches: ['water gong', '@pieces'] });
  for (const side of [-1, 1]) {
    room.box([side * 2.25, y, wallZ - 0.45], [0.5, 4.2, 0.2], 'lacquer');
    room.box([side * 13.6, y + 1.2, wallZ - 0.42], [8, 2.8, 0.1], 'paper window');
    room.box([side * 5.8, y + 0.8, wallZ - 0.42], [5.2, 2.6, 0.1], 'gold screen');
    guardian(room, [side * 6.4, y, 27], 1.4, -1, side < 0 ? { note: 'shrine: guardians' } : {});
    // Seen from the door they stand in front of the walls to the left and right.
    foldingScreen(room, [side * 13, y, 28.4], side < 0 ? { note: 'shrine: folding screens' } : {});
    incenseBurner(room, [side * 3.4, y, 23.6], side < 0 ? { note: 'shrine: incense' } : {});
    paperLantern(room, [side * 3.4, y + 5.4, 25], CEILING, side < 0 ? { light: BRIGHT } : {});
    paperLantern(room, [side * 12, y + 4.6, 23], CEILING);
    mats(room, y, side < 0 ? [-19.6, -9.2, 18, 26] : [9.2, 19.6, 18, 26], side < 0 ? 'shrine: mats' : undefined);
    room.box([side * 4.15, y, 29.1], [0.5, 5.4, 1.8], 'lacquer');
  }
  room.box([0, y + 3.8, wallZ - 0.45], [5.6, 0.5, 0.3], 'lacquer');
  carpet(room, y, [17.4, 28], 3.6, { note: 'shrine: carpet' });
  room.exitWall([-4.4, 4.4], [y, y + 5.4], 'lacquer', { note: 'shrine: wall around the door to the next level' });
  room.box([0, y + 5.4, 28.65], [9.4, 0.25, 2.7], 'dark wood');
  room.cog([0, y + 6.8, 27.9], 1.05, 14, 12, 'brass');

  room.box([-3.4, y, -28.6], [1.6, 1.4, 1.6], 'planks', { note: 'bell loft: chest' });
  drum(room, [-8, y, -27.6], 1.3, { note: 'bell loft: drum' });
  foldingScreen(room, [-14, y, -28.6]);
  paperLantern(room, [0, y + 5, -20], CEILING, { note: 'bell loft: paper lanterns', light: BRIGHT });
  paperLantern(room, [0, y + 5.6, 14.6], CEILING, { light: BRIGHT });
  room.add('checkpoints', { note: 'bell loft', at: [2, y, -27.5], radius: 3 });
  room.add('checkpoints', { at: [0, y, -15], radius: 3 });
  room.add('checkpoints', { at: [0, y, 14.4], radius: 2.4 });
  room.add('enemies', { note: 'bell loft', kind: 'spider', at: [-8, y + 7.4, -20] });
  railingNinja(room, y, [[-4.05, -1], [6.75, -1], [-6.675, 1], [6.675, 1]], { turn: 180 });
  room.add('enemies', { note: 'shrine', kind: 'spider', at: [-14, y + 7.4, 22] });
  room.add('enemies', { note: 'the last guard, in front of the exit', kind: 'samurai', at: [0, y + 1, 22.5], turn: 180 });
}
