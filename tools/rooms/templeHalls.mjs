/** Five more floors of the temple that are not in every round. They are built like those in templeFloors.mjs. */
import { AISLE, AISLE_WIDTH, BRIGHT, DIM, edgeRailing, OPEN_X, OPEN_Z, PILLAR_X, railingNinja } from './temple.mjs';
import { FLOOR_CEILING as CEILING, gongStand, SIDE, templeFloor } from './templeFloors.mjs';
import { carpet, cherryTree, drum, foldingScreen, guardian, incenseBurner, mats, paperLantern, paperWall, stoneLantern } from './templeParts.mjs';
import { lanternString } from './townParts.mjs';

const BOTH_SIDES = [-1, 1];
const SHOW_ONLY = { solid: false };
const WALL = 20;

/** An empty suit of armor on a stand. It looks a little like the samurai that walk around here. `facing` is 1 for +Z. */
function armorStand(room, [x, y, z], paint, facing, more = {}) {
  room.post([x, y, z], 0.5, 0.14, 'dark wood', more);
  room.post([x, y + 0.14, z], 0.08, 1.2, 'dark wood', SHOW_ONLY);
  room.taper([x, y + 0.6, z], [0.95, 0.5, 0.6], [0.66, 0.44], 'dark bronze');
  room.taper([x, y + 1.05, z], [0.66, 0.65, 0.44], [0.86, 0.5], paint);
  for (const side of BOTH_SIDES) room.box([x + side * 0.56, y + 1.3, z], [0.3, 0.44, 0.5], paint, { ...SHOW_ONLY, turn: [0, 0, side * 14] });
  room.box([x, y + 1.2, z + facing * 0.25], [0.5, 0.08, 0.06], 'gold', SHOW_ONLY);
  room.ball([x, y + 1.98, z], [0.44, 0.5, 0.44], 'iron');
  room.taper([x, y + 2, z], [0.86, 0.22, 0.86], [0.4, 0.4], paint, SHOW_ONLY);
  for (const side of BOTH_SIDES) room.box([x + side * 0.16, y + 2.2, z + facing * 0.22], [0.07, 0.46, 0.05], 'gold', { ...SHOW_ONLY, turn: [0, 0, side * -26] });
}

/** A wall with swords and spears on both of its sides, along x. */
function weaponRack(room, x, z, width, more = {}) {
  room.box([x, 0, z], [width, 3.4, 0.4], 'dark wood', more);
  room.box([x, 3.4, z], [width + 0.2, 0.2, 0.7], 'lacquer');
  for (const end of BOTH_SIDES) {
    room.box([x, 0.3, z + end * 0.24], [width - 0.4, 2.8, 0.06], end > 0 ? 'red paint' : 'teal paint', SHOW_ONLY);
    for (const up of [0.9, 1.6, 2.3]) {
      for (const share of [-0.25, 0.25]) {
        const at = x + share * width;
        room.box([at, up, z + end * 0.34], [width * 0.34, 0.1, 0.06], 'iron', { ...SHOW_ONLY, turn: [0, 0, 3] });
        room.box([at - width * 0.15, up, z + end * 0.34], [0.5, 0.14, 0.1], up === 1.6 ? 'teal paint' : 'lacquer', SHOW_ONLY);
        room.box([at - width * 0.1, up - 0.1, z + end * 0.34], [0.07, 0.32, 0.14], 'gold', SHOW_ONLY);
      }
    }
  }
}

/** Suits of armor in rows, and some of them are not empty. The gong is on top of the chests. */
export function buildArmory() {
  const name = 'armory';
  return templeFloor(name, 'armory gong', 7, 'orange paint', (room) => {
    edgeRailing(room, 0, [], `${name}: railing`);
    const racks = [[-7.4, -1], [0, 1], [7.4, -1]];
    racks.forEach(([z, side], i) => weaponRack(room, AISLE + side * 1.75, z, 7.8, i === 0 ? { note: `${name}: racks with weapons` } : {}));
    weaponRack(room, -AISLE, -4, 7);
    weaponRack(room, -AISLE, 4, 7);
    const paints = ['red paint', 'teal paint', 'violet paint'];
    [[-18.6, -8, 1], [-18.6, -1.6, 1], [-18.6, 1.6, -1], [-18.6, 8, -1], [-10.4, -8, 1], [-10.4, 8, -1], [18.8, -9, 1], [9.9, 2, 1], [18.8, 5, 1], [18.8, 15, -1], [-4, -21, -1], [-10, -21, -1]].forEach(([x, z, facing], i) => {
      armorStand(room, [x, 0, z], paints[i % 3], facing, i === 0 ? { note: `${name}: empty suits of armor` } : {});
    });
    room.box([AISLE, 0, 18.4], [2.4, 1.4, 2], 'planks', { note: `${name}: chests up to the gong` });
    room.box([AISLE, 0, 22], [6, 2.7, 3.2], 'dark wood');
    for (const side of BOTH_SIDES) room.box([AISLE + side * 2.6, 0, 22], [0.3, 2.74, 3.3], 'brass');
    gongStand(room, [AISLE, 2.7, 23], 'armory gong', 180, `${name}: gong`);
    guardian(room, [-13, 0, -26.8], 1.2, 1, { note: `${name}: guardian` });
    drum(room, [6, 0, 27.8], 1.1, { note: `${name}: drum` });
    carpet(room, 0, [-22, -13.4], 2.4, { note: `${name}: carpet` });
    paperLantern(room, [0, 4.4, 20], CEILING, { note: `${name}: paper lanterns`, light: BRIGHT });
    paperLantern(room, [0, 4.4, -18.4], CEILING, { light: BRIGHT });
    for (const side of BOTH_SIDES) paperLantern(room, [side * AISLE, 5, side * 3.6], CEILING, { light: DIM });
    room.add('checkpoints', { at: [12, 0, 14.5], radius: 2.6 });
    room.add('enemies', { note: `${name}: between the empty suits of armor`, kind: 'samurai', at: [13, 1, 3.6], turn: 0 });
    room.add('enemies', { kind: 'samurai', at: [-5, 1, 17], turn: 90 });
    room.add('enemies', { kind: 'spider', at: [-12, 5.6, -17] });
  });
}

/** A bridge over the open middle with laser lanterns on it: jump, crouch, and jump again. */
export function buildBladeBridge() {
  const name = 'bridge of blades';
  return templeFloor(name, 'blade gong', 8, 'teal paint', (room) => {
    edgeRailing(room, 0, ['front', 'back'], `${name}: railing`);
    room.box([0, -0.4, 0], [6.4, 0.4, OPEN_Z * 2], 'planks', { note: `${name}: the bridge` });
    for (const side of BOTH_SIDES) room.box([side * 3.1, 0, 0], [0.2, 0.06, OPEN_Z * 2], 'gold', SHOW_ONLY);
    [-8, 0, 8].forEach((z, i) => {
      stoneLantern(room, [0, 0, z], i === 0 ? { note: `${name}: laser lanterns` } : {});
      const low = i !== 1;
      room.add('sweepers', { note: low ? 'low: jump' : 'high: crouch', at: [0, low ? 0.5 : 1.3, z], length: 2.9, beams: low ? 3 : 2, spin: [65, -80, -70][i], damage: 15 });
    });
    // Giant swords hang beside it, with their points down.
    for (const [i, z] of [-9.6, -3.75, 3.75, 9.6].entries()) {
      for (const side of BOTH_SIDES) {
        const x = side * 5.4;
        room.taper([x, -2.6, z], [0.1, 1, 0.06], [0.9, 0.14], 'iron', { ...SHOW_ONLY, ...(i + side === -1 ? { note: `${name}: giant swords` } : {}) });
        room.box([x, -1.6, z], [0.9, 4.6, 0.14], 'iron', SHOW_ONLY);
        room.box([x, -1.6, z], [0.16, 4.6, 0.2], 'dark bronze', SHOW_ONLY);
        room.box([x, 3, z], [1.9, 0.26, 0.4], 'gold', SHOW_ONLY);
        room.post([x, 3.26, z], 0.17, 1.6, i % 2 ? 'lacquer' : 'teal paint', SHOW_ONLY);
        room.ball([x, 4.9, z], [0.5, 0.4, 0.5], 'gold', SHOW_ONLY);
        room.post([x, 5, z], 0.04, CEILING - 5, 'iron', SHOW_ONLY);
      }
    }
    // Both sides are closed.
    for (const side of BOTH_SIDES) {
      for (const z of [-10.4, 10.4]) {
        room.box([side * (OPEN_X + SIDE / 2), 0, z], [SIDE, CEILING, 0.4], 'dark wood', side < 0 && z < 0 ? { note: `${name}: walls that close the sides` } : {});
        const face = z + Math.sign(z) * 0.24;
        for (const x of [11.2, 16.8]) {
          room.box([side * x, 0.8, face], [4.8, 4, 0.08], x < 12 ? 'red paint' : 'teal paint', SHOW_ONLY);
          for (const lean of [-38, 38]) {
            room.box([side * x, 0.9, face + Math.sign(z) * 0.1], [0.26, 3.8, 0.08], 'iron', { ...SHOW_ONLY, turn: [0, 0, lean] });
            room.box([side * x + Math.sin((lean * Math.PI) / 180) * 1.1, 1.66, face + Math.sign(z) * 0.14], [0.9, 0.14, 0.12], 'gold', { ...SHOW_ONLY, turn: [0, 0, lean] });
          }
        }
      }
    }
    gongStand(room, [13.8, 0, 12.4], 'blade gong', 0, `${name}: gong`);
    guardian(room, [-11, 0, -26.8], 1.2, 1, { note: `${name}: guardian` });
    for (const side of BOTH_SIDES) incenseBurner(room, [side * 4.6, 0, -15], side < 0 ? { note: `${name}: incense` } : {});
    foldingScreen(room, [14, 0, 28.6], { note: `${name}: folding screen` });
    mats(room, 0, [6, 18, 17, 27], `${name}: mats`);
    carpet(room, 0, [-22, -OPEN_Z], 3, { note: `${name}: carpet` });
    paperLantern(room, [4.6, 4.4, 19], CEILING, { note: `${name}: paper lanterns`, light: BRIGHT });
    paperLantern(room, [-4.6, 4.4, -18], CEILING, { light: BRIGHT });
    room.lamp([0, 4.4, 0], '#ffd08a', 1.3, 16);
    room.add('checkpoints', { at: [0, 0, -14.6], radius: 2.6 });
    room.add('checkpoints', { at: [0, 0, 14.6], radius: 2.6 });
    room.add('enemies', { note: name, kind: 'samurai', at: [-10, 1, 20], turn: 90 });
    room.add('enemies', { kind: 'spider', at: [12, 5.6, -18] });
    railingNinja(room, 0, [[6.675, 1], [-6.675, 1], [-6.675, -1], [6.675, -1]], { turn: 180 });
  });
}

/** Heavy drums swing from wall to wall on the way to the gong. */
export function buildDrumHall() {
  const name = 'drum hall';
  return templeFloor(name, 'drum gong', 9, 'yellow paint', (room) => {
    edgeRailing(room, 0, [], `${name}: railing`);
    [-7, 0, 7].forEach((z, i) => {
      const more = i === 0 ? { note: `${name}: swinging drums` } : {};
      room.add('pendulums', { ...more, at: [AISLE, 5.7, z], length: 3.8, radius: 1.7, thickness: 1.5, along: 'x', swing: 44, every: 3.1, delay: i * 1.2, damage: 20, material: 'lacquer' });
      room.box([AISLE, 5.6, z], [AISLE_WIDTH, 0.4, 0.5], 'dark wood');
      // Stripes on the floor show where they swing.
      for (const end of BOTH_SIDES) room.box([AISLE, 0, z + end * 1], [AISLE_WIDTH - 0.6, 0.04, 0.24], 'gold', SHOW_ONLY);
      for (const x of [9.5, 19.3]) {
        room.post([x, 0, z], 0.62, 1.3, 'lacquer');
        room.post([x, 1.3, z], 0.56, 0.06, 'plaster');
      }
    });
    // Shelves full of drums close the other side.
    for (const z of [-10.4, 10.4]) {
      const face = z + Math.sign(z) * 0.5;
      room.box([-OPEN_X - SIDE / 2, 0, z], [SIDE, CEILING, 0.5], 'dark wood', z < 0 ? { note: `${name}: shelves with drums that close the left side` } : {});
      for (const up of [0.2, 2.2, 4.2]) {
        room.box([-OPEN_X - SIDE / 2, up, face], [SIDE, 0.12, 1], 'planks', SHOW_ONLY);
        for (const [i, x] of [-9.8, -12, -14.2, -16.4, -18.6].entries()) {
          const radius = 0.62 + ((i * 3 + up * 5) % 4) * 0.07;
          room.pipe([x, up + 0.12 + radius, face], 1, 'z', radius, i % 2 ? 'teal paint' : 'lacquer', SHOW_ONLY);
          room.pipe([x, up + 0.12 + radius, face], 1.06, 'z', radius * 0.85, 'plaster', SHOW_ONLY);
        }
      }
    }
    for (const [i, [x, z, radius]] of [[-5, -28, 1.3], [-9, -28.2, 1], [-12.6, -28, 1.4], [5.6, 27.8, 1.3], [9.2, 28.2, 0.9]].entries()) drum(room, [x, 0, z], radius, i === 0 ? { note: `${name}: drums` } : {});
    gongStand(room, [AISLE, 0, 19], 'drum gong', 180, `${name}: gong`);
    mats(room, 0, [-7, 7, -23, -15], `${name}: mats`);
    for (const side of BOTH_SIDES) room.post([side * 3, 0, -19], 0.9, 0.9, 'lacquer', side < 0 ? { note: `${name}: small drums to sit at` } : {});
    for (const side of BOTH_SIDES) room.post([side * 3, 0.9, -19], 0.82, 0.05, 'plaster');
    paperLantern(room, [0, 4.4, 20], CEILING, { note: `${name}: paper lanterns`, light: BRIGHT });
    paperLantern(room, [0, 4.4, -18], CEILING, { light: BRIGHT });
    for (const z of [-3.5, 3.5]) paperLantern(room, [AISLE, 5, z], CEILING, { light: DIM });
    room.add('checkpoints', { at: [14, 0, -15.5], radius: 2.6 });
    room.add('checkpoints', { at: [14, 0, 14], radius: 2.6 });
    room.add('enemies', { note: name, kind: 'samurai', at: [-8, 1, 20], turn: 90 });
    room.add('enemies', { kind: 'spider', at: [8, 5.6, 22] });
    railingNinja(room, 0, [[-4.05, -1], [6.75, -1], [-3.825, 1], [6.675, 1]], { turn: 180 });
  });
}

/** A maze of paper walls. Some of its ways end nowhere. */
export function buildLanternMaze() {
  const name = 'lantern maze';
  const high = 4.2;
  return templeFloor(name, 'maze gong', 10, 'violet paint', (room) => {
    edgeRailing(room, 0, ['left', 'leftBack', 'leftFront', 'right', 'rightBack', 'rightFront'], `${name}: railing`);
    /** Walls along x, as [z, from, to], and along z, as [x, from, to]. */
    const walls = (side, across, along) => {
      for (const [z, from, to] of across) paperWall(room, 0, [side * from, z], [side * to, z], high, { note: undefined });
      for (const [x, from, to] of along) paperWall(room, 0, [side * x, from], [side * x, to], high);
      for (const [z, from, to] of across) for (const x of [from, to]) room.box([side * x, 0, z], [0.26, high + 0.2, 0.26], 'lacquer');
    };
    walls(1, [[-9, 11.3, 17.5], [-4.5, PILLAR_X, 11.6], [-4.5, 14.2, WALL], [0, 11.3, 17.5], [4.5, PILLAR_X, 14.5], [4.5, 17.1, WALL], [9, 11.3, WALL]], [[PILLAR_X, -12, 9], [AISLE, -9, -4.5], [AISLE, 0, 4.5]]);
    walls(-1, [[-9, 11.3, WALL], [-4.5, PILLAR_X, 17.2], [0, 11.3, WALL], [5, PILLAR_X, 15]], [[PILLAR_X, -12, 10.2]]);
    room.box([-OPEN_X - SIDE / 2, 0, 10.4], [SIDE, CEILING, 0.5], 'dark wood', { note: `${name}: the left side leads nowhere` });
    for (const x of [-11.2, -16.8]) room.box([x, 0.8, 10.7], [4.6, 2.6, 0.08], 'gold screen', SHOW_ONLY);
    room.add('cogPiles', { note: `${name}: at the ends of the ways that lead nowhere`, at: [-10.6, 0.6, 7.8], cogs: 4 });
    room.add('cogPiles', { at: [17.6, 0.6, -6.6], cogs: 2 });

    // Lanterns in all colours.
    [[10.4, -6.8, 'violet paint'], [17.4, -2.2, 'teal paint'], [11, 2.2, 'red paint'], [15.8, 6.8, 'yellow paint'], [-12, -6.6, 'teal paint'], [-16, -2.2, 'orange paint'], [-12, 2.4, 'violet paint']].forEach(([x, z, paint], i) => {
      room.ball([x, 4.8, z], [0.9, 1.1, 0.9], paint, { ...SHOW_ONLY, ...(i === 0 ? { note: `${name}: lanterns in all colours` } : {}) });
      room.post([x, 5.3, z], 0.03, CEILING - 5.3, 'dark wood', SHOW_ONLY);
      for (const end of [4.22, 5.24]) room.post([x, end, z], 0.24, 0.1, 'dark wood', SHOW_ONLY);
    });
    for (const [x, z, color] of [[14.6, -6.6, '#d59aff'], [15, -2, '#8fe8dc'], [12, 3, '#ff8f7a'], [15, 7, '#ffe08a'], [-13, -5, '#8fe8dc'], [-13, 3, '#d59aff']]) room.lamp([x, 4.4, z], color, 0.9, 13);
    for (const z of [-20.5, 20.5]) lanternString(room, [-16, 5.6, z + 1.4], [16, 5.6, z + 1.4], { count: 9, sag: 0.5, size: 0.8, more: z < 0 ? { note: `${name}: lanterns on ropes` } : {} });
    gongStand(room, [AISLE, 0, 20], 'maze gong', 180, `${name}: gong`);
    guardian(room, [-10, 0, -27], 1.2, 1, { note: `${name}: guardian` });
    foldingScreen(room, [7, 0, 28.6], { note: `${name}: folding screen` });
    mats(room, 0, [-7, 7, 14, 24], `${name}: mats`);
    room.lamp([0, 4.4, 19], '#ffb45e', BRIGHT.brightness, BRIGHT.range);
    room.lamp([0, 4.4, -19], '#ffb45e', BRIGHT.brightness, BRIGHT.range);
    room.add('checkpoints', { at: [12, 0, -14.6], radius: 2.6 });
    room.add('checkpoints', { at: [11, 0, 13.6], radius: 2.4 });
    room.add('enemies', { note: `${name}: on the walls`, kind: 'spider', at: [18, 5.6, -2.2] });
    room.add('enemies', { kind: 'spider', at: [-14, 5.6, -18] });
    room.add('enemies', { kind: 'samurai', at: [-6, 1, 21], turn: 90 });
    railingNinja(room, 0, [[6.675, 1], [-6.675, 1], [-4.05, -1], [6.75, -1]], { turn: 0 });
  });
}

/** Calm: a small house for tea, and a tree beside it. */
export function buildTeaHouse() {
  const name = 'tea house';
  return templeFloor(name, 'tea gong', 11, 'green paint', (room) => {
    edgeRailing(room, 0, [], `${name}: railing`);
    const [x, half, long] = [AISLE, 4.6, 5.4];
    for (const side of BOTH_SIDES) {
      for (const z of [-long, 0, long]) room.box([x + side * half, 0, z], [0.3, 3.3, 0.3], 'lacquer', side < 0 && z < 0 ? { note: `${name}: the house` } : {});
      paperWall(room, 0, [x + side * half, -long], [x + side * half, long], 2.6);
      for (const z of [-long, long]) paperWall(room, 0, [x + side * 1.5, z], [x + side * half, z], 2.6);
      room.box([x + side * half, 2.9, 0], [0.3, 0.4, long * 2], 'dark wood');
    }
    for (const z of [-long, long]) room.box([x, 2.9, z], [half * 2, 0.4, 0.3], 'dark wood');
    room.taper([x, 3.3, 0], [half * 2 + 1.4, 1.7, long * 2 + 1.8], [1.4, long * 1.4], 'jade tiles');
    mats(room, 0, [x - 4.3, x + 4.3, -5, 5], `${name}: mats`);
    // The table stands beside the way through.
    room.box([x + 2.4, 0.3, 0], [1.9, 0.16, 3.4], 'dark wood', { note: `${name}: table with tea` });
    for (const end of BOTH_SIDES) room.box([x + 2.4, 0, end * 1.3], [1.5, 0.3, 0.2], 'dark wood');
    room.ball([x + 2.4, 0.7, 0], [0.56, 0.46, 0.56], 'copper', SHOW_ONLY);
    room.pipe([x + 2.05, 0.74, 0], 0.36, 'x', 0.05, 'copper', SHOW_ONLY);
    room.add('smoke', { at: [x + 2.4, 1, 0], push: [0.1, 1.5, 0.2], size: 0.24 });
    for (const [dx, z] of [[-0.5, -1], [0.5, -0.9], [-0.5, 1], [0.5, 1.1]]) room.post([x + 2.4 + dx, 0.46, z], 0.13, 0.16, 'jade tiles', SHOW_ONLY);
    for (const [dx, z] of [[0.9, -1], [0.9, 1], [3.8, -1], [3.8, 1]]) room.box([x + dx, 0, z], [0.9, 0.14, 0.9], z < 0 ? 'red paint' : 'violet paint', SHOW_ONLY);
    room.box([x - 3.9, 0, 0], [0.8, 1.5, 3.6], 'dark wood', { note: `${name}: shelf with cups` });
    for (const z of [-1.2, -0.4, 0.4, 1.2]) room.post([x - 3.9, 1.5, z], 0.17, 0.26, z > 0 ? 'copper' : 'jade tiles', SHOW_ONLY);

    // The garden on the other side.
    room.box([-AISLE, 0, 0], [AISLE_WIDTH - 0.6, 0.05, 22], 'moss', { ...SHOW_ONLY, note: `${name}: garden` });
    cherryTree(room, -15.4, -3.6, 0.92);
    for (let i = 0; i < 8; i++) room.box([-11.4 - (i % 2) * 0.8, 0, -9.6 + i * 2.6], [1.4, 0.08, 1.2], 'stone', SHOW_ONLY);
    for (const [bx, bz, size] of [[-17.6, 4, 2], [-16.2, 5.6, 1.3], [-18.2, 6.4, 1.2]]) room.ball([bx, size * 0.22, bz], [size, size * 0.8, size], 'stone');
    room.box([-14.4, 0, 1.6], [3, 0.45, 0.9], 'planks', { note: `${name}: bench` });
    for (const z of [-9, 9]) stoneLantern(room, [-17.8, 0, z]);
    for (let i = 0; i < 7; i++) room.post([19.5, 0, 8 + i * 1.1], 0.09, 3.2 + ((i * 5) % 4) * 0.5, 'bamboo', SHOW_ONLY);
    gongStand(room, [AISLE, 0, 12.6], 'tea gong', 180, `${name}: gong behind the house`);

    incenseBurner(room, [-6, 0, -20], { note: `${name}: incense` });
    guardian(room, [-12, 0, -26.8], 1.2, 1, { note: `${name}: guardian` });
    foldingScreen(room, [8, 0, 28.6], { note: `${name}: folding screen` });
    room.add('cogPiles', { note: `${name}: behind the stones, and behind the guardian`, at: [-19, 0.8, 3.6], cogs: 3 });
    room.add('cogPiles', { at: [-15.6, 0.8, -28.8], cogs: 4 });
    paperLantern(room, [0, 4.4, 20], CEILING, { note: `${name}: paper lanterns`, light: BRIGHT });
    paperLantern(room, [0, 4.4, -19], CEILING, { light: BRIGHT });
    room.lamp([x, 2.5, 0], '#ffc27a', 1, 12);
    paperLantern(room, [-AISLE, 5, 2], CEILING, { light: DIM });
    room.add('checkpoints', { at: [12, 0, 15.4], radius: 2.4 });
  });
}
