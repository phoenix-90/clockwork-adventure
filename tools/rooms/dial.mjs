import { gasLamp } from './bridgeParts.mjs';
import { clockFace } from './clockParts.mjs';
import { RoomBuilder } from './RoomBuilder.mjs';
import { cloud, scatter } from './scenery.mjs';
import { coil, distantSpire, doorFrame, railing, spokedCog, wallPipe } from './towerParts.mjs';

const BOTH_SIDES = [-1, 1];
const SHOW_ONLY = { solid: false };
/** The tops of the clouds. Falling ends just below them. */
const CLOUD_TOPS = -19;
/** The dial: 44 metres across. Its XII is at the way out, and its VI at the way in. */
const DIAL = { inner: 7.5, outer: 22, thickness: 1.2 };
/** The balcony where you start is lower than the dial. */
const LOW = -6;
const BALCONY = [49, 63];
const LANDING = [24.6, 40];
const GATE = 25.6;
const STAIR = { width: 6, count: 18 };
const END = [-44, -24.6];

/** Level 7: the top of the clocktower at midnight, far above the clouds. A clock lies there, and the Hourkeeper on it. */
export function buildDial() {
  const room = new RoomBuilder({
    name: 'The Midnight Dial',
    spawn: { at: [0, LOW, 60], facing: 0 },
    killHeight: -22,
    sky: { color: '#2b2f5e', top: '#090b22', light: '#a9b6f0', ground: '#4a3a5c', brightness: 1.9, night: true },
    sun: { from: [-26, 24, -40], color: '#b9c8ff', brightness: 2.6 },
    arena: { note: 'the fight begins here', at: [0, -1, 0], size: [44, 40, 40], start: [0, 0, 17.5] },
    exit: { at: [0, 0, -41], size: [4, 4, 0.6] },
  });
  buildNight(room);
  buildBalcony(room);
  buildStairs(room);
  buildArena(room);
  buildEnd(room);
  return room;
}

/** Everything here is far away or below, so it has no collision. */
function buildNight(room) {
  for (let i = 0; i < 56; i++) {
    const wide = 34 + scatter(i, 1) * 34;
    const high = 9 + scatter(i, 2) * 6;
    const at = [(i % 8) * 28 - 98 + scatter(i, 3) * 16, CLOUD_TOPS - high / 2 - scatter(i, 4) * 3, 108 - Math.floor(i / 8) * 34 + scatter(i, 5) * 16];
    room.ball(at, [wide, high, wide * (0.6 + scatter(i, 6) * 0.4)], 'cloud', { ...(i === 0 ? { note: 'sea of clouds' } : {}), ...SHOW_ONLY });
  }
  [[58, 6, 30], [-60, 14, 10], [52, 20, -50]].forEach((at, i) => cloud(room, at, 1, i === 0 ? { note: 'clouds around the dial' } : {}));
  const spires = [[-52, -30, -44, 9, 44], [50, -30, -30, 8, 38], [-20, -30, -78, 10, 48], [26, -30, -74, 8, 40], [-58, -30, 26, 7, 34], [56, -30, 36, 7, 32]];
  spires.forEach(([x, y, z, wide, high], i) => distantSpire(room, [x, y, z], [wide, high], i, i === 0 ? { note: 'tops of the city above the clouds' } : {}));
}

/** You step out of the tower here. */
function buildBalcony(room) {
  const [front, back] = BALCONY;
  const half = 8.5;
  const middle = (front + back) / 2;
  room.box([0, LOW - 0.6, middle], [2 * half, 0.6, back - front], 'cobbles', { note: 'balcony: where you start' });
  room.box([0, LOW - 1.3, middle], [2 * half + 0.5, 0.7, back - front + 0.5], 'gold', SHOW_ONLY);
  room.taper([0, LOW - 9, middle], [6, 7.7, 5], [2 * half - 1, back - front - 1], 'tower bronze', SHOW_ONLY);
  room.add('safeZones', { note: 'the whole balcony', at: [0, LOW - 0.4, middle + 0.4], size: [2 * half + 0.4, 8, back - front - 0.6] });
  room.add('shops', { at: [-6, LOW, 58.6], turn: -90 });
  room.add('workbenches', { at: [-6, LOW, 54.6], turn: -90 });
  room.add('checkpoints', { at: [0, LOW, 56], radius: 5 });
  for (const side of BOTH_SIDES) {
    railing(room, LOW, [side * (half - 0.2), front + 0.2], [side * (half - 0.2), back - 0.8]);
    railing(room, LOW, [side * (STAIR.width / 2 + 0.2), front + 0.2], [side * (half - 0.2), front + 0.2]);
    gasLamp(room, [side * 7.2, LOW, front + 1.6], side > 0);
  }
  // The door that you came through, in the last piece of the tower.
  room.box([0, LOW, back - 0.4], [2 * half, 7, 0.8], 'tower bronze', { note: 'balcony: wall of the tower' });
  room.box([0, LOW + 7, back - 0.4], [2 * half + 0.6, 0.5, 1.5], 'gold');
  doorFrame(room, 'x', [0, LOW, back - 0.7], 3.2, 3.6, 0.5);
  room.box([0, LOW, back - 0.85], [3.2, 3.6, 0.14], 'dark wood', SHOW_ONLY);
  clockFace(room, [0, LOW + 5.4, back - 0.8], 180, 1.1);
  for (const side of BOTH_SIDES) {
    room.box([side * 5.4, LOW + 2, back - 0.84], [2.2, 3, 0.08], 'amber window', SHOW_ONLY);
    wallPipe(room, [side * 7.8, LOW, back - 1], 6.9);
  }
  coil(room, [6.6, LOW, 58], 0.9, 2.6);
  room.box([6.6, LOW, 54.6], [1.4, 1.2, 1.4], 'copper');
  room.lamp([-4.6, LOW + 4, 57], '#ffd08a', 1.3, 17);
}

/** Up between turning cogs. */
function buildStairs(room) {
  const { width, count } = STAIR;
  const [foot, top] = [BALCONY[0], LANDING[1]];
  const run = (foot - top) / count;
  for (let i = 0; i < count; i++) {
    const high = ((i + 1) / count) * -LOW;
    room.box([0, LOW - 0.6, foot - (i + 0.5) * run], [width, high + 0.6, run], 'stone', i === 0 ? { note: 'stairs between the cogs' } : {});
    room.box([0, LOW + high - 0.06, foot - (i + 0.04) * run], [width, 0.07, 0.06], 'gold', SHOW_ONLY);
  }
  const middle = (LANDING[0] + LANDING[1]) / 2;
  const length = LANDING[1] - LANDING[0];
  room.box([0, -0.6, middle], [width + 2, 0.6, length], 'cobbles', { note: 'landing in front of the gate' });
  room.box([0, -1.4, middle], [width + 2.5, 0.8, length + 0.4], 'dark bronze', SHOW_ONLY);
  room.box([0, -9, middle], [3, 7.7, 3], 'tower bronze', SHOW_ONLY);
  room.add('checkpoints', { at: [0, 0, 33], radius: 4 });
  for (const side of BOTH_SIDES) {
    railing(room, 0, [side * (width / 2 + 0.8), GATE + 1.3], [side * (width / 2 + 0.8), top - 0.1]);
    railing(room, 0, [side * (width / 2 + 0.1), top - 0.1], [side * (width / 2 + 0.8), top - 0.1]);
    // Walls beside the stairs, so that nobody falls off them by chance.
    for (let i = 0; i < 6; i++) {
      const z = foot - (i + 0.5) * run * 3;
      const high = (((i + 1) * 3) / count) * -LOW;
      room.box([side * (width / 2 + 0.2), LOW - 0.6, z], [0.4, high + 1.5, run * 3], 'dark bronze');
      room.box([side * (width / 2 + 0.2), LOW + high + 0.9, z], [0.55, 0.14, run * 3], 'gold', SHOW_ONLY);
    }
    const at = (x, y, z) => [side * x, y, z];
    spokedCog(room, at(5.4, -3, 45.6), 4.4, side * 12, 'brass', [0, 90, 0], side < 0 ? { note: 'cogs beside the stairs' } : {});
    spokedCog(room, at(5.9, 3.6, 41.6), 3.4, side * -15.5, 'copper', [0, 90, 0]);
    spokedCog(room, at(5.4, 2.2, 35), 3, side * 17.6, 'gold', [0, 90, 0]);
    spokedCog(room, at(6.4, -4.4, 37.4), 5.2, side * -10, 'dark bronze', [0, 90, 0]);
    for (const [y, z] of [[-3, 45.6], [3.6, 41.6], [2.2, 35]]) room.pipe([side * 5.6, y, z], 1.6, 'x', 0.5, 'dark bronze', SHOW_ONLY);
    gasLamp(room, [side * 3.4, 0, 29.4], side < 0);
  }
}

/** A gate that stands alone in front of the dial. The dial begins right behind it. */
function gate(room, z, which, note) {
  const [width, height] = [5, 5.4];
  room.wallWithDoorway(z, [-6.4, 6.4], [-0.6, 9.6], { width, height }, 'tower bronze', { note, thickness: 1.4, step: 'stone' });
  room.box([0, 9.6, z], [13.6, 0.6, 2.2], 'gold');
  room.box([0, 10.2, z], [7, 2.4, 1.3], 'tower bronze');
  room.box([0, 12.6, z], [7.6, 0.4, 1.9], 'gold');
  for (const side of BOTH_SIDES) {
    room.box([side * (width / 2 + 0.4), 0, z], [0.8, height + 0.4, 1.9], 'gold');
    room.post([side * 6.4, -3, z], 1.1, 15.6, 'dark bronze');
    room.post([side * 6.4, 9.2, z], 1.3, 0.5, 'gold', SHOW_ONLY);
    room.taper([side * 6.4, 12.6, z], [2.4, 4, 2.4], [0.1, 0.1], 'copper', SHOW_ONLY);
    for (const face of BOTH_SIDES) room.box([side * 4.4, 6.6, z + face * 0.74], [1.2, 2.2, 0.08], 'amber window', SHOW_ONLY);
    clockFace(room, [0, 10.4, z + side * 0.66], side > 0 ? 0 : 180, 1.7);
  }
  room.box([0, height + 0.02, z], [width + 1.6, 0.5, 1.9], 'dark bronze');
  room.add('doors', { note: `gate: ${note}`, at: [0, 0, z], size: [width, height, 0.4], material: 'gold', arena: which });
}

/**
 * What carries a dial and what stands around it. `open` are the numbers without a lantern, such as those at the gates.
 * `turn` is the one of the dial, in degrees.
 */
export function dialFrame(room, [x, y, z], radius, open, lights) {
  const under = { ...SHOW_ONLY };
  const flat = [90, 0, 0];
  room.add('rings', { note: 'below the dial', at: [x, y - 1.5, z], radius: radius * 0.985, thickness: 0.42, material: 'gold', turn: flat });
  room.add('rings', { at: [x, y - 2.6, z], radius: radius * 0.72, thickness: 0.4, material: 'dark bronze', turn: flat });
  for (let i = 0; i < 6; i++) room.box([x, y - 2.3, z], [radius * 1.9, 0.8, 0.8], 'dark bronze', { ...under, turn: [0, i * 30 + 15, 0] });
  spokedCog(room, [x, y - 3.4, z], radius * 0.62, 6, 'brass', flat);
  spokedCog(room, [x + radius * 0.5, y - 4.6, z + radius * 0.3], radius * 0.34, -11, 'copper', flat);
  spokedCog(room, [x - radius * 0.46, y - 4.9, z - radius * 0.34], radius * 0.38, -10, 'gold', flat);
  room.post([x, y - 7.2, z], radius * 0.24, 6, 'tower bronze', under);
  // Lanterns around the rim, where two numbers meet. They stand just outside of it.
  for (let i = 0; i < 12; i++) {
    if (open.some((hour) => i === hour || i === (hour + 11) % 12)) continue;
    const angle = ((i + 0.5) / 12) * Math.PI * 2;
    const [px, pz] = [x + Math.sin(angle) * (radius + 0.5), z - Math.cos(angle) * (radius + 0.5)];
    room.post([px, y - 2, pz], 0.36, 3.4, 'dark bronze', under);
    room.post([px, y + 1.4, pz], 0.5, 0.2, 'gold', under);
    room.ball([px, y + 2, pz], [0.7, 0.9, 0.7], 'lantern', under);
    room.taper([px, y + 2.4, pz], [0.95, 0.5, 0.95], [0.1, 0.1], 'gold', under);
    if (lights > 0 && i % 3 === 1) room.lamp([px, y + 2.6, pz], '#ffc46a', lights, 22);
  }
}

function buildArena(room) {
  const { outer } = DIAL;
  room.add('dials', { note: 'arena: the clock on the floor', at: [0, 0, 0], ...DIAL });
  dialFrame(room, [0, 0, 0], outer, [0, 6], 1.5);
  gate(room, GATE, 'entrance', 'onto the dial');
  gate(room, -GATE, 'exit', 'off the dial');
  // From the gates to the straight edge of the dial. A little lower, so that nothing flickers where they meet.
  for (const side of BOTH_SIDES) room.box([0, -0.62, side * 23.1], [8, 0.6, 3.6], 'cobbles', side > 0 ? { note: 'thresholds' } : {});
  room.add('checkpoints', { at: [0, 0, 17.5], radius: 3 });
  // What is left of the top of the tower, far below.
  room.post([0, -24, 0], 9, 17, 'tower bronze', { ...SHOW_ONLY, note: 'top of the tower, below the dial' });
  for (const y of [-22, -15, -9]) room.post([0, y, 0], 9.6, 0.6, 'gold', SHOW_ONLY);
  for (let i = 0; i < 8; i++) {
    const angle = ((i + 0.5) / 8) * Math.PI * 2;
    room.box([Math.sin(angle) * 9.04, -13.6, Math.cos(angle) * 9.04], [1.8, 3.4, 0.2], 'amber window', { ...SHOW_ONLY, turn: [0, (angle * 180) / Math.PI, 0] });
  }
  // Works of a clock that is much too large, on both sides.
  for (const side of BOTH_SIDES) {
    spokedCog(room, [side * 36, -4, 6], 13, side * 5, 'brass', [0, 90, 0], side < 0 ? { note: 'huge cogs beside the dial' } : {});
    spokedCog(room, [side * 38, 9, -12], 8.4, side * -7.7, 'copper', [0, 90, 0]);
    spokedCog(room, [side * 35, -9, -20], 9.4, side * 6.9, 'dark bronze', [0, 90, 0]);
    room.box([side * 39.4, -26, 6], [2.4, 24, 5], 'tower bronze', SHOW_ONLY);
    room.box([side * 41, -26, -12], [2.4, 37, 4], 'tower bronze', SHOW_ONLY);
  }
  room.lamp([0, 11, 0], '#ffe6c8', 1.1, 44);
  room.add('enemies', { note: 'the boss', kind: 'hourkeeper', at: [0, 1, 0], turn: 0 });
}

/** Behind the boss: a last balcony where you can spend what you won. */
function buildEnd(room) {
  const half = 8;
  const [back, front] = END;
  const middle = (back + front) / 2;
  room.box([0, -0.6, middle], [2 * half, 0.6, front - back], 'cobbles', { note: 'last balcony' });
  room.box([0, -1.3, middle], [2 * half + 0.5, 0.7, front - back + 0.5], 'gold', SHOW_ONLY);
  room.taper([0, -9, middle], [6, 7.7, 6], [2 * half - 1, front - back - 1], 'tower bronze', SHOW_ONLY);
  room.add('safeZones', { note: 'the whole last balcony', at: [0, -0.4, -35.4], size: [2 * half + 0.4, 8, 16.8] });
  room.add('shops', { at: [-5.6, 0, -30.6], turn: -90 });
  room.add('workbenches', { at: [-5.6, 0, -34.6], turn: -90 });
  room.add('checkpoints', { at: [0, 0, -31], radius: 4.4 });
  for (const side of BOTH_SIDES) {
    railing(room, 0, [side * (half - 0.2), back + 3], [side * (half - 0.2), front - 0.3]);
    gasLamp(room, [side * 6.6, 0, -38.8], side > 0);
  }
  room.wallWithDoorway(-40.3, [-half, half], [0, 8], { width: 4, height: 4 }, 'tower bronze', { note: 'last balcony: the exit', thickness: 0.8 });
  for (const side of BOTH_SIDES) room.box([side * 5, 0, -42.1], [6, 8, 2.8], 'tower bronze');
  room.box([0, 4, -42.1], [4, 4, 2.8], 'tower bronze');
  room.box([0, 0, -43.7], [2 * half, 8, 0.6], 'tower bronze');
  room.box([0, 8, -41.9], [2 * half + 0.6, 0.5, 4.4], 'gold');
  for (const side of BOTH_SIDES) room.box([side * 5, 2, -39.86], [2.2, 2.8, 0.08], 'amber window', SHOW_ONLY);
  clockFace(room, [0, 6.2, -39.9], 0, 1.3);
  room.lamp([-4.6, 4, -33], '#ffd08a', 1.3, 17);
}
