import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
import { airship, cabin, distantShip } from './airship.mjs';
import { hall } from './factory.mjs';
import { RoomBuilder } from './RoomBuilder.mjs';
import {
  drum,
  floor,
  foldingScreen,
  gongShrine,
  guardian,
  incenseBurner,
  mats,
  paperLantern,
  pillar,
  railing,
  SLAB,
  stairHole,
  stairwell,
  stoneLantern,
  STOREY,
} from './templeParts.mjs';
import { Face, lanternString, paintedFront } from './townParts.mjs';

/** Below everything. The sandbox sends you back when you fall below -6.4. */
const DEPTH = -7;
/** The samples begin here in the sandbox, and the gallery in front of them ends here. */
const ENTRANCE = 108;
/** Where the doorway of each sample is, from left to right in the sandbox. */
const DOORS = { factory: -21, temple: 14, airships: 46 };
/** The gallery reaches from here to there. */
const LEFT = -36;
const RIGHT = 50;

/**
 * A short piece of every level, for the sandbox, and the gallery that leads to them. Like the
 * levels, each sample is built towards -Z, with its doorway at 0. Then it is turned around,
 * because there is only space on the other side of the sandbox.
 */
export function buildSamples() {
  const sandbox = new RoomBuilder({});
  buildGallery(sandbox);
  for (const [name, build] of Object.entries({ factory: buildFactorySample, temple: buildTempleSample, airships: buildAirshipSample })) {
    const sample = new RoomBuilder({});
    build(sample);
    addTurned(sandbox, sample, DOORS[name]);
  }
  return sandbox;
}

/** Adds all parts of `sample`, turned by half a circle, with its doorway at `x`. */
function addTurned(room, sample, x) {
  const move = ([atX, atY, atZ]) => [x - atX, atY, ENTRANCE - atZ];
  const facing = new Set(['hulls', 'cogs', 'propellers', 'rings']);
  for (const [list, parts] of Object.entries(sample.lists)) {
    for (const part of parts) {
      const turned = { ...part, at: move(part.at) };
      if (part.to) turned.to = move(part.to);
      if (part.perches) turned.perches = part.perches.map(move);
      if (part.push) turned.push = [-part.push[0], part.push[1], -part.push[2]];
      if (list === 'belts') turned.speed = part.speed.map((speed) => -speed);
      if (list === 'signs' || list === 'switches' || (list === 'enemies' && part.turn !== undefined)) turned.turn = part.turn + 180;
      // The other shapes look the same from both sides.
      else if (part.turn || facing.has(list)) turned.turn = turnAround(part.turn);
      room.add(list, turned);
    }
  }
}

function turnAround(turn = [0, 0, 0]) {
  const before = new Quaternion().setFromEuler(new Euler(...turn.map(MathUtils.degToRad)));
  const after = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI).multiply(before);
  const { x, y, z } = new Euler().setFromQuaternion(after);
  return [x, y, z].map(MathUtils.radToDeg);
}

/** A hall with one doorway for each sample, and the passage to it from the start of the sandbox. */
function buildGallery(room) {
  const middle = (LEFT + RIGHT) / 2;
  const width = RIGHT - LEFT;
  room.box([-30, -1, 90], [6, 1, 18], 'planks', { note: 'passage from the start: floor, walls, roof' });
  room.box([-33.5, -1, 89.5], [1, 8, 17], 'brick');
  room.box([-26.5, -1, 89.5], [1, 8, 17], 'brick');
  room.box([-30, 7, 89.5], [8, 1, 17], 'planks');

  room.box([middle, -1, 103], [width - 2, 1, 8], 'planks', { note: 'gallery: floor, walls, roof. Its other wall belongs to the samples' });
  room.wallWithDoorway(98.5, [LEFT, RIGHT], [-1, 7], { x: -30, width: 6, height: 5 }, 'brick');
  room.box([LEFT + 0.5, -1, 103], [1, 8, 8], 'brick');
  room.box([RIGHT - 0.5, -1, 103], [1, 8, 8], 'brick');
  room.box([middle, 7, 102.5], [width, 1, 9], 'planks');
  room.add('safeZones', { note: 'gallery', at: [middle, -0.5, 103], size: [width - 1, 7.5, 9] });
  room.add('shops', { note: 'gallery', at: [-22, 0, 99.7], turn: 180 });
  room.add('workbenches', { note: 'gallery', at: [-19.2, 0, 99.65], turn: 180 });

  const texts = {
    factory: 'Level 1: The Foundry\nHammers, steam, belts and lava',
    temple: 'Level 3: The Clockwork Temple\nLaser lantern, gong, rotten planks',
    airships: 'Level 2: The Sky Fleet\nSide wind, lift and rising wind',
  };
  for (const [name, x] of Object.entries(DOORS)) {
    for (const side of [-1, 1]) room.box([x + side * 2.8, 0, 106.8], [0.5, 4.9, 0.5], name === 'temple' ? 'lacquer' : 'brass');
    room.sign([x + (name === 'airships' ? -5 : 5), 0, 105.4], texts[name], 180);
    room.add('checkpoints', { at: [x, 0, 103], radius: 4 });
  }
  room.cog([DOORS.factory, 5.7, 106.7], 0.9, 10, 20, 'brass');
  room.cog([DOORS.temple, 5.7, 106.7], 0.9, 10, 20, 'copper');
  room.cog([DOORS.airships, 5.7, 106.7], 0.9, 10, 20, 'brass');
  room.lamp([-10, 5.8, 103], '#9dffd0', 1.2, 30);
  room.lamp([31, 5.8, 103], '#9dffd0', 1.2, 30);
}

const DOORWAY = { width: 5, height: 4.5 };

function buildFactorySample(room) {
  const end = -70;
  room.wallWithDoorway(0.5, [-15, 15], [-8, 14], DOORWAY, 'brick', { note: 'factory: its wall to the gallery', step: 'iron' });
  room.box([0, -8, end - 0.5], [30, 22, 1], 'brick');
  room.box([0, -8, end / 2], [30, 1, -end], 'molten', { note: 'factory: molten metal under everything' });
  hall(room, 'factory: walls and ceiling', 0, end, [-9, -22, -35, -48, -62]);

  room.box([0, -6, -4], [28, 6, 8], 'grate', { note: 'factory: floors before, between and behind the lava' });
  room.box([0, -6, -27], [28, 6, 6], 'grate');
  room.box([0, -6, -65.5], [28, 6, 9], 'grate');
  room.box([-11, 0, -3], [2.4, 2.4, 2.4], 'planks');
  room.box([11.4, 0, -2.6], [2, 2, 2], 'copper');

  room.box([0, -0.6, -16], [5, 0.6, 16], 'iron', { note: 'factory: bridge under the steam hammers, and their frames' });
  [-12, -19.5].forEach((z, i) => {
    room.add('hammers', { at: [0, 0, z], size: [4.6, 2.6, 2.8], material: 'iron', rise: 5.4, every: 2.8, delay: i * 0.9, damage: 30 });
    for (const side of [-1, 1]) room.box([side * 3.4, DEPTH, z], [0.8, 18, 1.2], 'brass');
    room.box([0, 11, z], [7.6, 1.2, 1.4], 'brass');
  });
  room.box([-10, -0.5, -16], [1.1, 0.5, 16], 'copper', { note: 'factory: narrow way past the steam jets' });
  [-13, -19].forEach((z, i) => {
    room.add('jets', { kind: 'steam', at: [-11, 0, z], size: [6, 2.2, 1.4], push: [7, 1.5, 0], damage: 12, on: 1.5, off: 1.9, delay: i * 1.4 });
    room.pipe([-13.6, 1.1, z], 0.8, 'x', 0.6, 'brass');
  });

  room.add('belts', { note: 'factory: against you', at: [0, -0.6, -36], size: [4.4, 0.6, 12], speed: [0, 6], material: 'rubber' });
  room.box([0, -6, -44], [6, 6, 4], 'brass', { note: 'factory: island between the belts' });
  room.add('belts', { note: 'factory: with you, for a long jump', at: [0, -0.6, -49], size: [4.4, 0.6, 6], speed: [0, -8], material: 'rubber' });
  for (const z of [-30.6, -41.4, -51.4]) {
    for (const side of [-1, 1]) room.box([side * 2.6, DEPTH, z], [0.6, 7.5, 0.6], 'hazard');
  }
  [-34, -39].forEach((z, i) => {
    const side = i === 0 ? -1 : 1;
    room.add('jets', { kind: 'steam', at: [0, 0, z], size: [7, 2.2, 1.3], push: [-side * 6, 1.5, 0], damage: 12, on: 1.3, off: 1.9, delay: i * 1.5 });
    room.box([side * 4, DEPTH, z], [1, 9.4, 1.2], 'copper');
  });

  room.post([-10.5, 0, -66.6], 1.9, 6, 'copper', { note: 'factory: boiler' });
  room.post([-10.5, 6, -66.6], 0.5, 8.4, 'iron');
  room.cog([-13.7, 5, -27], 2.8, 14, 14, 'brass', [0, 90, 0]);
  room.cog([13.7, 5, -40], 3.2, 14, -14, 'brass', [0, 90, 0]);
  room.cog([0, 7, end + 0.7], 3, 14, 14, 'brass');
  room.cog([4.35, 5.2, end + 0.7], 1.9, 9, -21.8, 'copper');
  room.lamp([0, -5.5, -30], '#ff6a1e', 3, 30);
  room.lamp([0, 10, -32], '#ffb45e', 2.6, 34);
  room.sign([4.6, 0, -6.4], 'Steam hammers!\nRun when they go up');
  room.sign([-7.6, 0, -6.4], 'Narrow way\nWait for the steam to stop');
  room.sign([4.6, 0, -28.4], 'Sprint along the belts\nJump at the end of the second');
  room.sign([5, 0, -67], 'End of the sample\nThe way back is the way you came');

  room.add('lava', { note: 'factory: under the hammers', at: [0, DEPTH, -16], size: [26, 14], blobs: 3 });
  room.add('lava', { note: 'factory: under the belts', at: [0, DEPTH, -45], size: [26, 28], blobs: 4 });
  room.add('checkpoints', { at: [0, 0, -4], radius: 4 });
  room.add('checkpoints', { at: [0, 0, -27], radius: 5 });
  room.add('checkpoints', { at: [0, 0, -44], radius: 2.4 });
  room.add('checkpoints', { at: [0, 0, -65], radius: 4 });
  room.add('enemies', { note: 'factory', kind: 'drone', at: [8, 5, -20] });
  room.add('enemies', { kind: 'spider', at: [13.6, 5, -65] });
}

function buildTempleSample(room) {
  const half = 16;
  const back = -36;
  const roof = STOREY * 2;
  const whole = [-half, half, back, 0];
  const stairs = [11, 0, back + 2.5];
  room.wallWithDoorway(0.5, [-20, 20], [-8, roof], DOORWAY, 'plaster', { note: 'temple: its wall to the gallery', step: 'stone' });
  // Two layers, or the sun would shine through the seams on the inside.
  for (const layer of [0.75, 0.25]) {
    room.box([0, -8, back - layer], [half * 2 + 2, roof + 8, 0.5], 'plaster', layer > 0.5 ? { note: 'temple: its other walls' } : {});
    for (const side of [-1, 1]) room.box([side * (half + layer), -8, back / 2], [0.5, roof + 8, -back], 'plaster');
  }
  room.box([0, roof, back / 2], [half * 2 + 2, 0.5, 2 - back], 'dark wood', { note: 'temple: roof' });
  room.taper([0, roof + 0.5, back / 2], [half * 2 + 5, 3.2, 5 - back], [18, 0.5], 'roof tiles');

  const gap = [-half, half, -20, -9];
  floor(room, 0, whole, [], 'planks', { note: 'temple: lower floor', thickness: 8 });
  floor(room, STOREY, whole, [gap, stairHole(stairs, -1)], 'planks', { note: 'temple: upper floor' });
  for (const side of [-1, 1]) {
    [-8.4, -20.6, -30].forEach((z, i) => {
      pillar(room, [side * 7, 0, z], roof, [STOREY - SLAB, roof], i === 0 && side < 0 ? { note: 'temple: pillars' } : {});
      room.box([side * (half - 0.15), 0, z], [0.3, roof, 0.6], 'lacquer');
    });
    const wall = new Face(room, side < 0 ? 'right' : 'left', -half);
    for (const y of [0, STOREY]) {
      [[-8.4, 0], [-20.6, -8.4], [-30, -20.6], [back, -30]].forEach(([from, to], i) => {
        // No little roof over the stairs.
        paintedFront(wall, (from + to) / 2, y, [to - from - 0.6, STOREY - SLAB], i + y + (side < 0 ? 0 : 3), { window: to > -30 });
      });
    }
    mats(room, 0, side < 0 ? [-15, -8, -20, -9] : [8, 15, -20, -9], side < 0 ? 'temple: mats' : undefined);
    railing(room, STOREY, [side * 2, -20.1], [side * half, -20.1], side < 0 ? { note: 'temple: railings at the gap' } : {});
    railing(room, STOREY, [side * 2, -8.9], [side * half, -8.9]);
  }

  stoneLantern(room, [0, 0, -14.5], { note: 'temple: laser lantern' });
  room.add('sweepers', { note: 'temple: at the height of your knees', at: [0, 0.5, -14.5], length: 6, beams: 2, spin: 75, damage: 15 });
  gongShrine(room, [-10, 0, -27], 'sample gong', 1, 'temple: shrine with the gong');
  stairwell(room, stairs, -1, 1, { switches: ['sample gong'] }, 'temple: to the upper floor', 'teal paint');
  guardian(room, [-3.4, 0, -33.4], 1.2, 1, { note: 'temple: guardian' });
  foldingScreen(room, [10, 0, -2], { note: 'temple: folding screens' });
  foldingScreen(room, [-10, 0, -2]);
  drum(room, [14, 0, -5.6], 1, { note: 'temple: drum' });

  [-19, -16.75, -14.5, -12.25, -10].forEach((z, i) => {
    const more = i === 0 ? { note: 'temple: rotten planks' } : {};
    room.add('crumbling', { ...more, at: [0, STOREY - 0.3, z], size: [3, 0.3, 2.2], material: 'planks', holds: 0.7, returns: 4 });
  });
  guardian(room, [-10, STOREY, -3], 1.2, -1, { note: 'temple: guardian upstairs' });
  incenseBurner(room, [-6.6, STOREY, -4], { note: 'temple: incense' });

  lanternString(room, [-6.4, 6.3, -9.4], [6.4, 6.3, -9.4], { more: { note: 'temple: lanterns on ropes' } });
  for (const z of [-11.5, -17.5]) lanternString(room, [-half, STOREY + 6, z], [half, STOREY + 6, z], { count: 7 });
  paperLantern(room, [0, 4.6, -7], STOREY - SLAB, { note: 'temple: paper lanterns', light: { brightness: 1.5, range: 24 } });
  paperLantern(room, [4, 4.6, -24], STOREY - SLAB, { light: { brightness: 1.5, range: 24 } });
  paperLantern(room, [0, STOREY + 5, -5], roof, { light: { brightness: 1.5, range: 26 } });
  room.sign([4.6, 0, -6], 'Laser lantern ahead\nJump over the beams');
  room.sign([-6.2, 0, -24], 'Hit the gong in the shrine\nIt opens the stairs');
  room.sign([-3.4, STOREY, -22], 'Rotten planks\nDo not stand still on them', 180);
  room.sign([0, STOREY, -2], 'End of the sample\nJump down to go back', 180);
  room.add('checkpoints', { at: [0, 0, -4], radius: 4 });
  room.add('enemies', { note: 'temple: under the ceiling', kind: 'spider', at: [8, 6, -25] });
  room.add('enemies', { note: 'temple: guards the way to the stairs', kind: 'samurai', at: [0, 1, -26], turn: 0 });
  // On the railings around the gap, between two posts.
  room.add('enemies', {
    note: 'temple: on the railings around the gap', kind: 'ninja', at: [-9, STOREY + 1.5, -20.1], turn: 0,
    perches: [[9, STOREY + 1.5, -20.1], [-9, STOREY + 1.5, -8.9], [9, STOREY + 1.5, -8.9]],
  });
}

function buildAirshipSample(room) {
  // To its left is the temple, and to its right the gallery ends.
  room.wallWithDoorway(0.5, [DOORS.airships - RIGHT, 12], [-1, 8.6], DOORWAY, 'bronze plates', { note: 'airships: their wall to the gallery', step: 'iron' });
  room.box([0, -0.5, -2], [7, 0.5, 4], 'planks', { note: 'airships: dock and plank' });
  for (const side of [-1, 1]) {
    room.box([side * 3.4, 0, -2], [0.16, 1, 4], 'brass');
    room.box([side * 0.95, -0.42, -10.2], [0.12, 0.44, 13.2], 'brass');
  }
  room.box([0, -0.35, -10.2], [1.8, 0.3, 13.2], 'planks');
  room.add('jets', { note: 'airships: side winds over the plank', kind: 'wind', at: [0, 0, -7], size: [12, 3, 3], push: [5.5, 0, 0], on: 1.8, off: 1.9 });
  room.add('jets', { kind: 'wind', at: [0, 0, -12.6], size: [12, 3, 3], push: [-5.5, 0, 0], on: 1.8, off: 1.9, delay: 1.2 });

  // A doorway in both railings, where the lift stops.
  const gap = { from: -22.2, to: -26.6 };
  airship(room, { note: 'airships: first ship', x: 0, y: 0, z: -26, width: 12, length: 20, style: 'bronze', bowsprit: true, gaps: [{ side: 'left', ...gap }], openStern: true });
  cabin(room, [2.6, 0, -27], [4.6, 2.8, 5], 'bronze');
  room.box([-3.8, 0, -19.6], [1.4, 1.4, 1.4], 'planks');
  room.box([4, 0, -33], [1.3, 1.3, 1.3], 'copper');
  room.add('lifts', {
    note: 'airships: from the first to the second ship', at: [-8, -0.4, -24.4], to: [-20, 4.6, -24.4], size: [3.6, 0.4, 3.6],
    time: 4, pause: 1.6, material: 'brass', balloon: 'amber canvas',
  });
  airship(room, { note: 'airships: second ship', x: -28, y: 5, z: -28, width: 12, length: 20, style: 'amber', sternPropeller: true, gaps: [{ side: 'right', ...gap }] });
  cabin(room, [-30.6, 5, -30], [4.4, 2.8, 6], 'amber');
  room.box([-24.2, 5, -35], [1.5, 1.5, 1.5], 'planks');
  room.box([-32, 5, -20.4], [1.6, 1.6, 1.6], 'planks');

  room.add('jets', { note: 'airships: rising wind to the lookout', kind: 'wind', at: [-28, -3, -49.4], size: [5.4, 22.4, 5.4], push: [0, 13, 0] });
  const deck = 15;
  // Its front reaches into the wind. Whoever flies against it goes on upwards, and not past it.
  const [z, depth] = [-55.6, 7];
  room.box([-28, deck - 0.5, z], [7, 0.5, depth], 'planks', { note: 'airships: lookout under a small balloon' });
  room.box([-28, deck - 5, z], [6.6, 4.5, depth], 'rose copper');
  room.taper([-28, deck - 7, z], [3, 2, 3], [6.6, depth], 'copper');
  for (const y of [deck - 5, deck - 1]) room.box([-28, y, z], [6.8, 0.3, depth - 0.1], 'brass');
  for (const side of [-1, 1]) {
    room.box([-28 + side * 3.3, deck - 3.4, z], [0.1, 1.2, 4.6], 'paper window');
    room.box([-28 + side * 3.4, deck, z], [0.16, 1, depth], 'brass');
    for (const end of [-1, 1]) room.post([-28 + side * 3.2, deck, z + end * (depth / 2 - 0.3)], 0.07, 8, 'iron');
  }
  room.box([-28, deck, z - depth / 2 + 0.1], [6.8, 1, 0.16], 'brass');
  room.add('balloons', { at: [-28, deck + 9, z], size: [10, 7, 10], material: 'amber canvas', ribs: 'copper', ribCount: 10, ribSize: 0.12 });

  buildClouds(room);
  distantShip(room, [30, 9, -96], 'bronze', { note: 'airships: ships in the distance' });
  distantShip(room, [-84, 16, -44], 'amber', {});
  room.lamp([-13, 9, -26], '#ffd08a', 2, 34);
  room.sign([2.4, 0, -3], 'Wind ahead!\nCross when it stops');
  room.sign([-3, 0, -28.6], 'Step on the lift\nIt takes you to the next ship');
  room.sign([-25.4, 5, -36.6], 'Jump into the rising wind\nIt carries you up');
  room.sign([-28, deck, -58.4], 'End of the sample\nWhat a view!');
  room.add('checkpoints', { at: [0, 0, -2], radius: 2.5 });
  room.add('checkpoints', { at: [0, 0, -19], radius: 4 });
  room.add('checkpoints', { at: [-25, 5, -24.4], radius: 4 });
  room.add('checkpoints', { at: [-28, deck, -56], radius: 2.5 });
  room.add('enemies', { note: 'airships: beside the lift, then on the second ship', kind: 'balloonMine', at: [-14, 6, -36] });
  room.add('enemies', { kind: 'harpooner', at: [-26.8, 6, -33] });
  room.add('enemies', { kind: 'drone', at: [-24, 11, -40] });
}

/** Repeatable "random" numbers from 0 to 1. */
function scatter(i, salt) {
  const n = Math.sin(i * 91.7 + salt * 37.3) * 43758.5453;
  return n - Math.floor(n);
}

/** You are sent back just when you reach their tops. */
function buildClouds(room) {
  for (let i = 0; i < 20; i++) {
    const wide = 30 + scatter(i, 1) * 18;
    const high = 8 + scatter(i, 2) * 4;
    const at = [2 - (i % 4) * 24 + scatter(i, 3) * 8, DEPTH - 0.4 - high / 2 - scatter(i, 4) * 2, -8 - Math.floor(i / 4) * 24 - scatter(i, 5) * 8];
    room.ball(at, [wide, high, wide * (0.6 + scatter(i, 6) * 0.4)], 'cloud', { ...(i === 0 ? { note: 'airships: clouds' } : {}), solid: false });
  }
}
