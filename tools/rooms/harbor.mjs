import { between, flat, Frame, landingPlace, LOWLAND, plus, rod } from './placeParts.mjs';

// The storm harbor on the coast in the west, and the sea.

/** The land ends at this x. From there a beach goes down into the sea. */
export const SHORE = -1180;
const BEACH = 45;
/** The height of the surface, and of the ground below it. The Eva stands in it up to its hips. */
const SEA = { surface: -2.6, floor: -12 };
/** The edge of the quay. */
const QUAY = -1224;

/** The sea reaches from the shore to the west as far as anybody can see. `low` and `high` are the corners of all land as [x, z]. */
export function buildSea(room, low, high) {
  const [wide, deep, middle] = [SHORE - low[0], high[1] - low[1], (low[1] + high[1]) / 2];
  room.box([low[0] + (wide - BEACH) / 2, SEA.floor - 2, middle], [wide - BEACH, 2, deep], 'beach sand', { note: 'SEA: its ground' });
  const drop = LOWLAND - SEA.floor;
  const [length, angle] = [Math.hypot(BEACH, drop), Math.atan2(drop, BEACH)];
  const thick = 4;
  // Its upper side goes from the edge of the land down to the ground of the sea.
  const at = [SHORE - BEACH / 2 + Math.sin(angle) * (thick / 2), (LOWLAND + SEA.floor) / 2 - Math.cos(angle) * (thick / 2) - thick / 2, middle];
  room.box(at, [length + 0.4, thick, deep], 'beach sand', { turn: [0, 0, (angle * 180) / Math.PI], note: 'beach' });
  const surface = { at: [low[0] + wide / 2, SEA.surface, middle], size: [wide, deep] };
  room.add('water', { ...surface, note: 'the sea', colors: ['#1d343e', '#7d98a2'], waves: 3, cell: 7 });
  room.basics.field.hot.push({ kind: 'water', ...surface });
}

export function buildHarbor(room, place) {
  const [ox, oy, oz] = place.at;
  buildQuay(room, place);
  battleship(new Frame(room, [ox - 104, 0, oz - 6], [0, 18, 0]));
  for (const [i, dz] of [-34, 12, 112].entries()) crane(new Frame(room, [QUAY + 13, oy, oz + dz], [0, [4, -14, 10][i], 0]), i);
  lighthouse(room, [ox - 142, oy, oz + 118]);
  buildHouses(room, place);
  buildBoats(room, place);
  // Rocks break the waves in the north.
  for (let i = 0; i < 34; i++) {
    const [share, wide] = [i / 33, between(i, 240, 8, 15)];
    const at = [QUAY + 24 - share * 150, SEA.floor - 1, oz - 146 - 22 * Math.sin(share * 2.6) + between(i, 241, -4, 4)];
    room.taper(at, [wide, between(i, 242, 11, 17), wide * 0.9], [wide * 0.5, wide * 0.4], 'mountain rock', { turn: [between(i, 243, -9, 9), i * 47, between(i, 244, -9, 9)], ...(i === 0 ? { note: 'breakwater' } : {}) });
  }
  landingPlace(room, place, 'The sea is too deep for you\nThe Eva can wade through it');

  const target = (kind, at, more = {}) => room.add('targets', { ...more, kind, at });
  target('giant-dummy', [QUAY + 46, oy, oz - 70], { note: 'storm harbor: giants on the quay', turn: 90 });
  target('giant-dummy', [QUAY + 30, oy, oz + 74], { turn: 90, moveTo: [QUAY + 66, oy, oz + 74], moveTime: 7 });
  target('giant-dummy', [QUAY - 84, oy, oz - 88], { turn: 90 });
  target('giant-dummy', [QUAY - 84, oy, oz + 66], { turn: 90 });
  for (let i = 0; i < 8; i++) target('dummy', [QUAY + 34 + (i % 4) * 4, oy, oz + 30 + Math.floor(i / 4) * 5], { turn: 90 });
  for (let i = 0; i < 5; i++) target('spider-dummy', [QUAY - 20 - i * 9, oy, oz - 88], { turn: 90 });
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    target(i % 2 ? 'drone-dummy' : 'balloon-mine-dummy', [ox - 104 + Math.cos(angle) * 40, 46 + (i % 3) * 8, oz - 6 + Math.sin(angle) * 52], { turn: 90 });
  }
}

function buildQuay(room, { at: [ox, oy, oz] }) {
  const right = ox + 168;
  room.box([(QUAY + right) / 2, SEA.floor - 2, oz], [right - QUAY, oy - SEA.floor + 2, 262], 'wet stone', { note: 'STORM HARBOR: its quay' });
  room.box([QUAY + 1.1, oy, oz], [2.2, 0.35, 262], 'dark bronze', { ...flat, note: 'edge of the quay' });
  for (let dz = -124; dz <= 124; dz += 15.5) bollard(room, [QUAY + 3.4, oy, oz + dz]);
  // Two long jetties of stone.
  for (const [n, dz] of [-88, 66].entries()) {
    room.box([QUAY - 46, SEA.floor - 1, oz + dz], [94, oy - SEA.floor + 1, 15], 'wet stone', n === 0 ? { note: 'jetties' } : {});
    room.box([QUAY - 46, oy, oz + dz], [93, 0.12, 9], 'drift wood', flat);
    for (let i = 0; i < 6; i++) for (const side of [-1, 1]) bollard(room, [QUAY - 8 - i * 15.4, oy, oz + dz + side * 6.3]);
    for (let i = 0; i < 4; i++) lamp(room, [QUAY - 14 - i * 24, oy, oz + dz + 6.4]);
  }
  for (let i = 0; i < 9; i++) lamp(room, [QUAY + 24, oy, oz - 112 + i * 28]);
  // Rails for the cranes.
  for (const dx of [6, 20]) room.box([QUAY + dx, oy, oz], [0.5, 0.2, 256], 'iron', flat);
  // Crates and barrels in piles.
  for (let i = 0; i < 26; i++) {
    const at = [QUAY + between(i, 250, 30, 84), oy, oz + between(i, 251, -120, 120)];
    if (Math.hypot(at[0] - ox - 116, at[2] - oz) < 24 || Math.abs(at[2] - oz - 74) < 9 || Math.abs(at[2] - oz - 32) < 9) continue;
    if (i % 2) {
      const size = between(i, 252, 2.2, 3.6);
      for (const [dx, up, dz] of [[0, 0, 0], [size + 0.3, 0, 0.6], [0.5, size, 0.3]]) room.box(plus(at, dx, up, dz), [size, size, size], i % 4 === 1 ? 'planks' : 'drift wood', { turn: [0, i * 23 + dx * 4, 0] });
    } else {
      for (let n = 0; n < 5; n++) room.post(plus(at, (n % 3) * 1.7, 0, Math.floor(n / 3) * 1.7), 0.8, 2, n % 2 ? 'copper' : 'rust plates');
    }
  }
}

function bollard(room, [x, y, z]) {
  room.post([x, y, z], 0.45, 1, 'iron');
  room.post([x, y + 0.9, z], 0.72, 0.35, 'iron');
}

function lamp(room, [x, y, z]) {
  room.post([x, y, z], 0.18, 6.4, 'iron');
  room.box([x, y + 6.3, z], [1.3, 0.2, 1.3], 'dark bronze', flat);
  room.ball([x, y + 5.9, z], [0.9, 1, 0.9], 'lantern', flat);
}

/** An iron ship on the rocks, with its bow away from you. Its deck at the back is free to land on. */
function battleship(frame) {
  const { room } = frame;
  const [bottom, deck] = [-14, 11];
  const [wide, long, bow] = [27, 104, 36];
  room.add('hulls', { note: 'stranded battleship', at: frame.place([0, bottom, 0]), size: [wide, deck - bottom, long], bow, material: 'iron', trim: 'dark bronze', turn: frame.turned() });
  const up = (height) => deck + height;
  frame.box([0, up(0.1), 6], [wide - 5, 0.2, long - 16], 'drift wood', flat);
  // The way it was painted once.
  for (const side of [-1, 1]) {
    frame.box([side * (wide / 2 + 0.05), 1, 0], [0.5, 2, long - 6], 'red paint', flat);
    for (let i = 0; i < 9; i++) frame.ball([side * (wide / 2 + 0.1), 6, -40 + i * 10.4], [0.5, 1.5, 1.5], i % 3 === 1 ? 'dark bronze' : 'porthole light', flat);
    for (let i = 0; i < 22; i++) frame.post([side * (wide / 2 - 1.2), up(0.7), -48 + i * 4.8], 0.1, 1.4, 'iron', flat);
    frame.rod([side * (wide / 2 - 1.2), up(1.4), -48], [side * (wide / 2 - 1.2), up(1.4), 53], 0.09, 'iron', flat);
  }
  // Two towers with three guns each.
  for (const [z, floor] of [[-42, 0], [-26, 3.4]]) {
    if (floor) frame.post([0, up(floor / 2), z], 6, floor, 'iron');
    frame.taper([0, up(floor + 2.4), z], [13, 4.8, 13], [10.5, 9], 'midnight plates');
    for (const x of [-3.2, 0, 3.2]) {
      frame.rod([x, up(floor + 2.6), z - 5], [x, up(floor + 4.4), z - 21], 0.75, 'iron');
      frame.rod([x, up(floor + 4.3), z - 19.8], [x, up(floor + 4.5), z - 21.6], 1, 'dark bronze', flat);
    }
  }
  // The bridge, the funnels and the mast.
  frame.box([0, up(4), -6], [17, 8, 18], 'midnight plates');
  frame.box([0, up(11), -9], [13, 6, 10], 'iron');
  frame.box([0, up(12.2), -9], [13.3, 1.7, 10.3], 'amber window', flat);
  frame.taper([0, up(18), -9], [9, 8, 8], [6.4, 6], 'midnight plates');
  frame.box([0, up(20), -9], [8.6, 1.5, 7.6], 'amber window', flat);
  frame.box([0, up(22.4), -9], [12, 0.8, 9], 'dark bronze');
  for (const [z, high] of [[-1, 17], [8.5, 14]]) {
    frame.post([0, up(high / 2 + 4), z], 3.1, high, 'iron', { turn: [7, 0, 0] });
    frame.post([0, up(high + 3), z + 0.9], 3.3, 2.4, 'red paint', { turn: [7, 0, 0], ...flat });
    room.add('smoke', { at: frame.place([0, up(high + 5.6), z + 1.6]), push: [44, 34, 14], size: 7, kind: 'ash' });
  }
  frame.post([0, up(32), -9], 0.5, 20, 'dark bronze');
  frame.rod([-7, up(36), -9], [7, up(36), -9], 0.3, 'dark bronze', flat);
  for (const [x, y, z] of [[0, 1, -66], [0, 1, 50]]) frame.rod([0, up(41), -9], [x, up(y), z], 0.09, 'iron', flat);
  frame.ball([0, up(42.4), -9], [1.6, 1.6, 1.6], 'lantern', flat);
  // Where the mech lands.
  frame.post([0, up(0.25), 34], 10.5, 0.12, 'hazard', { ...flat, note: 'landing place on the battleship' });
  frame.post([0, up(0.27), 34], 9.4, 0.14, 'iron', flat);
  // The rocks that hold it, and holes in its side.
  for (let i = 0; i < 12; i++) {
    const [side, wideRock] = [i % 2 ? 1 : -1, between(i, 260, 9, 17)];
    const point = frame.place([side * (wide / 2 + between(i, 261, 1, 6)), bottom + 1, -62 + i * 7.5]);
    room.taper(point, [wideRock, between(i, 262, 11, 19), wideRock], [wideRock * 0.5, wideRock * 0.4], 'mountain rock', { turn: [between(i, 263, -10, 10), i * 37, between(i, 264, -10, 10)] });
  }
  for (const z of [26, 38]) frame.ball([wide / 2 + 0.1, 3, z], [0.7, 5, 7], 'dark bronze', flat);
  for (let i = 0; i < 5; i++) room.add('targets', { ...(i === 0 ? { note: 'storm harbor: warriors on the ship' } : {}), kind: 'samurai-dummy', at: frame.place([-8 + i * 4, up(0.2), 48]), turn: 0 });
}

/** It stands on rails on the quay, and its arm reaches out over the water. */
function crane(frame, i) {
  const paint = ['yellow paint', 'red paint', 'teal paint'][i % 3];
  for (const x of [-7, 7]) for (const z of [-7, 7]) frame.rod([x, 0, z], [x * 0.72, 17, z * 0.72], 1, 'iron', x + z === -14 ? { note: 'crane' } : {});
  for (const x of [-7, 7]) frame.box([x, 0.8, 0], [2, 1.6, 17], 'dark bronze');
  frame.box([0, 17.6, 0], [13, 1.8, 13], 'dark bronze');
  frame.post([0, 19.6, 0], 4, 2.6, 'brass');
  frame.box([0, 24, 1], [8, 7, 10], paint);
  frame.box([-4.1, 25, -1], [0.3, 2.6, 6], 'amber window', flat);
  // The arm.
  const [foot, tip] = [[-3, 27, 0], [-46, 47, 0]];
  for (const z of [-2, 2]) {
    frame.rod([foot[0], foot[1], z], [tip[0], tip[1], z * 0.4], 0.55, paint);
    frame.rod([2, 27, z], [3, 45, z * 0.5], 0.6, paint);
    frame.rod([3, 45, z * 0.5], [tip[0] + 6, tip[1] - 2.6, z * 0.4], 0.14, 'iron', flat);
    frame.rod([3, 45, z * 0.5], [12, 28, z], 0.2, 'iron', flat);
  }
  for (let n = 0; n < 8; n++) {
    const at = (share, z) => [foot[0] + (tip[0] - foot[0]) * share, foot[1] + (tip[1] - foot[1]) * share, z * (1 - 0.6 * share)];
    frame.rod(at(n / 8, n % 2 ? 2 : -2), at((n + 1) / 8, n % 2 ? -2 : 2), 0.24, paint, flat);
  }
  frame.box([12, 25.6, 0], [6, 6, 8], 'iron');
  // What it carries sways over the water.
  const low = [13, 20, 9][i % 3];
  frame.rod([tip[0], tip[1], 0], [tip[0], low + 5, 0], 0.16, 'iron', flat);
  frame.box([tip[0], low + 2, 0], [6, 5, 6], i === 1 ? 'copper' : 'planks');
  for (const x of [-2.6, 2.6]) frame.rod([tip[0] + x, low + 4.5, x], [tip[0], low + 8, 0], 0.12, 'iron', flat);
  frame.cog([-4.4, 22, 3.4], 2.6, 12, 14, 'brass', [0, 90, 0]);
}

/** On an island of rock. Its light goes around. */
function lighthouse(room, [x, y, z]) {
  for (let i = 0; i < 9; i++) {
    const [angle, wide] = [i * 0.7, between(i, 270, 15, 25)];
    const out = i === 0 ? 0 : 13;
    room.taper([x + Math.cos(angle) * out, SEA.floor - 1, z + Math.sin(angle) * out], [wide * 1.5, i === 0 ? 17.5 : between(i, 271, 12, 17), wide * 1.4], [wide, wide * 0.9], 'mountain rock', { turn: [0, i * 31, 0], ...(i === 0 ? { note: 'lighthouse' } : {}) });
  }
  const floor = 4.4;
  let radius = 6.6;
  for (let i = 0; i < 6; i++) {
    room.post([x, floor + i * 8, z], radius, 8.05, i % 2 ? 'red paint' : 'plaster');
    room.box([x, floor + i * 8 + 3, z + radius - 0.3], [1.6, 2.6, 1], 'amber window', flat);
    radius -= 0.55;
  }
  room.post([x, floor + 48, z], 6, 0.9, 'dark bronze');
  room.add('rings', { at: [x, floor + 50.4, z], radius: 5.8, thickness: 0.12, material: 'iron', turn: [90, 0, 0] });
  for (let i = 0; i < 8; i++) room.post([x + Math.cos(i * 0.785) * 3, floor + 48.9, z + Math.sin(i * 0.785) * 3], 0.18, 5.4, 'iron');
  room.ball([x, floor + 51.6, z], [3.6, 4.4, 3.6], 'lantern', flat);
  room.taper([x, floor + 54.2, z], [7.4, 4.4, 7.4], [0.6, 0.6], 'red paint');
  room.ball([x, floor + 59.4, z], [1, 1.6, 1], 'brass', flat);
  room.add('propellers', { note: 'its light', at: [x, floor + 51.6, z], radius: 125, blades: 2, beams: true, spin: 24, material: 'light beam', turn: [-90, 0, 0] });
}

/** Sheds and houses along the street behind the quay. */
function buildHouses(room, { at: [ox, oy, oz] }) {
  const walls = ['brick', 'drift wood', 'teal paint', 'brick', 'red paint', 'drift wood'];
  for (const [i, dz] of [-108, -74, -40, 40, 74, 108].entries()) {
    const [x, z] = [ox + 148, oz + dz];
    const [deep, high, wide] = [22, between(i, 280, 11, 18), 27];
    room.box([x, oy - 1, z], [deep, high + 1, wide], walls[i], i === 0 ? { note: 'houses of the harbor' } : {});
    room.taper([x, oy + high, z], [deep + 3, 8, wide + 3], [0.8, wide + 3], 'roof tiles');
    room.box([x - deep / 2, oy, z], [0.5, 7, 8], 'dark wood', flat);
    for (const side of [-1, 1]) room.box([x - deep / 2, oy + high * 0.42, z + side * 8.6], [0.5, 3, 3.4], 'amber window', flat);
    room.box([x - deep / 2, oy + high - 3.4, z], [0.5, 2.4, 12], 'amber window', flat);
    room.box([x + 4, oy + high, z + 8], [2.4, 10, 2.4], 'brick');
    if (i % 2 === 0) room.add('smoke', { at: [x + 4, oy + high + 11, z + 8], push: [14, 7, 4], size: 3 });
  }
}

/** Small boats next to the jetties, one of them sunk, and buoys. */
function buildBoats(room, { at: [, , oz] }) {
  for (const [i, [dx, dz, turn, lean]] of [[-22, -72, 84, 0], [-52, -72, 92, 0], [-30, 50, 96, 0], [-64, 50, 88, 0], [-120, 150, 30, 24]].entries()) {
    const at = [QUAY + dx, SEA.surface - 1.6, oz + dz];
    room.add('hulls', { ...(i === 0 ? { note: 'boats' } : {}), at, size: [6, 4, 11], bow: 5, material: ['planks', 'teal paint', 'red paint', 'drift wood', 'planks'][i], trim: 'dark wood', turn: [lean * 0.6, turn, lean] });
    if (lean) continue;
    room.box(plus(at, 0, 4, 0), [4, 3.4, 4], 'plaster', { turn: [0, turn, 0] });
    room.box(plus(at, 0, 5.4, 0), [4.15, 1.2, 4.15], 'amber window', { ...flat, turn: [0, turn, 0] });
    rod(room, plus(at, 0, 4, 0), plus(at, 0.6, 14, 0), 0.16, 'dark wood', flat);
  }
  for (const [i, [dx, dz]] of [[-130, -40], [-96, 18], [-150, 60], [-60, -10], [-190, -90]].entries()) {
    const at = [QUAY + dx, SEA.surface, oz + dz];
    room.ball(at, [3.4, 3.4, 3.4], i % 2 ? 'yellow paint' : 'red paint', { ...flat, ...(i === 0 ? { note: 'buoys' } : {}) });
    rod(room, plus(at, 0, 1, 0), plus(at, 0.5, 5.4, 0.3), 0.22, 'iron', flat);
    room.ball(plus(at, 0.5, 5.8, 0.3), [0.9, 0.9, 0.9], 'lantern', flat);
  }
}
