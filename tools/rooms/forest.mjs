import { between, flat, landingPlace, plus, rod, scatter } from './placeParts.mjs';

// The glowing forest: mushrooms taller than the mech, in a night that never ends. Their caps throw the Eva into the air.

const CAPS = [['teal cap', 'cyan crystal'], ['violet cap', 'violet crystal'], ['rose cap', 'cyan crystal']];
/** The Eva can jump on those in the first list. They throw it high enough for the others. */
const LOW = [[62, -52, 10], [22, -74, 9.5], [84, 2, 9], [-14, 44, 10.5], [-58, -78, 9.5], [44, 92, 10], [-104, 48, 9.5]];
/** Where they stand from the middle, how high they are without the cap, and the radius of the cap. */
const TALL = [
  [30, -34, 27, 15], [4, -98, 32, 16], [96, 40, 30, 15], [54, 28, 40, 18], [8, 14, 34, 16], [-34, 84, 29, 15], [-26, -46, 44, 20],
  [-88, -104, 33, 16], [-120, -22, 38, 18], [-92, 14, 30, 14], [-72, 108, 41, 19], [14, 126, 35, 17], [82, 104, 38, 18], [128, -10, 34, 16], [-128, 84, 32, 16],
];
/** The round parts of the lake: where they are, and how wide. */
const LAKE = [[-66, -30, 25], [-50, -12, 19], [-78, -8, 17]];
const LAKE_DEPTH = 0.22;

export function buildForest(room, place) {
  const [ox, oy, oz] = place.at;
  const { bouncers, hot } = room.basics.field;
  room.post([ox, -2, oz], 170, 2 + oy, 'night moss', { note: 'GLOWING FOREST: its ground' });
  // Low hills along the edge.
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const wide = between(i, 300, 34, 52);
    if (Math.hypot(Math.cos(angle) * 158 - 92, Math.sin(angle) * 158 + 92) < 46) continue;
    room.taper([ox + Math.cos(angle) * 158, oy - 1, oz + Math.sin(angle) * 158], [wide, between(i, 301, 3, 5.2), wide * 0.8], [wide * 0.4, wide * 0.24], 'night moss', { turn: [0, i * 37, 0] });
  }

  LOW.forEach(([dx, dz, radius], i) => mushroom(room, bouncers, [ox + dx, oy, oz + dz], 4.4, radius, 4.4, 50, i, i === 0 ? 'low mushrooms. The Eva can jump on them' : undefined));
  TALL.forEach(([dx, dz, high, radius], i) => mushroom(room, bouncers, [ox + dx, oy, oz + dz], high, radius, radius * 0.52, 52 + (i % 3) * 5, i + LOW.length, i === 0 ? 'giant mushrooms' : undefined));

  const [lx, lz] = LAKE[0];
  LAKE.forEach(([dx, dz, wide], i) => room.post([ox + dx, oy - 0.5, oz + dz], wide, 0.5 + LAKE_DEPTH - i * 0.012, 'glowing water', { ...flat, ...(i === 0 ? { note: 'lake. It is not deep' } : {}) }));
  hot.push({ kind: 'water', at: [ox + lx + 6, oy + LAKE_DEPTH, oz + lz + 9], size: [40, 36] });
  for (let i = 0; i < 30; i++) {
    const [dx, dz, wide] = LAKE[i % 3];
    const angle = i * 2.4;
    const [x, z] = [dx + Math.cos(angle) * (wide + 0.8), dz + Math.sin(angle) * (wide + 0.8)];
    if (LAKE.some(([ax, az, r]) => Math.hypot(x - ax, z - az) < r - 0.5)) continue;
    const size = between(i, 302, 1.4, 4);
    room.taper([ox + x, oy - 0.5, oz + z], [size, size * 0.8, size], [size * 0.6, size * 0.4], 'mountain rock', { turn: [0, i * 53, 0] });
  }

  const taken = [...LOW.map(([x, z, r]) => [x, z, r]), ...TALL.map(([x, z, , r]) => [x, z, r * 0.4]), ...LAKE, [92, -92, 14]];
  const isFree = (dx, dz, space) => Math.hypot(dx, dz) < 150 && taken.every(([x, z, r]) => Math.hypot(dx - x, dz - z) > r + space);
  for (let i = 0; i < 26; i++) {
    const [dx, dz] = [between(i, 303, -140, 140), between(i, 304, -140, 140)];
    if (isFree(dx, dz, 7)) crystals(room, [ox + dx, oy, oz + dz], between(i, 305, 4, 15), i);
  }
  for (let i = 0; i < 190; i++) {
    const [dx, dz] = [between(i, 306, -148, 148), between(i, 307, -148, 148)];
    if (isFree(dx, dz, 2)) smallMushrooms(room, [ox + dx, oy, oz + dz], between(i, 308, 0.8, 4.4), i);
  }
  // Roots that lie across the ground like bridges.
  for (const [i, [ax, az, bx, bz, up]] of [[40, -14, 74, -20, 9], [-20, 110, 6, 74, 11], [-110, -60, -96, -90, 8], [100, 70, 70, 74, 10]].entries()) root(room, [ox + ax, oy, oz + az], [ox + bx, oy, oz + bz], up, i);
  landingPlace(room, place, 'Jump on a mushroom with the Eva\nHold {crouch} to land on it');

  const target = (kind, dx, dz, more = {}) => room.add('targets', { ...more, kind, at: [ox + dx, oy, oz + dz] });
  target('giant-dummy', 50, -10, { note: 'glowing forest: giants between the mushrooms', turn: 45 });
  target('giant-dummy', -60, 40, { turn: 45, moveTo: [ox - 40, oy, oz + 62], moveTime: 7 });
  target('giant-dummy', -94, -60, { turn: 45 });
  target('giant-dummy', 50, 124, { turn: 45 });
  for (let i = 0; i < 6; i++) target('samurai-dummy', 66 + i * 3, -28 + i * 3, { turn: 45 });
  for (let i = 0; i < 6; i++) target('spider-dummy', 10 + (i % 3) * 6, 56 + Math.floor(i / 3) * 6, { turn: 45 });
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    room.add('targets', { kind: i % 2 ? 'drone-dummy' : 'balloon-mine-dummy', at: [ox + Math.cos(angle) * 74, 62 + (i % 4) * 9, oz + Math.sin(angle) * 74], turn: 45 });
  }
}

/** The cap is in the list of what throws the mech up, which also draws it and makes it solid. */
function mushroom(room, bouncers, [x, y, z], high, radius, thick, speed, i, note) {
  const [material, light] = CAPS[i % CAPS.length];
  const stem = radius * (high > 10 ? 0.19 : 0.34);
  // It bends a little, and gets wider at both ends.
  const lean = high * 0.05;
  const [bx, bz] = [Math.cos(i * 2.1) * lean, Math.sin(i * 2.1) * lean];
  const points = [0, 0.34, 0.7, 1].map((share) => [x + bx * Math.sin(share * Math.PI), y + high * share, z + bz * Math.sin(share * Math.PI)]);
  room.post([x, y - 1, z], stem * 1.5, 1 + high * 0.09, 'mushroom stem', note ? { note } : {});
  for (let n = 0; n < 3; n++) rod(room, plus(points[n], 0, n ? -0.4 : -1, 0), plus(points[n + 1], 0, 0.5, 0), stem * [1.12, 0.96, 1.04][n], 'mushroom stem');
  if (high > 10) {
    room.post([x, y + high * 0.74, z], stem * 1.9, 0.7, material, flat);
    room.post([x, y + high * 0.74 - 1.2, z], stem * 1.55, 1.3, 'mushroom stem', flat);
  }
  // The light below the cap.
  room.post([x, y + high - 0.25, z], radius * 0.84, 0.35, light, flat);
  room.post([x, y + high - 0.55, z], radius * 0.6, 0.4, 'mushroom stem', flat);
  if (high > 10) {
    for (let n = 0; n < 7; n++) {
      const angle = n * 0.9 + i;
      const [vx, vz] = [x + Math.cos(angle) * radius * 0.86, z + Math.sin(angle) * radius * 0.86];
      const long = between(i * 7 + n, 310, 3, high * 0.36);
      room.box([vx, y + high - long, vz], [0.14, long, 0.14], 'mushroom stem', flat);
      room.ball([vx, y + high - long, vz], [0.8, 1.1, 0.8], light, flat);
    }
  }
  bouncers.push({ at: [x, y + high, z], radius, height: thick, speed, material, spots: light });
}

function crystals(room, [x, y, z], high, i) {
  const material = i % 2 ? 'cyan crystal' : 'violet crystal';
  for (let n = 0; n < 5; n++) {
    const size = high * (n === 0 ? 1 : between(i * 5 + n, 311, 0.34, 0.7));
    const out = n === 0 ? 0 : high * 0.15;
    const [dx, dz] = [Math.cos(n * 1.7 + i) * out, Math.sin(n * 1.7 + i) * out];
    const lean = n === 0 ? 4 : 24;
    const turn = [Math.sin(n * 1.7 + i) * lean, (n * 40 + i * 17) % 90, -Math.cos(n * 1.7 + i) * lean];
    room.taper([x + dx, y - 0.6, z + dz], [size * 0.17, size * 0.78, size * 0.17], [size * 0.22, size * 0.22], material, { turn });
    if (n === 0) room.taper([x + dx + Math.sin(0) * 0, y - 0.6 + size * 0.775, z + dz], [size * 0.22, size * 0.24, size * 0.22], [0.02, 0.02], material, { ...flat, turn });
  }
  room.taper([x, y - 0.6, z], [high * 0.6, 1.4, high * 0.56], [high * 0.36, high * 0.3], 'mountain rock', { turn: [0, i * 29, 0] });
}

/** Too small to stop anybody. */
function smallMushrooms(room, [x, y, z], high, i) {
  const [material, light] = CAPS[i % CAPS.length];
  for (let n = 0; n < 1 + (i % 3); n++) {
    const size = high * (1 - 0.27 * n);
    const [mx, mz] = [x + n * high * 0.5, z + (n % 2 ? 0.5 : -0.3) * n * high * 0.6];
    room.post([mx, y - 0.2, mz], size * 0.09, size * 0.8, 'mushroom stem', flat);
    room.taper([mx, y + size * 0.52, mz], [size * 0.74, size * 0.36, size * 0.74], [size * 0.26, size * 0.26], scatter(i, 312) > 0.75 ? light : material, { ...flat, turn: [0, i * 31 + n * 20, 0] });
  }
}

/** An arch from the ground to the ground. */
function root(room, from, to, up, i) {
  const pieces = 9;
  const at = (n) => {
    const share = n / pieces;
    return [from[0] + (to[0] - from[0]) * share, from[1] - 2 + Math.sin(share * Math.PI) * up, from[2] + (to[2] - from[2]) * share + Math.sin(share * 5 + i) * 2.4];
  };
  for (let n = 0; n < pieces; n++) rod(room, at(n), at(n + 1), 1.5 + 0.5 * Math.cos((n / pieces) * Math.PI * 2), 'dark wood', i + n === 0 ? { note: 'roots' } : {});
}
