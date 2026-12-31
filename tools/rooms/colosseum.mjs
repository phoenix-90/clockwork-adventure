import { between, flat, landingPlace, plus, rod } from './placeParts.mjs';

// The colosseum, with the trial: five waves of targets against the clock. See `Trial` in src/mech/Trial.ts.

/** The radius of the sand in the middle. */
const SAND = 63;
/** From the inside to the outside: where each row of the stands begins and ends, and how high it is. */
const ROWS = [[SAND, 73, 7.5], [73, 83, 14.5], [83, 93, 21.5]];
const WALL = { from: 93, to: 99, high: 36 };
/** Of each quarter, from gate to gate, in degrees. */
const QUARTER = { from: 12.5, to: 77.5, pieces: 6 };
const PIECE = (QUARTER.to - QUARTER.from) / QUARTER.pieces;

const radians = (degrees) => (degrees * Math.PI) / 180;

export function buildColosseum(room, place) {
  const [ox, oy, oz] = place.at;
  room.basics.field.trial = { plate: { at: [ox, oy + 0.06, oz], radius: 8 }, reach: 112, quest: 'colosseum' };
  room.post([ox, -2, oz], 152, 2 + oy, 'sandstone', { note: 'COLOSSEUM: its ground' });
  room.post([ox, oy - 0.5, oz], SAND + 0.5, 0.56, 'arena sand', { ...flat, note: 'sand of the arena' });
  room.post([ox, oy - 0.5, oz], 11, 0.6, 'hazard', { ...flat, note: 'around the plate that starts the trial. The plate itself is `trial` in the field' });
  room.post([ox, oy - 0.5, oz], 9.6, 0.62, 'dark bronze', flat);

  /** A point at this angle around the middle. 0 is towards +Z. */
  const around = (degrees, out, up = 0) => [ox + Math.sin(radians(degrees)) * out, oy + up, oz + Math.cos(radians(degrees)) * out];
  let i = 0;
  for (let quarter = 0; quarter < 4; quarter++) {
    for (let n = 0; n < QUARTER.pieces; n++) stands(room, around, quarter * 90 + QUARTER.from + (n + 0.5) * PIECE, i++);
    gate(room, around, quarter * 90, quarter);
  }
  // Steam engines at the four corners turn the cogs on the wall.
  for (let quarter = 0; quarter < 4; quarter++) engine(room, around, quarter * 90 + 45);
  // Gratings in the sand, where the targets of the trial come up.
  for (let n = 0; n < 8; n++) {
    room.post(plus(around(n * 45 + 22.5, 40), 0, -0.5, 0), 4.6, 0.58, 'dark bronze', { ...flat, ...(n === 0 ? { note: 'gratings in the sand' } : {}) });
    room.post(plus(around(n * 45 + 22.5, 40), 0, -0.5, 0), 4, 0.6, 'grate', flat);
  }
  // Lamps along the way from the landing place to the gate.
  for (let n = 0; n < 4; n++) {
    for (const side of [-1, 1]) {
      const [x, z] = [ox + 106 + n * 12, oz + side * 15];
      room.post([x, oy, z], 1, 6, 'sandstone');
      room.post([x, oy + 6, z], 1.5, 0.6, 'dark bronze');
      room.ball([x, oy + 7.6, z], [2, 2.6, 2], 'lantern', flat);
    }
  }
  landingPlace(room, place, 'Step on the plate in the middle with the Eva\nBeat five waves as fast as you can');

  const target = (kind, at, more = {}) => room.add('targets', { ...more, kind, at });
  for (let n = 0; n < 8; n++) target('dummy', [ox + 112 + (n % 4) * 4, oy, oz + 40 + Math.floor(n / 4) * 5], { ...(n === 0 ? { note: 'colosseum: outside, to warm up' } : {}), turn: 90 });
  target('giant-dummy', [ox + 122, oy, oz - 42], { turn: 90 });
  target('giant-dummy', [ox + 96, oy, oz + 86], { turn: 45 });
  buildWaves(target, around);
}

/** They stand on the sand around the plate. Some walk to and fro. */
function buildWaves(target, around) {
  /** Everybody looks to the middle. */
  const giant = (wave, degrees, out, more = {}) => target('giant-dummy', around(degrees, out), { ...more, turn: degrees + 180, wave });
  const walker = (wave, degrees, out, way, time, more = {}) => giant(wave, degrees, out, { ...more, moveTo: around(degrees + way, out), moveTime: time });
  const flock = (wave, kind, count, out, up) => {
    for (let n = 0; n < count; n++) target(kind, around((n / count) * 360 + 10, out, up + (n % 3) * 5), { turn: (n / count) * 360 + 190, wave });
  };
  for (const degrees of [0, 120, 240]) giant(1, degrees, 40, degrees ? {} : { note: 'colosseum: the waves of the trial' });
  for (const degrees of [45, 135, 225, 315]) walker(2, degrees, 42, 34, 4);
  for (const degrees of [90, 210, 330]) giant(3, degrees, 46);
  flock(3, 'drone-dummy', 8, 38, 20);
  for (const degrees of [0, 60, 120, 180, 240, 300]) walker(4, degrees, degrees % 120 ? 34 : 50, degrees % 120 ? 40 : -34, 3);
  for (let n = 0; n < 8; n++) target('samurai-dummy', around(n * 45 + 20, 24), { turn: n * 45 + 200, wave: 4 });
  for (const degrees of [22, 67, 112, 157, 202, 247, 292, 337]) walker(5, degrees, 48, 30, 2.4);
  for (const degrees of [0, 120, 240]) walker(5, degrees, 30, -50, 3);
  flock(5, 'balloon-mine-dummy', 6, 42, 24);
}

/** One piece of the stands with its part of the wall behind it. */
function stands(room, around, degrees, i) {
  const turn = [0, degrees, 0];
  const wideAt = (out) => 2 * out * Math.tan(radians(PIECE / 2)) + 0.25;
  ROWS.forEach(([from, to, high], row) => {
    const [middle, deep] = [(from + to) / 2, to - from];
    room.box(plus(around(degrees, middle), 0, -1, 0), [wideAt(to), high + 1, deep], 'sandstone', { turn, ...(i + row === 0 ? { note: 'stands' } : {}) });
    room.box(around(degrees, from + 0.5, high), [wideAt(from + 1), 1, 1], 'dark bronze', { ...flat, turn });
    // Benches, with somebody on them.
    for (let bench = 0; bench < 2; bench++) {
      const out = from + 4 + bench * 3.4;
      room.box(around(degrees, out, high), [wideAt(out) - 1.6, 0.9 + bench * 1.2, 1.9], 'planks', { ...flat, turn });
      for (let seat = 0; seat < 3; seat++) {
        const n = i * 18 + row * 6 + bench * 3 + seat;
        if (between(n, 320, 0, 1) < 0.34) continue;
        spectator(room, around(degrees + (seat - 1) * PIECE * 0.27 + between(n, 321, -0.8, 0.8), out, high + 0.9 + bench * 1.2), degrees, n);
      }
    }
  });
  // The front wall, with a stripe of copper.
  room.box(around(degrees, SAND - 0.15, 4.6), [wideAt(SAND), 1, 0.5], 'copper', { ...flat, turn });

  const { from, to, high } = WALL;
  const middle = (from + to) / 2;
  room.box(plus(around(degrees, middle), 0, -1, 0), [wideAt(to), high + 1, to - from], 'sandstone', { turn });
  room.box(around(degrees, middle, high), [wideAt(to + 0.8), 1.4, to - from + 1.6], 'dark bronze', { turn });
  room.box(around(degrees, middle, high * 0.5), [wideAt(to + 0.4), 1, to - from + 0.8], 'brass', { ...flat, turn });
  for (const side of [-1, 1]) {
    room.box(around(degrees + side * PIECE * 0.26, middle, high + 1.4), [3, 2.4, 3], 'sandstone', { turn });
    // Arches with light behind them, on the outside.
    for (const up of [3, 21.5]) {
      const at = around(degrees + side * PIECE * 0.25, to + 0.02, up);
      room.box(at, [5.6, 9, 0.6], up > 10 ? 'amber window' : 'dark bronze', { ...flat, turn });
      room.ball(plus(at, 0, 9, 0), [5.6, 5.6, 0.6], up > 10 ? 'amber window' : 'dark bronze', { ...flat, turn });
    }
  }
  room.post(plus(around(degrees + PIECE / 2, to), 0, -1, 0), 1.3, high + 1, 'copper');
  if (i % 2 === 0) banner(room, around, degrees, i);
  else {
    const at = around(degrees, 66, ROWS[0][2]);
    room.post(at, 0.7, 2.6, 'dark bronze', flat);
    room.post(plus(at, 0, 2.4, 0), 1.5, 0.7, 'brass', flat);
    room.ball(plus(at, 0, 4.1, 0), [2, 2.8, 2], 'lantern', flat);
  }
}

/** It hangs on the inside of the wall, and a flag flies above it. */
function banner(room, around, degrees, i) {
  const turn = [0, degrees, 0];
  const cloth = ['red canvas', 'blue canvas', 'amber canvas'][(i / 2) % 3];
  const out = WALL.from - 0.35;
  room.box(around(degrees, out, 24), [6, 10.6, 0.25], cloth, { ...flat, turn });
  room.box(around(degrees, out - 0.1, 34.4), [7, 0.5, 0.6], 'brass', { ...flat, turn });
  room.cog(around(degrees, out - 0.4, 29.5), 1.9, 10, 0, 'brass', turn);
  const pole = around(degrees, 96, WALL.high + 1.4);
  room.post(pole, 0.22, 13, 'dark bronze', flat);
  room.box(plus(pole, 2.6, 9, 0.6), [5.2, 3.4, 0.16], cloth, { ...flat, turn: [0, -14, 4] });
}

/** Little clockwork people. They only watch. */
function spectator(room, at, degrees, n) {
  const coat = ['copper', 'teal paint', 'red paint', 'brass', 'violet paint', 'rust plates'][n % 6];
  room.taper(at, [1, 1.5, 0.8], [0.66, 0.5], coat, { ...flat, turn: [0, degrees, 0] });
  room.ball(plus(at, 0, 1.9, 0), [0.74, 0.78, 0.74], n % 3 ? 'brass' : 'copper', flat);
  if (n % 4 === 0) room.post(plus(at, 0, 2.15, 0), 0.32, 0.6, 'dark bronze', flat);
}

/** Two towers with a beam across, high enough for the mech. */
function gate(room, around, degrees, quarter) {
  const turn = [0, degrees, 0];
  for (const side of [-1, 1]) {
    // Turned like the gate, so that the way through is straight.
    const at = (out, up) => plus(around(degrees, out, up), side * 16.6 * Math.cos(radians(degrees)), 0, -side * 16.6 * Math.sin(radians(degrees)));
    room.box(plus(at(88, 0), 0, -1, 0), [7, 47, 30], 'sandstone', { turn, ...(quarter === 0 && side < 0 ? { note: 'gates' } : {}) });
    for (const up of [10, 28, 44]) room.box(at(88, up), [7.8, 1.2, 30.8], 'brass', { ...flat, turn });
    room.taper(at(88, 46), [8.4, 7, 31], [3, 25], 'jade tiles', { turn });
    room.box(at(103.05, 14), [3.2, 9, 0.4], 'amber window', { ...flat, turn });
    room.post(at(100, 53), 0.24, 11, 'dark bronze', flat);
  }
  room.box(around(degrees, 97, 32), [27, 6, 9], 'dark bronze', { turn });
  room.box(around(degrees, 97, 38), [29, 1.4, 11], 'brass', { turn });
  // The bars of the gate are pulled up.
  for (let n = -5; n <= 5; n++) room.box(plus(around(degrees, 91.6, 28.6), n * 2.4 * Math.cos(radians(degrees)), 0, -n * 2.4 * Math.sin(radians(degrees))), [0.5, 9, 0.5], 'iron', { ...flat, turn });
  room.cog(around(degrees, 102.4, 40), 8.4, 20, quarter % 2 ? 14 : -14, 'brass', turn);
  room.cog(around(degrees, 103.4, 40), 4, 12, quarter % 2 ? -22 : 22, 'copper', turn);
  room.cog(around(degrees, 90.6, 41), 6.4, 16, quarter % 2 ? 14 : -14, 'copper', turn);
}

function engine(room, around, degrees) {
  const turn = [0, degrees, 0];
  room.box(plus(around(degrees, 110), 0, -1, 0), [24, 12, 16], 'brick', { turn, ...(degrees === 45 ? { note: 'steam engines behind the wall' } : {}) });
  room.box(around(degrees, 110, 11), [25.4, 1.2, 17.4], 'dark bronze', { turn });
  for (const side of [-4, 4]) {
    const at = around(degrees + side, 112, 12);
    room.post(at, 2.2, 22, 'copper');
    room.post(plus(at, 0, 20, 0), 2.7, 2.4, 'brass');
    room.add('smoke', { at: plus(at, 0, 23, 0), push: [9, 17, 4], size: 5 });
  }
  room.box(around(degrees, 118.1, 2), [10, 5, 0.5], 'amber window', { ...flat, turn });
  for (const [side, up, radius, teeth, spin, material] of [[-3.6, 23, 6.6, 18, 12, 'brass'], [3.2, 26.4, 5, 14, -15.4, 'copper'], [0, 14.6, 4, 11, -19.6, 'dark bronze']]) room.cog(around(degrees + side, 100, up), radius, teeth, spin, material, turn);
  rod(room, around(degrees - 7, 104, 6), around(degrees + 7, 104, 6), 0.8, 'copper', flat);
}
