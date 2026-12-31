/**
 * Storeys of the clocktower that are not in every round. Their floors are on y = 0. You arrive at the left side of the
 * back and leave on the right. The library and the living rooms were built the other way around, and are mirrored.
 */
import { clockFace, pendulum, turntable } from './clockParts.mjs';
import { ARRIVAL, column, crates, HEADROOM, INSIDE, lining, outerWalls, OUTSIDE, rug, STAIRS_X, STAIRS_Z, WHOLE, windows, woodenCeiling } from './storeyParts.mjs';
import { floor } from './templeParts.mjs';
import { bookshelf, chair, chandelier, coil, gauge, glassDome, holeRailing, innerWall, railing, spokedCog, stairs, table, wallPipe } from './towerParts.mjs';

const BOTH_SIDES = [-1, 1];
const SHOW_ONLY = { solid: false };
/** The storeys are this high, with the floor of the next one. */
const [LOW, HIGH] = [6, 12];
/** Where you arrive in the rooms that are mirrored later. */
const ARRIVAL_RIGHT = [11.3, 13.9, -8, -2.5];
/** The gallery over the cogs, and the beam under the upper pendulums. */
const GALLERY = 6;
const BEAM = 5;
/** The round room under glass beside the living rooms, and the doorway to it. */
const DOME = { x: 22.5, z: 7, radius: 7 };
const DOME_DOOR = { width: 3, height: 3.4 };

/** The library, the study and the storeroom. Nothing waits for you here. */
export function buildLibrary(room) {
  const y = 0;
  floor(room, y, WHOLE, [ARRIVAL_RIGHT], 'planks', { note: 'library: floor' });
  holeRailing(room, y, ARRIVAL_RIGHT, ['left', 'front']);
  innerWall(room, 'z', 2, [-INSIDE, INSIDE], [y, HEADROOM], [9], 'dark wood', { note: 'library: walls between the rooms' });
  innerWall(room, 'x', 4, [-INSIDE, 1.75], [y, HEADROOM], [-5], 'dark wood');

  // Library.
  room.add('checkpoints', { at: [12, y, -11], radius: 2.4 });
  bookshelf(room, [13.68, y, 6.5], 12.6, 4.4, 'x-', { note: 'library: shelves' });
  bookshelf(room, [2.56, y, -4], 18, 4.4, 'x+');
  bookshelf(room, [6.6, y, -13.68], 7, 4.4, 'z+');
  for (const z of [-5.6, -1, 3.6]) {
    bookshelf(room, [7, y, z - 0.31], 4.4, 3, 'z-');
    bookshelf(room, [7, y, z + 0.31], 4.4, 3, 'z+');
  }
  rug(room, [8.4, y, 9.4], [7, 6]);
  table(room, [8.4, y, 9.4], [3, 1.6], 'dark wood');
  for (const [x, z, turn] of [[7.6, 11, 180], [9.2, 11, 180], [8.4, 7.8, 0]]) chair(room, [x, y, z], turn);
  room.box([7.8, y + 0.95, 9.4], [0.7, 0.14, 0.5], 'books', SHOW_ONLY);
  room.box([9.2, y + 0.95, 9.2], [0.6, 0.22, 0.45], 'lacquer', SHOW_ONLY);
  lining(room, 'front', y, [2.3, INSIDE], 'teal wallpaper');
  windows(room, 'front', y, [5.4, 11]);
  chandelier(room, [8.4, y + 4.2, 9.4], HEADROOM, { brightness: 1.5, range: 17 });
  room.lamp([5.4, y + 4.4, -9.6], '#ffc878', 1.1, 15);

  // Study, with a fire and a model of the tower.
  lining(room, 'left', y, [4.3, INSIDE], 'wine wallpaper');
  lining(room, 'front', y, [-INSIDE, 1.7], 'wine wallpaper');
  windows(room, 'front', y, [-10, -3]);
  room.box([-13.5, y, 7], [1, 3, 3.6], 'brick', { note: 'study: fireplace' });
  room.box([-13.5, y + 3, 7], [1.3, 0.24, 4.2], 'gold');
  room.box([-12.97, y + 0.2, 7], [0.1, 1.5, 1.9], 'molten', SHOW_ONLY);
  room.box([-13.6, y + 3.24, 7], [0.8, 2.26, 2.2], 'brick');
  rug(room, [-8, y, 7], [6, 5], 'teal wallpaper');
  for (const [z, turn] of [[5.4, -60], [8.8, -120]]) chair(room, [-9.6, y, z], turn);
  table(room, [-4, y, 10.4], [3.6, 1.8], 'dark wood');
  room.box([-4.4, y + 0.95, 10.4], [1.8, 0.03, 1.2], 'canvas', SHOW_ONLY);
  chair(room, [-4, y, 12], 180);
  room.post([-2, y, 6], 1.1, 0.8, 'dark wood', { note: 'study: model of the tower' });
  room.box([-2, y + 0.8, 6], [0.8, 2, 0.8], 'tower bronze');
  room.taper([-2, y + 2.8, 6], [1, 0.8, 1], [0.05, 0.05], 'copper', SHOW_ONLY);
  clockFace(room, [-2, y + 2.3, 6.4], 0, 0.3);
  room.lamp([-9, y + 3.4, 7], '#ffa860', 1.4, 15);

  // Storeroom.
  stairs(room, [-STAIRS_X, y, STAIRS_Z], 'z-', { rail: 1, note: 'stairs from the storeroom to the next storey' });
  crates(room, y, [[-9.6, -12.9, 1.8], [-7.6, -13, 1.3], [-9.6, -12.8, 1.2, 1.8], [-3.6, -12.8, 1.6, 0, 'copper'], [0.6, -8.6, 1.6], [-1.2, -1.4, 1.5], [-1.2, -1.4, 1, 1.5, 'copper']]);
  for (const [x, z] of [[-9.4, -5], [-8, -5.6], [-8.8, -3.8]]) {
    room.post([x, y, z], 0.55, 1.3, 'dark wood');
    for (const up of [0.2, 0.95]) room.post([x, y + up, z], 0.59, 0.12, 'iron', SHOW_ONLY);
  }
  for (const [x, radius] of [[-8.2, 1.4], [-2.2, 1]]) room.cog([x, y + radius, 3.38], radius, Math.round(radius * 6), 0, 'brass', [8, 0, 0]);
  room.lamp([-5.6, y + 4.3, -6.6], '#ffd08a', 1.3, 16);
}

/** Twice as high: a hall of turning cogs, up to a gallery. Whoever falls just starts again. */
export function buildGearHall(room) {
  const y = 0;
  floor(room, y, WHOLE, [ARRIVAL], 'grate', { note: 'gear hall: floor' });
  woodenCeiling(room, y, ARRIVAL);
  holeRailing(room, y, ARRIVAL, ['front', 'right']);
  room.add('checkpoints', { at: [-12.2, y, -10.6], radius: 2 });

  const gears = [[-7.6, 1.2, -3, 3, 26], [-9, 2.4, 4.6, 3, -30], [-2.8, 3.6, 9.4, 3, 28], [4.4, 4.8, 6.4, 2.9, -30]];
  gears.forEach(([x, top, z, radius, spin], i) => {
    turntable(room, [x, top, z], radius, spin, i === 0 ? { note: 'gear hall: turning cogs' } : {});
    room.post([x, y, z], 0.5, top - 0.6 - y, 'dark bronze');
    room.post([x, y, z], 0.9, 0.3, 'gold', SHOW_ONLY);
  });

  // The gallery, and the cog store below it.
  floor(room, GALLERY, [8.25, INSIDE, -INSIDE, INSIDE], [], 'grate', { note: 'gear hall: gallery' });
  room.box([8.2, GALLERY - 0.6, 0], [0.3, 0.7, 2 * INSIDE], 'gold', SHOW_ONLY);
  railing(room, GALLERY, [8.4, -13.9], [8.4, 2.6]);
  railing(room, GALLERY, [8.4, 10], [8.4, 13.9]);
  room.add('checkpoints', { at: [10, GALLERY, 6], radius: 2.2 });
  innerWall(room, 'z', 8.5, [-INSIDE, INSIDE], [y, GALLERY - 0.5], [-7], 'brick');
  stairs(room, [STAIRS_X, GALLERY, STAIRS_Z], 'z-', { rail: -1, note: 'stairs from the gallery to the next storey' });
  for (const [x, z, radius, lean] of [[13.6, 9, 2, 4], [13.4, 4.6, 1.7, 5], [13.6, -0.6, 2.2, 3], [13.5, -12, 1.5, 5]]) spokedCog(room, [x, y + radius, z], radius, 0, 'brass', [0, 90, lean]);
  room.box([11.6, y, 12.8], [4.4, 1.8, 1.8], 'dark wood', { note: 'cog store: shelves' });
  for (let i = 0; i < 4; i++) room.cog([10.2 + i, y + 2.1, 12.8], 0.45, 9, 0, i % 2 ? 'copper' : 'gold', [90, 0, 0]);
  crates(room, y, [[9.8, 1, 1.4], [9.7, -12.8, 1.6]]);
  coil(room, [10, y, -3], 0.8, 2.6);
  room.lamp([11, y + 4.2, 3], '#ffc070', 1.2, 14);

  // The works of the big clock turn on the walls.
  for (const [x, up, radius, spin, material] of [[-1.5, 5.4, 4.6, 9, 'brass'], [5.2, 8.4, 2.9, -14, 'copper'], [-8, 9, 2.2, -19, 'gold'], [4.4, 2.6, 2.2, -19, 'gold']]) spokedCog(room, [x, y + up, -13.6], radius, spin, material);
  for (const [z, up, radius, spin, material] of [[8.6, 7, 4, 10, 'copper'], [2.2, 9.4, 2, -20, 'brass'], [-7, 8, 3, -13, 'brass']]) spokedCog(room, [-13.6, y + up, z], radius, spin, material, [0, 90, 0]);
  for (const [x, up, radius, spin] of [[-7, 8.4, 2.8, -12], [0.2, 8.2, 3.2, 10]]) spokedCog(room, [x, y + up, 13.6], radius, spin, 'copper');
  coil(room, [0.6, y, -4.4], 1.5, 11.5, { note: 'gear hall: coil in the middle' });
  for (const x of [-13.5, -12.8]) wallPipe(room, [x, y, 13.5], 11.5, 0.24);
  for (const [z, needle] of [[-9.6, 30], [-11.4, -50]]) gauge(room, [-INSIDE, y + 2.4, z], 0.6, 'x+', needle);
  room.lamp([-5, y + 8.6, 2], '#ffd08a', 2, 24);
  room.lamp([5, y + 5, -9], '#ffb866', 1.4, 20);
  room.lamp([11.4, GALLERY + 3.8, -6], '#ffd08a', 1.1, 15);
  room.add('enemies', { note: 'gear hall: on the gallery', kind: 'tallClock', at: [10, GALLERY + 1, 13.2], turn: 180 });
  room.add('enemies', { note: 'gear hall: on the floor', kind: 'mouse', at: [-2, y + 1, -6.6], turn: -60 });
  room.add('enemies', { kind: 'mouse', at: [-1, y + 1, -9.4], turn: -80 });
}

/** Where the clockmaker lives. Dining room, bedroom and guard room, and a door to the glass dome. */
export function buildHome(room) {
  const y = 0;
  outerWalls(room, y, LOW, { gap: { z: DOME.z, ...DOME_DOOR } });
  floor(room, y, WHOLE, [ARRIVAL_RIGHT], 'planks', { note: 'living rooms: floor' });
  holeRailing(room, y, ARRIVAL_RIGHT, ['left', 'front']);
  innerWall(room, 'z', 3, [-INSIDE, INSIDE], [y, HEADROOM], [-6, 9], 'dark wood', { note: 'living rooms: walls between the rooms' });
  innerWall(room, 'x', 3, [-INSIDE, 2.75], [y, HEADROOM], [], 'dark wood');
  room.add('checkpoints', { at: [12.2, y, -10.6], radius: 2.4 });

  // Dining room and kitchen.
  lining(room, 'back', y, [3.3, INSIDE], 'teal wallpaper');
  lining(room, 'front', y, [3.3, INSIDE], 'teal wallpaper');
  for (const span of [[-INSIDE, DOME.z - DOME_DOOR.width / 2 - 0.3], [DOME.z + DOME_DOOR.width / 2 + 0.3, INSIDE]]) lining(room, 'right', y, span, 'teal wallpaper');
  windows(room, 'back', y, [5.6, 11.4]);
  windows(room, 'right', y, [-11, 1.4]);
  rug(room, [7.4, y, 0], [5, 8.4]);
  table(room, [7.4, y, 0], [1.9, 5.6], 'dark wood');
  for (const z of [-1.8, 0, 1.8]) for (const side of BOTH_SIDES) chair(room, [7.4 + side * 1.5, y, z], side * -90);
  for (const z of [-1.8, 0, 1.8]) room.post([7.4, y + 0.95, z], 0.28, 0.06, 'gold', SHOW_ONLY);
  room.post([7.4, y + 0.95, -0.9], 0.12, 0.4, 'copper', SHOW_ONLY);
  room.box([7, y, 13], [5, 1, 1.6], 'dark wood', { note: 'kitchen' });
  room.box([10.6, y, 12.9], [2, 1.5, 1.8], 'iron');
  room.box([10.6, y + 0.3, 11.97], [1.1, 0.7, 0.06], 'molten', SHOW_ONLY);
  wallPipe(room, [10.6, y + 1.5, 13.3], 4, 0.3, 'dark bronze');
  for (const x of [5.4, 6.2, 7.8]) room.post([x, y + 1, 13], 0.26, 0.4, 'copper', SHOW_ONLY);
  chandelier(room, [7.4, y + 4, 0], HEADROOM, { brightness: 1.5, range: 18 });

  // Bedroom.
  lining(room, 'left', y, [3.3, INSIDE], 'wine wallpaper');
  lining(room, 'front', y, [-INSIDE, 2.7], 'wine wallpaper');
  windows(room, 'front', y, [-10.4, -3]);
  windows(room, 'left', y, [6]);
  rug(room, [-7, y, 7.6], [6, 4.4]);
  room.box([-11.6, y, 10.6], [4.4, 0.7, 2.8], 'dark wood', { note: 'bedroom: bed' });
  room.box([-11.5, y + 0.7, 10.6], [4.2, 0.3, 2.6], 'red canvas');
  room.box([-13, y + 1, 10.6], [0.9, 0.25, 1.8], 'canvas', SHOW_ONLY);
  room.box([-13.8, y, 10.6], [0.3, 2, 3], 'dark wood');
  room.box([-6, y, 13.2], [2.6, 3.4, 1.4], 'dark wood');
  bookshelf(room, [-1.6, y, 3.56], 6, 3.4, 'z+');
  clockFace(room, [-9, y + 3.6, 3.25], 0, 0.8);
  table(room, [0.4, y, 12.8], [2.6, 1.4], 'dark wood');
  chair(room, [0.4, y, 11.4], 0);
  room.lamp([-5.6, y + 3.9, 8], '#ffc070', 1.3, 16);

  // Guard room.
  stairs(room, [-STAIRS_X, y, STAIRS_Z], 'z-', { rail: 1, note: 'stairs from the guard room to the next storey' });
  for (const [i, x] of [-7.6, -4.4, -1.2].entries()) {
    // Armor on stands.
    room.box([x, y, 2], [1.2, 0.3, 1], 'dark wood', i === 0 ? { note: 'guard room: armor' } : {});
    room.post([x, y + 0.3, 2], 0.1, 1.4, 'dark bronze', SHOW_ONLY);
    room.taper([x, y + 1, 2], [0.6, 0.9, 0.4], [0.95, 0.5], i === 1 ? 'copper' : 'iron', SHOW_ONLY);
    room.ball([x, y + 2.2, 2], [0.5, 0.56, 0.5], i === 1 ? 'copper' : 'iron', SHOW_ONLY);
  }
  for (const x of [-9, -6, -3, 0]) {
    room.box([x, y + 1.2, -13.8], [0.16, 2.8, 0.12], 'dark wood', { ...SHOW_ONLY, turn: [0, 0, 24] });
    room.box([x, y + 1.2, -13.72], [0.16, 2.8, 0.12], 'iron', { ...SHOW_ONLY, turn: [0, 0, -24] });
    room.pipe([x, y + 2.6, -13.6], 0.14, 'z', 0.6, 'red paint', SHOW_ONLY);
  }
  crates(room, y, [[-8.6, -12.6, 1.5], [1.6, -12.8, 1.5]]);
  room.lamp([-4.6, y + 4.2, -6], '#ffc878', 1.4, 17);
  room.add('enemies', { note: 'guard room', kind: 'samurai', at: [-6, y + 1, -6], turn: -90 });
}

/** A garden under glass, with a model of the sky that glows. Nothing to solve, only to look at. */
export function buildDome(room) {
  const { x, z, radius } = DOME;
  const y = 0;
  buildDomeFoot(room);
  room.box([15.7, y - 0.5, z], [3.4, 0.5, DOME_DOOR.width], 'dark bronze', { note: 'glass dome: floor' });
  room.post([x, y - 0.5, z], radius, 0.5, 'cobbles');
  room.post([x, y - 0.8, z], radius + 0.3, 0.4, 'gold', SHOW_ONLY);
  glassDome(room, [x, y, z], [[radius - 0.2, 0], [radius - 0.2, 3.4], [5.6, 6], [3.2, 7.9], [0.2, 8.6]], (degrees) => degrees === 180, { more: { note: 'glass dome: panes' } });
  for (const side of BOTH_SIDES) room.box([15.6, y, z + side * (DOME_DOOR.width / 2 + 0.15)], [1.2, 3.4, 0.3], 'gold');
  room.box([15.6, y + 3.4, z], [1.2, 0.3, DOME_DOOR.width + 0.6], 'gold');
  // Beds of plants along the glass.
  for (const degrees of [-120, -80, -40, 0, 40, 80, 120]) {
    const angle = (degrees / 180) * Math.PI;
    const [bedX, bedZ] = [x + Math.cos(angle) * 5.1, z + Math.sin(angle) * 5.1];
    room.box([bedX, y, bedZ], [1.5, 0.5, 1.5], 'dark wood', { turn: [0, -degrees, 0] });
    room.ball([bedX, y + 0.8, bedZ], [1.5, 1.1, 1.5], 'moss', SHOW_ONLY);
    if (degrees % 80 === 0) room.ball([bedX, y + 1.5, bedZ], [0.9, 0.9, 0.9], 'blossom', SHOW_ONLY);
    else room.post([bedX, y + 1, bedZ], 0.08, 1.5, 'bamboo', SHOW_ONLY);
  }
  // The planets.
  room.post([x, y, z], 1.3, 0.6, 'dark bronze', { note: 'glass dome: planets' });
  room.post([x, y + 0.6, z], 0.3, 2, 'brass');
  room.ball([x, y + 3.6, z], [1.7, 1.7, 1.7], 'lantern', SHOW_ONLY);
  for (const [ring, tilt] of [[1.7, 20], [2.4, -14], [3.1, 8]]) room.add('rings', { at: [x, y + 3.6, z], radius: ring, thickness: 0.06, material: 'gold', turn: [90 + tilt, 0, tilt] });
  spokedCog(room, [x, y + 2.3, z], 1.5, 24, 'gold', [90, 0, 0]);
  spokedCog(room, [x, y + 5.2, z], 1.1, -30, 'copper', [90, 0, 0]);
  for (const [dx, dy, dz, size, material] of [[1.6, 0.5, 0.4, 0.4, 'copper'], [-1.7, 0.4, 1.6, 0.6, 'teal paint'], [0.6, -0.3, -3, 0.75, 'rose copper']]) room.ball([x + dx, y + 3.6 + dy, z + dz], [size, size, size], material, SHOW_ONLY);
  room.lamp([x, y + 4.6, z], '#ffb050', 2, 20);
}

/** Past three pendulums, around the machines, up, and over a beam between three more. The pendulums are enough here. */
export function buildPendulumHall(room) {
  const y = 0;
  floor(room, y, WHOLE, [ARRIVAL], 'grate', { note: 'pendulum hall: floor' });
  woodenCeiling(room, y, ARRIVAL);
  holeRailing(room, y, ARRIVAL, ['right', 'front']);
  room.add('checkpoints', { at: [-12.2, y, -10.6], radius: 2 });

  // The machines in the middle, which you have to go around.
  innerWall(room, 'x', -2, [-INSIDE, 9.4], [y, y + 4.6], [], 'dark bronze', { note: 'pendulum hall: machines in the middle' });
  room.box([-2.2, y + 4.6, -2], [23.6, 0.24, 0.8], 'gold');
  for (const [x, radius, spin] of [[-7.6, 1.9, 16], [-4, 1.5, -21], [-0.4, 2.1, 15], [3.4, 1.5, -21], [6.6, 1.7, 18]]) for (const side of BOTH_SIDES) spokedCog(room, [x, y + 2.3, -2 + side * 0.42], radius, spin * side, side < 0 ? 'copper' : 'brass');
  [-6, 0, 6].forEach((x, i) => {
    pendulum(room, [x, y, -8.1], 'z', i * 0.9, { swing: 31, ...(i === 0 ? { note: 'pendulum hall: over the floor' } : {}) });
    room.box([x, y + 0, -8.1], [1.1, 0.03, 11.6], 'hazard', SHOW_ONLY);
  });
  room.box([-1.4, y + 9.1, -8.1], [2 * INSIDE - 2.8, 0.6, 0.6], 'dark bronze', { note: 'pendulum hall: what they hang from' });

  // Below the beam to the left, up there, over the beam to the right, and up again.
  stairs(room, [-STAIRS_X, y, -0.6], 'z+', { rise: 5, rail: 1, note: 'pendulum hall: stairs to the beam' });
  floor(room, BEAM, [9.4, INSIDE, 2.4, 11.6], [], 'grate', { note: 'pendulum hall: beam and its ends' });
  railing(room, BEAM, [9.5, 2.5], [9.5, 7.9]);
  railing(room, BEAM, [9.5, 2.5], [11.2, 2.5]);
  floor(room, BEAM, [-INSIDE, -9.4, 6.9, 11.6], [], 'grate');
  room.box([0, BEAM - 0.5, 9.25], [18.8, 0.5, 2.4], 'dark bronze');
  for (const side of BOTH_SIDES) {
    room.box([0, BEAM - 0.7, 9.25 + side * 1.12], [18.8, 0.72, 0.2], 'gold', SHOW_ONLY);
    railing(room, BEAM, [side * 9.5, 11.5], [side * 13.9, 11.5]);
    column(room, [side * 9.8, y, 9.25], BEAM - 0.5 - y);
  }
  [-4.4, 0, 4.4].forEach((x, i) => pendulum(room, [x, BEAM, 9.25], 'z', i * 0.8, { length: 4.7, radius: 1.2, swing: 40, every: 3.2, ...(i === 0 ? { note: 'pendulum hall: over the beam' } : {}) }));
  room.box([0, BEAM + 6, 9.25], [2 * INSIDE, 0.5, 0.5], 'dark bronze');
  room.add('checkpoints', { at: [11.6, BEAM, 9.3], radius: 1.6 });
  room.add('checkpoints', { at: [-11.6, BEAM, 9.3], radius: 1.6 });
  stairs(room, [STAIRS_X, BEAM, 2.5], 'z-', { rise: HIGH - BEAM, rail: -1, note: 'stairs from the pendulums to the next storey' });

  for (const [x, up, radius, spin, material] of [[-9, 7, 3, 10, 'copper'], [9, 7.4, 2.6, -12, 'brass']]) spokedCog(room, [x, y + up, -13.6], radius, spin, material);
  for (const [x, up, radius, spin, material] of [[-6, 3, 2.5, 12, 'brass'], [-1, 2.6, 2, -15, 'copper'], [5, 3, 2.5, 12, 'brass']]) spokedCog(room, [x, y + up, 13.6], radius, spin, material);
  spokedCog(room, [-13.6, y + 7.4, -8], 3, 11, 'copper', [0, 90, 0]);
  for (const z of [-13.4, 13.4]) wallPipe(room, [13.5, y, z], 11.5, 0.26);
  crates(room, y, [[-7, 11.6, 1.7, 0, 'copper'], [2.4, 1.6, 1.5]]);
  coil(room, [-3.4, y, 2.6], 1, 3);
  room.lamp([0, y + 5.6, -12.6], '#ffd08a', 1.7, 22);
  room.lamp([2, y + 9.6, 5], '#ffd08a', 1.8, 24);
  room.lamp([-7, y + 3, 5], '#ffb866', 1, 15);
}

/** The coils and bowls that carry the glass dome. */
function buildDomeFoot(room) {
  const { x, z, radius } = DOME;
  const top = -0.8;
  room.post([x, top - 1.2, z], radius * 0.86, 1.2, 'dark bronze', { ...SHOW_ONLY, note: 'outside: what carries the glass dome' });
  coil(room, [x, top - 6.4, z], radius * 0.66, 5.2, { gap: 0.8, ...SHOW_ONLY });
  room.post([x, top - 7.2, z], radius * 0.95, 0.8, 'tower bronze', SHOW_ONLY);
  for (const [up, thick] of [[-6.2, 0.12], [-6.4, 0.2]]) room.add('rings', { at: [x, top + up, z], radius: radius * 0.95, thickness: thick, material: 'gold', turn: [90, 0, 0] });
  coil(room, [x, top - 11.6, z], radius * 0.44, 4.4, { gap: 0.8, ...SHOW_ONLY });
  room.ball([x, top - 11.8, z], [radius * 1.1, 4, radius * 1.1], 'copper', SHOW_ONLY);
  room.post([x, top - 17.6, z], 0.5, 5, 'gold', SHOW_ONLY);
  for (const y of [top - 7, top - 11.4]) room.box([(OUTSIDE + x) / 2, y, z], [x - OUTSIDE, 1, 1.6], 'dark bronze', SHOW_ONLY);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    room.ball([x + Math.cos(angle) * radius * 0.9, top - 5.6, z + Math.sin(angle) * radius * 0.9], [0.5, 0.6, 0.5], 'lantern', SHOW_ONLY);
  }
  room.add('smoke', { at: [x, top - 15, z + 3], push: [3, 7, 4], size: 2 });
  room.post([x, 8.5, z], 0.2, 2.4, 'gold', SHOW_ONLY);
}
