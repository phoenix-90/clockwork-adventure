/** What you see of the clocktower from outside, and the way to its door. Nearly all of it is only to look at. */
import { MathUtils } from 'three';
import { clockFace } from './clockParts.mjs';
import { gasLamp } from './bridgeParts.mjs';
import { cloud, scatter } from './scenery.mjs';
import { BELL, CLOCK, HUB, ROOF, STARS } from './skyclock.mjs';
import { OUTSIDE } from './storeyParts.mjs';
import { balcony, coil, distantSpire, gauge, railing, spokedCog, wallPipe } from './towerParts.mjs';

const BOTH_SIDES = [-1, 1];
const SHOW_ONLY = { solid: false };
/** The tops of the clouds. Falling ends just below them. */
const CLOUD_TOPS = -19;
/** The bridge between the station where you start and the yard in front of the tower, along z. */
const STATION = [44, 62];
const YARD = [15, 31];
/** The lower ledges around the tower, just under some of the heights that a storey can have. */
const [FIRST_LEDGE, SECOND_LEDGE, THIRD_LEDGE, FOURTH_LEDGE] = [12, 24, 42, 60];
/** The glass dome of the living rooms can be at any height on this part of the left and the right wall. */
const isAtDome = (turn, along) => Math.abs(turn) === 90 && Math.abs(along + Math.sign(turn) * 7) < 2.2;
/** The second tower, behind the left shoulder of the first. */
const TWIN = { x: -31, z: -12, half: 6.5, top: 116 };

export function buildSurroundings(room) {
  for (let i = 0; i < 56; i++) {
    const wide = 34 + scatter(i, 1) * 34;
    const high = 9 + scatter(i, 2) * 6;
    const at = [(i % 8) * 28 - 98 + scatter(i, 3) * 16, CLOUD_TOPS - high / 2 - scatter(i, 4) * 3, 118 - Math.floor(i / 8) * 34 + scatter(i, 5) * 16];
    room.ball(at, [wide, high, wide * (0.6 + scatter(i, 6) * 0.4)], 'cloud', { ...(i === 0 ? { note: 'sea of clouds' } : {}), ...SHOW_ONLY });
  }
  [[60, 10, 20], [-62, 30, 30], [44, 52, -40], [-52, 58, 14], [-64, 92, -6], [50, 84, -24]].forEach((at, i) => cloud(room, at, 1.1, i === 0 ? { note: 'clouds around the tower' } : {}));
  // The city in the haze, each house of it on a rock of its own.
  const spires = [
    [-34, -4, -58, 9, 62], [30, -8, -56, 10, 70], [0, -10, -74, 12, 84], [-62, -6, -34, 8, 52], [58, -4, -38, 9, 58], [66, -8, 2, 8, 46],
    [-66, -10, 4, 9, 54], [52, -10, 34, 6, 34], [-50, -8, 40, 6, 36], [-18, -12, -70, 7, 48], [44, -12, -70, 7, 54],
  ];
  spires.forEach(([x, y, z, wide, high], i) => distantSpire(room, [x, y, z], [wide, high], i, i === 0 ? { note: 'city in the haze' } : {}));

  buildStation(room);
  buildYard(room);
}

function lattice(room, [left, right], [front, back], more = {}) {
  room.box([(left + right) / 2, -0.5, (front + back) / 2], [right - left, 0.5, back - front], 'cobbles', more);
  room.box([(left + right) / 2, -1.1, (front + back) / 2], [right - left + 0.5, 0.7, back - front + 0.5], 'dark bronze', SHOW_ONLY);
}

/** Rails in front of the tower, for a train that comes along x. They are flat, so that nobody trips. */
function railsAlongX(room, z, [from, to], more = {}) {
  for (const side of BOTH_SIDES) room.box([(from + to) / 2, 0, z + side * 0.9], [to - from, 0.09, 0.16], 'iron', { ...SHOW_ONLY, ...(side < 0 ? more : {}) });
  for (let x = from + 0.6; x < to; x += 1.4) room.box([x, 0, z], [0.45, 0.045, 2.9], 'dark wood', SHOW_ONLY);
}

function buildStation(room) {
  const [front, back] = STATION;
  lattice(room, [-9, 9], STATION, { note: 'station: where you start' });
  room.taper([0, -13, (front + back) / 2], [7, 12, 7], [17, 17], 'mountain rock', SHOW_ONLY);
  room.add('safeZones', { note: 'the whole station', at: [0, -0.4, (front + back) / 2 + 0.1], size: [18.4, 8, back - front + 0.2] });
  room.add('shops', { at: [-6.4, 0, 57], turn: -90 });
  room.add('workbenches', { at: [-6.4, 0, 52.6], turn: -90 });
  room.add('checkpoints', { at: [0, 0, 52], radius: 5 });
  for (const side of BOTH_SIDES) {
    railing(room, 0, [side * 8.8, front + 0.2], [side * 8.8, back - 0.2]);
    railing(room, 0, [side * 2.8, front + 0.2], [side * 8.8, front + 0.2]);
    gasLamp(room, [side * 3.6, 0, front + 1.4], side > 0);
  }
  railing(room, 0, [-8.8, back - 0.2], [8.8, back - 0.2]);
  // An engine that keeps the station warm.
  room.pipe([6.6, 1.5, 55], 5, 'z', 1.1, 'copper', { note: 'station: engine' });
  for (const z of [53, 55, 57]) room.pipe([6.6, 1.5, z], 0.3, 'z', 1.2, 'brass', SHOW_ONLY);
  room.box([6.6, 0, 55], [1.8, 0.7, 4.4], 'dark bronze');
  spokedCog(room, [5.3, 1.6, 56.6], 1.1, 40, 'gold', [0, 90, 0]);
  gauge(room, [5.5, 2, 53.6], 0.4, 'x-', 30);
  room.post([7, 2.4, 53.4], 0.26, 1.7, 'dark bronze', SHOW_ONLY);
  room.add('smoke', { at: [7, 4.2, 53.4], push: [4, 4, 2], size: 0.45 });

  // The bridge to the yard.
  const [near, far] = [YARD[1], front];
  room.box([0, -0.5, (near + far) / 2], [4.6, 0.5, far - near], 'planks', { note: 'bridge to the tower' });
  for (const side of BOTH_SIDES) {
    room.box([side * 2.3, -1.3, (near + far) / 2], [0.3, 1.3, far - near], 'dark bronze', SHOW_ONLY);
    railing(room, 0, [side * 2.2, near], [side * 2.2, far]);
    // The arch below it.
    for (let i = 0; i < 6; i++) {
      const [a, b] = [(i / 6) * Math.PI, ((i + 1) / 6) * Math.PI];
      const point = (angle) => [-1.4 - (1 - Math.sin(angle)) * 4, (near + far) / 2 - Math.cos(angle) * (far - near) * 0.5];
      const [[y0, z0], [y1, z1]] = [point(a), point(b)];
      const length = Math.hypot(y1 - y0, z1 - z0) + 0.15;
      room.box([side * 2, (y0 + y1) / 2 - 0.17, (z0 + z1) / 2], [0.3, 0.34, length], 'dark bronze', { ...SHOW_ONLY, turn: [-MathUtils.radToDeg(Math.atan2(y1 - y0, z1 - z0)), 0, 0] });
    }
  }
}

function buildYard(room) {
  const [front, back] = YARD;
  lattice(room, [-20, 20], YARD, { note: 'yard in front of the tower' });
  room.taper([0, -14, 21], [26, 12.6, 10], [39, 15], 'mountain rock', SHOW_ONLY);
  railsAlongX(room, 25.4, [-20, 20], { note: 'yard: rails' });
  for (const side of BOTH_SIDES) {
    railing(room, 0, [side * 2.6, back - 0.2], [side * 19.8, back - 0.2]);
    railing(room, 0, [side * 19.8, front + 0.2], [side * 19.8, back - 0.2]);
    for (const x of [4.4, 13]) gasLamp(room, [side * x, 0, 29.4], x < 5);
    // Engines beside the door.
    const x = side * 13;
    room.pipe([x, 1.7, 18.4], 6, 'x', 1.4, side < 0 ? 'copper' : 'rose copper', side < 0 ? { note: 'yard: engines' } : {});
    for (const along of [-2.6, 0, 2.6]) room.pipe([x + along, 1.7, 18.4], 0.34, 'x', 1.52, 'brass', SHOW_ONLY);
    room.box([x, 0, 18.4], [5, 0.9, 2.2], 'dark bronze');
    spokedCog(room, [x + side * 1.4, 2.2, 20.1], 1.9, side * 22, 'brass');
    spokedCog(room, [x - side * 1.3, 1.5, 20.2], 1.2, side * -35, 'gold');
    for (const [i, along] of [-1.2, 1.2].entries()) gauge(room, [x + along, 3.7, 18.5], 0.5, 'z+', i * 70 - 40);
    room.post([x, 3, 18.4], 0.16, 0.7, 'brass', SHOW_ONLY);
    room.add('smoke', { at: [x + side * 2.2, 3.4, 18.4], push: [side * 1.6, 6, 1], size: 0.6 });
  }
  room.add('checkpoints', { at: [0, 0, 22], radius: 4 });
}

/** On a wall of the tower: what is `along` it, how far `up`, and how far `out`. `turn` is where the wall looks. */
const onWall = (turn, half = OUTSIDE, [midX, midZ] = [0, 0]) => {
  const angle = MathUtils.degToRad(turn);
  const [outX, outZ] = [Math.round(Math.sin(angle)), Math.round(Math.cos(angle))];
  return {
    at: (along, up, out) => [midX + outX * (half + out) + outZ * along, up, midZ + outZ * (half + out) - outX * along],
    size: (long, high, deep) => (outX === 0 ? [long, high, deep] : [deep, high, long]),
    axis: outX === 0 ? 'z' : 'x',
  };
};

export function buildTowerOutside(room) {
  const walls = [0, 90, 180, -90].map((turn) => ({ turn, ...onWall(turn) }));
  for (const { turn, at, size } of walls) {
    const front = turn === 0;
    // Ledges between the storeys, with little brackets below the wide ones.
    for (const [y, deep, high] of [[FIRST_LEDGE - 0.92, 0.7, 0.7], [SECOND_LEDGE - 1.02, 1.5, 0.8], [THIRD_LEDGE - 0.92, 0.7, 0.7], [FOURTH_LEDGE - 1.02, 1.5, 0.8], [STARS - 0.6, 0.8, 0.6], [CLOCK - 0.9, 1.7, 0.9], [BELL - 0.9, 1.6, 0.9]]) {
      room.box(at(0, y, deep / 2), size(2 * OUTSIDE + 2 * deep, high, deep), 'dark bronze', { ...SHOW_ONLY, ...(front && y < FIRST_LEDGE ? { note: 'outside: ledges' } : {}) });
      room.box(at(0, y + high, deep / 2), size(2 * OUTSIDE + 2 * deep + 0.3, 0.2, deep + 0.15), 'gold', SHOW_ONLY);
      if (deep > 1) for (let along = -13; along <= 13; along += 3.25) room.box(at(along, y - 1, 0.45), size(0.5, 1, 0.9), 'gold', SHOW_ONLY);
    }
    // Columns up the wall. The front leaves room for the door and the cogs.
    for (const along of [-14.2, -7.6, 7.6, 14.2]) {
      if (isAtDome(turn, along)) continue;
      const low = Math.abs(along) < 8 ? SECOND_LEDGE : 0;
      for (const [from, to] of [[low, SECOND_LEDGE - 1], [SECOND_LEDGE, THIRD_LEDGE - 1], [THIRD_LEDGE, FOURTH_LEDGE - 1], [FOURTH_LEDGE, CLOCK - 0.9], [CLOCK, BELL - 0.9]]) {
        if (to - from < 1) continue;
        room.box(at(along, from, 0.25), size(1.1, to - from, 0.5), 'dark bronze', SHOW_ONLY);
        room.box(at(along, from, 0.36), size(1.4, 0.9, 0.72), 'gold', SHOW_ONLY);
        room.box(at(along, to - 1, 0.36), size(1.4, 0.7, 0.72), 'gold', SHOW_ONLY);
      }
    }
    // Lit windows.
    const window = (along, y, wide, high) => {
      if (isAtDome(turn, along)) return;
      room.box(at(along, y, 0.06), size(wide, high, 0.12), 'amber window', SHOW_ONLY);
      room.box(at(along, y - 0.22, 0.16), size(wide + 0.5, 0.22, 0.32), 'gold', SHOW_ONLY);
      room.box(at(along, y + high, 0.12), size(wide + 0.5, 0.26, 0.24), 'gold', SHOW_ONLY);
    };
    for (const y of [1.7, 7.7]) for (const along of [-11, -6]) for (const side of BOTH_SIDES) window(along * side, y, 1.5, 2.4);
    for (const y of [25.7, 32, 43.7, 50, 61.7, 68, 79.7]) for (const along of [-11, -3.8, 3.8, 11]) window(along, y, 1.4, y === 32 || y === 50 || y === 68 ? 4 : 2.4);
    for (const along of [-3.8, 3.8]) window(along, 15, 1.4, 5);

    // The clock is on a block of its own that sticks out of the wall.
    const bay = 2.2;
    room.box(at(0, HUB - 8, bay / 2), size(15.6, 15.6, bay), 'tower bronze', SHOW_ONLY);
    for (const [y, high, wider] of [[-8.6, 0.8, 0.8], [-9.4, 0.8, 0], [7.4, 0.7, 0.8]]) room.box(at(0, HUB + y, bay / 2), size(15.6 + wider, high, bay + wider / 2), y === -9.4 ? 'dark bronze' : 'gold', SHOW_ONLY);
    for (const side of BOTH_SIDES) {
      room.box(at(side * 7.5, HUB - 7.8, bay), size(0.9, 15.2, 0.5), 'dark bronze', SHOW_ONLY);
      if (front) for (const up of [-6.4, 5.8]) spokedCog(room, at(side * 6, HUB + up, bay + 0.2), 1.1, side * 25, 'gold', [0, turn, 0]);
      room.box(at(side * 4.6, HUB - 11.4, 0.9), size(0.8, 2.2, 1.5), 'gold', SHOW_ONLY);
    }
    room.box(at(0, HUB + 8.1, bay / 2 - 0.1), size(11, 1.1, bay - 0.3), 'dark bronze', SHOW_ONLY);
    room.box(at(0, HUB + 9.2, bay / 2 - 0.1), size(11.6, 0.3, bay), 'gold', SHOW_ONLY);
    clockFace(room, at(0, HUB, bay), turn, 6.3);
    const hand = (length, width, out, step, every, start, more = {}) => {
      const [x, y, z] = at(0, HUB, bay + out);
      room.add('clockHands', { ...more, at: [x, y, z], turn, length, width, thickness: 0.3, step, every, start, material: 'dark bronze' });
    };
    if (turn !== 180) {
      hand(5, 0.24, 0.7, 6, 1, 70, front ? { note: 'outside: hands, only to look at' } : {});
      hand(3.3, 0.24, 1, 1, 2, 10);
    }
    if (front) {
      // The bell room has a wall on this side.
      for (const along of [-10.6, -8, 8, 10.6]) window(along, BELL + 1.8, 1.5, 6);
      for (const along of [-3.8, 0, 3.8]) window(along, BELL + 5, 1.8, 4);
      for (const along of [-13, -6.2, 6.2, 13]) room.box(at(along, BELL + 0.2, 0.3), size(1, ROOF - BELL - 0.4, 0.6), 'dark bronze', SHOW_ONLY);
    }
  }

  // The door.
  for (const side of BOTH_SIDES) {
    room.box([side * 2.7, 0, OUTSIDE + 0.3], [1, 5.4, 0.7], 'gold', side < 0 ? { note: 'outside: door' } : {});
    room.ball([side * 2.7, 5.8, OUTSIDE + 0.4], [0.8, 0.8, 0.8], 'lantern', SHOW_ONLY);
  }
  room.box([0, 4.6, OUTSIDE + 0.3], [6.4, 0.9, 0.8], 'gold');
  spokedCog(room, [0, 7.4, OUTSIDE + 0.7], 1.7, 16, 'copper');

  // Huge cogs that turn together, up the left corner of the front.
  const works = [
    [-13.5, 9.6, 3.6, -15, 1.4, 'copper'], [-9.4, 16.4, 4.7, 11.5, 1.5, 'brass'], [-15.4, 24.4, 5.6, -9.6, 1.9, 'gold'],
    [-8.6, 33, 5.6, 9.6, 2.1, 'brass'],
    [-15.4, 41.6, 5.6, -9.6, 1.9, 'copper'], [-8.6, 50.2, 5.6, 9.6, 2.1, 'gold'], [-15.4, 58.8, 5.6, -9.6, 1.9, 'brass'],
    [-8.6, 67.4, 5.6, 9.6, 2.1, 'copper'], [-16, 74, 4.4, -12.2, 2.4, 'brass'], [-11.6, 80, 2.6, 20.6, 3, 'gold'],
  ];
  works.forEach(([x, y, radius, spin, out, material], i) => {
    const at = [x, y, OUTSIDE + out];
    spokedCog(room, at, radius, spin, material, [0, 0, 0], i === 0 ? { note: 'outside: works of the clock' } : {});
    room.pipe([x, y, OUTSIDE + out / 2 + 0.2], out + 1, 'z', radius * 0.14, 'dark bronze', SHOW_ONLY);
    if (radius > 4) spokedCog(room, [x, y, OUTSIDE + out + 0.7], radius * 0.45, spin, material === 'copper' ? 'gold' : 'copper');
  });
  // Those at the sides stay away from where the glass dome can be.
  for (const [z, y, radius, spin] of [[-5.6, 12.4, 4.4, 10], [-10.4, 19, 2.8, -15.7], [-5.6, 34, 4.2, 11], [-9.6, 40.6, 3.2, -14.4], [-5.6, 68, 4.4, 10], [-10.4, 73.6, 2.8, -15.7]]) spokedCog(room, [-OUTSIDE - 1.3, y, z], radius, spin, 'brass', [0, 90, 0]);
  for (const [z, y, radius, spin] of [[-5.6, 33, 4.4, 10], [-10, 39.4, 3.2, -13.8], [-5.6, 51, 4.4, 10], [-10, 69, 3.8, 12], [-5.6, 74.6, 3.2, -14.2]]) spokedCog(room, [OUTSIDE + 1.3, y, z], radius, spin, 'copper', [0, 90, 0]);

  // Machines on the right side of the front.
  for (const [x, height, radius] of [[10.2, 11, 0.3], [11.2, 23, 0.36], [12.2, 17, 0.26], [5, 23, 0.24]]) wallPipe(room, [x, 0, OUTSIDE + 0.7], height, radius, radius > 0.3 ? 'copper' : 'dark bronze');
  coil(room, [11.4, SECOND_LEDGE + 0.2, OUTSIDE + 1.6], 1.5, 6, { note: 'outside: coils', ...SHOW_ONLY });
  coil(room, [11.4, 34, OUTSIDE + 1.6], 1.1, 7, SHOW_ONLY);
  coil(room, [10.6, THIRD_LEDGE + 0.2, OUTSIDE + 1.6], 1.4, 9, SHOW_ONLY);
  for (const [x, height] of [[5, 16], [12.6, 13]]) wallPipe(room, [x, THIRD_LEDGE, OUTSIDE + 0.7], height, 0.28);
  for (const [x, y, radius, needle] of [[8.4, 13.6, 0.9, 40], [8.4, 16, 0.7, -60], [8.8, 36, 0.8, 100], [7.6, 47, 0.9, 20], [7.6, 49.6, 0.7, -80], [9.6, 66, 1.1, 60]]) gauge(room, [x, y, OUTSIDE + 0.2], radius, 'z+', needle);

  for (const [i, [x, y, z, radius]] of [[16, SECOND_LEDGE, 16, 4.2], [16, FOURTH_LEDGE, 16, 4], [-16, STARS, 16, 3.8], [16, CLOCK, 16, 3.4], [16, SECOND_LEDGE, -16, 4], [-16, SECOND_LEDGE, -16, 4]].entries()) balcony(room, [x, y, z], radius, i === 0 ? { note: 'outside: balconies' } : {});

  buildRoof(room);
  buildTwin(room);
  // The rock that carries it all.
  room.taper([0, -15, -OUTSIDE - 2], [14, 14, 1], [32, 4], 'mountain rock', { ...SHOW_ONLY, note: 'outside: rock below the tower' });
  for (const side of BOTH_SIDES) room.taper([side * (OUTSIDE + 2), -15, 0], [1, 14, 14], [4, 32], 'mountain rock', SHOW_ONLY);
}

/** A copper dome with a lantern on top, and a turret on each corner. */
function buildRoof(room) {
  const base = ROOF + 0.2;
  room.box([0, base, 0], [2 * OUTSIDE + 2.4, 0.5, 2 * OUTSIDE + 2.4], 'gold', { ...SHOW_ONLY, note: 'outside: roof' });
  const layers = 9;
  for (let i = 0; i < layers; i++) room.post([0, base + 0.5 + i * 1.1, 0], 14 * Math.cos((i / layers) * 1.32), 1.12, i % 3 === 2 ? 'rose copper' : 'copper', SHOW_ONLY);
  const crown = base + 0.5 + layers * 1.1;
  room.post([0, crown, 0], 4.2, 0.6, 'gold', SHOW_ONLY);
  room.post([0, crown + 0.6, 0], 3, 4, 'amber window', SHOW_ONLY);
  for (let i = 0; i < 8; i++) room.post([Math.cos((i / 4) * Math.PI) * 3.2, crown + 0.6, Math.sin((i / 4) * Math.PI) * 3.2], 0.22, 4, 'dark bronze', SHOW_ONLY);
  room.post([0, crown + 4.6, 0], 3.8, 0.5, 'gold', SHOW_ONLY);
  room.ball([0, crown + 5, 0], [6.4, 5, 6.4], 'copper', SHOW_ONLY);
  room.post([0, crown + 7, 0], 0.18, 6, 'gold', SHOW_ONLY);
  room.ball([0, crown + 10, 0], [0.9, 0.9, 0.9], 'gold', SHOW_ONLY);
  for (const x of BOTH_SIDES) {
    for (const z of BOTH_SIDES) {
      const [atX, atZ] = [x * 16.2, z * 16.2];
      room.post([atX, BELL - 3, atZ], 2, ROOF - BELL + 6.4, 'tower bronze', SHOW_ONLY);
      room.taper([atX, BELL - 7, atZ], [0.4, 4, 0.4], [3, 3], 'dark bronze', SHOW_ONLY);
      for (const y of [BELL - 3, BELL + 4, ROOF, ROOF + 3]) room.post([atX, y, atZ], 2.25, 0.4, 'gold', SHOW_ONLY);
      room.ball([atX, ROOF + 3.6, atZ], [4.4, 5, 4.4], 'copper', SHOW_ONLY);
      room.post([atX, ROOF + 5.8, atZ], 0.12, 3, 'gold', SHOW_ONLY);
      if (z > 0) for (const y of [BELL + 0.4, BELL + 6]) room.box([atX, y, atZ + 1.9], [0.8, 2.4, 0.3], 'amber window', SHOW_ONLY);
      if (z > 0) clockFace(room, [atX, ROOF + 1.8, atZ + 1.9], 0, 1);
    }
  }
}

/** The second tower: slimmer and taller, with iron bridges to the first one. */
function buildTwin(room) {
  const { x, z, half, top } = TWIN;
  room.taper([x, -21, z], [6, 12, 6], [18, 18], 'mountain rock', { ...SHOW_ONLY, note: 'second tower' });
  room.box([x, -9, z], [2 * half, top + 9, 2 * half], 'tower bronze', SHOW_ONLY);
  const deep = 0.7;
  for (const y of [8, 20.4, 36.4, 50, 62, 74, 86, 98, 110, top - 0.4]) {
    room.box([x, y, z], [2 * (half + deep), 0.8, 2 * (half + deep)], 'dark bronze', SHOW_ONLY);
    room.box([x, y + 0.8, z], [2 * (half + deep) + 0.3, 0.22, 2 * (half + deep) + 0.3], 'gold', SHOW_ONLY);
  }
  for (const sideX of BOTH_SIDES) for (const sideZ of BOTH_SIDES) {
    room.box([x + sideX * half, -9, z + sideZ * half], [1.1, top + 9, 1.1], 'dark bronze', SHOW_ONLY);
    room.taper([x + sideX * half, top + 0.6, z + sideZ * half], [1.8, 5, 1.8], [0.1, 0.1], 'gold', SHOW_ONLY);
  }
  const face = top - 11.6;
  for (const turn of [0, 90, -90]) {
    const { at, size, axis } = onWall(turn, half, [x, z]);
    clockFace(room, at(0, face, 0), turn, 4.6);
    for (const [length, degrees] of [[3.4, -28], [2.4, 74]]) {
      const [px, py, pz] = at(0, face, 0.5);
      room.box([px, py - 0.15, pz], [length * 1.4, 0.3, 0.14], 'dark bronze', { ...SHOW_ONLY, turn: [0, turn, degrees] });
    }
    for (const y of [10, 23, 39, 53, 65, 77, 89]) for (const along of [-3, 3]) room.box(at(along, y, 0.06), size(1.3, 4.4, 0.12), 'amber window', SHOW_ONLY);
    if (turn !== -90) {
      spokedCog(room, at(0, 93.6, 0.8), 2.8, 13, 'gold', [0, turn, 0]);
      spokedCog(room, at(1.8, 45, 0.9), 3.6, -10, 'copper', [0, turn, 0]);
      room.pipe(at(1.8, 45, 0.5), 1, axis, 0.5, 'dark bronze', SHOW_ONLY);
    }
  }
  room.taper([x, top + 0.6, z], [2 * half + 0.6, 5, 2 * half + 0.6], [7, 7], 'copper', SHOW_ONLY);
  room.box([x, top + 5.6, z], [6, 4.4, 6], 'tower bronze', SHOW_ONLY);
  for (const turn of [0, 90]) room.box(onWall(turn, 3, [x, z]).at(0, top + 6.2, 0.05), onWall(turn).size(2.6, 3, 0.1), 'amber window', SHOW_ONLY);
  room.taper([x, top + 10, z], [7.4, 14, 7.4], [0.1, 0.1], 'copper', SHOW_ONLY);
  room.post([x, top + 23, z], 0.14, 3, 'gold', SHOW_ONLY);
  balcony(room, [x + half, 37.4, z + half], 3.4);
  balcony(room, [x - half, 51, z + half], 3.2);
  balcony(room, [x + half, 75, z + half], 3.4);

  // Iron bridges between them.
  const [from, to] = [x + half, -OUTSIDE];
  for (const y of [SECOND_LEDGE, 54, STARS]) {
    const [middle, length] = [(from + to) / 2, to - from];
    room.box([middle, y - 0.5, -8], [length, 0.5, 3], 'dark bronze', { ...SHOW_ONLY, ...(y === SECOND_LEDGE ? { note: 'bridges between the towers' } : {}) });
    for (const side of BOTH_SIDES) {
      room.box([middle, y - 1.4, -8 + side * 1.4], [length, 0.9, 0.2], 'gold', SHOW_ONLY);
      railing(room, y, [from, -8 + side * 1.4], [to, -8 + side * 1.4], SHOW_ONLY);
      for (const end of BOTH_SIDES) room.box([middle + end * length * 0.32, y - 2.9, -8 + side * 1.4], [0.24, 3.4, 0.24], 'dark bronze', { ...SHOW_ONLY, turn: [0, 0, end * -52] });
    }
  }
}

