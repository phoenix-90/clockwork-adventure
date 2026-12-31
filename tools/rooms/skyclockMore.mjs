/**
 * More storeys of the clocktower that are not in every round. Their floors are on y = 0. You arrive at the left side of
 * the back, and leave with the stairs on the right wall.
 */
import { clockFace } from './clockParts.mjs';
import { ARRIVAL, column, crates, HEADROOM, INSIDE, lining, rug, STAIRS_X, STAIRS_Z, WHOLE, windows, woodenCeiling } from './storeyParts.mjs';
import { floor } from './templeParts.mjs';
import { bookshelf, chair, chandelier, coil, gauge, holeRailing, innerWall, railing, spokedCog, stairs, table, wallPipe } from './towerParts.mjs';

const BOTH_SIDES = [-1, 1];
const SHOW_ONLY = { solid: false };
/** The ceiling of a high storey, and the gallery in it. */
const TALL_CEILING = 11.5;
const GALLERY = 6;

/** What each of them begins with. */
function storeyFloor(room, name, material) {
  floor(room, 0, WHOLE, [ARRIVAL], material, { note: `${name}: floor` });
  holeRailing(room, 0, ARRIVAL, ['right', 'front']);
  room.add('checkpoints', { at: [-12.2, 0, -10.6], radius: 2 });
}

/**
 * A shaft in which the weights of the clock go up and down. They carry you from ledge to ledge. Whoever falls just
 * starts again.
 */
export function buildWeightShaft(room) {
  const name = 'weight shaft';
  storeyFloor(room, name, 'grate');
  woodenCeiling(room, 0, ARRIVAL);

  // Each weight as its middle, the lowest and the highest place of its top, and its times.
  const weights = [
    { x: -7.9, z: -10.4, low: 0.15, high: 3, time: 2.6, pause: 1.2 },
    { x: -3.7, z: -5.3, low: 3, high: 6, time: 2.6, pause: 1.2, delay: 1.5 },
    { x: 0.6, z: 5, low: 4.6, high: 6.8, time: 2.6, pause: 0.4 },
    { x: 4.9, z: 5, low: 4.6, high: 6.8, time: 2.6, pause: 0.4, delay: 3 },
  ];
  for (const [i, { x, z, low, high, ...times }] of weights.entries()) {
    const thick = 0.5;
    // The chain hides behind a longer one that hangs from the ceiling, so that it always looks whole.
    const chain = TALL_CEILING - high;
    room.add('lifts', { ...(i === 0 ? { note: `${name}: weights that carry you` } : {}), at: [x, low - thick, z], to: [x, high - thick, z], size: [3, thick, 3], ...times, material: i % 2 ? 'copper' : 'gold', chain });
    room.post([x, low + chain - 0.1, z], 0.05, high - low + 0.1, 'dark bronze', SHOW_ONLY);
    room.pipe([x, TALL_CEILING - 0.5, z], 1.2, 'x', 0.45, 'brass', SHOW_ONLY);
    // Rails that guide it.
    for (const side of BOTH_SIDES) room.box([x + side * 1.62, 0, z + (i < 2 ? 1.62 : -1.62)], [0.14, TALL_CEILING, 0.14], 'dark bronze', SHOW_ONLY);
  }

  floor(room, 3, [-6.2, -1.2, -INSIDE, -7], [], 'grate', { note: `${name}: ledges` });
  railing(room, 3, [-1.3, -13.9], [-1.3, -7.1]);
  column(room, [-1.8, 0, -7.6], 2.5);
  floor(room, GALLERY, [-6.2, -1.2, -3.6, 7], [], 'grate');
  railing(room, GALLERY, [-6.1, -3.5], [-6.1, 6.9]);
  railing(room, GALLERY, [-6.1, 6.9], [-1.3, 6.9]);
  for (const z of [-2.8, 6.2]) column(room, [-5.4, 0, z], GALLERY - 0.5);
  room.add('checkpoints', { at: [-3.7, GALLERY, 1.6], radius: 2 });

  // The gallery with the stairs, and a store room below it.
  floor(room, GALLERY, [8.25, INSIDE, -INSIDE, INSIDE], [], 'grate', { note: `${name}: gallery` });
  room.box([8.2, GALLERY - 0.6, 0], [0.3, 0.7, 2 * INSIDE], 'gold', SHOW_ONLY);
  railing(room, GALLERY, [8.4, -13.9], [8.4, 2.6]);
  railing(room, GALLERY, [8.4, 7.4], [8.4, 13.9]);
  room.add('checkpoints', { at: [10, GALLERY, 5], radius: 2.2 });
  stairs(room, [STAIRS_X, GALLERY, STAIRS_Z], 'z-', { rail: -1, note: `${name}: stairs from the gallery to the next storey` });
  innerWall(room, 'z', 8.5, [-INSIDE, INSIDE], [0, GALLERY - 0.5], [-7], 'brick', { note: `${name}: store room` });
  // Weights that are not needed now.
  for (const [i, [x, z, radius, high]] of [[12.4, 10.6, 1, 2.4], [10.4, 12.4, 0.8, 1.7], [12.8, 6.4, 0.7, 2], [12.6, -12.2, 0.9, 1.4]].entries()) {
    room.post([x, 0, z], radius, high, i % 2 ? 'copper' : 'gold');
    room.post([x, high, z], radius * 0.3, 0.4, 'dark bronze', SHOW_ONLY);
    room.add('rings', { at: [x, high + 0.6, z], radius: 0.24, thickness: 0.07, material: 'dark bronze' });
  }
  crates(room, 0, [[9.8, 3.4, 1.4], [9.8, -12.6, 1.6]]);
  room.add('cogPiles', { note: `${name}: behind the weights in the store room`, at: [12.9, 0.8, 12.9], cogs: 5 });
  room.lamp([11, 4.2, 2], '#ffc070', 1.2, 15);

  // The drums that wind up the chains, and the weights of the other clocks, which hang still.
  room.pipe([3, 10, -11.4], 13, 'x', 0.9, 'copper', { ...SHOW_ONLY, note: `${name}: drum` });
  for (let x = -3; x <= 9; x += 1.5) room.add('rings', { at: [x, 10, -11.4], radius: 0.95, thickness: 0.1, material: 'gold', turn: [0, 90, 0] });
  for (const [x, z, y, high] of [[2, -11.4, 3.4, 2.4], [5, -11.4, 5, 2]]) {
    room.post([x, y, z], 0.7, high, 'brass', SHOW_ONLY);
    room.post([x, y + high, z], 0.05, 9.2 - y - high, 'dark bronze', SHOW_ONLY);
  }
  for (const [x, up, radius, spin, material] of [[3, 3.6, 3, 10, 'brass'], [-6.6, 8, 2.8, -11, 'copper']]) spokedCog(room, [x, up, -13.6], radius, spin, material);
  for (const [z, up, radius, spin, material] of [[7, 6, 4.4, 9, 'copper'], [0.6, 9, 2.2, -18, 'gold']]) spokedCog(room, [-13.6, up, z], radius, spin, material, [0, 90, 0]);
  for (const [x, up, radius, spin, material] of [[-7.4, 3.4, 2.6, -14, 'gold'], [1.4, 6.6, 4, 9, 'brass']]) spokedCog(room, [x, up, 13.6], radius, spin, material);
  clockFace(room, [-10.4, 5.4, -INSIDE], 0, 1.3);
  for (const x of [-13.5, 7.4]) wallPipe(room, [x, 0, 13.5], TALL_CEILING, 0.24);
  gauge(room, [-INSIDE, 2.4, -10.6], 0.6, 'x+', 30);
  coil(room, [4, 0, -3], 1.3, 3.4);
  crates(room, 0, [[-11.6, 9, 1.8, 0, 'copper'], [3.4, 11.4, 1.5]]);
  room.lamp([-4, 8.8, 1], '#ffd08a', 2, 24);
  room.lamp([4, 5.4, -8], '#ffb866', 1.5, 20);
  room.lamp([11, GALLERY + 3.8, 6], '#ffd08a', 1.1, 15);
  room.add('enemies', { note: `${name}: on the gallery`, kind: 'samurai', at: [10, GALLERY + 1, 11.4], turn: 180 });
  room.add('enemies', { note: `${name}: on the floor`, kind: 'mouse', at: [0.6, 1, -4.4], turn: -60 });
  room.add('enemies', { kind: 'mouse', at: [-9.6, 1, 3.6], turn: 180 });
}

/** A windup mouse without any windup. */
function toyMouse(room, [x, y, z], paint, turn = 0) {
  room.ball([x, y + 0.16, z], [0.34, 0.32, 0.52], paint, { ...SHOW_ONLY, turn: [0, turn, 0] });
  for (const side of BOTH_SIDES) room.ball([x + side * 0.1, y + 0.36, z + 0.12], [0.14, 0.14, 0.05], 'rose copper', SHOW_ONLY);
}

function toySoldier(room, [x, y, z], paint) {
  room.box([x, y, z], [0.26, 0.3, 0.2], 'dark bronze', SHOW_ONLY);
  room.box([x, y + 0.3, z], [0.34, 0.36, 0.24], paint, SHOW_ONLY);
  room.ball([x, y + 0.78, z], [0.24, 0.26, 0.24], 'plaster', SHOW_ONLY);
  room.post([x, y + 0.86, z], 0.12, 0.26, 'dark bronze', SHOW_ONLY);
}

/** A shelf with rows of toys. It looks to z- or z+. */
function toyShelf(room, [x, y, z], width, faces, more = {}) {
  const sign = faces === 'z+' ? 1 : -1;
  room.box([x, y, z - sign * 0.35], [width, 3.2, 0.1], 'dark wood', more);
  for (const side of BOTH_SIDES) room.box([x + side * (width / 2), y, z], [0.12, 3.3, 0.8], 'dark wood');
  const paints = ['red paint', 'teal paint', 'yellow paint', 'green paint'];
  for (const [row, up] of [0.3, 1.3, 2.3].entries()) {
    room.box([x, y + up, z], [width, 0.1, 0.8], 'planks');
    for (let i = 0; i < Math.floor(width / 0.75); i++) {
      const at = [x - width / 2 + 0.45 + i * 0.75, y + up + 0.1, z];
      if ((i + row) % 3 === 0) toySoldier(room, at, paints[(i + row) % 4]);
      else toyMouse(room, at, paints[(i * 3 + row) % 4], sign > 0 ? 0 : 180);
    }
  }
}

/** Where windup toys are made: a store, a belt under two stamps, and a room where they are packed. */
export function buildToyWorks(room) {
  const name = 'toy works';
  storeyFloor(room, name, 'planks');
  const [left, right, lane] = [-6.5, 8, 4];
  innerWall(room, 'z', left, [-INSIDE, INSIDE], [0, HEADROOM], [lane], 'brick', { note: `${name}: walls between the rooms` });
  innerWall(room, 'z', right, [-INSIDE, INSIDE], [0, HEADROOM], [-9.6, lane], 'brick');

  // The store.
  lining(room, 'front', 0, [-INSIDE, left - 0.3], 'teal wallpaper');
  lining(room, 'left', 0, [-1.6, INSIDE], 'teal wallpaper');
  windows(room, 'left', 0, [2, 9]);
  toyShelf(room, [-10.4, 0, 13.4], 6, 'z-', { note: `${name}: shelves with toys` });
  toyShelf(room, [-8.6, 0, -13.5], 3.4, 'z+');
  rug(room, [-10, 0, 5], [4.6, 6], 'wine wallpaper');
  crates(room, 0, [[-13, 10.6, 1.5], [-13, 10.6, 1, 1.5, 'red paint'], [-7.6, -3, 1.3]]);
  // A huge windup mouse in the window of the shop that it never got to.
  room.ball([-12.2, 0.9, 5.4], [1.7, 1.7, 2.6], 'teal paint', { note: `${name}: big mouse` });
  for (const side of BOTH_SIDES) room.ball([-12.2 + side * 0.6, 1.9, 6.1], [0.8, 0.8, 0.2], 'rose copper', SHOW_ONLY);
  room.ball([-12.2, 0.9, 6.8], [0.34, 0.34, 0.34], 'dark bronze', SHOW_ONLY);
  spokedCog(room, [-12.2, 2.2, 4.4], 0.7, 40, 'gold', [0, 90, 0]);
  room.lamp([-10, 4.2, 4], '#ffd08a', 1.4, 17);
  room.lamp([-10, 4.2, -9], '#ffc070', 1, 13);

  // The belt runs against you, and glass keeps your hands off the machines beside it.
  const [middle, length] = [(left + right) / 2, right - left - 0.5];
  room.add('belts', { note: `${name}: belt, against you`, at: [middle, 0, lane], size: [length, 0.2, 3], speed: [-3.4, 0], material: 'rubber' });
  for (const side of BOTH_SIDES) {
    const z = lane + side * 1.85;
    room.box([middle, 0, z], [length, 1.1, 0.7], 'dark bronze', side < 0 ? { note: `${name}: machines along the belt` } : {});
    room.box([middle, 1.1, z], [length, HEADROOM - 1.1, 0.12], 'dome glass');
    room.box([middle, 1.1, z], [length, 0.12, 0.8], 'gold', SHOW_ONLY);
    for (const x of [left + 0.5, -2, 3.4, right - 0.5]) room.box([x, 1.1, z], [0.24, HEADROOM - 1.1, 0.3], 'brass', SHOW_ONLY);
  }
  [-2, 3.4].forEach((x, i) => {
    room.add('hammers', { ...(i === 0 ? { note: `${name}: stamps` } : {}), at: [x, 0.2, lane], size: [2.2, 1.9, 2.8], material: i ? 'copper' : 'brass', rise: 3.1, hangsFrom: HEADROOM - 0.2, every: 2.8, delay: i * 1.2, damage: 20 });
    room.box([x, 0.21, lane], [2.3, 0.02, 3], 'hazard', SHOW_ONLY);
  });

  // Behind the glass at the back is the workshop, with a door from the packing room.
  const tables = [[-3.4, -4.6], [1, -4.6], [5.2, -4.6], [-3.4, -10.6], [1, -10.6]];
  tables.forEach(([x, z], i) => {
    table(room, [x, 0, z], [3, 1.6], 'dark wood');
    toyMouse(room, [x - 0.8, 0.95, z], ['red paint', 'teal paint', 'yellow paint'][i % 3], 60 * i);
    if (i % 2) toySoldier(room, [x + 0.3, 0.95, z + 0.2], 'red paint');
    else room.cog([x + 0.4, 1.02, z], 0.36, 9, 0, 'brass', [90, 0, 0]);
    chair(room, [x, 0, z + 1.5], 180, 'blue canvas');
  });
  lining(room, 'back', 0, [left + 0.3, right - 0.3], 'wine wallpaper');
  windows(room, 'back', 0, [-3.4, 1, 5.2]);
  for (const [z, radius, spin] of [[-7.6, 1.5, 12], [-10.2, 1.1, -16.4]]) spokedCog(room, [left + 0.4, 3.2, z], radius, spin, 'copper', [0, 90, 0]);
  room.add('cogPiles', { note: `${name}: in the workshop`, at: [-5.2, 0.8, -12.6], cogs: 5 });
  chandelier(room, [1, 4.2, -7.6], HEADROOM, { brightness: 1.5, range: 18 });
  // In front there is a railway that is not finished.
  room.box([middle, 0, 9.8], [9, 0.8, 4.4], 'field grass', { note: `${name}: model railway` });
  for (const side of BOTH_SIDES) room.box([middle, 0.8, 9.8 + side * 1.5], [7.6, 0.06, 0.3], 'iron', SHOW_ONLY);
  for (const [i, x] of [-1.4, -0.4, 0.6].entries()) room.box([x, 0.86, 11.3], [0.8, i ? 0.3 : 0.45, 0.36], ['red paint', 'teal paint', 'yellow paint'][i], SHOW_ONLY);
  room.taper([2.8, 0.8, 9.8], [2, 1.2, 1.6], [0.3, 0.3], 'mountain rock', SHOW_ONLY);
  room.box([-2, 0.8, 9.6], [0.5, 1.4, 0.5], 'tower bronze', SHOW_ONLY);
  room.lamp([middle, 4, 8.6], '#ffd08a', 1.4, 16);

  // The packing room.
  stairs(room, [STAIRS_X, 0, STAIRS_Z], 'z-', { rail: -1, note: `${name}: stairs to the next storey` });
  toyShelf(room, [11.4, 0, 13.4], 4.4, 'z-');
  table(room, [11.6, 0, 8], [3, 1.8]);
  toySoldier(room, [11, 0.95, 8], 'green paint');
  toyMouse(room, [12.2, 0.95, 8.2], 'yellow paint', 40);
  crates(room, 0, [[13, 4.6, 1.4], [9.4, -13, 1.5, 0, 'teal paint'], [11, -13, 1.2, 0, 'red paint'], [9.4, -13, 1, 1.5, 'yellow paint']]);
  lining(room, 'right', 0, [3, INSIDE], 'teal wallpaper');
  windows(room, 'right', 0, [8]);
  room.add('checkpoints', { at: [10.6, 0, 3.6], radius: 2 });
  room.lamp([10.8, 4.2, 6], '#ffd08a', 1.3, 15);
  room.lamp([10, 4.2, -10], '#ffc070', 1, 12);
  // Some of the mice are ready.
  room.add('enemies', { note: `${name}: in the store`, kind: 'mouse', at: [-9, 1, 9.6], turn: 180 });
  room.add('enemies', { kind: 'mouse', at: [-10.8, 1, 2.4], turn: 180 });
  room.add('enemies', { note: `${name}: in the workshop`, kind: 'mouse', at: [-1.2, 1, -7.6], turn: 90 });
  room.add('enemies', { note: `${name}: in the packing room`, kind: 'mouse', at: [9.3, 1, 11.4], turn: 180 });
}

/** A concert hall with an organ and a music box, and a room full of instruments. Nothing waits for you here either. */
export function buildMusicRooms(room) {
  const name = 'music rooms';
  storeyFloor(room, name, 'planks');
  const wall = 6.5;
  innerWall(room, 'z', wall, [-INSIDE, INSIDE], [0, HEADROOM], [{ at: 6, width: 3.4 }], 'dark wood', { note: `${name}: wall between the rooms` });

  // The organ at the front of the hall, on a stage.
  const [organ, stage] = [-4, 8.6];
  lining(room, 'front', 0, [-INSIDE, wall - 0.3], 'wine wallpaper');
  lining(room, 'left', 0, [-2.2, INSIDE], 'wine wallpaper');
  lining(room, 'back', 0, [-INSIDE, wall - 0.3], 'wine wallpaper');
  windows(room, 'back', 0, [-9, 3.6]);
  windows(room, 'left', 0, [1.4, 5]);
  room.box([organ, 0, (stage + INSIDE) / 2], [14, 0.3, INSIDE - stage], 'dark wood', { note: `${name}: stage` });
  room.box([organ, 0.3, stage + 0.05], [14, 0.04, 0.1], 'gold', SHOW_ONLY);
  room.box([organ, 0.3, 12.3], [8.4, 1.5, 1.8], 'dark wood', { note: `${name}: organ` });
  room.box([organ, 1.8, 12.5], [8.7, 0.16, 1.7], 'gold', SHOW_ONLY);
  for (let i = -8; i <= 8; i++) {
    // The longest pipes are outside.
    const high = 1.7 + Math.abs(i) * 0.19;
    room.post([organ + i * 0.48, 1.9, 12.6], 0.2, high, i % 2 ? 'copper' : 'gold', SHOW_ONLY);
    room.box([organ + i * 0.48, 2.1, 12.42], [0.2, 0.12, 0.06], 'dark bronze', SHOW_ONLY);
  }
  for (const side of BOTH_SIDES) for (const [i, radius] of [0.42, 0.32].entries()) room.post([organ + side * (4.8 + i * 0.8), 0.3, 12.7], radius, 4.6 - i * 0.7, i ? 'copper' : 'brass');
  room.box([organ, 1.1, 11.2], [2.6, 0.12, 0.7], 'clock cream', { note: `${name}: keys of the organ` });
  for (let i = -5; i <= 5; i++) if (i % 3) room.box([organ + i * 0.22, 1.22, 11.3], [0.1, 0.05, 0.4], 'dark bronze', SHOW_ONLY);
  room.box([organ, 0.3, 10.2], [1.4, 0.5, 0.6], 'red canvas', SHOW_ONLY);
  room.add('cogPiles', { note: `${name}: behind the organ, and between the instruments`, at: [-10.4, 1.1, 13.2], cogs: 4 });

  // Rows of chairs, with a way through the middle.
  rug(room, [organ, 0, 2.2], [1.8, 12.4]);
  for (const [row, z] of [-0.6, 1.8, 4.2].entries()) for (const x of [-9, -7.6, -6.2, -1.8, -0.4, 1]) if (row !== 1 || x !== -0.4) chair(room, [x, 0, z], 0);

  // A music box as big as a carriage.
  const [boxX, boxZ] = [-1.6, -9];
  room.box([boxX, 0, boxZ], [8, 0.8, 3.6], 'dark wood', { note: `${name}: music box` });
  room.box([boxX, 0.8, boxZ], [8.2, 0.12, 3.8], 'gold', SHOW_ONLY);
  room.pipe([boxX - 0.4, 2, boxZ], 5.6, 'x', 0.9, 'brass');
  for (let i = 0; i < 26; i++) {
    const angle = i * 2.4;
    room.ball([boxX - 3 + i * 0.205, 2 + Math.sin(angle) * 0.92, boxZ + Math.cos(angle) * 0.92], [0.12, 0.12, 0.12], 'gold', SHOW_ONLY);
  }
  for (let i = 0; i < 14; i++) room.box([boxX - 3 + i * 0.4, 1.9, boxZ + 1.35], [0.26, 0.07, 0.9 - i * 0.03], 'iron', SHOW_ONLY);
  for (const side of BOTH_SIDES) room.box([boxX - 0.4 + side * 2.95, 0.8, boxZ], [0.3, 1.6, 1.2], 'dark bronze');
  spokedCog(room, [boxX + 3, 2, boxZ], 1.1, 30, 'copper', [0, 90, 0]);
  spokedCog(room, [boxX + 3.3, 1.5, boxZ + 1.4], 0.6, -55, 'gold', [0, 90, 0]);
  // A dancer turns on it.
  room.add('cogs', { at: [boxX - 0.4, 3.1, boxZ], radius: 0.7, teeth: 12, thickness: 0.14, turn: [90, 0, 0], spin: 40, material: 'gold' });
  room.taper([boxX - 0.4, 3.18, boxZ], [0.9, 0.6, 0.9], [0.24, 0.24], 'rose cap', SHOW_ONLY);
  room.box([boxX - 0.4, 3.7, boxZ], [0.22, 0.4, 0.16], 'rose cap', SHOW_ONLY);
  room.ball([boxX - 0.4, 4.26, boxZ], [0.26, 0.28, 0.26], 'plaster', SHOW_ONLY);
  chandelier(room, [organ, 4.3, 3], HEADROOM, { radius: 1.6, brightness: 1.6, range: 19 });
  room.lamp([-3, 4.6, -6], '#ffc878', 1.3, 16);
  for (const x of [-11.6, 3.6]) column(room, [x, 0, 7.4], HEADROOM);

  // The room of the instruments.
  lining(room, 'front', 0, [wall + 0.3, INSIDE], 'teal wallpaper');
  lining(room, 'right', 0, [2.4, INSIDE], 'teal wallpaper');
  windows(room, 'front', 0, [10.4]);
  stairs(room, [STAIRS_X, 0, STAIRS_Z], 'z-', { rail: -1, note: `${name}: stairs to the next storey` });
  room.add('checkpoints', { at: [10, 0, 4], radius: 2.2 });
  bookshelf(room, [10.4, 0, -13.68], 6.6, 3.6, 'z+', { note: `${name}: shelf with notes` });
  // A piano, a harp, drums, horns and a big bass.
  room.box([12, 0, 11.4], [2.8, 1.1, 1.3], 'dark wood', { note: `${name}: instruments` });
  room.box([12, 1.1, 11.7], [2.8, 0.7, 0.6], 'dark wood');
  room.box([12, 0.95, 10.65], [2.5, 0.08, 0.36], 'clock cream', SHOW_ONLY);
  chair(room, [12, 0, 9.6], 0, 'blue canvas');
  room.box([8, 0, 12.4], [0.3, 2.6, 0.3], 'gold');
  room.box([8.7, 0, 12.4], [1.7, 0.3, 0.5], 'gold');
  room.box([8.8, 1.1, 12.4], [0.2, 2.5, 0.24], 'gold', { ...SHOW_ONLY, turn: [0, 0, 50] });
  for (let i = 1; i < 6; i++) room.box([8 + i * 0.24, 0.3, 12.4], [0.03, 2.3 - i * 0.28, 0.03], 'clock cream', SHOW_ONLY);
  for (const [x, z, radius, high, paint] of [[8.4, -4.6, 0.9, 0.9, 'red paint'], [8.2, -2.6, 0.6, 0.7, 'teal paint'], [9.6, -6.4, 0.5, 1.1, 'yellow paint']]) {
    room.post([x, 0, z], radius, high, paint);
    room.post([x, high, z], radius * 0.96, 0.04, 'canvas', SHOW_ONLY);
    for (const up of [0.02, high - 0.08]) room.post([x, up, z], radius * 1.05, 0.08, 'gold', SHOW_ONLY);
  }
  for (const [i, z] of [-9.4, -11].entries()) {
    room.taper([7.4, 1.2 + i * 0.3, z], [0.2, 1.3, 0.2], [1, 1], 'brass', SHOW_ONLY);
    room.post([7.4, 0, z], 0.08, 1.3 + i * 0.3, 'dark bronze', SHOW_ONLY);
  }
  room.ball([13.2, 1, 7], [0.9, 1.4, 1.2], 'drift wood', SHOW_ONLY);
  room.ball([13.2, 1.9, 7], [0.8, 1, 0.9], 'drift wood', SHOW_ONLY);
  room.box([13.2, 2.1, 7], [0.16, 1.5, 0.2], 'dark wood', SHOW_ONLY);
  room.add('cogPiles', { at: [7.6, 0.8, -7.2], cogs: 3 });
  clockFace(room, [9.4, 3.9, -INSIDE], 0, 0.8);
  chandelier(room, [9.8, 4.2, 6.4], HEADROOM, { brightness: 1.4, range: 15 });
  room.lamp([9, 4.2, -9], '#ffc070', 1, 13);
}
