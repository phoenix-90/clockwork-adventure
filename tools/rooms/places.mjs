import { MathUtils } from 'three';
import { buildColosseum } from './colosseum.mjs';
import { buildForest } from './forest.mjs';
import { buildGraveyard } from './graveyard.mjs';
import { buildHarbor } from './harbor.mjs';
import { between, flat, landingPlace, LOWLAND, plus, rod, scatter, tilted, turnTo } from './placeParts.mjs';

// The places that the Eva: unit zx can fly to from the open field. Each is about 250 metres wide or more, and has a
// landing place, a checkpoint and a sky of its own. See `PlaceData` in src/world/roomData.ts. The first four are in this
// file, and the others in files of their own.

/** The middle of each place, at the height where you land. */
const CITY = [-205, -0.3, -420];
const SNOW = [-205, -0.3, 570];
const VOLCANO = [-705, -0.3, 75];
const ISLANDS = [-530, 95, -300];
const GRAVEYARD = [-830, -0.3, -420];
const HARBOR = [-1240, -0.3, 40];
const FOREST = [-600, -0.3, 500];
const COLOSSEUM = [-1000, -0.3, 540];

export const PLACES = [
  { name: 'The ruined city', at: CITY, radius: 140, landing: [CITY[0], CITY[1], CITY[2] + 92], sky: { color: '#b58a62', top: '#5a5560' } },
  { name: 'The snowy mountains', at: SNOW, radius: 160, landing: [SNOW[0], SNOW[1], SNOW[2] - 62], sky: { color: '#dfe8f0', top: '#7fa6cc' }, weather: 'snow' },
  { name: 'The volcano', at: VOLCANO, radius: 170, landing: [VOLCANO[0] + 158, LOWLAND + 0.3, VOLCANO[2]], sky: { color: '#7a3a26', top: '#2a1a20' }, weather: 'embers' },
  { name: 'The sky islands', at: ISLANDS, radius: 130, landing: ISLANDS, sky: { color: '#cfe6f2', top: '#4d8fd0' } },
  { name: "The giants' graveyard", at: GRAVEYARD, radius: 165, landing: [GRAVEYARD[0] + 96, GRAVEYARD[1], GRAVEYARD[2] + 88], sky: { color: '#e79a56', top: '#b0623c' }, weather: 'sand' },
  { name: 'The storm harbor', at: HARBOR, radius: 190, landing: [HARBOR[0] + 116, HARBOR[1], HARBOR[2]], sky: { color: '#66737c', top: '#2a323c', light: 0.62 }, weather: 'rain' },
  { name: 'The glowing forest', at: FOREST, radius: 165, landing: [FOREST[0] + 92, FOREST[1], FOREST[2] - 92], sky: { color: '#1d3050', top: '#070b1e', light: 0.24 }, weather: 'fireflies' },
  { name: 'The colosseum', at: COLOSSEUM, radius: 150, landing: [COLOSSEUM[0] + 124, COLOSSEUM[1], COLOSSEUM[2]], sky: { color: '#f4c06c', top: '#8a6f9c' } },
];

export function buildPlaces(room) {
  const [city, snow, volcano, islands, graveyard, harbor, forest, colosseum] = PLACES;
  buildCity(room, city);
  buildSnow(room, snow);
  buildVolcano(room, volcano);
  buildIslands(room, islands);
  buildGraveyard(room, graveyard);
  buildHarbor(room, harbor);
  buildForest(room, forest);
  buildColosseum(room, colosseum);
}

// The ruined city.

const WALLS = ['brick', 'bronze plates', 'brick', 'rose copper', 'stone'];
/** From the middle of one block to the next. The streets between them are about 20 metres wide. */
const BLOCK = 46;

function buildCity(room, place) {
  const [ox, oy, oz] = place.at;
  room.box([ox, -2, oz], [262, 2 + oy, 262], 'stone', { note: 'RUINED CITY: its pavement' });
  // Holes in the pavement, and patches of dirt.
  for (let i = 0; i < 30; i++) {
    room.post([ox + between(i, 1, -122, 122), oy - 0.2, oz + between(i, 2, -122, 122)], between(i, 3, 3, 9), 0.22 + i * 0.012, 'field earth', flat);
  }
  let i = 0;
  for (let row = -2; row <= 2; row++) {
    for (let column = -2; column <= 2; column++) {
      i++;
      // The clock tower stands in the middle, and in front of it the street is free to land on.
      if (column === 0 && row >= 0) continue;
      const [x, z] = [ox + column * BLOCK + between(i, 4, -1.5, 1.5), oz + row * BLOCK + between(i, 5, -1.5, 1.5)];
      const inner = 3 - Math.max(Math.abs(row), Math.abs(column));
      const size = [between(i, 6, 20, 27), 14 + inner * 11 + between(i, 7, 0, 20), between(i, 8, 20, 27)].map(Math.round);
      cityHouse(room, [x, oy, z], size, i, i === 1 ? 'houses. Their flat roofs can be landed on' : undefined);
    }
  }
  clockTower(room, [ox, oy, oz + 2]);
  fallenTower(room, [ox - 23, oy, oz + 70]);
  railway(room, [ox + BLOCK * 1.5, oy, oz]);
  for (let n = 0; n < 60; n++) {
    const at = [ox + between(n, 20, -120, 120), oy - 0.4, oz + between(n, 21, -120, 120)];
    if (Math.hypot(at[0] - place.landing[0], at[2] - place.landing[2]) < 20) continue;
    const wide = between(n, 22, 1, 3.6);
    room.taper(at, [wide, wide * 0.6, wide * 0.8], [wide * 0.6, wide * 0.4], WALLS[n % WALLS.length], { turn: [0, Math.round(between(n, 23, 0, 90)), 0] });
  }
  for (const side of [-1, 1]) for (let n = 0; n < 6; n++) streetLamp(room, [ox + side * 11.5, oy, oz + 118 - n * 14], n);
  landingPlace(room, place, 'Broken towers, and giants in the streets');

  const target = (kind, dx, dz, more = {}) => room.add('targets', { ...more, kind, at: [ox + dx, oy, oz + dz] });
  target('giant-dummy', 23, 23, { note: 'ruined city: giants in the streets', turn: 0 });
  target('giant-dummy', -23, 0, { turn: 0 });
  target('giant-dummy', -69, 46, { turn: 90 });
  target('giant-dummy', 23, -69, { turn: 0 });
  target('giant-dummy', -23, -92, { turn: 0, moveTo: [ox - 23, oy, oz - 40], moveTime: 8 });
  for (let n = 0; n < 12; n++) target('dummy', -8 + (n % 4) * 5, 52 + Math.floor(n / 4) * -5, { turn: 0 });
  for (let n = 0; n < 4; n++) target('samurai-dummy', 20 + n * 3, 60, { turn: 0 });
  for (let n = 0; n < 6; n++) room.add('targets', { kind: 'drone-dummy', at: [ox - 60 + n * 24, 62 + (n % 3) * 8, oz - 20 + (n % 2) * 40], turn: 0 });
}

/** Rows of windows run around it, with pillars in front of them. Some have lost a corner of their top. */
function cityHouse(room, [x, y, z], [wide, high, deep], i, note) {
  const wall = WALLS[i % WALLS.length];
  const broken = i % 4 === 1;
  const top = broken ? Math.round(high * 0.66) : high;
  const base = y - 1;
  room.box([x, base, z], [wide, top + 1, deep], wall, note ? { note } : {});
  for (let floor = 3.4, n = 0; floor < top - 3; floor += 4.7, n++) {
    const lit = scatter(i * 13 + n, 9) > 0.55;
    room.box([x, y + floor, z], [wide + 0.16, 2, deep + 0.16], lit ? 'amber window' : 'dark bronze', flat);
  }
  const pillar = (dx, dz, size) => room.box([x + dx, base, z + dz], [size[0], top + 0.4, size[1]], 'dark bronze', flat);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) pillar((sx * wide) / 2, (sz * deep) / 2, [1.8, 1.8]);
  for (const share of [-0.25, 0, 0.25]) {
    for (const side of [-1, 1]) {
      room.box([x + share * wide, base, z + (side * deep) / 2], [1.1, top + 0.2, 0.7], wall, flat);
      room.box([x + (side * wide) / 2, base, z + share * deep], [0.7, top + 0.2, 1.1], wall, flat);
    }
  }
  room.box([x, y + top - 1, z], [wide + 2, 1, deep + 2], 'dark bronze');
  if (broken) {
    // What is left of the upper floors.
    const [side, rest] = [i % 8 < 4 ? 1 : -1, high - top];
    room.box([x + side * wide * 0.24, y + top, z], [wide * 0.5, rest * 0.6, deep * 0.94], wall);
    room.taper([x + side * wide * 0.27, y + top + rest * 0.6, z - deep * 0.1], [wide * 0.44, rest * 0.5, deep * 0.7], [wide * 0.16, deep * 0.2], wall);
    for (const [dx, dz, up] of [[-0.3, -0.3, 6], [-0.1, 0.34, 4], [-0.36, 0.2, 8]]) rod(room, [x + side * dx * wide, y + top - 1, z + dz * deep], [x + side * (dx * wide + 1), y + top + up, z + dz * deep + 0.6], 0.18, 'iron', flat);
    return;
  }
  // Water tanks and chimneys stand at the edge, so that there is space to land.
  const [cx, cz] = [x + (wide / 2 - 2.6) * (i % 2 ? 1 : -1), z + (deep / 2 - 2.6) * (i % 3 ? 1 : -1)];
  if (i % 3 === 0) {
    room.post([cx, y + top, cz], 0.5, 2.4, 'iron');
    room.post([cx, y + top + 2.4, cz], 1.9, 3.4, 'planks');
    room.post([cx, y + top + 5.8, cz], 2.1, 0.4, 'dark bronze');
  } else {
    room.box([cx, y + top, cz], [2, 5 + (i % 3), 2], 'brick');
    room.add('smoke', { at: [cx, y + top + 6.4 + (i % 3), cz], push: [7, 12, 3], size: 3.4 });
  }
  if (i % 3 === 1) room.cog([x, y + top * 0.55, z + deep / 2 + 1], 4.2, 14, i % 2 ? 12 : -12, 'brass');
}

function clockTower(room, [x, y, z]) {
  room.box([x, y - 1, z], [20, 7, 20], 'stone', { note: 'clock tower' });
  room.box([x, y + 6, z], [14, 42, 14], 'brick');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) room.box([x + sx * 7, y + 6, z + sz * 7], [2, 43, 2], 'dark bronze');
  for (let up = 11; up < 34; up += 6) room.box([x, y + up, z], [14.2, 2.6, 5], 'amber window', flat);
  room.box([x, y + 47.6, z], [17, 1.4, 17], 'dark bronze');
  room.box([x, y + 49, z], [14.6, 13, 14.6], 'bronze plates');
  for (const [turn, dx, dz] of [[0, 0, 1], [90, 1, 0], [180, 0, -1], [-90, -1, 0]]) {
    const face = [x + dx * 7.4, y + 55.6, z + dz * 7.4];
    room.post(plus(face, 0, -0.25, 0), 5.2, 0.5, 'porthole light', { ...flat, turn: turnTo([0, 1, 0], [dx, 0, dz]) });
    room.add('rings', { at: face, radius: 5.4, thickness: 0.4, material: 'brass', turn: [0, turn, 0] });
    for (const [hx, hy, wide] of [[0.9, 1.6, 0.4], [-1.6, 0.7, 0.3]]) {
      const middle = plus(face, dx * 0.4, 0, dz * 0.4);
      rod(room, middle, plus(middle, dz * hx * 1.9, hy * 1.9, -dx * hx * 1.9), wide, 'dark bronze', flat);
    }
  }
  room.box([x, y + 62, z], [18, 1.4, 18], 'dark bronze');
  room.taper([x, y + 63.4, z], [15, 15, 15], [1, 1], 'jade tiles');
  room.ball([x, y + 79, z], [1.8, 1.8, 1.8], 'lantern', flat);
}

/** It fell against the house next to it, across the street. */
function fallenTower(room, [x, y, z]) {
  const [long, wide, angle] = [52, 11, 64];
  const [dx, dy] = [Math.sin(MathUtils.degToRad(angle)), Math.cos(MathUtils.degToRad(angle))];
  const along = (share) => [x + 14 - dx * long * share, y + 1 + dy * long * share, z];
  const [mx, my] = along(0.5);
  room.box([mx, my - long / 2, z], [wide, long, wide], 'bronze plates', { turn: [0, 0, angle], note: 'a tower that fell against a house' });
  for (const share of [0.12, 0.3, 0.48, 0.66, 0.84]) {
    const [bx, by] = along(share);
    room.box([bx, by - 1, z], [wide + 0.7, 2, wide + 0.7], share === 0.48 ? 'amber window' : 'dark bronze', { ...flat, turn: [0, 0, angle] });
  }
  for (let i = 0; i < 6; i++) room.taper([x + 14 + between(i, 30, -2, 9), y - 0.5, z + between(i, 31, -9, 9)], [5, 3.4, 4], [2, 2], 'brick', { turn: [0, i * 37, 0] });
}

/** A railway on pillars, with a train that never left. */
function railway(room, [x, y, z]) {
  const deck = y + 14;
  for (const [from, to] of [[-128, 34], [58, 128]]) {
    room.box([x, deck - 1.4, z + (from + to) / 2], [7, 1.4, to - from], 'dark bronze', from < 0 ? { note: 'railway on pillars. A part of it is missing' } : {});
    for (const side of [-1, 1]) {
      room.box([x + side * 0.9, deck, z + (from + to) / 2], [0.2, 0.25, to - from], 'iron', flat);
      room.box([x + side * 3.4, deck, z + (from + to) / 2], [0.3, 1.1, to - from], 'copper');
    }
  }
  for (let dz = -124; dz <= 124; dz += 23) {
    if (dz > 34 && dz < 58) continue;
    room.box([x, y - 1, z + dz], [3, deck - y - 0.4, 3], 'iron');
    room.taper([x, deck - 4.2, z + dz], [3.2, 2.8, 3.2], [7, 3.4], 'dark bronze');
  }
  // Its engine hangs over the gap.
  room.box([x, deck + 0.8, z + 22], [3.6, 3.6, 13], 'copper');
  for (const dz of [-14, -30]) {
    room.box([x, deck + 0.6, z + dz + 20], [3.8, 4, 14], 'red paint');
    room.box([x, deck + 2.4, z + dz + 20], [3.9, 1.1, 12], 'amber window', flat);
  }
  room.box([x, deck + 0.4, z + 34], [3.4, 1, 14], 'iron', { turn: [14, 0, 0] });
  room.pipe([x, deck + 1.6, z + 35], 13, 'z', 1.9, 'dark bronze', { turn: [104, 0, 0] });
  room.post([x, deck + 2.4, z + 38], 0.6, 3, 'copper', { turn: [14, 0, 0] });
}

function streetLamp(room, [x, y, z], i) {
  room.post([x, y, z], 0.16, 4.6, 'iron');
  room.ball([x, y + 4.9, z], [0.8, 1, 0.8], i % 3 === 1 ? 'dark bronze' : 'lantern', flat);
}

// The snowy mountains.

function buildSnow(room, place) {
  const [ox, oy, oz] = place.at;
  room.post([ox, -2, oz], 150, 2 + oy, 'snow', { note: 'SNOWY MOUNTAINS: their ground' });
  for (let i = 0; i < 12; i++) {
    const angle = i * 30 + between(i, 40, -8, 8);
    const [dx, dz] = [Math.sin(MathUtils.degToRad(angle)), Math.cos(MathUtils.degToRad(angle))];
    room.post([ox + dx * 140, -2, oz + dz * 140], between(i, 41, 26, 44), 1.62 - i * 0.015, 'snow', flat);
  }
  // They stand around a valley that is open towards the field.
  const peaks = [[-104, -40, 64, 58], [-112, 34, 74, 78], [-62, 98, 70, 66], [6, 112, 84, 98], [74, 92, 68, 72], [114, 26, 72, 60], [100, -46, 60, 48]];
  peaks.forEach(([dx, dz, wide, high], i) => peak(room, [ox + dx, oy, oz + dz], wide, high, i, i === 0 ? 'mountains. Their tops are flat enough to land on' : undefined));

  room.post([ox, oy - 0.5, oz + 18], 38, 0.62, 'ice', { note: 'frozen lake' });
  for (let i = 0; i < 9; i++) {
    const [dx, dz] = [between(i, 42, -26, 26), between(i, 43, -26, 26)];
    room.box([ox + dx, oy, oz + 18 + dz], [between(i, 44, 7, 17), 0.15, 0.25], 'snow', { ...flat, turn: [0, Math.round(between(i, 45, 0, 180)), 0] });
  }
  cabin(room, [ox + 52, oy, oz - 34]);
  // An airship that froze into the lake.
  room.add('hulls', { note: 'airship in the ice', at: [ox - 16, oy - 2.4, oz + 30], size: [9, 6, 18], bow: 7, material: 'planks', trim: 'dark bronze', turn: [-9, 40, 12] });
  room.box([ox - 18, oy + 3.4, oz + 32], [8, 0.8, 13], 'snow', { ...flat, turn: [-9, 40, 12] });

  for (let i = 0; i < 90; i++) {
    const [dx, dz] = [between(i, 46, -120, 120), between(i, 47, -120, 105)];
    const nearPeak = peaks.some(([px, pz, wide]) => Math.hypot(dx - px, dz - pz) < wide * 0.62);
    if (nearPeak || Math.hypot(dx, dz - 18) < 44 || Math.hypot(dx, dz + 62) < 22 || Math.hypot(dx - 52, dz + 34) < 13) continue;
    fir(room, [ox + dx, oy, oz + dz], between(i, 48, 6, 13), i);
  }
  for (let i = 0; i < 24; i++) {
    const wide = between(i, 49, 2, 5);
    const at = [ox + between(i, 50, -110, 110), oy - 0.4, oz + between(i, 51, -110, 60)];
    if (Math.hypot(at[0] - place.landing[0], at[2] - place.landing[2]) < 18) continue;
    room.taper(at, [wide, wide * 0.6, wide], [wide * 0.5, wide * 0.5], i % 2 ? 'mountain rock' : 'snow', { turn: [0, i * 31, 0] });
  }
  landingPlace(room, place, 'Fly up to the flat tops of the mountains');

  const target = (kind, dx, dz, more = {}) => room.add('targets', { ...more, kind, at: [ox + dx, oy + 0.1, oz + dz] });
  target('giant-dummy', 14, 26, { note: 'snowy mountains: a giant on the ice', turn: 180, moveTo: [ox - 8, oy + 0.1, oz + 6], moveTime: 7 });
  target('giant-dummy', -44, 60, { turn: 180 });
  target('giant-dummy', 48, 52, { turn: 180 });
  for (let i = 0; i < 6; i++) target('samurai-dummy', -40 + i * 4, -20, { turn: 180 });
  for (let i = 0; i < 5; i++) target('spider-dummy', 30 + (i % 2) * 6, -8 + i * 6, { turn: 180 });
}

/** Two blocks of rock with a cap of snow, and smaller ones that lean against them. */
function peak(room, [x, y, z], wide, high, i, note) {
  const turn = Math.round(between(i, 60, 0, 90));
  const waist = high * 0.5;
  room.taper([x, y - 1, z], [wide, waist + 1, wide * 0.9], [wide * 0.62, wide * 0.56], 'mountain rock', { turn: [0, turn, 0], ...(note ? { note } : {}) });
  room.taper([x, y + waist, z], [wide * 0.62, high * 0.5, wide * 0.56], [18, 16], 'mountain rock', { turn: [0, turn, 0] });
  // The snow lies around the top like a shell, and its own top is where you land.
  const from = 0.52;
  const at = (share) => [MathUtils.lerp(wide * 0.62, 18, share) + 1.4, MathUtils.lerp(wide * 0.56, 16, share) + 1.4];
  const [low, up] = [at(from), at(1)];
  room.taper([x, y + waist + high * 0.5 * from, z], [low[0], high * 0.5 * (1 - from) + 0.8, low[1]], [up[0], up[1]], 'snow', { turn: [0, turn, 0] });
  for (let n = 0; n < 4; n++) {
    const angle = MathUtils.degToRad(turn + n * 90 + between(i * 4 + n, 61, -20, 20));
    const [size, tall] = [wide * between(i * 4 + n, 62, 0.34, 0.5), high * between(i * 4 + n, 63, 0.3, 0.62)];
    const [px, pz] = [x + Math.sin(angle) * wide * 0.42, z + Math.cos(angle) * wide * 0.42];
    room.taper([px, y - 1, pz], [size, tall, size * 0.8], [size * 0.3, size * 0.22], 'mountain rock', { turn: [0, Math.round(MathUtils.radToDeg(angle)), 0] });
    room.taper([px, y - 1 + tall * 0.7, pz], [size * 0.51 + 0.8, tall * 0.3 + 0.5, size * 0.394 + 0.8], [size * 0.3 + 0.6, size * 0.22 + 0.6], 'snow', { turn: [0, Math.round(MathUtils.radToDeg(angle)), 0] });
  }
}

function fir(room, [x, y, z], high, i) {
  room.post([x, y - 0.3, z], high * 0.035, high * 0.3, 'dead wood');
  for (let n = 0; n < 3; n++) {
    const [wide, from] = [high * (0.46 - n * 0.11), y + high * (0.2 + n * 0.24)];
    const turn = [0, (i * 37 + n * 45) % 90, 0];
    room.taper([x, from, z], [wide, high * 0.34, wide], [wide * 0.12, wide * 0.12], 'fir needles', { ...flat, turn });
    if ((i + n) % 3 > 0) room.taper([x, from + high * 0.17, z], [wide * 0.6, high * 0.18, wide * 0.6], [wide * 0.12, wide * 0.12], 'snow', { ...flat, turn });
  }
}

function cabin(room, [x, y, z]) {
  room.box([x, y - 0.5, z], [9, 4.6, 7], 'dark wood', { note: 'cabin' });
  room.taper([x, y + 4, z], [11, 3.4, 9], [11, 0.4], 'planks');
  room.taper([x, y + 4.4, z], [10.6, 3.4, 8.7], [10.6, 0.6], 'snow', flat);
  for (const dx of [-2.6, 2.6]) room.box([x + dx, y + 1.4, z], [1.6, 1.5, 7.14], 'amber window', flat);
  room.box([x, y, z - 3.5], [1.4, 2.5, 0.3], 'planks', flat);
  room.box([x + 3, y + 3.6, z + 1.6], [1.2, 5, 1.2], 'stone');
  room.add('smoke', { at: [x + 3, y + 9, z + 1.6], push: [3, 7, 1], size: 1.6 });
}

// The volcano.

const RING = { pieces: 14, radius: 76, high: 60, deep: 100, rim: 14 };
const LAVA_LAKE = 21;

function buildVolcano(room, place) {
  const [ox, oy, oz] = place.at;
  const hot = room.basics.field.hot;
  room.post([ox, -2, oz], 172, 2 + oy, 'ash rock', { note: 'VOLCANO: its ground' });
  const { pieces, radius, high, deep, rim } = RING;
  for (let i = 0; i < pieces; i++) {
    const angle = (i * 360) / pieces;
    const [dx, dz] = [Math.sin(MathUtils.degToRad(angle)), Math.cos(MathUtils.degToRad(angle))];
    const tall = high + between(i, 70, -5, 6);
    room.taper([ox + dx * radius, oy - 1, oz + dz * radius], [60, tall + 1, deep], [41, rim], 'ash rock', { turn: [0, angle, 0], ...(i === 0 ? { note: 'the ring around the crater' } : {}) });
    // Rocks that lean against the outside.
    const out = radius + 44 + between(i, 71, -4, 8);
    const [wide, up] = [between(i, 72, 14, 24), between(i, 73, 10, 24)];
    const side = MathUtils.degToRad(angle + 12);
    room.taper([ox + Math.sin(side) * out, oy - 1, oz + Math.cos(side) * out], [wide, up, wide], [wide * 0.3, wide * 0.24], 'ash rock', { turn: [0, i * 29, 0] });
  }
  room.post([ox, oy - 1, oz], 46, LAVA_LAKE - 5 - oy + 1, 'ash rock', { note: 'floor of the crater' });
  room.post([ox, LAVA_LAKE - 4, oz], 46, 4, 'lava field', { ...flat, note: 'the lake of lava' });
  hot.push({ at: [ox, LAVA_LAKE, oz], size: [92, 92] });
  // Islands in the lava, for whoever gets out here.
  for (const [dx, dz, wide, turn] of [[0, 0, 26, 12], [-22, 14, 9, 40], [20, -18, 10, 66], [16, 22, 7, 20]]) {
    room.taper([ox + dx, LAVA_LAKE - 6, oz + dz], [wide * 1.25, 7.4, wide * 1.2], [wide, wide * 0.9], 'ash rock', { turn: [0, turn, 0] });
  }
  for (const [dx, dz] of [[-16, -20], [24, 8], [-6, 30]]) room.add('smoke', { at: [ox + dx, LAVA_LAKE, oz + dz], push: [6, 50, 4], size: 6, kind: 'ash' });
  room.add('smoke', { at: [ox, high + 6, oz], push: [60, 120, 26], size: 17, kind: 'ash' });

  // Lava runs down the outside and across the land.
  const slope = Math.atan2(high, (deep - rim) / 2);
  for (const [i, angle] of [38, 142, 218, 322].entries()) {
    const [dx, dz] = [Math.sin(MathUtils.degToRad(angle)), Math.cos(MathUtils.degToRad(angle))];
    const at = (out, up) => [ox + dx * out, up, oz + dz * out];
    const length = Math.hypot(high, (deep - rim) / 2) + 5;
    const middle = at(radius + rim / 2 + (deep - rim) / 4 + 0.7, oy + high / 2);
    room.box(plus(middle, 0, -0.6, 0), [6.5, 1.2, length], 'lava field', { ...flat, turn: tilted(angle, MathUtils.radToDeg(slope)), ...(i === 0 ? { note: 'rivers of lava' } : {}) });
    const [start, end] = [radius + deep / 2 - 4, 168];
    const river = at((start + end) / 2, oy - 0.6);
    room.box(river, [8, 0.75, end - start], 'lava field', { ...flat, turn: [0, angle, 0] });
    hot.push({ at: [river[0], oy + 0.15, river[2]], size: [8, end - start], turn: angle });
    for (const side of [-1, 1]) {
      for (let n = 0; n < 6; n++) {
        const out = MathUtils.lerp(start + 6, end - 2, n / 5);
        const across = side * (4.9 + between(i * 12 + n, 74 + side, 0, 1.2));
        const wide = between(i * 12 + n, 77 + side, 2, 4.4);
        room.taper([ox + dx * out + dz * across, oy - 0.6, oz + dz * out - dx * across], [wide, wide * 0.55, wide], [wide * 0.5, wide * 0.4], 'ash rock', { turn: [0, n * 41, 0] });
      }
    }
  }
  // Burned trees and columns of black stone.
  for (let i = 0; i < 40; i++) {
    const [angle, out] = [i * 137.5, between(i, 80, 134, 164)];
    const [x, z] = [ox + Math.sin(MathUtils.degToRad(angle)) * out, oz + Math.cos(MathUtils.degToRad(angle)) * out];
    if (Math.hypot(x - place.landing[0], z - place.landing[2]) < 20) continue;
    if (i % 3) room.add('trees', { at: [x, oy, z], height: between(i, 81, 4, 8), turn: (i * 53) % 360 });
    else room.taper([x, oy - 1, z], [3.4, between(i, 82, 5, 13), 3], [1.8, 1.6], 'ash rock', { turn: [between(i, 83, -8, 8), i * 40, between(i, 84, -8, 8)] });
  }
  landingPlace(room, place, 'Do not walk into the lava. The Eva can');

  const target = (kind, dx, dz, more = {}) => room.add('targets', { ...more, kind, at: [ox + dx, oy, oz + dz] });
  target('giant-dummy', 146, -34, { note: 'volcano: giants at its foot', turn: -90 });
  target('giant-dummy', 146, 34, { turn: -90 });
  target('giant-dummy', 0, 154, { turn: 180 });
  for (let i = 0; i < 6; i++) target('dummy', 134, -10 + i * 4, { turn: -90 });
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    room.add('targets', { kind: i % 2 ? 'drone-dummy' : 'balloon-mine-dummy', at: [ox + Math.cos(angle) * 34, 78 + (i % 3) * 7, oz + Math.sin(angle) * 34], turn: -90 });
  }
}

// The sky islands.

/** Where they are from the middle, how high their grass is, and their width and depth. */
const ISLES = [
  [0, 0, 0, 78, 66],
  [76, -30, 16, 46, 42],
  [-74, 32, -10, 50, 46],
  [-60, -64, 28, 44, 42],
  [44, 72, 8, 42, 38],
  [14, -96, 44, 38, 36],
  [98, 46, -8, 34, 34],
];

function buildIslands(room, place) {
  const [ox, oy, oz] = place.at;
  ISLES.forEach(([dx, dz, up, wide, deep], i) => {
    const at = [ox + dx, oy + up, oz + dz];
    isle(room, at, wide, deep, i, i === 0 ? 'SKY ISLANDS' : undefined);
    const count = i === 0 ? 14 : 7;
    for (let n = 0; n < count; n++) {
      // They stand around the edge, so that there is space in the middle.
      const angle = (n / count) * Math.PI * 2 + i;
      const [tx, tz] = [Math.cos(angle) * wide * 0.4, Math.sin(angle) * deep * 0.4];
      if (n % 3 === 2) room.taper(plus(at, tx, -0.5, tz), [3, 2.2, 2.6], [1.4, 1], 'field rock', { turn: [0, n * 50, 0] });
      else blossomTree(room, plus(at, tx, 0, tz), between(i * 20 + n, 90, 4.5, 8), i * 20 + n);
    }
  });
  // Small rocks drift around them.
  for (let i = 0; i < 22; i++) {
    const [angle, out] = [i * 2.4, between(i, 91, 50, 122)];
    const size = between(i, 92, 2, 7);
    const at = [ox + Math.cos(angle) * out, oy + between(i, 93, -34, 52), oz + Math.sin(angle) * out];
    room.taper(at, [size * 0.3, size * 0.9, size * 0.3], [size, size * 0.9], 'field rock', { turn: [0, i * 33, 0] });
    room.taper(plus(at, 0, size * 0.9, 0), [size, 0.4, size * 0.9], [size * 0.9, size * 0.8], 'moss', { turn: [0, i * 33, 0] });
  }
  temple(room, plus(place.at, -20, 0, -14));
  windmill(room, [ox + 76, oy + 16, oz - 30]);
  // Water falls from the edges and turns to mist.
  waterfall(room, [ox + 10, oy, oz + 33.4], 40, 5);
  waterfall(room, [ox - 74, oy - 10, oz + 55.4], 30, 4);
  waterfall(room, [ox - 60, oy + 28, oz - 42.6], 34, 3);
  bridge(room, [ox + 37.6, oy, oz - 12], [ox + 54, oy + 16, oz - 24]);
  bridge(room, [ox - 37.6, oy, oz + 14], [ox - 51, oy - 10, oz + 24]);
  bridge(room, [ox + 22, oy, oz + 31.6], [ox + 34, oy + 8, oz + 54.4]);
  landingPlace(room, place, 'Do not look down');

  const target = (kind, dx, up, dz, more = {}) => room.add('targets', { ...more, kind, at: [ox + dx, oy + up, oz + dz] });
  target('giant-dummy', -74, -10, 32, { note: 'sky islands', turn: 90 });
  target('giant-dummy', 14, 44, -96, { turn: 0 });
  for (let i = 0; i < 5; i++) target('samurai-dummy', -68 + i * 4, 28, -64, { turn: 0 });
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    target(i % 2 ? 'drone-dummy' : 'balloon-mine-dummy', Math.cos(angle) * 62, 34 + (i % 4) * 8, Math.sin(angle) * 62, { turn: 0 });
  }
}

/** Grass on a rock that gets thinner downwards. */
function isle(room, [x, y, z], wide, deep, i, note) {
  const turn = [0, 0, 0];
  const thick = wide * 0.24;
  room.taper([x, y - 2.4, z], [wide * 0.96, 2.4, deep * 0.96], [wide * 0.94, deep * 0.94], 'moss', { turn, ...(note ? { note } : {}) });
  room.taper([x, y - 2 - thick, z], [wide * 0.72, thick, deep * 0.7], [wide, deep], 'field rock', { turn });
  room.taper([x + wide * 0.04, y - 2 - thick - wide * 0.34, z], [wide * 0.14, wide * 0.34, deep * 0.12], [wide * 0.66, deep * 0.62], 'field rock', { turn: [0, 14, 0] });
  for (let n = 0; n < 5; n++) {
    const angle = (n / 5) * Math.PI * 2 + i * 0.7;
    const size = wide * between(i * 5 + n, 95, 0.2, 0.32);
    const high = size * between(i * 5 + n, 96, 0.9, 1.6);
    room.taper([x + Math.cos(angle) * wide * 0.27, y - 4 - thick * 0.6 - high, z + Math.sin(angle) * deep * 0.27], [size * 0.16, high, size * 0.16], [size, size * 0.9], 'field rock', { turn: [0, n * 40, 0] });
  }
}

function blossomTree(room, [x, y, z], high, i) {
  room.post([x, y - 0.3, z], high * 0.045, high * 0.62, 'dark wood');
  for (const [dx, up, dz, size] of [[0, 0.78, 0, 0.62], [0.22, 0.62, 0.1, 0.42], [-0.2, 0.66, -0.14, 0.44]]) {
    room.ball([x + dx * high, y + up * high, z + dz * high], [size * high, size * high * 0.66, size * high], i % 4 ? 'blossom' : 'moss', flat);
  }
}

/** Two rings of pillars, some of them broken, around a gong. */
function temple(room, [x, y, z]) {
  room.post([x, y - 0.4, z], 9.4, 0.9, 'stone', { note: 'old temple' });
  room.post([x, y + 0.4, z], 8, 0.5, 'stone');
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const [px, pz] = [x + Math.cos(angle) * 6.8, z + Math.sin(angle) * 6.8];
    const high = i % 3 === 1 ? 3.2 : 7;
    room.post([px, y + 0.8, pz], 0.65, high, 'plaster');
    if (high > 5) room.box([px, y + 7.8, pz], [1.8, 0.6, 1.8], 'gold screen');
  }
  room.add('rings', { at: [x, y + 4, z], radius: 2.4, thickness: 0.3, material: 'gold screen', turn: [0, 40, 0] });
  room.ball([x, y + 4, z], [1.6, 1.6, 1.6], 'turbine light', flat);
  room.post([x, y + 0.8, z], 0.5, 1, 'stone');
}

function windmill(room, [x, y, z]) {
  room.taper([x + 12, y - 0.4, z - 8], [6, 12, 6], [3.6, 3.6], 'plaster', { note: 'windmill' });
  room.taper([x + 12, y + 11.4, z - 8], [4.8, 3, 4.8], [0.4, 0.4], 'roof tiles');
  room.add('propellers', { at: [x + 12, y + 10.4, z - 5.2], radius: 6.4, blades: 4, spin: 26, material: 'canvas' });
}

function waterfall(room, [x, y, z], high, wide) {
  room.box([x, y - high, z], [wide, high + 0.1, 0.7], 'hot water', { ...flat, note: 'waterfall' });
  room.box([x, y - 0.3, z - 5.6], [wide, 0.42, 11], 'hot water', flat);
  room.add('smoke', { at: [x, y - high, z], push: [2, -9, 1], size: wide * 0.8 });
}

/** Planks from one island to another. You can walk over them. */
function bridge(room, from, to) {
  const way = to.map((value, i) => value - from[i]);
  const length = Math.hypot(...way);
  const [yaw, tilt] = [MathUtils.radToDeg(Math.atan2(way[0], way[2])), MathUtils.radToDeg(-Math.asin(way[1] / length))];
  const middle = from.map((value, i) => (value + to[i]) / 2);
  room.box(plus(middle, 0, -0.3, 0), [2.6, 0.3, length + 3], 'planks', { turn: tilted(yaw, tilt), note: 'bridge' });
  const [sx, sz] = [Math.cos(MathUtils.degToRad(yaw)) * 1.3, -Math.sin(MathUtils.degToRad(yaw)) * 1.3];
  for (const side of [-1, 1]) {
    rod(room, plus(from, sx * side, 1.1, sz * side), plus(to, sx * side, 1.1, sz * side), 0.07, 'bamboo', flat);
    for (const [end, up] of [[from, 0], [to, 0]]) room.post(plus(end, sx * side, up - 0.6, sz * side), 0.12, 1.9, 'dark wood', flat);
  }
}
