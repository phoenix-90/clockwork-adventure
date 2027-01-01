import { buildCastingHall, buildCogHall, buildStoreRoom } from './factoryHalls.mjs';
import { buildCanteen, buildChimneyHall, buildCraneYard, buildPipeMaze, buildRollingMill } from './factoryWorks.mjs';
import { piece } from './pieces.mjs';
import { RoomBuilder } from './RoomBuilder.mjs';

/** The walls stand 14 m to the left and right of the middle. */
const HALF = 14;
const LAVA = -7;
const CEILING = 14;

/**
 * Level 1: a foundry. Between the loading dock and the way out are seven of its eleven halls. Each hall reaches from its
 * front wall, which belongs to the piece before it, to the wall with the door to the next one.
 */
export function buildFactory() {
  const room = new RoomBuilder({
    name: 'The Foundry',
    spawn: { at: [0, 0, 73], facing: 0 },
    killHeight: -6.4,
    sky: { color: '#6b4a34', light: '#ffeedd', ground: '#6a4c40', brightness: 3 },
    sun: { from: [16, 34, 12], color: '#ffcf94', brightness: 6 },
    shuffle: {
      from: [0, 0, 61],
      pick: { hall: 7 },
      pieces: { hall: ['press-hall', 'belt-hall', 'boiler-hall', 'casting-hall', 'cog-hall', 'store-room', 'rolling-mill', 'crane-yard', 'chimney-hall', 'pipe-maze', 'canteen'] },
      end: 'way-out',
      usual: ['press-hall', 'belt-hall', 'boiler-hall', 'store-room', 'rolling-mill', 'chimney-hall', 'crane-yard'],
    },
  });
  buildLoadingDock(room);
  room.pieces = {
    'press-hall': piece({ from: [0, 0, 61], to: [0, 0, 12] }, molten(61, 12), buildPressHall),
    'belt-hall': piece({ from: [0, 0, 12], to: [0, 0, -53] }, molten(12, -53), buildBeltHall, buildDuct),
    'boiler-hall': piece({ from: [0, 0, -53], to: [0, 0, -89] }, buildBoilerHall),
    'casting-hall': buildCastingHall(),
    'cog-hall': buildCogHall(),
    'store-room': buildStoreRoom(),
    'rolling-mill': buildRollingMill(),
    'crane-yard': buildCraneYard(),
    'chimney-hall': buildChimneyHall(),
    'pipe-maze': buildPipeMaze(),
    canteen: buildCanteen(),
    // The exit is low, so that its name plate is in view through the door in front of it.
    'way-out': piece({ from: [0, 0, -89], exit: { at: [0, 0, -93], size: [3.6, 2.9, 0.6] } }, buildWayOut),
  };
  return room;
}

/** Glowing metal under a hall. */
export const molten = (back, front) => (room) => room.box([0, -8, (back + front) / 2], [30, 1, back - front], 'molten', { note: 'molten metal under everything' });

/** Side walls and a ceiling with skylights and girders, from `back` to `front`. */
export function hall(room, note, back, front, girders) {
  const length = back - front;
  const z = (back + front) / 2;
  for (const side of [-1, 1]) {
    room.box([side * (HALF + 0.5), -8, z], [1, CEILING + 8, length], 'brick', side < 0 ? { note } : {});
    room.box([side * 11, CEILING, z], [6, 1, length], 'planks');
  }
  room.box([0, CEILING, back - 1], [16, 1, 2], 'planks');
  room.box([0, CEILING, front + 1], [16, 1, 2], 'planks');
  room.box([0, CEILING + 0.3, z], [18, 0.3, length - 1], 'skylight');
  for (const at of girders) room.box([0, CEILING - 0.9, at], [28, 1, 0.8], 'iron');
  room.pipe([-13.4, 7.6, z], length, 'z', 0.4, 'copper');
  room.pipe([-13.5, 6.5, z], length, 'z', 0.25, 'brass');
  room.pipe([13.4, 9.5, z], length, 'z', 0.4, 'copper');
}

export function crate(room, x, z, size, height = size, material = 'planks', more) {
  room.box([x, 0, z], [size, height, size], material, more);
}

function buildLoadingDock(room) {
  room.add('safeZones', { note: 'loading dock, the start', at: [0, -0.5, 69.2], size: [17, 8, 14.6] });
  room.add('shops', { at: [-7.3, 0, 66.5], turn: -90 });
  room.add('workbenches', { at: [-7.35, 0, 69.4], turn: -90 });
  room.box([0, -6, 69], [18, 6, 15], 'planks', { note: 'loading dock: floor, walls, roof' });
  room.box([-8.5, 0, 69], [1, 8, 15], 'brick');
  room.box([8.5, 0, 69], [1, 8, 15], 'brick');
  room.box([0, -6, 77], [18, 14, 1], 'brick');
  room.box([0, 8, 69], [18, 1, 17], 'planks');
  crate(room, -6.4, 74.5, 2.4, 2.4, 'planks', { note: 'crates' });
  crate(room, -6.8, 71.8, 1.6);
  crate(room, 6.6, 74.8, 2);
  crate(room, 6.9, 66.5, 1.8, 1.8, 'copper');
  room.cog([0, 5.4, 76.3], 1.8, 12, 14, 'brass');
  room.cog([2.75, 4.5, 76.3], 1.05, 7, -24, 'copper');
  room.lamp([0, 6.6, 69], '#9dffd0', 1, 18);
  buildDockWall(room);
}

function buildDockWall(room) {
  room.wallWithDoorway(61.5, [-15, 15], [-8, CEILING], { width: 6, height: 5 }, 'brick', {
    note: 'wall between loading dock and the first hall',
    step: 'iron',
  });
}

function buildPressHall(room) {
  hall(room, 'press hall: walls and ceiling', 61, 13, [54, 40.5, 28.5, 18]);
  room.box([0, -6, 55], [28, 6, 12], 'grate', { note: 'press hall: floors before and behind the lava' });
  room.box([0, -6, 18], [28, 6, 10], 'grate');
  crate(room, -9, 57, 2.4);
  crate(room, -11.5, 55.5, 1.8, 1.8, 'copper');
  crate(room, 10, 56, 2.2, 1.4, 'brass');
  room.post([11.5, 0, 52], 1.6, 5, 'copper', { note: 'boilers next to the lava' });
  room.post([11.5, 5, 52], 0.5, 9.4, 'iron');
  room.post([-11.5, 0, 16.5], 1.9, 6, 'copper');
  room.post([-11.5, 6, 16.5], 0.5, 8.4, 'iron');

  room.box([0, -0.6, 36], [5, 0.6, 26], 'iron', { note: 'bridge under the steam hammers' });
  const hammers = [44.5, 38.5, 32.5, 26.5];
  hammers.forEach((z, i) => {
    room.add('hammers', {
      ...(i === 0 ? { note: 'steam hammers' } : {}),
      at: [0, 0, z],
      size: [4.6, 2.6, 2.8],
      material: 'iron',
      rise: 5.4,
      every: 2.8,
      delay: i * 0.7,
      damage: 30,
    });
    for (const side of [-1, 1]) room.box([side * 3.4, LAVA, z], [0.8, 18, 1.2], 'brass', i + side === -1 ? { note: 'frames of the hammers' } : {});
    room.box([0, 11, z], [7.6, 1.2, 1.4], 'brass');
  });

  room.box([-10, -0.5, 36], [1.1, 0.5, 26], 'copper', { note: 'narrow way past the steam jets' });
  [43, 36, 29].forEach((z, i) => {
    room.add('jets', {
      ...(i === 0 ? { note: 'steam across the narrow way' } : {}),
      kind: 'steam',
      at: [-11, 0, z],
      size: [6, 2.2, 1.4],
      push: [7, 1.5, 0],
      damage: 12,
      on: 1.5,
      off: 1.9,
      delay: i * 1.1,
    });
    room.pipe([-13.6, 1.1, z], 0.8, 'x', 0.6, 'brass');
  });

  room.add('lava', { note: 'press hall', at: [0, LAVA, 36], size: [26, 24], blobs: 6 });
  room.lamp([0, -5.5, 36], '#ff6a1e', 3, 24);
  room.lamp([0, 10, 55], '#ffb45e', 2.4, 24);
  room.lamp([0, 10, 18], '#ffb45e', 2, 22);
  room.cog([-13.7, 9.8, 48], 2.4, 12, 16, 'brass', [0, 90, 0]);
  room.cog([13.7, 5, 38], 3, 14, -14, 'brass', [0, 90, 0]);
  room.cog([13.7, 6.6, 33.5], 1.6, 8, 24, 'copper', [0, 90, 0]);


  room.wallWithDoorway(12.5, [-15, 15], [-8, CEILING], { width: 4, height: 4 }, 'brick', {
    note: 'press hall: its last wall',
    step: 'iron',
  });
  room.add('switches', { note: 'press hall: opens the door to the next hall', name: 'press button', kind: 'button', at: [8, 6, 13], turn: 0 });
  room.add('doors', { note: 'press hall to the next one', at: [0, 0, 12.5], size: [4, 4, 0.5], material: 'iron', switches: ['press button'] });

  room.add('checkpoints', { at: [0, 0, 58], radius: 6 });
  room.add('checkpoints', { at: [0, 0, 19], radius: 6 });
  room.add('enemies', { note: 'press hall', kind: 'drone', at: [7, 5, 34] });
  room.add('enemies', { kind: 'spider', at: [13.6, 5, 18] });
}

function buildBeltHall(room) {
  hall(room, 'belt hall: walls and ceiling', 12, -46, [4, -8, -20, -33]);
  room.box([0, -6, 9], [28, 6, 6], 'grate', { note: 'belt hall: floors at both ends' });
  room.box([0, -6, -43], [28, 6, 6], 'grate');

  room.add('belts', { note: 'against you', at: [0, -0.6, -1], size: [4.4, 0.6, 14], speed: [0, 6], material: 'rubber' });
  room.box([0, -6, -11], [6, 6, 6], 'brass', { note: 'islands between the belts' });
  room.add('belts', { note: 'to the side, away from the next island', at: [0, -0.6, -17], size: [22, 0.6, 6], speed: [6, 0], material: 'rubber' });
  room.box([-8, -6, -22], [5, 6, 4], 'brass');
  room.add('belts', { note: 'with you, for a long jump', at: [-8, -0.6, -27], size: [4.4, 0.6, 6], speed: [0, -8], material: 'rubber' });
  for (const [x, z] of [[-2.6, 5.4], [2.6, 5.4], [-2.6, -7.4], [2.6, -7.4], [-10.6, -29.4], [-5.4, -29.4]]) {
    room.box([x, LAVA, z], [0.6, 7.5, 0.6], 'hazard', x === -2.6 && z > 0 ? { note: 'posts at the corners of the belts' } : {});
  }

  [2, -4.5].forEach((z, i) => {
    room.add('jets', {
      ...(i === 0 ? { note: 'steam across the first belt' } : {}),
      kind: 'steam',
      at: [0, 0, z],
      size: [7, 2.2, 1.3],
      push: [i === 0 ? 6 : -6, 1.5, 0],
      damage: 12,
      on: 1.3,
      off: 1.9,
      delay: i * 1.5,
    });
    room.box([i === 0 ? -4 : 4, LAVA, z], [1, 9.4, 1.2], 'copper');
  });
  room.add('hammers', { note: 'over the second belt', at: [-3.4, 0, -17], size: [2.8, 2.6, 5.4], material: 'iron', rise: 5.4, every: 3, damage: 30 });
  room.box([-3.4, 11, -17], [1.4, 1.2, 10], 'brass');
  for (const z of [-12.4, -21.6]) room.box([-3.4, LAVA, z], [0.8, 18, 0.8], 'brass');

  room.add('lava', { note: 'belt hall', at: [0, LAVA, -17], size: [26, 40], blobs: 8 });
  room.lamp([0, -5.5, -14], '#ff6a1e', 3, 26);
  room.lamp([-4, -5.5, -34], '#ff6a1e', 2, 22);
  room.lamp([0, 10, 6], '#6fd8ff', 1.4, 20);
  room.lamp([0, 10, -42], '#ffb45e', 2, 22);
  room.cog([-13.7, 4, -6], 2.8, 14, 14, 'copper', [0, 90, 0]);
  room.cog([13.7, 5, -30], 3.4, 16, 12, 'brass', [0, 90, 0]);


  room.add('checkpoints', { at: [0, 0, 9], radius: 4 });
  room.add('checkpoints', { at: [0, 0, -11], radius: 3 });
  room.add('checkpoints', { at: [-8, 0, -22], radius: 2.5 });
  room.add('checkpoints', { at: [0, 0, -43], radius: 6 });
  room.add('enemies', { note: 'belt hall', kind: 'drone', at: [9, 5, -10] });
  room.add('enemies', { kind: 'drone', at: [4, 6, -36] });
}

function buildDuct(room) {
  room.box([0, 1, -49.5], [30, 13, 7], 'copper', { note: 'air duct, 1 m high: everything above it, next to it and below it' });
  room.box([-7.9, 0, -49.5], [13.8, 1, 7], 'copper');
  room.box([7.9, 0, -49.5], [13.8, 1, 7], 'copper');
  room.box([0, -8, -49.5], [30, 8, 7], 'iron');
  room.box([0, 14, -49.5], [30, 1, 7], 'planks');
  room.add('jets', { note: 'steam in the middle of the duct', kind: 'steam', at: [0, 0, -49.5], size: [2, 1, 1.2], push: [0, 1, 3], damage: 10, on: 1, off: 2.6 });
  room.cog([-6, 6.5, -45.7], 3.2, 14, 14, 'brass');
  room.cog([-0.75, 8.3, -45.7], 2.2, 10, -20, 'copper');
}

function buildBoilerHall(room) {
  hall(room, 'boiler hall: walls and ceiling', -53, -88, [-60, -80]);
  room.box([0, -8, -70.5], [28, 8, 35], 'planks', { note: 'boiler hall: floor' });
  room.post([0, 0, -70], 4.5, 7, 'copper', { note: 'the great boiler, with the key on top' });
  room.post([0, 1.2, -70], 4.65, 0.3, 'brass');
  room.post([0, 5.6, -70], 4.65, 0.3, 'brass');
  room.post([-2.6, 7, -70], 0.6, 7.4, 'iron');
  room.box([9.5, 0, -60], [2.8, 1.4, 2.8], 'brass', { note: 'steps up to the boiler' });
  room.box([11.6, 0, -64.4], [2.8, 2.8, 2.8], 'brass');
  room.box([11.6, 0, -69.4], [2.8, 4.2, 2.8], 'brass');
  room.box([10, 0, -74.4], [2.8, 5.6, 2.8], 'brass');
  room.add('jets', { note: 'steam between the steps', kind: 'steam', at: [11.6, 0, -66.9], size: [2.6, 5.4, 1], push: [0, 5, 0], damage: 10, on: 1.2, off: 2.2 });
  room.add('keys', { note: 'on the great boiler', name: 'foundry key', at: [1, 8.2, -70], color: '#ffc24a' });

  room.box([-8, 0, -62], [6, 2.4, 0.8], 'brick', { note: 'walls and crates to hide behind' });
  room.box([-10, 0, -76], [0.8, 2.4, 6], 'brick');
  room.box([7, 0, -82], [5, 2.4, 0.8], 'brick');
  crate(room, -11.6, -57, 2.2);
  crate(room, -11.9, -59.6, 1.6, 1.6, 'copper');
  room.post([-11.4, 0, -84.6], 1.8, 5.5, 'copper');
  room.post([-11.4, 5.5, -84.6], 0.5, 8.9, 'iron');

  room.lamp([0, 11, -60], '#ffb45e', 2.6, 26);
  room.lamp([0, 10, -82], '#ffb45e', 2.2, 24);
  room.lamp([9, 3.4, -78], '#ff8a4a', 1, 14);
  room.cog([-13.7, 8.4, -70], 3.2, 14, 14, 'brass', [0, 90, 0]);
  room.cog([5.6, 9, -87.7], 3, 14, 14, 'brass');
  room.cog([9.9, 7.2, -87.7], 1.9, 9, -21.8, 'copper');


  room.wallWithDoorway(-88.5, [-15, 15], [-8, CEILING], { width: 4, height: 4 }, 'brick', {
    note: 'boiler hall: its last wall',
    step: 'iron',
  });
  room.add('switches', { note: 'boiler hall: one of two things for the door', name: 'main valve', kind: 'button', at: [-14, 1.6, -79], turn: 90 });
  room.add('doors', { note: 'boiler hall to the next one', at: [0, 0, -88.5], size: [4, 4, 0.5], material: 'brass', key: 'foundry key', switches: ['main valve'] });

  room.add('checkpoints', { at: [0, 0, -56], radius: 5 });
  room.add('checkpoints', { at: [0, 0, -84], radius: 5 });
  room.add('enemies', { note: 'boiler hall', kind: 'spider', at: [-13.6, 5, -66] });
  room.add('enemies', { kind: 'spider', at: [13.6, 6, -84] });
  room.add('enemies', { kind: 'drone', at: [-6, 7, -80] });
}

function buildWayOut(room) {
  room.box([0, -8, -92.5], [10, 8, 7], 'grate', { note: 'the way out: floor, walls, roof' });
  room.box([-4.5, 0, -92.5], [1, 8, 7], 'brick');
  room.box([4.5, 0, -92.5], [1, 8, 7], 'brick');
  room.box([0, 0, -95.5], [8, 8, 1], 'brick');
  room.box([0, 8, -92.5], [10, 1, 7], 'planks');
  room.exitWall([-4, 4], [0, 8], 'brick', { note: 'the way out: wall around the door to the next level' });
}
