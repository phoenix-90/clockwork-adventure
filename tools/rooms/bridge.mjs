import { cable, deck, gasLamp, gatehouse, rail, tower, track, trainCar } from './bridgeParts.mjs';
import { RoomBuilder } from './RoomBuilder.mjs';
import { cloud, scatter } from './scenery.mjs';

const BOTH_SIDES = [-1, 1];
const SHOW_ONLY = { solid: false };
/** Falling below the first height into the smoke over the city, whose top is at the second. */
const LOST_BELOW = -14;
const SMOKE_TOP = -19;

/** Half of the width of the bridge on the way to the arena, and in it. */
const NARROW = 7;
const WIDE = 15;
/** Where the parts of the bridge meet, from the start to the end. */
const START = 101;
const STATION_END = 78;
const ENTRANCE = 12;
const EXIT_GATE = -72;
const END = -97;

/** Level 4: an iron bridge high above a city in the smoke, with the Furnace Colossus on it. */
export function buildBridge() {
  const room = new RoomBuilder({
    name: 'The Iron Span',
    spawn: { at: [0, 0, 96.5], facing: 0 },
    killHeight: LOST_BELOW,
    sky: { color: '#b8704e', top: '#332b4a', light: '#ffd2ac', ground: '#6a4a4a', brightness: 2 },
    sun: { from: [-30, 22, 14], color: '#ff9c5c', brightness: 4 },
    arena: { note: 'the fight begins here', at: [0, -1, -30.9], size: [2 * WIDE + 4, 40, 79], start: [0, 0, 6] },
    exit: { at: [0, 0, -94], size: [4, 4, 0.6] },
  });
  buildCity(room);
  buildStation(room);
  buildApproach(room);
  buildArena(room);
  buildEnd(room);
  return room;
}

/** Everything here is far away or below, so it has no collision. */
function buildCity(room) {
  for (let i = 0; i < 48; i++) {
    const wide = 36 + scatter(i, 1) * 30;
    const high = 9 + scatter(i, 2) * 6;
    const at = [(i % 6) * 40 - 100 + scatter(i, 3) * 18, SMOKE_TOP - high / 2 - scatter(i, 4) * 3, 130 - Math.floor(i / 6) * 38 + scatter(i, 5) * 16];
    room.ball(at, [wide, high, wide * (0.6 + scatter(i, 6) * 0.4)], 'cloud', { ...(i === 0 ? { note: 'smoke over the city' } : {}), ...SHOW_ONLY });
  }
  const materials = ['dark bronze', 'brick', 'bronze plates', 'iron'];
  for (let i = 0; i < 44; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const [x, z] = [side * (36 + scatter(i, 11) * 62), 118 - Math.floor(i / 2) * 11.5 + scatter(i, 12) * 6];
    const [width, depth] = [7 + scatter(i, 13) * 8, 7 + scatter(i, 14) * 8];
    const top = -15 + scatter(i, 15) * 20;
    room.box([x, -34, z], [width, top + 34, depth], materials[i % 4], { ...(i === 0 ? { note: 'houses of the city' } : {}), ...SHOW_ONLY });
    if (i % 3 === 0) room.taper([x, top, z], [width + 1, 4 + scatter(i, 16) * 5, depth + 1], [0.6, 0.6], 'dark bronze', SHOW_ONLY);
    else room.box([x, top, z], [width + 0.8, 0.6, depth + 0.8], 'brass', SHOW_ONLY);
    // Rows of lit windows on the side towards the bridge, and some on the front.
    for (let row = 0; row < 4; row++) {
      if (scatter(i, 20 + row) < 0.25) continue;
      const y = top - 2.6 - row * 3;
      room.box([x - side * (width / 2 + 0.05), y, z + (scatter(i, 30 + row) - 0.5) * 2], [0.1, 1.3, depth * 0.62], 'amber window', SHOW_ONLY);
      if (row % 2 === 0) room.box([x, y, z + depth / 2 + 0.05], [width * 0.6, 1.3, 0.1], 'amber window', SHOW_ONLY);
    }
    if (i % 5 === 0) {
      const [chimneyX, high] = [x + side * width * 0.2, 9 + scatter(i, 17) * 8];
      room.post([chimneyX, top, z], 1.1, high, 'brick', SHOW_ONLY);
      room.post([chimneyX, top + high, z], 1.35, 0.7, 'dark bronze', SHOW_ONLY);
      room.add('smoke', { at: [chimneyX, top + high + 1.2, z], push: [6, 9, 2], size: 3.4 });
    }
  }
  [[-52, 30, 40], [60, 34, -10], [-64, 26, -80], [40, 38, -120], [30, 32, 90]].forEach(([x, y, z], i) => {
    cloud(room, [x, y, z], 1.3, i === 0 ? { note: 'clouds in the evening' } : {});
  });
}

/** A roof on posts beside the track. `side` is where the people wait. */
function stationRoof(room, side, [front, back], more = {}) {
  const [z, length] = [(front + back) / 2, back - front];
  const x = side * 4.9;
  for (const at of [front + 1, z, back - 1]) {
    room.post([side * 3.1, 0, at], 0.16, 4.6, 'brass');
    room.post([side * 7.4, 0, at], 0.16, 4.6, 'brass');
  }
  room.box([x, 4.6, z], [5.8, 0.3, length + 1], 'dark bronze', more);
  room.taper([x, 4.9, z], [6.2, 1.2, length + 1.4], [2, length - 2], 'copper');
  room.box([x, 4.35, z], [0.3, 0.25, length - 2], 'porthole light', SHOW_ONLY);
}

function buildStation(room) {
  const half = 8.5;
  deck(room, [-half, half], [STATION_END, START], { note: 'station, the start' });
  track(room, [STATION_END, START - 1.5], { note: 'tracks' });
  room.add('safeZones', { note: 'the whole station', at: [0, -0.4, (STATION_END + START) / 2 + 1], size: [2 * half + 0.6, 8, START - STATION_END - 1] });
  room.add('shops', { at: [-5.2, 0, 90], turn: -90 });
  room.add('workbenches', { at: [-5.2, 0, 86.4], turn: -90 });
  stationRoof(room, -1, [83, 94], { note: 'station: roofs' });
  stationRoof(room, 1, [83, 94]);
  room.box([0, 0, START - 0.4], [2 * half, 6.5, 0.8], 'bronze plates', { note: 'station: wall at the back' });
  room.box([0, 6.5, START - 0.4], [2 * half + 0.6, 0.5, 1.4], 'brass');
  for (const side of BOTH_SIDES) {
    rail(room, side * (half - 0.15), [STATION_END, START - 0.8], side < 0 ? { note: 'station: railings' } : {});
    room.box([side * 4.5, 2, START - 0.84], [2.6, 2.6, 0.08], 'amber window', SHOW_ONLY);
    // The bridge gets narrower here.
    room.box([side * 7.75, 0, STATION_END + 0.25], [1.5, 2.6, 0.5], 'bronze plates');
    gasLamp(room, [side * 7.4, 0, 80.4], side > 0);
  }
  room.cog([0, 4.1, START - 0.95], 1.7, 12, 12, 'brass');
  // The clock of the station: it is always five to midnight.
  room.pipe([5.2, 3, 88.6], 0.3, 'z', 0.6, 'plaster', SHOW_ONLY);
  room.pipe([5.2, 3, 88.6], 0.2, 'z', 0.72, 'brass', SHOW_ONLY);
  room.box([6.6, 0, 91], [1.2, 0.5, 3], 'planks', { note: 'station: benches and luggage' });
  room.box([6.6, 0, 86.4], [1.4, 1.2, 1.4], 'planks');
  room.box([6.7, 0, 84.8], [1, 0.8, 1], 'copper');
  room.lamp([-4.9, 4, 88.4], '#ffd08a', 1.2, 16);
}

function buildApproach(room) {
  const [front, back] = [ENTRANCE + 0.9, STATION_END];
  // Half of the deck is broken away in two places. The way around them is wide enough for everybody.
  deck(room, [-NARROW, NARROW], [55, back], { note: 'way to the arena' });
  deck(room, [-0.5, NARROW], [47, 55]);
  deck(room, [-NARROW, NARROW], [35, 47]);
  deck(room, [-NARROW, 0.5], [27.5, 35]);
  deck(room, [-NARROW, NARROW], [front, 27.5]);
  track(room, [55, back]);
  track(room, [35, 47]);
  track(room, [front, 27.5]);
  // Bent plates at the broken edges.
  [[-2.6, 54.6, 9], [-5.2, 47.3, -12], [2.8, 34.6, 10], [5.2, 27.8, -8]].forEach(([x, z, turn], i) => {
    room.box([x, -0.62, z], [2.4, 0.12, 2.2], 'copper', { ...(i === 0 ? { note: 'bent plates at the holes' } : {}), ...SHOW_ONLY, turn: [turn, turn * 2, 4] });
  });

  for (const side of BOTH_SIDES) {
    const x = side * (NARROW - 0.12);
    const pieces = side < 0 ? [[55.2, 66], [69, back], [35, 46.8], [18, 32]] : [[60, back], [45, 57], [35.2, 40], [front, 27.2]];
    pieces.forEach((piece, i) => rail(room, x, piece, i === 0 && side < 0 ? { note: 'railings with gaps' } : {}));
    gasLamp(room, [side * 6.3, 0, 66.8], side < 0);
    gasLamp(room, [side * 6.3, 0, 40.8], side > 0);
    gasLamp(room, [side * 6.3, 0, 16.6], true);
    cable(room, side * (NARROW + 0.4), [19, 45], [6, STATION_END], 3.4, side < 0 ? { note: 'ropes that carry the bridge' } : {});
    cable(room, side * (NARROW + 0.4), [19, 45], [15, ENTRANCE], 5);
  }
  tower(room, 45, { legs: 9, width: 2.8, height: 20 }, { note: 'tower on the way' });

  trainCar(room, [3.4, 0, 65], { turn: 14, body: 'rose copper' }, { note: 'wrecked train: cars and engine' });
  trainCar(room, [-3.2, 0, 41], { turn: -24, roll: 82, body: 'copper' });
  trainCar(room, [3.6, 0, 21.5], { turn: 8, body: 'brass', engine: true });
  room.add('smoke', { at: [4.2, 4.9, 18.2], push: [2.6, 5, 0.8], size: 1.3 });
  room.box([-5.4, 0, 60], [1.8, 1.8, 1.8], 'planks', { note: 'goods from the train' });
  room.box([-4.1, 0, 58.6], [1.2, 1.2, 1.2], 'copper', { turn: [0, 25, 0] });
  room.box([-5.6, 0, 24.4], [1.6, 1.6, 1.6], 'planks', { turn: [0, 12, 0] });

  room.add('checkpoints', { at: [0, 0, 74], radius: 5 });
  room.add('checkpoints', { at: [2.5, 0, 51], radius: 3.5 });
  room.add('checkpoints', { at: [-3.4, 0, 31], radius: 3.5 });
  room.add('checkpoints', { at: [0, 0, 16], radius: 3.2 });
  room.add('enemies', { note: 'way to the arena', kind: 'drone', at: [-4, 5, 57] });
  room.add('enemies', { kind: 'drone', at: [5, 6, 36] });
  room.add('enemies', { kind: 'drone', at: [-3, 6, 22] });
  room.add('enemies', { kind: 'spider', at: [2, 1, 45] });
  room.add('enemies', { kind: 'spider', at: [-1.5, 1, 25] });
}

function buildArena(room) {
  const [front, back] = [EXIT_GATE + 0.9, ENTRANCE - 0.9];
  gatehouse(room, ENTRANCE, [-WIDE, WIDE], 'entrance', 'into the arena');
  deck(room, [-WIDE, WIDE], [front, back], { note: 'arena' });
  track(room, [front, back]);
  for (const side of BOTH_SIDES) {
    const x = side * (WIDE - 0.12);
    // The Colossus has already broken some of the railings.
    const pieces = side < 0 ? [[-8, back - 0.6], [-32, -13], [-52, -38], [front + 0.6, -58]] : [[-3, back - 0.6], [-24, -8], [-46, -30], [front + 0.6, -52]];
    pieces.forEach((piece, i) => rail(room, x, piece, i === 0 && side < 0 ? { note: 'arena: broken railings' } : {}));
    gasLamp(room, [side * 13.8, 0, 7.6], side > 0);
    gasLamp(room, [side * 13.8, 0, -34], true);
    gasLamp(room, [side * 13.8, 0, -67.6], side < 0);
    const [first, second] = [-18, -50];
    cable(room, side * (WIDE + 0.5), [15, ENTRANCE], [21, first], 4.5, side < 0 ? { note: 'arena: ropes' } : {});
    cable(room, side * (WIDE + 0.5), [21, first], [21, second], 8);
    cable(room, side * (WIDE + 0.5), [21, second], [15, EXIT_GATE], 4.5);
    for (const z of [first, second]) {
      // The ropes lie on arms of the towers.
      room.box([side * (WIDE - 1.8), 19.4, z], [5.4, 1.3, 1.8], 'dark bronze');
      room.post([side * (WIDE + 0.5), 20.5, z], 0.7, 0.9, 'brass');
    }
  }
  tower(room, -18, { legs: 9, width: 3.2, height: 22 }, { note: 'arena: towers. Whoever runs into them is stunned' });
  tower(room, -50, { legs: 9, width: 3.2, height: 22 });

  trainCar(room, [9.4, 0, -34], { turn: 12, body: 'copper' }, { note: 'arena: wrecks to hide behind' });
  trainCar(room, [-9.6, 0, -33], { turn: -20, roll: 86, body: 'rose copper' });
  trainCar(room, [-9.4, 0, -4], { turn: 70, body: 'brass', engine: true });
  trainCar(room, [9.8, 0, -64.4], { turn: 80, body: 'rose copper' });
  room.add('smoke', { at: [-12.6, 4.9, -5.2], push: [2.6, 5, 0.8], size: 1.3 });
  room.lamp([0, 16, -18], '#ffb45e', 1.6, 30);
  room.lamp([0, 16, -50], '#ffb45e', 1.6, 30);
  room.add('checkpoints', { at: [0, 0, 6], radius: 4 });
  room.add('enemies', { note: 'the boss', kind: 'colossus', at: [0, 1, -44], turn: 0 });
}

/** Behind the boss: a last station where you can spend what you won. */
function buildEnd(room) {
  const half = 8.5;
  gatehouse(room, EXIT_GATE, [-WIDE, WIDE], 'exit', 'out of the arena');
  deck(room, [-half, half], [END, EXIT_GATE - 0.9], { note: 'last station' });
  track(room, [END + 1, EXIT_GATE - 0.9]);
  room.add('safeZones', { note: 'the last station', at: [0, -0.4, -86], size: [2 * half + 0.6, 8, 23] });
  room.add('shops', { at: [-5.2, 0, -82], turn: -90 });
  room.add('workbenches', { at: [-5.2, 0, -85.6], turn: -90 });
  room.add('checkpoints', { at: [0, 0, -80], radius: 5 });
  stationRoof(room, -1, [-89, -78], { note: 'last station: roofs' });
  stationRoof(room, 1, [-89, -78]);
  for (const side of BOTH_SIDES) rail(room, side * (half - 0.15), [END + 1.2, EXIT_GATE - 1.6]);
  room.wallWithDoorway(-93.6, [-half, half], [0, 8], { width: 4, height: 4 }, 'bronze plates', { note: 'last station: the exit', thickness: 1.2 });
  room.box([0, 0, END + 1.6], [6, 8, 0.6], 'bronze plates');
  room.box([0, 8, -94.4], [2 * half + 0.6, 0.5, 4], 'brass');
  for (const side of BOTH_SIDES) {
    room.box([side * 5.3, 2, -92.96], [2.4, 2.8, 0.08], 'amber window', SHOW_ONLY);
    gasLamp(room, [side * 7.2, 0, -91.6], side > 0);
  }
  room.cog([0, 6.8, -92.8], 1.05, 12, 14, 'brass');
  room.lamp([-4.9, 4, -83.6], '#ffd08a', 1.2, 16);
}
