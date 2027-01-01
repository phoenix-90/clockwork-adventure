import { airship, cabin, distantShip } from './airship.mjs';
import { buildGunDeck, buildKitchenShip, buildRotorShip, buildStormShip, buildTwinShip } from './airshipsFar.mjs';
import { buildCargoShip, buildGreenhouseShip, buildWreck } from './airshipsMore.mjs';
import { piece } from './pieces.mjs';
import { RoomBuilder } from './RoomBuilder.mjs';
import { cloud, scatter } from './scenery.mjs';

/** Falling below the first height into the clouds, whose tops are at the second. */
const LOST_BELOW = -24;
const CLOUD_TOPS = -17;

/**
 * Level 2: a fleet of airships above the clouds, joined by planks, lifts, wind and rafts. Between the dock ship and the
 * flagship are seven of the eleven other ships. Each of them comes with the way to it, which starts at the tip of the bow
 * of the ship before it, and ends at the tip of its own bow.
 */
export function buildAirships() {
  const room = new RoomBuilder({
    name: 'The Sky Fleet',
    spawn: { at: [0, 0, 69.5], facing: 0 },
    killHeight: LOST_BELOW,
    sky: { color: '#e9a06c', top: '#5d5486', light: '#ffe6cc', ground: '#a06a70', brightness: 2.3 },
    sun: { from: [-24, 20, 16], color: '#ffc07c', brightness: 4.4 },
    shuffle: {
      from: [0, 0, 47],
      pick: { ship: 7 },
      pieces: { ship: ['plank-ship', 'lift-ship', 'wind-ship', 'greenhouse-ship', 'cargo-ship', 'wreck', 'rotor-ship', 'twin-ship', 'storm-ship', 'gun-deck', 'kitchen-ship'] },
      end: 'flagship',
      usual: ['plank-ship', 'lift-ship', 'wind-ship', 'kitchen-ship', 'rotor-ship', 'gun-deck', 'storm-ship'],
    },
  });
  buildClouds(room);
  buildDockShip(room);
  room.pieces = {
    'plank-ship': piece({ from: [0, 0, 47], to: [0, 0, 6] }, buildPlank, buildFirstShip),
    'lift-ship': piece({ from: [8, 0, 19.9], to: [28, 5, -3] }, buildSecondShip),
    'wind-ship': piece({ from: [28, 5, -3], to: [28, 15, -43] }, buildThirdShip),
    'greenhouse-ship': buildGreenhouseShip(),
    'cargo-ship': buildCargoShip(),
    wreck: buildWreck(),
    'rotor-ship': buildRotorShip(),
    'twin-ship': buildTwinShip(),
    'storm-ship': buildStormShip(),
    'gun-deck': buildGunDeck(),
    'kitchen-ship': buildKitchenShip(),
    // The exit is low, so that its name plate is in view through the door in front of it.
    flagship: piece({ from: [28, 15, -43], exit: { at: [0, 8, -88.4], size: [3, 2.9, 0.6] } }, buildRafts, buildFlagship, buildEngineShip, buildCranePlatform),
  };
  return room;
}

function buildClouds(room) {
  for (let i = 0; i < 144; i++) {
    const wide = 34 + scatter(i, 1) * 34;
    const high = 9 + scatter(i, 2) * 6;
    const at = [(i % 8) * 28 - 98 + scatter(i, 3) * 16, CLOUD_TOPS - high / 2 - scatter(i, 4) * 3, 108 - Math.floor(i / 8) * 34 + scatter(i, 5) * 16];
    room.ball(at, [wide, high, wide * (0.6 + scatter(i, 6) * 0.4)], 'cloud', { ...(i === 0 ? { note: 'sea of clouds' } : {}), solid: false });
  }
  // Far enough to the sides, because the ships between them change.
  const high = [[-42, 14, 30], [54, 24, 44], [64, 6, -20], [-86, 26, -20], [-38, 4, 0], [70, 30, -74], [-100, 12, -110], [20, 44, -160], [-64, 30, -190], [78, 16, -210], [-90, 22, -270], [66, 34, -300], [-40, 48, -340]];
  high.forEach(([x, y, z], i) => {
    cloud(room, [x, y, z], 1, i === 0 ? { note: 'clouds between the ships' } : {});
  });
  [[-70, 8, 20, 'bronze'], [76, 18, 0, 'amber'], [-106, 20, -64, 'amber'], [84, 24, -130, 'bronze'], [-88, 14, -200, 'amber'], [92, 12, -260, 'amber']].forEach(([x, y, z, style], i) => {
    distantShip(room, [x, y, z], style, i === 0 ? { note: 'ships in the distance' } : {});
  });
}

export function crates(room, places) {
  for (const [x, y, z, size, material = 'planks'] of places) room.box([x, y, z], [size, size, size], material);
}

function buildDockShip(room) {
  room.add('safeZones', { note: 'the whole deck behind the bow, the start', at: [0, -0.4, 64.2], size: [10.6, 6, 17] });
  room.add('shops', { at: [-4.1, 0, 63], turn: -90 });
  room.add('workbenches', { at: [-4.1, 0, 60], turn: -90 });
  airship(room, { note: 'dock ship', x: 0, y: 0, z: 62, width: 10, length: 20, style: 'amber', sternPropeller: true });
  crates(room, [[-3.6, 0, 69.4, 1.6], [-3.7, 0, 67.4, 1.2, 'copper'], [3.6, 0, 69.6, 1.4], [3.6, 0, 60, 1.5, 'brass']]);
  room.post([3.4, 0, 66.6], 0.7, 1.7, 'copper');
  room.lamp([0, 5.4, 63], '#ffd08a', 1.2, 18);
  room.add('checkpoints', { at: [0, 0, 60], radius: 5 });
}

function buildPlank(room) {
  room.box([0, -0.35, 40.4], [1.8, 0.3, 14.4], 'planks', { note: 'plank to the first ship' });
  for (const side of [-1, 1]) room.box([side * 0.95, -0.42, 40.4], [0.12, 0.44, 14.4], 'brass');
  room.add('jets', { note: 'side winds over the plank', kind: 'wind', at: [0, 0, 43.6], size: [12, 3, 3], push: [5.5, 0, 0], on: 1.8, off: 1.9 });
  room.add('jets', { kind: 'wind', at: [0, 0, 37.6], size: [12, 3, 3], push: [-5.5, 0, 0], on: 1.8, off: 1.9, delay: 1.2 });
}

function buildFirstShip(room) {
  airship(room, {
    note: 'first ship', x: 0, y: 0, z: 23, width: 12, length: 22, style: 'bronze', openStern: true,
  });
  cabin(room, [-2.6, 0, 22], [4.6, 2.8, 5], 'bronze');
  crates(room, [[3.6, 0, 27, 1.5], [4.2, 0, 25.4, 1.1, 'copper'], [-4.4, 0, 14.6, 1.5], [0.5, 0, 13.6, 1.3, 'brass']]);
  room.lamp([2, 5.4, 20], '#ffd08a', 1.4, 20);
  room.add('checkpoints', { at: [0, 0, 30], radius: 5 });
  room.add('enemies', { note: 'first ship', kind: 'drone', at: [4, 5, 14] });
}

function buildSecondShip(room) {
  room.add('enemies', { note: 'beside the lift to the second ship', kind: 'balloonMine', at: [14, 6, 8] });
  room.add('lifts', {
    note: 'from the ship before it to the second ship', at: [8, -0.4, 18], to: [20, 4.6, 18], size: [3.6, 0.4, 3.6],
    time: 4, pause: 1.6, material: 'brass', balloon: 'amber canvas',
  });
  airship(room, {
    note: 'second ship', x: 28, y: 5, z: 14, width: 12, length: 22, style: 'amber', sternPropeller: true,
    gaps: [{ side: 'left', from: 20.2, to: 15.8 }],
  });
  cabin(room, [30.6, 5, 11], [4.4, 2.8, 6], 'amber');
  crates(room, [[24.2, 5, 9, 1.5], [24.4, 5, 7.2, 1.2, 'copper'], [32, 5, 21, 1.6]]);
  room.lamp([26, 10.4, 12], '#ffd08a', 1.4, 20);
  room.add('checkpoints', { at: [25, 5, 18], radius: 5 });
  room.add('enemies', { note: 'second ship', kind: 'drone', at: [24, 10, 6] });
  room.add('enemies', { kind: 'drone', at: [33, 9, 0] });
  room.add('enemies', { note: 'waits for you to come off the lift', kind: 'harpooner', at: [27, 6, 7.5] });
}

function buildThirdShip(room) {
  room.add('jets', { note: 'rising wind to the third ship', kind: 'wind', at: [28, -3, -8.2], size: [5.4, 22.4, 5.4], push: [0, 13, 0] });
  airship(room, {
    note: 'third ship', x: 28, y: 15, z: -25, width: 12, length: 24, style: 'bronze', openStern: true,
  });
  cabin(room, [28, 15, -25], [5, 2.8, 6], 'bronze');
  crates(room, [[23.8, 15, -17, 1.4], [32.4, 15, -30, 1.6, 'copper'], [31.2, 15, -19, 1.2]]);
  room.lamp([28, 20.4, -20], '#ffd08a', 1.4, 20);
  room.add('checkpoints', { at: [28, 15, -17], radius: 5 });
  room.add('enemies', { note: 'third ship', kind: 'drone', at: [32, 20, -36] });
}

function buildRafts(room) {
  room.add('enemies', { note: 'over the rafts', kind: 'balloonMine', at: [13, 18, -40] });
  const raft = { size: [4, 0.4, 4], pause: 0.3, material: 'planks' };
  room.add('lifts', { note: 'rafts down to the flagship', ...raft, at: [21, 12.8, -45], to: [21, 14, -45], time: 2.2, balloon: 'amber canvas' });
  room.add('lifts', { ...raft, at: [13, 10.6, -51], to: [13, 11.8, -51], time: 2.6, delay: 1, balloon: 'amber canvas' });
}

function buildFlagship(room) {
  airship(room, {
    note: 'flagship', x: 0, y: 8, z: -70, width: 16, length: 42, style: 'bronze', clearance: 10,
    bowsprit: true, sternPropeller: true, engineRadius: 1.5, engineDepth: 2.3, chimneys: [-76.6, -78.2],
    gaps: [
      { side: 'right', from: -49, to: -56 },
      { side: 'right', from: -69.6, to: -74.4 },
      { side: 'left', from: -59.6, to: -64.4 },
    ],
  });
  cabin(room, [0, 8, -66], [5, 2.8, 6], 'bronze');
  crates(room, [[-5, 8, -52, 1.6], [-5.4, 8, -54, 1.2, 'copper'], [5, 8, -63, 1.5], [-5, 8, -73, 1.6], [4.6, 8, -77, 1.4, 'brass']]);
  room.post([-3.4, 8, -72.5], 0.9, 2.4, 'copper');

  room.wallWithDoorway(-82, [-4.5, 4.5], [8, 15], { width: 3, height: 3.4, floor: 8 }, 'bronze plates', { note: 'bridge of the flagship, with the exit in it' });
  room.box([-4.25, 8, -86], [0.5, 7, 7], 'bronze plates');
  room.box([4.25, 8, -86], [0.5, 7, 7], 'bronze plates');
  room.box([0, 8, -89.75], [9, 7, 0.5], 'bronze plates');
  room.exitWall([-4, 4], [8, 15], 'bronze plates', { note: 'bridge of the flagship: wall around the door to the next level' });
  room.taper([0, 15, -85.75], [10.4, 1.2, 9.6], [5, 4], 'dark bronze');
  for (const side of [-1, 1]) {
    room.box([side * 3, 10.4, -81.48], [1.5, 1.4, 0.08], 'paper window');
    room.box([side * 4.52, 10.4, -86], [0.08, 1.4, 4], 'paper window');
  }
  room.cog([0, 13.4, -81.3], 1.3, 12, 20, 'brass');
  room.add('doors', { note: 'flagship to the exit', at: [0, 8, -82], size: [3, 3.4, 0.5], material: 'brass', switches: ['port engine', 'crane'] });

  room.lamp([0, 14, -56], '#ffd08a', 1.8, 24);
  room.lamp([3, 13, -77], '#ffd08a', 1.8, 24);
  room.add('checkpoints', { at: [4.5, 8, -55], radius: 5 });
  room.add('checkpoints', { at: [-3, 8, -63], radius: 3.5 });
  room.add('checkpoints', { at: [3, 8, -72], radius: 4 });
  room.add('enemies', { note: 'flagship', kind: 'drone', at: [-4, 14, -68] });
  room.add('enemies', { kind: 'drone', at: [5, 13, -80] });
  room.add('enemies', { kind: 'harpooner', at: [0, 9, -58.5] });
  room.add('enemies', { note: 'beside the lift to the engine ship', kind: 'balloonMine', at: [-16, 14, -52] });
}

function buildEngineShip(room) {
  room.add('lifts', {
    note: 'flagship to the engine ship and back', at: [-10.2, 7.6, -62], to: [-23.4, 9.6, -62], size: [3.6, 0.4, 3.6],
    time: 4, pause: 1.6, material: 'brass', balloon: 'amber canvas',
  });
  airship(room, {
    note: 'engine ship', x: -30.4, y: 10, z: -66, width: 10, length: 18, style: 'amber', sternPropeller: true, engineDepth: 2.3, chimneys: [-71.6, -73],
    gaps: [{ side: 'right', from: -59.6, to: -64.4 }],
  });
  cabin(room, [-30.4, 10, -70], [5, 3, 5], 'amber');
  room.post([-34, 10, -64], 0.8, 2.2, 'copper');
  room.add('switches', { note: 'engine ship: on the front of the cabin', name: 'port engine', kind: 'button', at: [-29, 11.6, -67.5], turn: 0 });
  room.lamp([-29, 15, -62], '#ffd08a', 1.4, 18);
  room.add('checkpoints', { at: [-28, 10, -62], radius: 4 });
  room.add('enemies', { note: 'engine ship', kind: 'drone', at: [-34, 15, -60] });
  room.add('enemies', { kind: 'harpooner', at: [-32.5, 11, -61] });
}

function buildCranePlatform(room) {
  room.add('jets', { note: 'rising wind to the crane platform', kind: 'wind', at: [11, 1, -72], size: [4.6, 18, 4.6], push: [0, 12, 0] });
  room.box([16.4, 15, -72], [5.4, 0.5, 5], 'planks', { note: 'crane platform with its beams' });
  room.box([18.6, 5, -72], [0.7, 14, 0.7], 'iron');
  room.box([14, 6.6, -72], [12, 0.6, 0.6], 'iron');
  room.box([18.2, 15.5, -72], [0.5, 3.6, 3], 'brass');
  room.add('balloons', { at: [16.4, 25, -72], size: [7, 6, 7], material: 'amber canvas', ribs: 'copper', ribCount: 10, ribSize: 0.1 });
  for (const side of [-1, 1]) room.post([16.4, 15.5, -72 + side * 2.2], 0.07, 8, 'iron');
  room.add('switches', { note: 'crane platform', name: 'crane', kind: 'button', at: [17.95, 17, -72], turn: -90 });
  room.add('checkpoints', { at: [15.6, 15.5, -72], radius: 2 });
}
