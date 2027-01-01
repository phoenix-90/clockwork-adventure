import { gasLamp } from './bridgeParts.mjs';
import { clockFace } from './clockParts.mjs';
import { piece } from './pieces.mjs';
import { RoomBuilder } from './RoomBuilder.mjs';
import { chair, coil, gauge, spokedCog, wallPipe } from './towerParts.mjs';
import { boilerCar, diningCar, luggageCar, mailCar, roofRun, sleepingCar } from './trainCars.mjs';
import { cattleCar, coalCar, kitchenCar, observationCar, vaultCar } from './trainCarsMore.mjs';
import {
  balcony, BALCONY, carpet, CEILING, ceilingLamp, chassis, coupling, endWall, GAP, HALF, INSIDE, luggage, ROOF, sides, wallLamps,
} from './trainParts.mjs';
import { trainScenery } from './trainScenery.mjs';

const BOTH_SIDES = [-1, 1];
const SHOW_ONLY = { solid: false };
/** The platform is between these, and the first car in front of it. */
const PLATFORM = [1, 24];
const LOUNGE = [0.8, -17];
/** The engine begins at its coupling, at z = 0. */
const ENGINE = [-GAP, -44];
const EXIT = { at: [0, 0, -43.2], size: [2.8, 2.9, 0.6] };

/**
 * Level 8: a night train on a viaduct above the clouds. Between the lounge at its end and the engine are seven of its
 * eleven cars. The train stands still in this file, and what is around it moves. See src/level/Train.ts.
 */
export function buildExpress() {
  const room = new RoomBuilder({
    name: 'The Midnight Express',
    spawn: { at: [0, 0, 19.4], facing: 0 },
    killHeight: -3,
    sky: { color: '#2b2f5e', top: '#090b22', light: '#a9b6f0', ground: '#4a3a5c', brightness: 1.9, night: true },
    sun: { from: [-26, 24, -18], color: '#b9c8ff', brightness: 2.6 },
    train: { platform: 0.9, departs: -6, speed: 24, startTime: 7, stopTime: 6, brake: 'big brake', scenery: trainScenery() },
    shuffle: {
      from: [0, 0, LOUNGE[1]],
      pick: { car: 7 },
      pieces: { car: ['dining-car', 'luggage-car', 'mail-car', 'boiler-car', 'roof-run', 'sleeping-car', 'kitchen-car', 'coal-car', 'cattle-car', 'vault-car', 'observation-car'] },
      end: 'engine',
      usual: ['dining-car', 'kitchen-car', 'roof-run', 'observation-car', 'coal-car', 'vault-car', 'boiler-car'],
    },
  });
  buildPlatform(room);
  buildLounge(room);
  room.pieces = {
    'dining-car': diningCar(),
    'luggage-car': luggageCar(),
    'mail-car': mailCar(),
    'boiler-car': boilerCar(),
    'roof-run': roofRun(),
    'sleeping-car': sleepingCar(),
    'kitchen-car': kitchenCar(),
    'coal-car': coalCar(),
    'cattle-car': cattleCar(),
    'vault-car': vaultCar(),
    'observation-car': observationCar(),
    engine: piece({ exit: EXIT }, buildEngine, buildStation),
  };
  return room;
}

/** The end of a line above the clouds. All of it stays behind when the train leaves. */
function buildPlatform(room) {
  const [front, back] = PLATFORM;
  const [half, z, length] = [11, (front + back) / 2, back - front];
  room.box([0, -0.6, z], [2 * half, 0.6, length], 'cobbles', { note: 'platform: where you start' });
  room.box([0, -1.5, z], [2 * half + 0.5, 0.9, length], 'gold', SHOW_ONLY);
  room.taper([0, -16, z], [10, 14.5, 10], [2 * half - 2, length - 2], 'tower bronze', SHOW_ONLY);
  room.box([0, 0, front + 0.35], [2 * half, 0.05, 0.5], 'hazard', SHOW_ONLY);
  room.add('safeZones', { note: 'the whole platform', at: [0, -0.4, z + 0.6], size: [2 * half + 0.4, 9, length - 1.4] });
  room.add('shops', { at: [-6.4, 0, 14.6], turn: -90 });
  room.add('workbenches', { at: [-6.4, 0, 10], turn: -90 });
  room.add('checkpoints', { at: [0, 0, 14], radius: 6 });
  // The station behind you, with the door that you came through.
  room.box([0, 0, back - 0.5], [2 * half, 9, 1], 'brick', { note: 'platform: the station' });
  room.box([0, 9, back - 0.5], [2 * half + 0.8, 0.5, 2], 'gold');
  room.box([0, 0, back - 1.1], [3.2, 3.6, 0.14], 'dark wood', SHOW_ONLY);
  for (const side of BOTH_SIDES) {
    room.box([side * 1.75, 0, back - 1.1], [0.3, 3.7, 0.24], 'gold', SHOW_ONLY);
    room.box([side * 6.4, 1.8, back - 1.06], [2.6, 3.4, 0.1], 'amber window', SHOW_ONLY);
    wallPipe(room, [side * 10, 0, back - 1.3], 8.8);
    // A roof on columns.
    for (const at of [6, 14]) {
      room.post([side * 8.6, 0, at], 0.24, 6.4, 'dark bronze');
      room.post([side * 8.6, 0, at], 0.4, 0.5, 'gold');
      room.taper([side * 8.6, 5.7, at], [0.5, 0.8, 0.5], [2.4, 0.6], 'gold', SHOW_ONLY);
    }
    room.box([side * 7.6, 6.5, 13.4], [6.6, 0.25, 19.4], 'midnight plates');
    room.box([side * 4.24, 6.4, 13.4], [0.2, 0.45, 19.4], 'gold', SHOW_ONLY);
    gasLamp(room, [side * 9.6, 0, 3], side > 0);
    // Railings, so that nobody walks off by chance. The one at the front is open in the middle.
    room.box([side * (half - 0.15), 0.9, z], [0.14, 0.14, length - 1.2], 'brass');
    room.box([side * (half - 0.15), 0, z], [0.1, 0.9, length - 1.2], 'dark bronze');
  }
  room.box([0, 3.6, back - 1.1], [3.9, 0.3, 0.3], 'gold', SHOW_ONLY);
  clockFace(room, [0, 6.6, back - 1.02], 180, 1.5);
  room.box([7, 0, 17], [1, 0.5, 3], 'planks');
  room.box([7.45, 0.5, 17], [0.14, 0.7, 3], 'planks', SHOW_ONLY);
  luggage(room, [6.8, 0, 13.6], 60);
  luggage(room, [7.4, 0, 12.6], 10, 'red leather');
  room.lamp([-5, 5.4, 13], '#ffd08a', 1.3, 18);
}

/** The last car, with sofas. Its door shuts, and the train leaves. */
function buildLounge(room) {
  const [back, front] = LOUNGE;
  chassis(room, 'lounge', back, front);
  sides(room, back - BALCONY, front + BALCONY, { inside: 'teal wallpaper' });
  endWall(room, 'lounge: the door to the platform', back - BALCONY - 0.25, { lock: { train: true } });
  endWall(room, 'lounge: front wall', front + BALCONY + 0.25);
  balcony(room, back, back - BALCONY, 2.6);
  balcony(room, front, front + BALCONY);
  room.add('rings', { note: 'round sign at the end of the train', at: [0, 4.5, back - BALCONY + 0.06], radius: 0.95, thickness: 0.12, material: 'gold' });
  room.pipe([0, 4.5, back - BALCONY + 0.03], 0.1, 'z', 0.9, 'clock cream', SHOW_ONLY);
  carpet(room, back - 2.4, front + 2.4);
  ceilingLamp(room, [0, -8], 1.3, 18);
  wallLamps(room, [-3, -13]);
  for (const side of BOTH_SIDES) {
    // Sofas below the windows.
    for (const z of [-6.4, -10.8]) {
      room.box([side * 3.8, 0, z], [1.3, 0.55, 3], 'carpet');
      room.box([side * 4.4, 0.55, z], [0.3, 0.7, 3], 'carpet');
      for (const end of BOTH_SIDES) room.box([side * 3.8, 0, z + end * 1.55], [1.4, 0.8, 0.2], 'dark wood');
    }
    chair(room, [side * 3.4, 0, -3.4], side > 0 ? -60 : 60, 'carpet');
    luggage(room, [side * 3.9, 0, -13.9], side * 20, side > 0 ? 'red leather' : 'leather');
  }
  room.add('checkpoints', { note: 'lounge', at: [0, 0, -9], radius: 3.4 });
}

/** The last fight, between two boilers. The brake and the exit are in the cab at the very front. */
function buildEngine(room) {
  const [back, front] = ENGINE;
  const note = 'engine';
  const cab = -27;
  coupling(room, note);
  chassis(room, note, back, front, { floor: 'iron' });
  sides(room, back - BALCONY, cab, { outside: 'bronze plates', inside: 'bronze plates', windows: false, trim: 'dark bronze' });
  sides(room, cab, -42.2, { outside: 'bronze plates', inside: 'wine wallpaper' });
  endWall(room, `${note}: back wall`, back - BALCONY - 0.25, { material: 'bronze plates' });
  balcony(room, back, back - BALCONY);
  room.add('checkpoints', { at: [0, 0, back - 1], radius: 2.2 });
  ceilingLamp(room, [0, -9], 1.3, 18, '#ffb060');
  ceilingLamp(room, [0, -22], 1.3, 18, '#ffb060');
  ceilingLamp(room, [0, -34], 1.3, 18);
  for (const side of BOTH_SIDES) {
    room.pipe([side * 3.7, 1.9, -15], 14, 'z', 1, 'copper', side < 0 ? { note: 'engine: boilers on both sides' } : {});
    room.box([side * 3.7, 0, -15], [1.6, 1, 13], 'dark bronze');
    for (const z of [-8.6, -12, -18, -21.4]) room.pipe([side * 3.7, 1.9, z], 0.36, 'z', 1.08, 'brass', SHOW_ONLY);
    room.pipe([side * 3.7, 1.9, -7.98], 0.12, 'z', 0.6, 'molten', SHOW_ONLY);
    spokedCog(room, [side * (INSIDE - 0.24), 4, -10], 1.2, side * 40, 'brass', [0, 90, 0]);
    spokedCog(room, [side * (INSIDE - 0.24), 3.9, -19], 1.35, side * -34, 'gold', [0, 90, 0]);
    room.post([side * 3.7, 2.8, -15], 0.4, CEILING - 2.8, 'copper', SHOW_ONLY);
    coil(room, [side * 3.9, 0, -24.4], 0.55, 2.6);
    // An open wall between the engine and the cab.
    room.box([side * 4, 0, cab], [1.2, CEILING, 0.5], 'bronze plates');
    room.box([side * 3.36, 0, cab], [0.2, CEILING - 1, 0.7], 'gold', SHOW_ONLY);
    gauge(room, [side * 4, 2.4, cab + 0.25], 0.42, 'z+', side * 35);
  }
  room.box([0, CEILING - 1, cab], [7, 1, 0.5], 'bronze plates');
  carpet(room, cab - 0.6, -42, 0, 3);
  wallLamps(room, [-28, -41.4]);

  // The cab. The brake stands in the middle, so that nobody misses it, and the way out is behind it.
  room.add('switches', { note: 'it stops the train', name: 'big brake', kind: 'lever', at: [0, 0, -36.6], turn: 0 });
  room.box([0, 0, -36.6], [1.2, 0.8, 1.2], 'dark bronze', { note: 'inside the foot of the brake' });
  for (const side of BOTH_SIDES) {
    room.box([side * 3.9, 0, -39.6], [1.3, 1, 2.6], 'dark wood');
    room.box([side * 3.9, 1, -39.6], [1.4, 0.1, 2.7], 'gold');
    for (const z of [-38.8, -39.6, -40.4]) room.post([side * 3.9, 1.1, z], 0.07, 0.5, 'copper', SHOW_ONLY);
    chair(room, [side * 2.9, 0, -33], side > 0 ? 200 : 160, 'carpet');
  }
  const { size: [width, height] } = EXIT;
  // Windows above the door look ahead along the rails.
  room.box([0, height, -42.5], [2 * HALF, 0.5, 0.6], 'bronze plates', { note: 'front wall, with the exit' });
  for (const side of BOTH_SIDES) room.box([side * (width / 2 + (HALF - width / 2) / 2), 0, -42.5], [HALF - width / 2, height, 0.6], 'bronze plates');
  room.box([0, CEILING - 0.4, -42.5], [2 * HALF, 0.9, 0.6], 'bronze plates');
  for (const x of [-4.8, -1.7, 1.7, 4.8]) room.box([x, height + 0.5, -42.5], [0.4, CEILING - 0.9 - height, 0.6], 'bronze plates');
  room.box([0, height + 0.5, -42.6], [2 * HALF - 0.4, CEILING - 0.9 - height, 0.08], 'train glass');
  // Around the light behind the door.
  for (const side of BOTH_SIDES) room.box([side * (width / 2 + 0.3), 0, -43.5], [0.6, height + 0.4, 1.4], 'bronze plates');
  room.box([0, height, -43.5], [width, 0.4, 1.4], 'bronze plates');
  room.box([0, 0, -44.3], [width + 1.2, height + 0.4, 0.2], 'bronze plates');

  // Its chimney, and a lamp that looks ahead.
  room.post([0, ROOF, -30], 0.8, 2.2, 'dark bronze', SHOW_ONLY);
  room.taper([0, ROOF + 2.2, -30], [1.7, 0.9, 1.7], [2.8, 2.8], 'gold', SHOW_ONLY);
  room.add('smoke', { at: [0, ROOF + 3.4, -30], push: [2, 7, 34], size: 2.2 });
  room.add('smoke', { at: [0, ROOF + 3.4, -30], push: [-3, 9, 40], size: 2.6 });
  room.pipe([0, ROOF + 0.8, -42], 0.9, 'z', 0.7, 'gold', SHOW_ONLY);
  room.pipe([0, ROOF + 0.8, -42.5], 0.1, 'z', 0.58, 'lantern', SHOW_ONLY);

  room.add('enemies', { note: 'engine: the last fight', kind: 'inspector', at: [0, 1, -18], turn: 0 });
  room.add('enemies', { kind: 'mouse', at: [0.8, 1, -12], turn: 0 });
  room.add('enemies', { kind: 'suitcase', at: [-2, 1, -25], turn: 20 });
  room.add('enemies', { kind: 'inspector', at: [1.6, 1, -31], turn: 0 });
}

/** Where the train stops, on both sides of the cab. It comes nearer while the train brakes. */
function buildStation(room) {
  const parts = new RoomBuilder({});
  const [back, front] = [-22, -78];
  const [z, length] = [(back + front) / 2, back - front];
  for (const side of BOTH_SIDES) {
    const x = side * 10.4;
    parts.box([x, -1, z], [9.6, 1, length], 'cobbles', side < 0 ? { note: 'station: platforms on both sides' } : {});
    parts.box([x, -30, z], [8.6, 29, length - 2], 'tower bronze');
    parts.box([side * 5.75, 0, z], [0.3, 0.05, length], 'gold');
    parts.box([side * 15, 0, z], [0.6, 9, length], 'brick');
    parts.box([side * 11.4, 8, z], [8, 0.4, length + 1], 'midnight plates');
    parts.box([side * 7.4, 7.8, z], [0.3, 0.8, length + 1], 'gold');
    for (let at = back - 4; at > front; at -= 8) {
      parts.post([side * 8.4, 0, at], 0.2, 8, 'dark bronze');
      parts.post([side * 8.4, 0, at], 0.36, 0.6, 'gold');
      parts.ball([side * 8.4, 5, at + 0.6], [0.5, 0.6, 0.5], 'lantern');
      parts.box([side * 14.66, 1.4, at - 4], [0.12, 4, 3], 'amber window');
    }
    for (const at of [-30, -38]) {
      parts.box([side * 12.6, 0, at], [1, 0.5, 3], 'planks');
      parts.box([side * 13.1, 0.5, at], [0.14, 0.7, 3], 'planks');
      luggage(parts, [side * 11, 0, at + 2.6], side * 40);
    }
  }
  // The end of the line, with a large clock.
  parts.box([0, -30, front - 1], [32, 44, 2], 'brick', { note: 'station: the end of the line' });
  parts.box([0, 14, front - 1], [33, 0.8, 3], 'gold');
  clockFace(parts, [0, 9, front + 0.02], 0, 3);
  parts.box([0, -2.6, front + 1.2], [6, 2.4, 0.6], 'hazard');
  for (const side of BOTH_SIDES) parts.box([side * 1.95, -2.55, z], [0.18, 0.16, length], 'gold');
  parts.box([0, -4, z], [12, 1.2, length], 'cobbles');
  for (const [x, at] of [[-9, -34], [9, -34], [0, -56]]) parts.lamp([x, 5.4, at], '#ffd08a', 1.4, 22);
  for (const [list, all] of Object.entries(parts.lists)) for (const part of all) room.add(list, { ...part, station: true, ...(list === 'lamps' ? {} : SHOW_ONLY) });
}
