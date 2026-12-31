/** Building blocks of the clockwork village: decks on stilts, crooked houses, boats, market stalls. */
import { scatter } from './scenery.mjs';
import { spokedCog } from './towerParts.mjs';

/** The surface of the sea, and how far down the stilts go. */
export const SEA = -3.2;
const SEA_BED = -9;
const SHOW_ONLY = { solid: false };
const BOTH_SIDES = [-1, 1];
const PAINTS = ['teal paint', 'yellow paint', 'red paint', 'green paint', 'orange paint', 'plaster'];
const ROOFS = ['roof tiles', 'copper', 'jade tiles', 'rose copper'];

/** Poles from under a floor into the sea, around the edge and not further apart than 6 m. */
export function stilts(room, [left, right], [front, back], y, more = {}) {
  const countX = Math.max(1, Math.round((right - left) / 6));
  const countZ = Math.max(1, Math.round((back - front) / 6));
  for (let i = 0; i <= countX; i++) {
    for (let j = 0; j <= countZ; j++) {
      if (i > 0 && i < countX && j > 0 && j < countZ) continue;
      const x = left + 0.35 + ((right - left - 0.7) * i) / countX;
      const z = front + 0.35 + ((back - front - 0.7) * j) / countZ;
      room.post([x, SEA_BED, z], 0.2 + scatter(i * 7 + j, y) * 0.08, y - SEA_BED - 0.4, 'dark wood', { ...SHOW_ONLY, ...(i + j === 0 ? more : {}) });
      if (y > 4) room.box([x, y - 2.4, z], [0.5, 0.3, 0.5], 'brass', SHOW_ONLY);
    }
  }
}

/** A wooden floor on stilts. `y` is its top. */
export function deck(room, [left, right], [front, back], y, more = {}) {
  const [x, z] = [(left + right) / 2, (front + back) / 2];
  const [width, depth] = [right - left, back - front];
  room.box([x, y - 0.4, z], [width, 0.4, depth], 'drift wood', more);
  for (const side of BOTH_SIDES) {
    room.box([x + side * (width / 2 - 0.2), y - 0.75, z], [0.4, 0.36, depth - 0.1], 'dark wood', SHOW_ONLY);
    room.box([x, y - 0.75, z + side * (depth / 2 - 0.2)], [width - 0.1, 0.36, 0.4], 'dark wood', SHOW_ONLY);
  }
  stilts(room, [left, right], [front, back], y);
}

/** A railing from one point to another, along x or z. You can jump over it. */
export function fence(room, y, [x0, z0], [x1, z1], more = {}) {
  const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
  const length = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
  const middle = [(x0 + x1) / 2, (z0 + z1) / 2];
  const bar = (up, thick, material, extra = {}) => room.box([middle[0], y + up, middle[1]], alongX ? [length, thick, thick] : [thick, thick, length], material, extra);
  bar(0.86, 0.14, 'drift wood', more);
  bar(0.42, 0.09, 'dark wood');
  const posts = Math.max(1, Math.round(length / 2.4));
  for (let i = 0; i <= posts; i++) {
    const share = i / posts;
    room.box([x0 + (x1 - x0) * share, y, z0 + (z1 - z0) * share], [0.2, 1.06, 0.2], 'dark wood');
  }
}

/** A lantern on a crooked post. Only some of them really give light, because that costs time in every picture. */
export function dockLamp(room, [x, y, z], lit, side = 1) {
  room.post([x, y, z], 0.1, 3.3, 'dark wood');
  room.box([x + side * 0.35, y + 3.1, z], [0.9, 0.1, 0.1], 'dark wood', SHOW_ONLY);
  room.box([x + side * 0.7, y + 2.3, z], [0.42, 0.6, 0.42], 'lantern', SHOW_ONLY);
  room.taper([x + side * 0.7, y + 2.9, z], [0.6, 0.24, 0.6], [0.1, 0.1], 'brass', SHOW_ONLY);
  if (lit) room.lamp([x + side * 0.7, y + 2.6, z], '#ffb860', 1.3, 18);
}

function window(room, [x, y, z], side, [wide, high]) {
  const alongX = side === 'front' || side === 'back';
  const box = (grow, thick, material) => room.box([x, y - grow / 2, z], alongX ? [wide + grow, high + grow, thick] : [thick, high + grow, wide + grow], material, SHOW_ONLY);
  box(0.3, 0.1, 'dark wood');
  box(0, 0.18, 'amber window');
}

/**
 * A house with walls that you can stand on if `flat`, and with a crooked roof otherwise. `y` is the floor that it stands
 * on. With `sea` it has stilts of its own. Far away, `solid` is false.
 */
export function hut(room, [x, y, z], [width, height, depth], i, { flat = false, sea = false, paint, smoke = false, cog = null, solid } = {}, more = {}) {
  const chance = (salt) => scatter(i, salt);
  const color = paint ?? PAINTS[Math.floor(chance(1) * PAINTS.length)];
  room.box([x, y, z], [width, height, depth], color, { ...more, solid });
  for (const sideX of BOTH_SIDES) {
    for (const sideZ of BOTH_SIDES) room.box([x + sideX * (width / 2 - 0.08), y, z + sideZ * (depth / 2 - 0.08)], [0.34, height, 0.34], 'dark wood', SHOW_ONLY);
  }
  for (const at of [0, height - 0.3]) room.box([x, y + at, z], [width + 0.16, 0.3, depth + 0.16], 'dark wood', SHOW_ONLY);
  const floors = height > 5.4 ? 2 : 1;
  for (let floor = 0; floor < floors; floor++) {
    const low = y + 1.1 + floor * (height / floors);
    for (const side of BOTH_SIDES) {
      if (chance(20 + floor * 4 + side) < 0.8) window(room, [x + (chance(3) - 0.5) * (width - 3), low, z + side * (depth / 2 + 0.03)], 'front', [1.5, 1.3]);
      if (chance(30 + floor * 4 + side) < 0.8) window(room, [x + side * (width / 2 + 0.03), low, z + (chance(4) - 0.5) * (depth - 3)], 'side', [1.5, 1.3]);
    }
  }
  if (sea) stilts(room, [x - width / 2, x + width / 2], [z - depth / 2, z + depth / 2], y);
  if (cog) room.cog([x + cog.x, y + cog.y, z + cog.z], cog.radius, cog.teeth ?? 14, cog.spin ?? 14, cog.material ?? 'brass', cog.side ? [0, 90, 0] : [0, 0, 0]);
  const top = y + height;
  if (flat) {
    room.box([x, top, z], [width + 0.7, 0.3, depth + 0.7], 'drift wood');
    return;
  }
  const lean = (chance(5) - 0.5) * 7;
  room.taper([x, top - 0.1, z], [width + 1.5, 1.5, depth + 1.5], [width * 0.6, depth * 0.6], ROOFS[Math.floor(chance(6) * ROOFS.length)], { solid, turn: [0, 0, lean] });
  room.taper([x + lean * 0.05, top + 1.3, z], [width * 0.62, 1.7, depth * 0.62], [0.4, depth * 0.3], ROOFS[Math.floor(chance(6) * ROOFS.length)], { ...SHOW_ONLY, turn: [0, 0, lean * 1.6] });
  const [chimneyX, chimneyZ] = [x + (chance(7) < 0.5 ? -1 : 1) * width * 0.34, z + (chance(8) - 0.5) * depth * 0.5];
  room.post([chimneyX, top, chimneyZ], 0.28, 2.8, 'copper', SHOW_ONLY);
  room.post([chimneyX, top + 2.8, chimneyZ], 0.4, 0.35, 'dark bronze', SHOW_ONLY);
  if (smoke) room.add('smoke', { at: [chimneyX, top + 3.4, chimneyZ], push: [2.4, 4.6, 1], size: 1.1 });
}

/** A small boat with a mast. It lies along z. */
export function boat(room, [x, z], turn = 0, sail = null) {
  room.add('hulls', { at: [x, SEA - 0.55, z], size: [2.2, 1.3, 3.6], bow: 1.5, material: 'drift wood', trim: 'dark wood', turn: [0, turn, 0], solid: false });
  if (!sail) return;
  room.post([x, SEA, z], 0.09, 5.4, 'dark wood', SHOW_ONLY);
  room.taper([x + 0.1, SEA + 1.6, z], [0.1, 3.4, 2.6], [0.06, 0.2], sail, { ...SHOW_ONLY, turn: [0, turn, 0] });
}

/** A counter under a cloth roof. The people stand on the side of `side` in x. */
export function stall(room, [x, y, z], side, cloth, more = {}) {
  room.box([x, y, z], [1.1, 1.1, 3.6], 'planks', more);
  room.box([x, y + 1.1, z], [1.3, 0.1, 3.8], 'dark wood');
  for (const end of BOTH_SIDES) {
    for (const back of [0.5, -2]) room.post([x + side * back, y, z + end * 1.8], 0.07, back > 0 ? 2.7 : 3.2, 'dark wood', SHOW_ONLY);
  }
  room.box([x - side * 0.75, y + 2.95, z], [3.2, 0.1, 4.3], cloth, { ...SHOW_ONLY, turn: [0, 0, -side * 10] });
  ['copper', 'brass', 'red paint'].forEach((material, i) => {
    room.post([x, y + 1.2, z - 1.1 + i * 1.1], 0.24, 0.3 + (i % 2) * 0.16, material, SHOW_ONLY);
  });
}

export function crate(room, [x, y, z], size, material = 'planks') {
  room.box([x, y, z], [size, size, size], material);
}

/** Two crooked frames that a water wheel hangs between. `along` is the way that the wheel is wide. */
export function wheelFrame(room, [x, y, z], reach, along, more = {}) {
  for (const side of BOTH_SIDES) {
    for (const lean of BOTH_SIDES) {
      const height = y - SEA_BED;
      const tilt = 11 * lean;
      const [px, pz] = along === 'z' ? [x + side * reach, z + lean * height * 0.097] : [x + lean * height * 0.097, z + side * reach];
      // Each pair of legs meets at the axle.
      room.box([px, SEA_BED, pz], [0.5, height + 0.5, 0.5], 'dark wood', { ...SHOW_ONLY, turn: along === 'z' ? [-tilt, 0, 0] : [0, 0, tilt], ...(side + lean === -2 ? more : {}) });
    }
    const place = along === 'z' ? [x + side * reach, y - 0.6, z] : [x, y - 0.6, z + side * reach];
    room.box(place, [1.1, 1.1, 1.1], 'brass', SHOW_ONLY);
  }
}

/** The Skyclock on its rock, far away in the sky: two towers with a bridge, cogs up the corner and a glass dome. */
export function distantTower(room, [x, y, z], size, more = {}) {
  const s = size;
  const box = ([dx, dy, dz], [wide, high, deep], material) => room.box([x + dx * s, y + dy * s, z + dz * s], [wide * s, high * s, deep * s], material, SHOW_ONLY);
  room.taper([x, y - 9 * s, z], [2 * s, 9 * s, 2 * s], [13 * s, 11 * s], 'mountain rock', { ...SHOW_ONLY, ...more });
  box([0, 0, 0], [6, 15, 6], 'tower bronze');
  for (const up of [0, 5, 9.8, 14.6]) box([0, up, 0], [6.7, 0.5, 6.7], 'gold');
  box([-5, 0, -2], [2.8, 17.4, 2.8], 'tower bronze');
  for (const up of [6, 12, 17]) box([-5, up, -2], [3.4, 0.4, 3.4], 'gold');
  box([-3.4, 9, -1], [2, 0.4, 0.8], 'dark bronze');
  for (const [dx, up, dz, radius] of [[0, 12.3, 3.05, 1.9], [-5, 15, -0.55, 1.1]]) {
    room.pipe([x + dx * s, y + up * s, z + dz * s], 0.3 * s, 'z', (radius + 0.25) * s, 'gold', SHOW_ONLY);
    room.pipe([x + dx * s, y + up * s, z + (dz + 0.1) * s], 0.3 * s, 'z', radius * s, 'clock cream', SHOW_ONLY);
    box([dx + 0.25 * radius, up - 0.1, dz + 0.3], [0.8 * radius, 0.22, 0.1], 'dark bronze');
    box([dx, up, dz + 0.3], [0.22, 0.8 * radius, 0.1], 'dark bronze');
  }
  for (const [dx, up, radius, spin] of [[-2.8, 2.6, 1.3, 14], [-1.7, 5.4, 1.6, -11.4], [-3, 8.3, 1.5, 12]]) spokedCog(room, [x + dx * s, y + up * s, z + 3.4 * s], radius * s, spin, spin > 12 ? 'copper' : 'brass');
  for (const up of [2, 6.4]) for (const dx of [0.9, 2.1]) box([dx, up, 3.02], [0.5, 1.4, 0.1], 'amber window');
  room.post([x + 5 * s, y + 5 * s, z], 1.8 * s, 0.4 * s, 'gold', SHOW_ONLY);
  room.post([x + 5 * s, y + 3 * s, z], 1.2 * s, 2 * s, 'copper', SHOW_ONLY);
  room.ball([x + 5 * s, y + 5.4 * s, z], [3.2 * s, 3.4 * s, 3.2 * s], 'amber window', SHOW_ONLY);
  room.ball([x, y + 15 * s, z], [6 * s, 5 * s, 6 * s], 'copper', SHOW_ONLY);
  room.post([x, y + 17 * s, z], 0.12 * s, 3 * s, 'gold', SHOW_ONLY);
  room.taper([x - 5 * s, y + 17.4 * s, z - 2 * s], [3.2 * s, 5 * s, 3.2 * s], [0.1, 0.1], 'copper', SHOW_ONLY);
}
