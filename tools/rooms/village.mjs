import { piece } from './pieces.mjs';
import { RoomBuilder } from './RoomBuilder.mjs';
import { cloud, scatter } from './scenery.mjs';
import { buildBathhouse, buildFishMarket, buildRopeWorks, buildSunkenStreet, buildWaterMill } from './villageFar.mjs';
import { buildBellPier, buildBoatyard, buildTeaPier } from './villageMore.mjs';
import { boat, crate, deck, distantTower, dockLamp, fence, hut, SEA, stall, stilts, wheelFrame } from './villageParts.mjs';

const BOTH_SIDES = [-1, 1];
const SHOW_ONLY = { solid: false };
/** Heights of the harbor, the docks, the mill between the wheels, the market and the top of the lighthouse. */
const HARBOR = 0;
const DOCKS = -1.2;
const MILL = 8.2;
const MARKET = 0;
const LANTERN = 20;
/** Turning this fast, a wheel has a platform for you every 2.7 seconds. */
const WHEEL = { radius: 5.6, floors: 6, spin: 22, material: 'dark wood', floor: 'drift wood' };
const BUTTONS = ['market button', 'roof button', 'sea button'];
/** The middle of the lighthouse. */
const [LIGHT_X, LIGHT_Z] = [24, -62];

/**
 * Level 5: a village of clockwork and crooked houses on stilts above a quiet sea. Between the harbor and the lighthouse
 * are seven of its eleven places. Each of them begins and ends as high as the harbor.
 */
export function buildVillage() {
  const room = new RoomBuilder({
    name: 'The Tidewheel Village',
    spawn: { at: [0, HARBOR, 94], facing: 0 },
    killHeight: SEA - 0.6,
    sky: { color: '#e9cfb4', top: '#6f9db4', light: '#fff0de', ground: '#5f8386', brightness: 2.2 },
    sun: { from: [-26, 19, 20], color: '#ffd6a0', brightness: 4 },
    shuffle: {
      from: [0, HARBOR, 78],
      pick: { place: 7 },
      pieces: { place: ['docks', 'wheels', 'market', 'boatyard', 'bell-pier', 'tea-pier', 'fish-market', 'sunken-street', 'rope-works', 'water-mill', 'bathhouse'] },
      end: 'lighthouse',
      usual: ['docks', 'wheels', 'market', 'bathhouse', 'rope-works', 'sunken-street', 'water-mill'],
    },
  });
  buildSea(room);
  buildHarbor(room);
  room.pieces = {
    docks: piece({ from: [0, HARBOR, 78], to: [0, HARBOR, 20] }, buildDocks),
    wheels: piece({ from: [0, 0, 25], to: [0, 0, -13] }, buildWheels),
    market: piece({ from: [21.6, MARKET, 2], to: [LIGHT_X, MARKET, -35.2], opens: BUTTONS }, buildMarket),
    boatyard: buildBoatyard(),
    'bell-pier': buildBellPier(),
    'tea-pier': buildTeaPier(),
    'fish-market': buildFishMarket(),
    'sunken-street': buildSunkenStreet(),
    'rope-works': buildRopeWorks(),
    'water-mill': buildWaterMill(),
    bathhouse: buildBathhouse(),
    lighthouse: piece({ from: [LIGHT_X, MARKET, -35.2], exit: { at: [LIGHT_X, LANTERN, LIGHT_Z - 8.6], size: [3.6, 3.6, 0.6] } }, buildLighthouse),
  };
  return room;
}

/** The sea, and everything that is only there to be seen. */
function buildSea(room) {
  room.add('water', { note: 'the sea', at: [10, SEA, -110], size: [420, 660], colors: ['#235a66', '#8fd0c4'] });
  // Houses that nobody can reach, on both sides of the way.
  for (let i = 0; i < 50; i++) {
    const left = i % 2 === 0;
    const z = 92 - Math.floor(i / 2) * 17 + scatter(i, 1) * 8;
    const x = left ? -26 - scatter(i, 2) * 30 : 36 + scatter(i, 2) * 30;
    const size = [5 + scatter(i, 3) * 4, 3.6 + scatter(i, 4) * 4.6, 5 + scatter(i, 5) * 4];
    const ground = -0.4 + scatter(i, 6) * 7;
    const place = [x, ground, z];
    hut(room, place, size, i + 50, { sea: true, solid: false, smoke: i % 4 === 0, cog: i % 3 === 0 ? { x: 0, y: size[1] * 0.6, z: size[2] / 2 + 0.3, radius: 1.5, spin: 12 } : null }, i === 0 ? { note: 'houses in the distance' } : {});
    room.box([x, ground - 0.3, z], [size[0] + 2.6, 0.3, size[2] + 2.6], 'drift wood', SHOW_ONLY);
  }
  [[-25, 74, 20, 'canvas'], [27, 58, 10, 'canvas'], [-24, 6, -15, 'blue canvas'], [28, -22, 40, 'red canvas'], [-25, -44, 75, 'canvas'], [30, -90, 15, 'canvas'], [-24, -130, 50, 'red canvas'], [32, -180, -25, 'blue canvas'], [-26, -230, 10, 'canvas']].forEach(([x, z, turn, sail]) => boat(room, [x, z], turn, sail));
  // Small rocks in the water.
  for (let i = 0; i < 24; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const at = [10 + side * (50 + scatter(i, 21) * 34), SEA - 1.4, 104 - i * 17 + scatter(i, 22) * 8];
    const [wide, high] = [7 + scatter(i, 23) * 9, 2.4 + scatter(i, 24) * 4];
    room.taper(at, [wide, high, wide * 0.8], [wide * 0.4, wide * 0.3], 'mountain rock', { ...SHOW_ONLY, turn: [0, scatter(i, 25) * 90, 0], ...(i === 0 ? { note: 'rocks' } : {}) });
    room.ball([at[0], at[1] + high, at[2]], [wide * 0.55, 0.9, wide * 0.45], 'moss', SHOW_ONLY);
  }
  [[-40, 40, 20], [60, 46, -30], [-50, 44, -80], [70, 48, -150], [-44, 42, -210]].forEach((at) => cloud(room, at, 1.1));
}

function buildHarbor(room) {
  const half = 10;
  deck(room, [-half, half], [78, 98], HARBOR, { note: 'harbor, the start' });
  room.add('safeZones', { note: 'the whole harbor', at: [0, -0.4, 88], size: [2 * half + 0.6, 9, 20.4] });
  room.add('shops', { at: [-7, HARBOR, 90], turn: -90 });
  room.add('workbenches', { at: [-7, HARBOR, 86.4], turn: -90 });
  room.add('checkpoints', { at: [0, HARBOR, 88], radius: 6 });
  hut(room, [7.4, HARBOR, 92.6], [4.6, 4, 6], 3, { paint: 'teal paint', smoke: true }, { note: 'harbor: house of the harbor master' });
  hut(room, [-14.6, HARBOR, 90], [7, 5.8, 9], 5, { sea: true, paint: 'red paint', smoke: true });
  crate(room, [7.4, HARBOR, 87.6], 1.5);
  crate(room, [8.6, HARBOR, 86.2], 1.1, 'copper');
  room.post([5.9, HARBOR, 87.8], 0.55, 1.2, 'dark wood');
  fence(room, HARBOR, [-half + 0.15, 97.8], [half - 0.15, 97.8], { note: 'harbor: railings' });
  for (const side of BOTH_SIDES) {
    fence(room, HARBOR, [side * (half - 0.15), 78.4], [side * (half - 0.15), 97.5]);
    fence(room, HARBOR, [side * 3, 78.15], [side * (half - 0.4), 78.15]);
    // The gate to the docks.
    room.box([side * 2.7, HARBOR, 78.2], [0.6, 5.4, 0.6], 'dark wood');
    dockLamp(room, [side * 9, HARBOR, 80], side > 0, -side);
  }
  room.box([0, HARBOR + 5.4, 78.2], [7.4, 0.5, 0.8], 'dark wood');
  room.cog([0, HARBOR + 6.6, 78.2], 1.7, 14, 16, 'brass');
  room.cog([2.5, HARBOR + 6.9, 78.2], 1, 9, -25, 'copper');
}

function buildDocks(room) {
  [[-15, 62, 20, 'canvas'], [13, 70, -30, null], [-17, 36, 75, 'red canvas'], [9, 60, 95, null]].forEach(([x, z, turn, sail]) => boat(room, [x, z], turn, sail));
  [77.5, 76.7].forEach((z, i) => room.box([0, HARBOR - 0.8 - i * 0.4, z], [4.6, 0.4, 0.8], 'drift wood', i === 0 ? { note: 'docks: steps down' } : {}));
  deck(room, [-3.2, 3.2], [66, 76.3], DOCKS, { note: 'docks: first pier' });
  dockLamp(room, [-2.8, DOCKS, 67], false);
  crate(room, [2.3, DOCKS, 72.6], 1.2);
  for (let i = 0; i < 5; i++) {
    room.add('crumbling', { ...(i === 0 ? { note: 'docks: rotten planks' } : {}), at: [0, DOCKS - 0.3, 64.85 - i * 2.25], size: [2.8, 0.3, 2.2], material: 'planks', holds: 0.7, returns: 4 });
    for (const side of BOTH_SIDES) room.post([side * 1.6, -9, 64.85 - i * 2.25], 0.13, 8.6 + scatter(i, side) * 0.8, 'dark wood', SHOW_ONLY);
  }

  deck(room, [-7, 7], [44, 54.6], DOCKS, { note: 'docks: fish market' });
  room.add('checkpoints', { at: [0, DOCKS, 52.6], radius: 3.4 });
  hut(room, [-11.2, DOCKS, 49], [7, 4.2, 8], 11, { sea: true, flat: true, paint: 'yellow paint' }, { note: 'docks: house with a perch of the ninja' });
  for (const z of [45, 53]) room.box([-11.2, DOCKS + 4.5, z], [7.6, 0.7, 0.2], 'dark wood');
  stall(room, [4.6, DOCKS, 50.4], 1, 'red canvas', { note: 'docks: stall' });
  crate(room, [-5.6, DOCKS, 46], 1.4);
  crate(room, [3.4, DOCKS, 45.4], 1.2, 'copper');
  dockLamp(room, [6.4, DOCKS, 44.6], true, -1);
  room.add('enemies', { note: 'docks', kind: 'gull', at: [5, 5.4, 58] });
  room.add('enemies', { note: 'docks: climbs out of the water beside the fish market', kind: 'diver', at: [5.2, DOCKS + 1, 47.4], hides: [8.4, SEA, 47.4] });

  const raft = { size: [4.2, 0.5, 4], time: 4.2, pause: 0.9, material: 'planks' };
  room.add('lifts', { note: 'docks: rafts', at: [-5, SEA + 0.6, 41.2], to: [5, SEA + 0.6, 41.2], ...raft });
  room.add('lifts', { at: [5, SEA + 0.6, 36.4], to: [-5, SEA + 0.6, 36.4], ...raft });

  deck(room, [-6, 6], [25, 33.6], DOCKS, { note: 'docks: last pier' });
  [24.6, 23.8].forEach((z, i) => room.box([0, HARBOR - 1.2 + i * 0.4, z], [4.6, 0.4, 0.8], 'drift wood', i === 0 ? { note: 'docks: steps up again' } : {}));
  deck(room, [-3.4, 3.4], [20, 23.4], HARBOR);
  room.add('checkpoints', { at: [0, DOCKS, 30.6], radius: 3.2 });
  hut(room, [11.6, DOCKS, 32.4], [7, 5, 7.6], 14, { sea: true, flat: true, paint: 'green paint' }, { note: 'docks: second house, with the ninja on its roof' });
  for (const z of [28.7, 36.1]) room.box([11.6, DOCKS + 5.3, z], [7.6, 0.7, 0.2], 'dark wood');
  dockLamp(room, [-5.6, DOCKS, 33], true);
  crate(room, [-4.8, DOCKS, 26.4], 1.3);
  room.add('enemies', { note: 'docks: leaps between the two roofs', kind: 'ninja', at: [8.6, DOCKS + 6, 32.4], perches: [[-8.2, DOCKS + 5.2, 47.4], [-8.2, DOCKS + 5.2, 51.2], [9.4, DOCKS + 6, 34.8]] });
  room.add('enemies', { note: 'docks: climbs out of the water beside the last pier', kind: 'diver', at: [-3.6, DOCKS + 1, 29.6], hides: [-7.4, SEA, 29.6] });
  room.add('enemies', { kind: 'gull', at: [-6, 6.4, 34] });
}

function buildWheels(room) {
  // It takes you up on this side, and leaves you on the other one.
  const first = [0, 4.4, 20.1];
  room.add('wheels', { note: 'wheels: up to the mill', at: first, along: 'z', size: [4, 0.4, 2.6], paddles: true, ...WHEEL });
  wheelFrame(room, first, 4.3, 'z', { note: 'wheels: frames' });

  deck(room, [-6, 6], [3.4, 12.9], MILL, { note: 'wheels: the mill' });
  room.add('checkpoints', { at: [0, MILL, 9], radius: 3.6 });
  hut(room, [-9.9, MILL, 7.6], [7.6, 6.4, 8.4], 21, { sea: true, paint: 'orange paint', smoke: true, cog: { x: 3.95, y: 4.2, z: 0.4, radius: 1.9, side: true, spin: 18 } }, { note: 'wheels: house of the miller' });
  for (const side of BOTH_SIDES) fence(room, MILL, [side * 2.4, 3.6], [side * 5.8, 3.6]);
  room.post([4.6, MILL, 4.8], 0.6, 1.3, 'copper');
  dockLamp(room, [-5.4, MILL, 12.3], true);

  // The other one lies as far behind the mill as the first one in front of it. You go over its top, and down.
  const second = [0, 4.4, -3.8];
  room.add('wheels', { note: 'wheels: down from the mill', at: second, along: 'z', size: [4, 0.4, 2.6], paddles: true, ...WHEEL });
  wheelFrame(room, second, 4.3, 'z');
  deck(room, [-5, 5], [-13, -8.7], HARBOR, { note: 'wheels: pier behind the second wheel' });
  for (const side of BOTH_SIDES) fence(room, HARBOR, [side * 4.85, -12.8], [side * 4.85, -8.9]);
  room.add('checkpoints', { at: [0, HARBOR, -11], radius: 2.6 });
  boat(room, [13, 4], -15, 'blue canvas');
}

function buildMarket(room) {
  const [left, right, front, back] = [6, 42, -34, 2];
  deck(room, [left, right], [front, back], MARKET, { note: 'market square' });
  stilts(room, [left + 10, right - 10], [front + 10, back - 10], MARKET);
  room.add('checkpoints', { at: [21.6, MARKET, 0], radius: 3 });

  // Around the square.
  hut(room, [10, MARKET, -8.5], [7, 4, 9], 31, { flat: true, paint: 'yellow paint' }, { note: 'market: house with a roof to climb on' });
  hut(room, [11.6, MARKET, -29], [8.2, 6.4, 8], 32, { paint: 'teal paint', smoke: true, cog: { x: 4.3, y: 4.4, z: 0, radius: 1.6, side: true } }, { note: 'market: house at the sea' });
  hut(room, [38.2, MARKET, -7], [7, 6, 9], 33, { paint: 'red paint', smoke: true, cog: { x: -3.75, y: 4, z: 1, radius: 1.7, side: true, material: 'copper' } });
  hut(room, [38.4, MARKET, -26], [6.6, 4.2, 9.4], 34, { flat: true, paint: 'green paint' }, { note: 'market: house with the ninja on its roof' });
  for (const z of [-30.7, -21.3]) room.box([38.4, MARKET + 4.5, z], [7.2, 0.7, 0.2], 'dark wood');
  hut(room, [32.6, MARKET, -0.6], [4, 3.6, 4.4], 36, { paint: 'plaster' });

  // The way up to the roof, and the chimney with the button.
  crate(room, [14.4, MARKET, -11.4], 1.4);
  room.box([14.6, MARKET, -9.6], [1.8, 2.8, 1.8], 'copper');
  room.box([8.6, MARKET + 4.3, -6.4], [1.5, 3.4, 1.5], 'brick', { note: 'market: chimney with a button behind it' });
  room.add('smoke', { at: [8.6, MARKET + 8.2, -6.4], push: [2.4, 4.6, 1], size: 1.2 });
  room.add('switches', { note: 'market: on the roof, behind the chimney', name: BUTTONS[1], kind: 'button', at: [7.85, MARKET + 5.8, -6.4], turn: -90 });

  // Behind the house at the sea.
  room.box([5.2, MARKET - 0.3, -22.6], [3.4, 0.3, 4], 'drift wood', { note: 'market: way around the house at the sea' });
  [-25.75, -28].forEach((z) => room.add('crumbling', { at: [5.2, MARKET - 0.3, z], size: [2.4, 0.3, 2.2], material: 'planks', holds: 0.9, returns: 4 }));
  room.box([5.2, MARKET - 0.3, -31.1], [2.6, 0.3, 3.8], 'drift wood');
  room.add('switches', { note: 'market: on the wall over the sea', name: BUTTONS[2], kind: 'button', at: [7.5, MARKET + 1.5, -31.1], turn: -90 });

  // Behind a stall.
  stall(room, [33.4, MARKET, -17], -1, 'blue canvas', { note: 'market: stalls' });
  stall(room, [18, MARKET, -23.6], 1, 'red canvas');
  stall(room, [29.6, MARKET, -8.4], -1, 'canvas');
  room.box([40.9, MARKET, -16.4], [0.7, 4.6, 6.4], 'dark wood', { note: 'market: board with a button, behind the stall' });
  room.add('switches', { note: 'market: behind the stall', name: BUTTONS[0], kind: 'button', at: [40.55, MARKET + 1.5, -16.4], turn: -90 });
  crate(room, [36.6, MARKET, -19.6], 1.5);
  crate(room, [27.6, MARKET, -29.4], 1.4);
  crate(room, [28.8, MARKET, -28.6], 1.1, 'copper');
  crate(room, [17.4, MARKET, -3.4], 1.3);

  // A cog that turns, with a clock on a post.
  room.add('turntables', { note: 'market: turning middle of the square', at: [24, MARKET, -16], radius: 4.2, height: 0.3, teeth: 24, spin: 26, material: 'brass' });
  room.post([24, MARKET + 0.3, -16], 0.3, 4.6, 'dark bronze');
  room.box([24, MARKET + 4.9, -16], [1.7, 1.7, 1.7], 'midnight plates');
  for (const side of BOTH_SIDES) {
    room.pipe([24, MARKET + 5.75, -16 + side * 0.87], 0.12, 'z', 0.66, 'clock glass', SHOW_ONLY);
    room.pipe([24 + side * 0.87, MARKET + 5.75, -16], 0.12, 'x', 0.66, 'clock glass', SHOW_ONLY);
  }
  room.taper([24, MARKET + 6.6, -16], [2.2, 1.2, 2.2], [0.1, 0.1], 'copper');
  room.lamp([24, MARKET + 8.4, -16], '#ffd08a', 1.8, 28);

  fence(room, MARKET, [left + 0.15, 1.85], [18.4, 1.85], { note: 'market: railings' });
  fence(room, MARKET, [25.2, 1.85], [right - 0.15, 1.85]);
  fence(room, MARKET, [left + 0.15, -3.6], [left + 0.15, 1.6]);
  fence(room, MARKET, [left + 0.15, -20.4], [left + 0.15, -13.4]);
  fence(room, MARKET, [right - 0.15, -2], [right - 0.15, 1.6]);
  dockLamp(room, [17.6, MARKET, -31.6], true);
  dockLamp(room, [31, MARKET, -31.6], true, -1);
  dockLamp(room, [16.6, MARKET, 0.6], false);

  const wall = -34.6;
  room.wallWithDoorway(wall, [left, right], [MARKET - 0.6, MARKET + 9.6], { x: LIGHT_X, width: 4, height: 4.4, floor: MARKET }, 'drift wood', { note: 'market: wall with the gate', thickness: 1.2, step: 'dark wood' });
  room.box([(left + right) / 2, MARKET + 9.6, wall], [right - left + 0.8, 0.4, 1.9], 'dark wood');
  for (const x of [left + 0.4, 15, 20.9, 27.1, 33, right - 0.4]) room.box([x, MARKET, wall], [0.7, 9.7, 1.6], 'dark wood');
  room.cog([LIGHT_X, MARKET + 7, wall + 0.85], 1.8, 14, 16, 'brass');
  room.cog([LIGHT_X + 2.7, MARKET + 6.5, wall + 0.85], 1.1, 9, -25, 'copper');
  room.add('doors', { note: 'market: gate', at: [LIGHT_X, MARKET, wall], size: [4, 4.4, 0.5], material: 'brass', switches: BUTTONS });

  room.add('enemies', { note: 'market: near the way around the house at the sea', kind: 'diver', at: [11, MARKET + 1, -19.6] });
  room.add('enemies', { note: 'market: near the button behind the stall', kind: 'diver', at: [36.8, MARKET + 1, -13.4] });
  room.add('enemies', { note: 'market: leaps between the roofs and the wall with the gate', kind: 'ninja', at: [35.6, MARKET + 5.2, -24], perches: [[12.2, MARKET + 5.2, -10.6], [30, MARKET + 11, -34.6], [18, MARKET + 11, -34.6]] });
  room.add('enemies', { kind: 'gull', at: [24, MARKET + 9.5, -24] });
}

function buildLighthouse(room) {
  distantTower(room, [-16, 44, -118], 1.7, { note: 'the clocktower, where you go next' });
  boat(room, [2, -56], 100, 'red canvas');
  boat(room, [48, -52], 10, 'canvas');
  const wide = 2;
  // The bridge from the gate. Wind blows over it.
  room.box([LIGHT_X, MARKET - 0.4, -43.9], [wide * 2, 0.4, 17.4], 'drift wood', { note: 'lighthouse: bridge' });
  stilts(room, [LIGHT_X - wide, LIGHT_X + wide], [-52.6, -35.2], MARKET);
  for (const side of BOTH_SIDES) room.box([LIGHT_X + side * (wide - 0.1), MARKET, -43.9], [0.2, 0.25, 17.4], 'dark wood');
  room.add('jets', { note: 'lighthouse: wind over the bridge', kind: 'wind', at: [LIGHT_X, MARKET, -44], size: [14, 3, 5], push: [-6, 0, 0], on: 1.8, off: 2 });
  room.add('enemies', { note: 'lighthouse: at the bridge', kind: 'gull', at: [LIGHT_X + 9, MARKET + 7, -48] });

  deck(room, [LIGHT_X - 9.5, LIGHT_X + 9.5], [LIGHT_Z - 9.5, LIGHT_Z + 9.5], MARKET, { note: 'lighthouse: foot' });
  room.add('checkpoints', { at: [LIGHT_X, MARKET, -53.6], radius: 3 });
  const [front, back] = [LIGHT_Z + 9.35, LIGHT_Z - 9.35];
  fence(room, MARKET, [LIGHT_X - 9.3, back], [LIGHT_X + 9.3, back]);
  for (const side of BOTH_SIDES) {
    fence(room, MARKET, [LIGHT_X + side * 9.35, back + 0.3], [LIGHT_X + side * 9.35, front - 0.3]);
    fence(room, MARKET, [LIGHT_X + side * 2.4, front], [LIGHT_X + side * 9.1, front]);
  }
  dockLamp(room, [LIGHT_X - 8.6, MARKET, -53.6], true);

  const radius = 5;
  for (let i = 0; i < 5; i++) {
    room.post([LIGHT_X, MARKET + i * 4, LIGHT_Z], radius, 4, i % 2 === 0 ? 'plaster' : 'red paint', i === 0 ? { note: 'lighthouse: tower' } : {});
    for (const angle of [40, 130, 220, 310]) {
      if (i % 2 === 1) continue;
      const [x, z] = around(angle, radius - 0.02);
      room.box([x, MARKET + i * 4 + 1.4, z], [0.3, 1.3, 1], 'amber window', { ...SHOW_ONLY, turn: [0, angle, 0] });
    }
  }
  buildSpiral(room);
  buildLanternRoom(room);
}

/** A place around the lighthouse. At 0 degrees it is on the right, and at 270 in front. */
function around(degrees, distance) {
  const angle = (degrees * Math.PI) / 180;
  return [LIGHT_X + Math.cos(angle) * distance, LIGHT_Z - Math.sin(angle) * distance];
}

/** One and a half turns around the tower, from behind it to the front of its top. */
function buildSpiral(room) {
  const [count, start, step] = [108, 90, 5];
  const rise = (LANTERN - MARKET) / count;
  const place = 6.4;
  /** Steps that are missing. In the second gap is a rotten plank. */
  const gaps = [[23, 27], [49, 58]];
  for (let i = 0; i < count; i++) {
    if (gaps.some(([from, to]) => i >= from && i < to)) continue;
    const angle = start + (i + 0.5) * step;
    const [x, z] = around(angle, place);
    room.box([x, MARKET + (i + 1) * rise - 0.35, z], [2.8, 0.35, 0.78], 'drift wood', { turn: [0, angle, 0], ...(i === 0 ? { note: 'lighthouse: steps around the tower' } : {}) });
    if (i % 6 === 2) {
      const [postX, postZ] = around(angle, 7.65);
      room.box([postX, MARKET + (i + 1) * rise, postZ], [0.16, 0.9, 0.16], 'dark wood', { ...SHOW_ONLY, turn: [0, angle, 0] });
      const [armX, armZ] = around(angle, 6.2);
      room.box([armX, MARKET + (i + 1) * rise - 0.75, armZ], [2.6, 0.3, 0.24], 'dark bronze', { ...SHOW_ONLY, turn: [0, angle, 0] });
    }
  }
  const heightAt = (angle) => MARKET + ((angle - start) / step) * rise;
  // In the middle of the second gap, exactly on the right.
  const [x, z] = around(360, place);
  room.add('crumbling', { note: 'lighthouse: rotten plank', at: [x, heightAt(360) - 0.3, z], size: [2.8, 0.3, 3], material: 'planks', holds: 0.8, returns: 3.5 });
  const [jetX, jetZ] = around(450, place);
  room.add('jets', { note: 'lighthouse: steam out of the tower', kind: 'steam', at: [jetX, heightAt(450) - 0.4, jetZ - 0.4], size: [1.4, 2.6, 3.6], push: [0, 1.5, -6], damage: 12, on: 1.3, off: 2 });
  room.pipe([jetX, heightAt(450) + 0.9, LIGHT_Z - radiusOfPipe], 0.8, 'z', 0.55, 'brass', SHOW_ONLY);
  room.add('enemies', { note: 'lighthouse: beside the steps', kind: 'gull', at: [LIGHT_X + 14, MARKET + 11, LIGHT_Z + 4] });
}
/** The mouth of the steam pipe sticks a little out of the tower. */
const radiusOfPipe = 5;

function buildLanternRoom(room) {
  const [left, right] = [LIGHT_X - 6, LIGHT_X + 6];
  const [back, front] = [LIGHT_Z - 10, LIGHT_Z - 0.4];
  const roof = LANTERN + 6;
  room.post([LIGHT_X, LANTERN - 0.6, LIGHT_Z], 5.3, 0.6, 'dark wood', { note: 'lighthouse: top' });
  room.box([LIGHT_X, LANTERN - 0.6, (back + front) / 2], [12.6, 0.6, front - back], 'drift wood');
  room.add('checkpoints', { at: [LIGHT_X, LANTERN, LIGHT_Z + 3], radius: 2.6 });
  for (const side of BOTH_SIDES) {
    room.box([LIGHT_X + side * 5.7, LANTERN, (back + front) / 2 - 0.4], [0.6, 6, front - back - 0.8], 'midnight plates', side < 0 ? { note: 'lighthouse: lantern room' } : {});
    for (const z of [-5.2, -2.6]) room.box([LIGHT_X + side * 6.02, LANTERN + 1.6, LIGHT_Z + z], [0.1, 2.4, 1.4], 'clock glass', SHOW_ONLY);
    // Struts under the part that sticks out.
    room.box([LIGHT_X + side * 4, LANTERN - 5.4, LIGHT_Z - 6.2], [0.4, 6, 0.4], 'dark bronze', { ...SHOW_ONLY, turn: [-38, 0, 0] });
  }
  room.box([LIGHT_X, LANTERN, back + 0.3], [12, 6, 0.6], 'midnight plates');
  const wall = LIGHT_Z - 1.6;
  room.wallWithDoorway(wall, [left, right], [LANTERN, roof + 1.6], { x: LIGHT_X, width: 3.6, height: 3.6, floor: LANTERN }, 'midnight plates', { note: 'lighthouse: wall with the door', thickness: 1 });
  room.add('doors', { note: 'lighthouse: opens with the buttons of the places before it', at: [LIGHT_X, LANTERN, wall], size: [3.6, 3.6, 0.4], material: 'brass', switches: ['@pieces'] });
  room.exitWall([left + 0.6, right - 0.6], [LANTERN, roof], 'midnight plates', { note: 'lighthouse: the exit' });
  room.box([LIGHT_X, roof, (back + wall) / 2 - 0.1], [12.8, 0.5, wall - back - 0.8], 'gold');
  room.lamp([LIGHT_X, LANTERN + 4.8, LIGHT_Z - 4.4], '#ffdf9e', 1.4, 16);

  // The big light on top.
  const z = LIGHT_Z - 5.8;
  room.post([LIGHT_X, roof + 0.5, z], 2.4, 3, 'clock glass', SHOW_ONLY);
  for (const angle of [0, 45, 90, 135, 180, 225, 270, 315]) {
    const turn = (angle * Math.PI) / 180;
    room.post([LIGHT_X + Math.cos(turn) * 2.6, roof + 0.5, z + Math.sin(turn) * 2.6], 0.12, 3, 'dark bronze', SHOW_ONLY);
  }
  room.post([LIGHT_X, roof + 3.5, z], 3, 0.4, 'gold', SHOW_ONLY);
  room.taper([LIGHT_X, roof + 3.9, z], [5, 2.6, 5], [0.2, 0.2], 'copper', SHOW_ONLY);
  room.lamp([LIGHT_X, roof + 2, z + 4], '#ffe2a8', 2.4, 40);
}
