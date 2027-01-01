import { movePart } from '../../src/world/shuffle.ts';
import { clockFace, HAND } from './clockParts.mjs';
import { piece } from './pieces.mjs';
import { RoomBuilder } from './RoomBuilder.mjs';
import { buildSurroundings, buildTowerOutside } from './skyclockOutside.mjs';
import { buildBedroom, buildChimeTower, buildElevatorShaft, buildMirrorRooms, buildSpringHall } from './skyclockHalls.mjs';
import { buildMusicRooms, buildToyWorks, buildWeightShaft } from './skyclockMore.mjs';
import { buildDome, buildGearHall, buildHome, buildLibrary, buildPendulumHall } from './skyclockStoreys.mjs';
import { ARRIVAL, column, crates, HEADROOM, INSIDE, lining, outerWalls, OUTSIDE, rug, WHOLE, windows, woodenCeiling } from './storeyParts.mjs';
import { floor } from './templeParts.mjs';
import { bookshelf, chair, chandelier, coil, gauge, holeRailing, innerWall, railing, spokedCog, stairs, table, wallPipe } from './towerParts.mjs';

const BOTH_SIDES = [-1, 1];
const SHOW_ONLY = { solid: false };
/** How far down its walls go, which is below the clouds. */
export const DEPTH = -30;
/** The heights of the storeys that are the same in every round. Four high ones and four others are above the entrance. */
export const HALL = 0;
export const UPSTAIRS = 6;
export const STARS = 78;
export const CLOCK = 84;
export const BELL = 96;
export const ROOF = 108;
const [LOW, HIGH] = [6, 12];
/** The hand that you ride behind the clock, its hub, and the ledge where you get off. */
export const HUB = CLOCK + 6;
const LEDGE = HUB + 2.7;
const REACH = 5.3;
const [BELL_RINGS, WORKSHOP_KEY] = ['great bell', 'workshop key'];

/**
 * Level 6: a giant clocktower above the clouds, on a golden evening. Nearly all of it is inside: room after room, up to
 * the bell. The entrance and the three storeys at the top are always the same. Between them are four high storeys and
 * four others. You arrive on each at the left side of the back and leave on the right, and every second one is mirrored.
 */
export function buildSkyclock() {
  const room = new RoomBuilder({
    name: 'The Skyclock',
    spawn: { at: [0, 0, 57], facing: 0 },
    killHeight: -22,
    sky: { color: '#dba65c', top: '#7c583e', light: '#ffe6bc', ground: '#8a6444', brightness: 2.3 },
    sun: { from: [-20, 24, 30], color: '#ffc676', brightness: 4 },
    shuffle: {
      from: [0, UPSTAIRS, 0],
      pick: { high: 4, low: 4 },
      pieces: { high: ['gear-hall', 'pendulum-hall', 'weight-shaft', 'spring-hall', 'chime-tower', 'elevator-shaft'], low: ['library', 'living-rooms', 'music-rooms', 'toy-works', 'mirror-rooms', 'bedroom'] },
      flip: 'mirrored',
      end: 'top',
      usual: ['library', 'gear-hall', 'living-rooms', 'spring-hall', 'mirror-rooms', 'chime-tower', 'bedroom', 'pendulum-hall'],
    },
  });
  buildSurroundings(room);
  outerWalls(room, DEPTH, HALL, { note: 'tower: walls' });
  outerWalls(room, HALL, UPSTAIRS, { front: false });
  room.wallWithDoorway(14.5, [-OUTSIDE, OUTSIDE], [HALL, UPSTAIRS], { width: 4.4, height: 4.6 }, 'tower bronze');
  buildTowerOutside(room);
  // It was built with its stairs on the right, but the storey above begins on the left.
  const entrance = new RoomBuilder({});
  buildEntrance(entrance);
  for (const [list, parts] of Object.entries(entrance.lists)) for (const part of parts) room.add(list, movePart(list, part, [0, 0, 0], 'mirrored'));
  const storey = (tall, ...builds) => piece({ to: [0, tall, 0] }, (inside) => outerWalls(inside, 0, tall), ...builds);
  const top = { from: [0, STARS, 0], exit: { at: [0, BELL, 13.7], size: [3.6, 3.6, 0.6], turn: 180 } };
  room.pieces = {
    'gear-hall': storey(HIGH, buildGearHall),
    'pendulum-hall': storey(HIGH, buildPendulumHall),
    'weight-shaft': storey(HIGH, buildWeightShaft),
    'spring-hall': storey(HIGH, buildSpringHall),
    'chime-tower': storey(HIGH, buildChimeTower),
    'elevator-shaft': storey(HIGH, buildElevatorShaft),
    library: piece({ to: [0, LOW, 0], flip: 'mirrored' }, (inside) => outerWalls(inside, 0, LOW), buildLibrary),
    // These have a gap in their wall.
    'living-rooms': piece({ to: [0, LOW, 0], flip: 'mirrored' }, buildHome, buildDome),
    'music-rooms': storey(LOW, buildMusicRooms),
    'toy-works': storey(LOW, buildToyWorks),
    'mirror-rooms': storey(LOW, buildMirrorRooms),
    bedroom: storey(LOW, buildBedroom),
    top: piece(top, (inside) => outerWalls(inside, STARS, BELL), buildStars, buildClockRoom, buildBellRoom),
  };
  return room;
}

/** First storey: the entrance hall, the boiler room with a key, and the workshop with the stairs. */
function buildEntrance(room) {
  floor(room, HALL, WHOLE, [], 'stone', { note: 'storey 1: floor' });
  innerWall(room, 'x', 3, [-INSIDE, INSIDE], [HALL, UPSTAIRS - 0.5], [-8, { at: 8, height: 2.7 }], 'dark wood', { note: 'storey 1: walls between the rooms' });
  innerWall(room, 'z', 0, [-INSIDE, 2.75], [HALL, UPSTAIRS - 0.5], [], 'brick');

  // Entrance hall.
  room.add('checkpoints', { at: [0, HALL, 11], radius: 3.4 });
  rug(room, [0, HALL, 9], [4, 9.4]);
  for (const side of BOTH_SIDES) {
    for (const z of [5.4, 11.6]) column(room, [side * 4.4, HALL, z], HEADROOM);
    lining(room, side < 0 ? 'left' : 'right', HALL, [3.3, INSIDE], 'wine wallpaper');
    windows(room, side < 0 ? 'left' : 'right', HALL, [6, 11]);
    room.box([side * 11, HALL, 13], [3.4, 0.55, 1.2], 'dark wood');
    room.box([side * 11, HALL + 0.55, 13], [3.3, 0.12, 1.1], 'red canvas', SHOW_ONLY);
    gauge(room, [side * 3, HALL + 3.4, 3.25], 0.5, 'z+', side * 50);
  }
  // A tall clock greets you.
  room.box([0, HALL, 3.7], [2, 4.6, 0.9], 'dark wood', { note: 'entrance hall: tall clock' });
  room.box([0, HALL + 4.6, 3.7], [2.4, 0.3, 1.2], 'gold', SHOW_ONLY);
  room.box([0, HALL + 0.5, 4.17], [1.1, 2.1, 0.06], 'amber window', SHOW_ONLY);
  clockFace(room, [0, HALL + 3.6, 4.15], 0, 0.8);
  chandelier(room, [0, HALL + 4.1, 9], UPSTAIRS - 0.5, { radius: 1.5, brightness: 1.6, range: 19 });

  // Boiler room: steam blows out of two gaps between the machines, and the key is behind them.
  for (const [i, x] of [-11.2, -7, -2.8].entries()) {
    room.post([x, HALL, -11.4], 1.8, 4.4, 'copper', i === 0 ? { note: 'boiler room: boilers' } : {});
    for (const up of [0.4, 2.2, 3.9]) room.post([x, HALL + up, -11.4], 1.88, 0.24, 'brass', SHOW_ONLY);
    room.box([x, HALL + 0.7, -9.58], [1.2, 1, 0.16], 'molten', SHOW_ONLY);
    room.box([x, HALL + 0.5, -9.56], [1.6, 0.16, 0.24], 'dark bronze', SHOW_ONLY);
    gauge(room, [x, HALL + 3, -9.6], 0.42, 'z+', -60 + i * 55);
    room.post([x, HALL + 4.4, -11.4], 0.4, 1.1, 'dark bronze', SHOW_ONLY);
  }
  for (const [i, [from, to]] of [[-14, -11.7], [-9.3, -4.7], [-2.3, -0.25]].entries()) {
    room.box([(from + to) / 2, HALL, -3.4], [to - from, 2.4, 1.6], 'dark bronze', i === 0 ? { note: 'boiler room: machines' } : {});
    room.box([(from + to) / 2, HALL + 2.4, -3.4], [to - from, 0.16, 1.8], 'brass');
  }
  spokedCog(room, [-7, HALL + 1.3, -2.5], 1, 40);
  room.pipe([-7, HALL + 4.8, -3.4], 13.2, 'x', 0.26, 'copper', SHOW_ONLY);
  for (const x of [-13.4, -4.9]) wallPipe(room, [x, HALL, -13.6], HEADROOM);
  [-10.5, -3.5].forEach((x, i) => room.add('jets', { ...(i === 0 ? { note: 'boiler room: steam between the machines' } : {}), kind: 'steam', at: [x, HALL, -3.4], size: [2.2, 2.4, 1], push: [0, 4, 3], damage: 10, on: 1.1, off: 2.2, delay: i * 1.6 }));
  room.add('keys', { note: 'boiler room: opens the workshop', name: WORKSHOP_KEY, at: [-7, HALL + 1.2, -7], color: '#ffc24a' });
  room.lamp([-7, HALL + 3.6, -7.4], '#ff9a4a', 1.5, 16);
  room.add('enemies', { note: 'boiler room: around the key', kind: 'mouse', at: [-4.6, HALL + 1, -7.4], turn: 40 });
  room.add('enemies', { kind: 'mouse', at: [-9.4, HALL + 1, -8.4], turn: -30 });
  room.add('enemies', { kind: 'mouse', at: [-12.6, HALL + 1, -6], turn: 80 });

  // Workshop.
  room.add('doors', { note: 'workshop: opens with the key from the boiler room', at: [8, HALL, 3], size: [2.6, 2.7, 0.3], material: 'brass', key: WORKSHOP_KEY });
  stairs(room, [12.6, HALL, 1], 'z-', { rail: -1, note: 'stairs from the workshop to the library' });
  table(room, [3.6, HALL, -6], [2.2, 5]);
  table(room, [5.4, HALL, -12.8], [6, 1.8]);
  for (const [x, y, z, radius, material] of [[3.3, 0.98, -7.4, 0.5, 'brass'], [3.9, 0.98, -5.6, 0.35, 'copper'], [4.6, 0.98, -12.6, 0.6, 'gold']]) room.cog([x, y + 0.08, z], radius, 10, 0, material, [90, 0, 0]);
  room.box([6.8, 0.95, -12.9], [0.9, 0.7, 0.6], 'iron', SHOW_ONLY);
  // Clocks that wait to be mended.
  [[2.4, 0.9], [5, 1.2], [7.9, 0.8]].forEach(([x, radius]) => clockFace(room, [x, HALL + 3.4, -INSIDE], 0, radius));
  for (const [z, radius, spin] of [[-1.6, 1.3, 14], [-3.6, 0.9, -20], [-10, 1.5, 12]]) spokedCog(room, [0.5, HALL + 3.2, z], radius, spin, 'copper', [0, 90, 0]);
  crates(room, HALL, [[9.6, -12.8, 1.4], [1.4, 1.2, 1.5], [1.4, 1.2, 1, 1.5]]);
  room.lamp([5.6, HALL + 4.2, -5.6], '#ffd08a', 1.4, 16);
}

/** The storey above those that change: archive, observatory, and the shop of the clockmaker before the last climb. */
function buildStars(room) {
  const y = STARS;
  floor(room, y, WHOLE, [ARRIVAL], 'planks', { note: 'storey below the clock: floor' });
  holeRailing(room, y, ARRIVAL, ['right', 'front']);
  innerWall(room, 'z', -4, [-INSIDE, INSIDE], [y, CLOCK - 0.5], [-9], 'dark wood', { note: 'storey below the clock: walls between the rooms' });
  innerWall(room, 'x', 2, [-3.75, INSIDE], [y, CLOCK - 0.5], [3], 'dark wood');

  // Archive, with mice between the old papers.
  room.add('checkpoints', { at: [-12.2, y, -10.6], radius: 2 });
  bookshelf(room, [-9, y, 13.68], 9.4, 4.4, 'z-', { note: 'archive: shelves' });
  bookshelf(room, [-4.56, y, 4.4], 14, 4.4, 'x-');
  bookshelf(room, [-9, y, -13.68], 9.4, 4.4, 'z+');
  for (const z of [6.2, 9.8]) {
    bookshelf(room, [-9.6, y, z - 0.31], 5, 3, 'z-');
    bookshelf(room, [-9.6, y, z + 0.31], 5, 3, 'z+');
  }
  for (const [x, z, size] of [[-6.4, -2, 0.8], [-6.3, -0.9, 0.6], [-10.4, 4.3, 0.7]]) room.box([x, y, z], [size, size, size], 'books');
  room.lamp([-8, y + 4.2, 3], '#ffc070', 1.2, 16);
  room.lamp([-8, y + 4.2, -8], '#ffc070', 1.1, 13);
  room.add('enemies', { note: 'archive: beside the door', kind: 'tallClock', at: [-5, y + 1, -5.2], turn: -90 });
  room.add('enemies', { kind: 'mouse', at: [-9, y + 1, 1], turn: 180 });
  room.add('enemies', { kind: 'mouse', at: [-9, y + 1, -11.8], turn: 0 });

  // Observatory.
  lining(room, 'back', y, [-3.7, INSIDE], 'teal wallpaper');
  lining(room, 'right', y, [-INSIDE, 1.7], 'teal wallpaper');
  room.pipe([5, y + 2.9, -13.95], 0.1, 'z', 2.2, 'dome glass', SHOW_ONLY);
  room.pipe([5, y + 2.9, -13.92], 0.08, 'z', 2, 'clock cream', SHOW_ONLY);
  room.add('rings', { at: [5, y + 2.9, -13.8], radius: 2.1, thickness: 0.2, material: 'gold' });
  for (const roll of [0, 60, 120]) room.box([5, y + 0.9, -13.84], [0.1, 4, 0.1], 'gold', { ...SHOW_ONLY, turn: [0, 0, roll] });
  room.post([5, y, -9.4], 1.4, 0.3, 'dark bronze', { note: 'observatory: telescope' });
  room.post([5, y + 0.3, -9.4], 0.24, 1.5, 'brass');
  room.post([5, y + 0.4, -9.9], 0.42, 3.4, 'copper', { ...SHOW_ONLY, turn: [-62, 0, 0] });
  room.post([5, y + 1.05, -8.3], 0.24, 1, 'gold', { ...SHOW_ONLY, turn: [-62, 0, 0] });
  rug(room, [9.6, y, -4], [5, 5], 'blue canvas');
  room.post([9.6, y, -4], 0.9, 0.5, 'dark wood', { note: 'observatory: globe of the stars' });
  room.ball([9.6, y + 1.9, -4], [2.2, 2.2, 2.2], 'midnight plates');
  for (const turn of [[90, 0, 0], [0, 0, 0], [64, 0, 0]]) room.add('rings', { at: [9.6, y + 1.9, -4], radius: 1.35, thickness: 0.07, material: 'gold', turn });
  table(room, [0.2, y, -1], [3.4, 1.6], 'dark wood');
  room.box([0, y + 0.95, -1], [2, 0.03, 1.1], 'canvas', SHOW_ONLY);
  chair(room, [0.2, y, -2.6], 0, 'blue canvas');
  windows(room, 'right', y, [-9.6]);
  chandelier(room, [4.6, y + 4.1, -5], CLOCK - 0.5, { brightness: 1.5, range: 18 });

  // The shop, and the stairs behind it.
  lining(room, 'front', y, [-3.7, INSIDE], 'wine wallpaper');
  windows(room, 'front', y, [0, 5]);
  room.add('safeZones', { note: 'shop of the clockmaker', at: [3.2, y, 8.1], size: [13.8, 5.4, 11.6] });
  room.add('shops', { at: [-0.8, y, 12], turn: 0 });
  room.add('workbenches', { at: [4, y, 12.2], turn: 0 });
  rug(room, [2.4, y, 7.6], [6, 4.4]);
  [[-1.9, 0.8], [6.6, 0.7]].forEach(([x, radius]) => clockFace(room, [x, y + 3.6, 2.25], 0, radius));
  room.add('checkpoints', { at: [3, y, 5.4], radius: 2.6 });
  stairs(room, [12.6, y, 13], 'z-', { rail: -1, note: 'stairs from the shop to the clock' });
  chandelier(room, [2.6, y + 4.1, 7.6], CLOCK - 0.5, { brightness: 1.4, range: 16 });
}

/** Behind the big clock. You ride its hand up to a ledge. */
function buildClockRoom(room) {
  const y = CLOCK;
  const hole = [11.3, 13.9, 4, 9.5];
  floor(room, y, WHOLE, [hole], 'grate', { note: 'clock room: floor' });
  woodenCeiling(room, y, hole);
  holeRailing(room, y, hole, ['left', 'front']);
  room.add('checkpoints', { at: [12, y, 0.6], radius: 2.4 });

  clockFace(room, [0, HUB, INSIDE], 180, 5.1);
  room.add('clockHands', { note: 'clock room: the hand that you ride', at: [0, HUB, 12.5], turn: 180, ...HAND, length: REACH, thickness: 0.4 });
  room.pipe([0, HUB, 13.6], 0.8, 'z', 0.4, 'brass', SHOW_ONLY);

  stairs(room, [-12.6, y, -1.6], 'z+', { rail: 1, note: 'clock room: stairs to the hand' });
  floor(room, HUB, [-INSIDE, -5.75, 7.4, INSIDE], [], 'grate', { note: 'clock room: where you get on' });
  room.box([-8.6, HUB - 0.8, 7.5], [10.6, 0.3, 0.3], 'gold', SHOW_ONLY);
  railing(room, HUB, [-11.2, 7.5], [-5.8, 7.5]);
  railing(room, HUB, [-5.85, 7.5], [-5.85, 11]);
  room.add('checkpoints', { at: [-8.6, HUB, 11.6], radius: 2.2 });
  floor(room, LEDGE, [5.05, INSIDE, 10.6, INSIDE], [], 'grate', { note: 'clock room: where you get off' });
  room.box([9.5, LEDGE - 0.8, 10.7], [8.8, 0.3, 0.3], 'gold', SHOW_ONLY);
  railing(room, LEDGE, [6.6, 10.7], [11.2, 10.7]);
  room.add('checkpoints', { at: [9, LEDGE, 12.4], radius: 1.8 });
  stairs(room, [12.6, LEDGE, 10.7], 'z-', { rise: BELL - LEDGE, rail: -1, holeFrom: 1, note: 'stairs from the clock to the bell' });

  // The works of the clock: a drum with weights, and cogs up to the ceiling.
  room.pipe([0, y + 3, -4], 7, 'x', 1.7, 'copper', { note: 'clock room: works of the clock' });
  for (const x of [-3.4, 3.4]) {
    room.box([x, y, -4], [0.6, 7, 1.4], 'dark bronze');
    spokedCog(room, [x + Math.sign(x) * 0.6, y + 3, -4], 2.8, 10 * Math.sign(x), 'brass', [0, 90, 0]);
    spokedCog(room, [x + Math.sign(x) * 0.6, y + 6.6, -2.4], 1.6, -18 * Math.sign(x), 'copper', [0, 90, 0]);
  }
  for (let x = -2.4; x <= 2.4; x += 0.8) room.add('rings', { at: [x, y + 3, -4], radius: 1.74, thickness: 0.12, material: 'gold', turn: [0, 90, 0] });
  room.box([0, y + 7, -4], [8, 0.5, 1.4], 'gold');
  for (const [x, up, radius, spin, material] of [[-6.6, 6.6, 4, 8, 'brass'], [0.4, 8, 2.8, -11.4, 'copper'], [7, 6.2, 4.2, 7.6, 'gold']]) spokedCog(room, [x, y + up, -13.6], radius, spin, material);
  spokedCog(room, [13.6, y + 7, -7], 3.6, 9, 'copper', [0, 90, 0]);
  spokedCog(room, [-13.6, y + 7.6, -7], 3, -11, 'brass', [0, 90, 0]);
  for (const x of [-9.5, 9.5]) coil(room, [x, y, -11], 1.2, 5);
  crates(room, y, [[-6.6, 4.4, 1.6], [6.4, 7, 1.5, 0, 'copper']]);
  room.lamp([0, y + 8.6, 4], '#ffe0a0', 2.2, 26);
  room.lamp([0, y + 4.6, -10], '#ffb866', 1.5, 20);
  room.add('enemies', { note: 'clock room: beside the stairs', kind: 'tallClock', at: [-13.1, y + 1, -5], turn: 90 });
}

/** The top: the last fight under the great bell. Its button opens the way to the exit. */
function buildBellRoom(room) {
  const y = BELL;
  const hole = [11.3, 13.9, 5.7, 11.2];
  floor(room, y, WHOLE, [hole], 'stone', { note: 'bell room: floor' });
  holeRailing(room, y, hole, ['left', 'front']);
  room.cog([0, y - 0.36, 0], 6.4, 28, 0, 'copper', [90, 0, 0]);
  room.add('checkpoints', { at: [12, y, 3], radius: 2.2 });

  // Glass on three sides, so that you see how high you are and cannot fall.
  room.box([0, y, 14.5], [2 * OUTSIDE, ROOF - y, 1], 'tower bronze', { note: 'bell room: walls' });
  const sides = [['z', -14.5], ['x', -14.5], ['x', 14.5]];
  for (const [axis, at] of sides) {
    const put = (along, up, size, material, more) => room.box(axis === 'z' ? [along, y + up, at] : [at, y + up, along], axis === 'z' ? size : [size[2], size[1], size[0]], material, more);
    put(0, 0, [26.4, 1.2, 1], 'tower bronze');
    put(0, 1.2, [26.4, 0.2, 1.3], 'gold');
    put(0, 1.4, [26.4, 8.2, 0.14], 'dome glass');
    put(0, 9.6, [26.4, ROOF - y - 9.6, 1], 'tower bronze');
    put(0, 5.4, [26.4, 0.2, 0.3], 'gold', SHOW_ONLY);
    for (const along of [-8.8, -4.4, 0, 4.4, 8.8]) put(along, 1.4, [along % 8.8 === 0 ? 0.7 : 0.24, 8.2, 0.7], along % 8.8 === 0 ? 'dark bronze' : 'gold');
  }
  for (const x of BOTH_SIDES) for (const z of BOTH_SIDES) room.box([x * 14.1, y, z * 14.1], [1.8, ROOF - y, 1.8], 'tower bronze');

  // The exit, in a small room of its own.
  room.exitWall([-13.2, 13.2], [y, y + 6], 'tower bronze', { note: 'bell room: the exit' });
  room.box([0, y + 6, 13.35], [26.4, 0.4, 1.3], 'gold');
  const porch = 8.2;
  room.wallWithDoorway(porch, [-3.6, 3.6], [y, y + 9], { width: 3.6, height: 4, floor: y }, 'tower bronze', { note: 'bell room: door that the bell opens', thickness: 0.9 });
  for (const side of BOTH_SIDES) room.box([side * 3.25, y, 10.7], [0.7, 9, 4.1], 'tower bronze');
  room.box([0, y + 5, 10.7], [5.8, 0.5, 4.1], 'tower bronze');
  room.taper([0, y + 9, 10.4], [8, 1.6, 6], [3, 1], 'copper');
  spokedCog(room, [0, y + 6.6, porch - 0.6], 1.6, 14, 'gold');
  room.add('doors', { note: 'bell room: opens when the bell rings', at: [0, y, porch], size: [3.6, 4, 0.4], material: 'gold', switches: [BELL_RINGS] });

  // The bell, and the post under it with the button that rings it.
  room.box([0, y, -1], [1.8, 2.8, 1.8], 'dark bronze', { note: 'bell room: post under the bell' });
  room.box([0, y + 2.8, -1], [2.2, 0.3, 2.2], 'gold');
  room.add('switches', { note: 'bell room: rings the bell', name: BELL_RINGS, kind: 'button', at: [0, y + 1.5, -1.9], turn: 180 });
  const bell = y + 5.2;
  [[3, 0.5, 'gold'], [2.75, 1, 'brass'], [2.4, 1.1, 'brass'], [2, 0.9, 'brass'], [1.4, 0.5, 'gold']].reduce((up, [radius, high, material], i) => {
    room.post([0, up, -1], radius, high, material, i === 0 ? { note: 'bell room: the bell' } : {});
    return up + high;
  }, bell);
  room.box([0, bell + 4, -1], [0.7, 1.4, 0.7], 'dark bronze');
  room.box([0, ROOF - 1.4, -1], [2 * INSIDE, 0.8, 0.9], 'dark bronze');
  room.ball([0, bell - 0.1, -1], [1.1, 1.1, 1.1], 'dark bronze', SHOW_ONLY);
  room.box([0, ROOF - 0.6, 0], [2 * OUTSIDE + 2, 0.8, 2 * OUTSIDE + 2], 'dark bronze', { note: 'bell room: roof' });

  crates(room, y, [[-10, -9.6, 1.7]]);
  room.box([-8, y, 9], [2, 1.4, 2], 'copper');
  room.lamp([8.6, y + 7, -5], '#ffd08a', 1.8, 26);
  room.lamp([-8.6, y + 7, 3], '#ffd08a', 1.8, 26);
  room.lamp([0, y + 4.2, 10.6], '#ffd08a', 1, 10);
  room.add('enemies', { note: 'bell room', kind: 'samurai', at: [-3, y + 1, 2.6], turn: 180 });
  room.add('enemies', { note: 'bell room: beside the way to the exit', kind: 'tallClock', at: [2.9, y + 1, 6.9], turn: 180 });
  room.add('enemies', { kind: 'mouse', at: [-10.6, y + 1, 5.6], turn: 90 });
  room.add('enemies', { kind: 'mouse', at: [-9, y + 1, -6], turn: 60 });
}
