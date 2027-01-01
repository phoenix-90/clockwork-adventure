/**
 * Five more storeys of the clocktower that are not in every round. Their floors are on y = 0. You arrive at the left
 * side of the back, and leave with the stairs on the right wall.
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
/** Where the gallery of most high storeys begins. */
const GALLERY_EDGE = 8.25;
/** Doors open upwards, and must not stick out of the floor of the next storey. */
const LOW_DOOR = 2.7;

/** What each of them begins with. */
function storeyFloor(room, name, material) {
  floor(room, 0, WHOLE, [ARRIVAL], material, { note: `${name}: floor` });
  holeRailing(room, 0, ARRIVAL, ['right', 'front']);
  room.add('checkpoints', { at: [-12.2, 0, -10.6], radius: 2 });
}

/** The gallery on the right with the stairs to the next storey, and a wall below it. */
function gallery(room, name, doors) {
  floor(room, GALLERY, [GALLERY_EDGE, INSIDE, -INSIDE, INSIDE], [], 'grate', { note: `${name}: gallery` });
  room.box([GALLERY_EDGE - 0.05, GALLERY - 0.6, 0], [0.3, 0.7, 2 * INSIDE], 'gold', SHOW_ONLY);
  innerWall(room, 'z', 8.5, [-INSIDE, INSIDE], [0, GALLERY - 0.5], doors, 'brick', { note: `${name}: room below the gallery` });
  stairs(room, [STAIRS_X, GALLERY, STAIRS_Z], 'z-', { rail: -1, note: `${name}: stairs from the gallery to the next storey` });
}

/** A flat spring on a wall, wound up like in a clock. `turn` 0 looks to z. */
function mainspring(room, at, radius, turn = 0) {
  for (let share = 1; share > 0.15; share -= 0.14) room.add('rings', { at, radius: radius * share, thickness: 0.07, material: share > 0.9 ? 'gold' : 'copper', turn: [0, turn, 0] });
  room.ball(at, [0.5, 0.5, 0.5], 'brass', SHOW_ONLY);
}

/** Springs push you up from one platform to the next. Whoever falls just starts again. */
export function buildSpringHall(room) {
  const name = 'spring hall';
  storeyFloor(room, name, 'grate');
  woodenCeiling(room, 0, ARRIVAL);

  // Each spring as its middle, and the lowest and the highest place of its top.
  const springs = [
    { x: -7.6, z: -9.8, low: 0.9, high: 2.7 },
    { x: 2.6, z: -9.8, low: 2.5, high: 4.6, delay: 1.1 },
    { x: 3.4, z: 3.6, low: 4, high: 6.1, delay: 0.4 },
  ];
  const thick = 0.4;
  for (const [i, { x, z, low, high, delay }] of springs.entries()) {
    room.add('lifts', { ...(i === 0 ? { note: `${name}: springs that lift you` } : {}), at: [x, low - thick, z], to: [x, high - thick, z], size: [3.2, thick, 3.2], time: 0.9, pause: 1.5, ...(delay ? { delay } : {}), material: i % 2 ? 'copper' : 'gold', spring: low - thick - 0.1 });
    room.post([x, 0, z], 1.5, 0.1, 'dark bronze', SHOW_ONLY);
  }
  // You wait for the next one on thick coils that do not move.
  for (const [i, [x, top, z]] of [[-2.6, 2.6, -9.8], [2.8, 4.5, -3.4]].entries()) {
    coil(room, [x, 0, z], 1.3, top - 0.3, i === 0 ? { note: `${name}: coils between the springs` } : {});
    room.post([x, top - 0.3, z], 1.7, 0.3, 'brass');
    room.add('checkpoints', { at: [x, top, z], radius: 1.4 });
  }

  gallery(room, name, [-7]);
  railing(room, GALLERY, [8.4, -13.9], [8.4, 1.4]);
  railing(room, GALLERY, [8.4, 6], [8.4, 13.9]);
  room.add('checkpoints', { at: [10, GALLERY, 4], radius: 2.2 });

  // Springs that are not needed now, in the store and along the walls.
  for (const [x, z, radius, high] of [[12.6, 10.8, 0.9, 2.6], [10.6, 12.6, 0.6, 1.8], [12.9, 7.6, 0.6, 3.2], [12.8, -12.4, 0.8, 1.6]]) coil(room, [x, 0, z], radius, high);
  crates(room, 0, [[10, 2.4, 1.5], [10, 2.4, 1, 1.5, 'copper'], [-12.6, 11.4, 1.8], [5.6, 12.4, 1.5]]);
  room.add('cogPiles', { note: `${name}: in the store`, at: [13, 0.8, 13], cogs: 5 });
  for (const [x, y, radius] of [[-8, 6.4, 2.6], [1, 7.4, 3.2]]) mainspring(room, [x, y, -13.8], radius);
  for (const [z, y, radius] of [[-7, 7.6, 2.4], [1.6, 6, 3.4], [9, 7.4, 2.8]]) mainspring(room, [-13.8, y, z], radius, 90);
  for (const [x, y, radius, spin] of [[-7, 4, 3, 12], [1, 6.4, 3.8, -9.4]]) spokedCog(room, [x, y, 13.6], radius, spin, 'brass');
  for (const [x, z] of [[-9.4, 6.6], [-4.4, 10]]) {
    coil(room, [x, 0, z], 1.1, 4);
    room.ball([x, 4.6, z], [1.6, 1.6, 1.6], 'copper');
  }
  for (const z of [-13.4, 13.4]) wallPipe(room, [7.6, 0, z], TALL_CEILING, 0.24);
  gauge(room, [-INSIDE, 2.2, -11], 0.6, 'x+', 50);
  room.lamp([-5, 7.6, -3], '#ffd08a', 2, 24);
  room.lamp([2, 8.4, 6], '#ffb866', 1.7, 22);
  room.lamp([11, GALLERY + 3.8, -4], '#ffd08a', 1.1, 15);
  room.lamp([11, 4.2, 4], '#ffc070', 1.1, 14);
  room.add('enemies', { note: `${name}: on the gallery`, kind: 'tallClock', at: [10, GALLERY + 1, 12.8], turn: 180 });
  room.add('enemies', { note: `${name}: on the floor`, kind: 'mouse', at: [-5, 1, -3], turn: -60 });
  room.add('enemies', { kind: 'mouse', at: [-8, 1, 2.6], turn: 180 });
}

/** A bell that hangs from the ceiling. `y` is its lower edge. */
function hangingBell(room, [x, y, z], size, material) {
  room.post([x, y, z], size, size * 0.2, 'gold', SHOW_ONLY);
  room.taper([x, y + size * 0.2, z], [size * 1.9, size * 1.2, size * 1.9], [size * 1.2, size * 1.2], material, SHOW_ONLY);
  room.ball([x, y + size * 1.4, z], [size * 1.2, size * 0.8, size * 1.2], material, SHOW_ONLY);
  room.ball([x, y, z], [size * 0.44, size * 0.44, size * 0.44], 'dark bronze', SHOW_ONLY);
  room.post([x, y + size * 1.7, z], 0.06, TALL_CEILING - y - size * 1.7, 'dark bronze', SHOW_ONLY);
}

/** Up the chimes of the clock. Three of its bells have to ring before the door to the stairs opens. */
export function buildChimeTower(room) {
  const name = 'chime tower';
  const bells = ['low chime', 'middle chime', 'high chime'];
  storeyFloor(room, name, 'planks');
  woodenCeiling(room, 0, ARRIVAL);

  // The chimes that you climb, each a bit longer than the last one.
  const chimes = [[-7.4, 1.3, -11], [-3, 2.5, -11.4], [1.4, 3.7, -11.8], [4.6, 4.9, -7.6], [3.6, 5.5, -2.4], [3.8, 6, 3.2]];
  chimes.forEach(([x, top, z], i) => {
    room.post([x, 0, z], 1.3, top - 0.25, i % 2 ? 'copper' : 'brass', i === 0 ? { note: `${name}: chimes to climb` } : {});
    room.post([x, top - 0.25, z], 1.5, 0.25, 'gold');
    for (let up = 0.5; up < top - 0.6; up += 1.2) room.post([x, up, z], 1.36, 0.12, 'gold', SHOW_ONLY);
  });
  room.add('checkpoints', { at: [1.4, 3.7, -11.8], radius: 1.2 });

  // Each button is the hammer of a bell.
  const ring = (i, at, turn) => room.add('switches', { note: `${name}: ${['on the left wall', 'above the third chime', 'on the gallery'][i]}`, name: bells[i], kind: 'button', at, turn });
  ring(0, [-INSIDE, 1.6, 4], 90);
  ring(1, [1.4, 5.3, -INSIDE], 0);
  ring(2, [INSIDE, GALLERY + 1.6, 8.6], -90);
  hangingBell(room, [-12, 4, 4], 1.5, 'copper');
  hangingBell(room, [1.4, 7.6, -12.2], 1.1, 'brass');
  hangingBell(room, [12.6, GALLERY + 2.8, 8.6], 0.8, 'gold');

  // Glass along the gallery leaves only the way in at its front.
  gallery(room, name, [6]);
  const gate = 3.4;
  const glass = [-INSIDE, gate - 0.25];
  room.box([8.4, GALLERY, (glass[0] + glass[1]) / 2], [0.14, TALL_CEILING - GALLERY, glass[1] - glass[0]], 'dome glass', { note: `${name}: glass along the gallery` });
  for (const z of [-13.8, -9.4, -5, -0.8, 3]) room.box([8.4, GALLERY, z], [0.3, TALL_CEILING - GALLERY, 0.3], 'gold', SHOW_ONLY);
  innerWall(room, 'x', gate, [GALLERY_EDGE, INSIDE], [GALLERY, TALL_CEILING], [{ at: 10.4, height: LOW_DOOR }], 'dark wood', { note: `${name}: wall with the door to the stairs` });
  room.add('doors', { note: `${name}: opens when all three bells have rung`, at: [10.4, GALLERY, gate], size: [2.6, LOW_DOOR, 0.3], material: 'brass', switches: bells });
  railing(room, GALLERY, [8.4, 9], [8.4, 13.9]);
  room.add('checkpoints', { at: [10.4, GALLERY, 7], radius: 2 });

  // The bells of the quarter hours, and a drum with pins that plays them.
  hangingBell(room, [-4, 6.6, 1], 2.4, 'brass');
  hangingBell(room, [-8.6, 7.6, -5], 1.5, 'copper');
  hangingBell(room, [-1, 8, 8.6], 1.3, 'gold');
  room.pipe([-4, 1.7, 9.6], 8, 'x', 1.2, 'copper', { note: `${name}: drum with pins` });
  for (let i = 0; i < 30; i++) {
    const angle = i * 2.4;
    room.ball([-7.6 + i * 0.25, 1.7 + Math.sin(angle) * 1.22, 9.6 + Math.cos(angle) * 1.22], [0.16, 0.16, 0.16], 'gold', SHOW_ONLY);
  }
  for (const side of BOTH_SIDES) {
    room.box([-4 + side * 4.3, 0, 9.6], [0.5, 2.6, 1.8], 'dark wood');
    spokedCog(room, [-4 + side * 4.8, 1.7, 9.6], 1.5, 20, 'brass', [0, 90, 0]);
  }
  for (let i = 0; i < 7; i++) room.post([-9 + i * 1.6, 8 - Math.abs(3 - i) * 0.5, 13.5], 0.22, 3.5 + Math.abs(3 - i) * 0.5, i % 2 ? 'copper' : 'gold', SHOW_ONLY);
  lining(room, 'left', 0, [-1.6, INSIDE], 'wine wallpaper');
  clockFace(room, [-9, 7, -INSIDE], 0, 1.8);
  bookshelf(room, [11.6, 0, 13.68], 4.4, 3.4, 'z-', { note: `${name}: notes in the store` });
  table(room, [11.8, 0, -4], [2, 4]);
  for (const z of [-5.2, -4, -2.8]) room.taper([11.8, 0.95, z], [0.5, 0.5, 0.5], [0.24, 0.24], 'gold', SHOW_ONLY);
  crates(room, 0, [[10, -12.6, 1.5], [-12.8, 12.6, 1.6]]);
  room.add('cogPiles', { note: `${name}: in the store`, at: [13, 0.8, -12.8], cogs: 5 });
  room.lamp([-6, 6, -3], '#ffd08a', 1.9, 24);
  room.lamp([2, 8.6, 6], '#ffc878', 1.7, 22);
  room.lamp([11.4, GALLERY + 3.8, 9], '#ffd08a', 1.1, 14);
  room.lamp([11, GALLERY + 3.8, -3], '#ffc070', 1, 13);
  room.lamp([11, 4.2, 4], '#ffc070', 1, 14);
  room.add('enemies', { note: `${name}: on the gallery`, kind: 'samurai', at: [10.4, GALLERY + 1, 11.6], turn: 180 });
  room.add('enemies', { note: `${name}: on the floor`, kind: 'mouse', at: [-3.4, 1, 3.4], turn: -90 });
  room.add('enemies', { kind: 'mouse', at: [-9, 1, 7.6], turn: 180 });
}

/** A button in the engine room opens the elevator. On the way up steam blows over one half of it, and then the other. */
export function buildElevatorShaft(room) {
  const name = 'elevator shaft';
  const CALL = 'elevator button';
  storeyFloor(room, name, 'grate');
  woodenCeiling(room, 0, ARRIVAL);

  // The shaft in the middle: you get on from the left, and off on the right.
  const half = 3.2;
  const door = { at: 0, width: 3, height: 3.4 };
  innerWall(room, 'z', -half, [-half - 0.25, half + 0.25], [0, TALL_CEILING], [door], 'dark bronze', { note: `${name}: walls of the shaft` });
  room.box([half, 0, 0], [0.5, GALLERY - 0.5, 2 * half + 0.5], 'dark bronze');
  innerWall(room, 'z', half, [-half - 0.25, half + 0.25], [GALLERY - 0.5, TALL_CEILING], [{ ...door, height: 3.9 }], 'dark bronze');
  for (const side of BOTH_SIDES) {
    room.box([0, 0, side * half], [2 * half - 0.5, TALL_CEILING, 0.2], 'dome glass');
    for (const up of [0, 2.9, 5.8, 8.7, 11.2]) room.box([0, up, side * half], [2 * half - 0.5, 0.3, 0.36], 'gold', SHOW_ONLY);
    for (const x of [-1.4, 1.4]) room.box([x, 0, side * half], [0.2, TALL_CEILING, 0.3], 'dark bronze', SHOW_ONLY);
  }
  room.add('doors', { note: `${name}: the button in the engine room opens it`, at: [-half, 0, 0], size: [0.24, 3.4, 3], material: 'brass', switches: [CALL] });
  const thick = 0.4;
  const [low, high] = [0.1, GALLERY];
  const chain = TALL_CEILING - high;
  room.add('lifts', { note: `${name}: elevator`, at: [0, low - thick, 0], to: [0, high - thick, 0], size: [5.3, thick, 4.6], time: 7, pause: 2, material: 'gold', chain });
  room.post([0, low + chain - 0.1, 0], 0.05, high - low + 0.1, 'dark bronze', SHOW_ONLY);
  // Steam from the back, and higher up from the front.
  for (const [i, [side, y]] of [[-1, 2.1], [1, 5.2]].entries()) {
    room.add('jets', { ...(i === 0 ? { note: `${name}: steam over one half of the elevator` } : {}), kind: 'steam', at: [0, y, (side * half) / 2], size: [5.4, 0.6, half], push: [0, 0, -side * 4], damage: 5 });
    room.pipe([0, y + 0.3, side * (half + 0.3)], 5.4, 'x', 0.26, 'copper', SHOW_ONLY);
    for (const x of [-1.8, 0, 1.8]) room.pipe([x, y + 0.3, side * (half - 0.1)], 0.5, 'z', 0.16, 'brass', SHOW_ONLY);
    // Paint on the wall shows from below where it blows.
    for (const x of BOTH_SIDES) room.box([x * 2.92, y - 1.1, (side * half) / 2], [0.06, 0.5, half - 0.3], 'hazard', SHOW_ONLY);
  }

  // The engine room with the button, below the floor where you get off.
  const wall = 7;
  innerWall(room, 'z', wall, [-INSIDE, INSIDE], [0, GALLERY - 0.5], [-9, 9], 'brick', { note: `${name}: engine room` });
  room.add('switches', { note: `${name}: opens the elevator`, name: CALL, kind: 'button', at: [INSIDE, 1.6, 9], turn: -90 });
  room.pipe([11.4, 1.9, 0], 7, 'z', 1.5, 'copper', { note: `${name}: engine` });
  room.box([11.4, 0, 0], [2, 0.8, 6], 'dark bronze');
  for (const z of [-2.8, 0, 2.8]) room.pipe([11.4, 1.9, z], 0.36, 'z', 1.58, 'brass', SHOW_ONLY);
  spokedCog(room, [9.6, 2, 2], 1.4, 40, 'brass', [0, 90, 0]);
  spokedCog(room, [9.5, 1.8, -1.2], 1.9, -29, 'gold', [0, 90, 0]);
  gauge(room, [INSIDE, 3.4, 6.6], 0.5, 'x-', -40);
  gauge(room, [INSIDE, 3.4, 11.4], 0.5, 'x-', 40);
  crates(room, 0, [[12.8, -12.8, 1.6], [12.8, 12.8, 1.5], [5.8, 12.6, 1.5, 0, 'copper']]);
  room.add('cogPiles', { note: `${name}: in the engine room`, at: [12.8, 0.8, -10.6], cogs: 5 });

  // The upper floor.
  floor(room, GALLERY, [half - 0.25, INSIDE, -INSIDE, INSIDE], [], 'planks', { note: `${name}: upper floor` });
  for (const side of BOTH_SIDES) {
    railing(room, GALLERY, [half, side * 13.9], [half, side * (half + 0.3)]);
    column(room, [half + 0.5, 0, side * 9], GALLERY - 0.5);
  }
  stairs(room, [STAIRS_X, GALLERY, STAIRS_Z], 'z-', { rail: -1, note: `${name}: stairs to the next storey` });
  room.add('checkpoints', { at: [5.2, GALLERY, 0], radius: 1.8 });
  for (const [x, z] of [[6, 12], [12.6, 12]]) {
    room.box([x, GALLERY, z], [3, 0.55, 1.2], 'dark wood');
    room.box([x, GALLERY + 0.55, z], [2.9, 0.12, 1.1], 'red canvas', SHOW_ONLY);
  }
  rug(room, [8, GALLERY, 6.6], [5, 5]);

  // Wheels for the ropes, and the works of the clock on the walls.
  for (const side of BOTH_SIDES) spokedCog(room, [0, 10.4, side * 3.6], 1.3, side * 30, 'brass');
  for (const [x, y, radius, spin, material] of [[-8, 6.8, 3.4, 10, 'copper'], [-2, 8.6, 2.4, -14, 'brass']]) spokedCog(room, [x, y, -13.6], radius, spin, material);
  for (const [x, y, radius, spin, material] of [[-9, 5.4, 3.6, -10, 'brass'], [-2.4, 7.6, 2.8, 13, 'gold']]) spokedCog(room, [x, y, 13.6], radius, spin, material);
  spokedCog(room, [-13.6, 6.6, 6], 3.8, 9, 'copper', [0, 90, 0]);
  coil(room, [-10.4, 0, 9.6], 1.4, 5);
  for (const z of [-13.4, 13.4]) wallPipe(room, [-13.4, 0, z], TALL_CEILING, 0.24);
  clockFace(room, [8, GALLERY + 3.4, -INSIDE], 0, 1.4);
  room.lamp([-7, 6, -6], '#ffd08a', 1.8, 22);
  room.lamp([-6, 6, 7], '#ffb866', 1.6, 20);
  room.lamp([0, 9.6, 0], '#ffd08a', 1.2, 14);
  room.lamp([10, 4.4, 7], '#ffc070', 1.1, 14);
  room.lamp([9, 4.4, -8], '#ffc070', 1, 13);
  room.lamp([9, GALLERY + 4, 4], '#ffd08a', 1.3, 18);
  room.add('enemies', { note: `${name}: in the engine room`, kind: 'tallClock', at: [9.4, 1, 12.6], turn: 180 });
  room.add('enemies', { note: `${name}: where you get off`, kind: 'samurai', at: [8, GALLERY + 1, 8], turn: -140 });
  room.add('enemies', { kind: 'mouse', at: [-6, 1, 4], turn: 180 });
}

/** A mirror in a golden frame on a wall. `faces` is 'x+', 'x-', 'z+' or 'z-', and `at` the middle of its lower edge. */
function mirror(room, [x, y, z], [wide, high], faces, more = {}) {
  const [alongX, sign] = [faces[0] === 'z', faces[1] === '+' ? 1 : -1];
  const put = (up, size, out, material, extra) => room.box(alongX ? [x, y + up, z + sign * out] : [x + sign * out, y + up, z], alongX ? size : [size[2], size[1], size[0]], material, { ...SHOW_ONLY, ...extra });
  put(-0.14, [wide + 0.28, high + 0.28, 0.1], 0.05, 'gold', more);
  put(0, [wide, high, 0.06], 0.1, 'mirror');
}

/**
 * Past walls of mirrors into a room that is its own mirror image, with beams of light that turn in its middle. What you
 * do on one side you have to do on the other side too.
 */
export function buildMirrorRooms(room) {
  const name = 'mirror rooms';
  const buttons = ['mirror button', 'mirrored button'];
  storeyFloor(room, name, 'planks');
  const [left, right] = [-6, 8];
  innerWall(room, 'z', left, [-INSIDE, INSIDE], [0, HEADROOM], [0], 'dark wood', { note: `${name}: walls between the rooms` });
  innerWall(room, 'z', right, [-INSIDE, INSIDE], [0, HEADROOM], [{ at: 0, height: LOW_DOOR }], 'dark wood');

  // Walls of mirrors to walk around.
  for (const [i, [x, z, wide]] of [[-7.9, -6.4, 3.3], [-11.4, 2.2, 5], [-8.4, 5.6, 4.4], [-11.4, 9, 5]].entries()) {
    room.box([x, 0, z], [wide, 3.6, 0.3], 'gold', i === 0 ? { note: `${name}: walls of mirrors` } : {});
    for (const side of BOTH_SIDES) room.box([x, 0.2, z + side * 0.14], [wide - 0.3, 3.2, 0.08], 'mirror', SHOW_ONLY);
  }
  for (const z of [3.4, 8, 12]) mirror(room, [left - 0.25, 0.7, z], [2.2, 3.4], 'x-');
  for (const z of [0.4, 5.6, 11.6]) mirror(room, [-INSIDE, 0.7, z], [2.2, 3.4], 'x+');
  lining(room, 'front', 0, [-INSIDE, left - 0.3], 'teal wallpaper');
  room.add('cogPiles', { note: `${name}: behind the last mirror`, at: [-13, 0.8, 12.6], cogs: 4 });
  room.lamp([-9, 4.4, -9], '#dfe8ff', 1.1, 14);
  room.lamp([-10, 4.4, 5], '#dfe8ff', 1.4, 17);

  // Both halves are the same.
  const [middle, reach] = [(left + right) / 2, 6.2];
  room.box([middle, 0, 0], [2 * reach, 0.03, 0.12], 'gold', SHOW_ONLY);
  room.add('sweepers', { note: `${name}: beams of light to jump over`, at: [middle, 0.55, 0], length: reach, beams: 2, spin: 62, damage: 15 });
  for (const side of BOTH_SIDES) {
    const faces = side < 0 ? 'z+' : 'z-';
    lining(room, side < 0 ? 'back' : 'front', 0, [left + 0.3, right - 0.3], 'wine wallpaper');
    for (const x of [-3.6, 5.6]) {
      mirror(room, [x, 1.3, side * (INSIDE - 0.1)], [2.4, 3.2], faces);
      room.post([x, 0, side * 11.4], 0.5, 1, 'dark bronze');
      room.ball([x, 1.4, side * 11.4], [0.9, 0.9, 0.9], 'gold');
    }
    for (const z of [5, 9]) {
      mirror(room, [left + 0.25, 0.9, side * z], [2.2, 3.4], 'x+');
      mirror(room, [right - 0.25, 0.9, side * z], [2.2, 3.4], 'x-');
    }
    rug(room, [middle, 0, side * 10.4], [4, 4.4], 'teal wallpaper');
    room.add('switches', { note: `${name}: one of two for the door`, name: buttons[side < 0 ? 0 : 1], kind: 'button', at: [middle, 1.6, side * INSIDE], turn: side < 0 ? 0 : 180 });
    room.add('checkpoints', { at: [middle, 0, side * 10.4], radius: 2 });
    chandelier(room, [middle, 4.3, side * 8], HEADROOM, { brightness: 1.3, range: 16, color: '#f0e6ff' });
  }
  room.add('doors', { note: `${name}: opens when both buttons are on`, at: [right, 0, 0], size: [0.3, LOW_DOOR, 2.6], material: 'gold', switches: buttons });

  // The dressing room with the stairs.
  lining(room, 'right', 0, [2.4, INSIDE], 'teal wallpaper');
  lining(room, 'front', 0, [right + 0.3, INSIDE], 'teal wallpaper');
  windows(room, 'right', 0, [7]);
  stairs(room, [STAIRS_X, 0, STAIRS_Z], 'z-', { rail: -1, note: `${name}: stairs to the next storey` });
  mirror(room, [11.2, 1.2, INSIDE - 0.1], [3.4, 3], 'z-');
  table(room, [11.2, 0, 13], [3.4, 1.2], 'dark wood');
  chair(room, [11.2, 0, 11.6], 0, 'blue canvas');
  crates(room, 0, [[10, -12.8, 1.6], [12.6, -13, 1.3, 0, 'copper']]);
  room.lamp([10.8, 4.2, 6], '#ffd08a', 1.3, 15);
  room.lamp([9.8, 4.2, -9], '#ffc070', 1, 13);
  room.add('enemies', { note: `${name}: between the mirrors`, kind: 'samurai', at: [-9, 1, -2], turn: 180 });
  room.add('enemies', { note: `${name}: beside the stairs`, kind: 'mouse', at: [10.4, 1, 8.6], turn: 180 });
  room.add('enemies', { kind: 'mouse', at: [9.6, 1, -9], turn: 0 });
}

/** Where the clockmaker sleeps and takes a bath. Nothing waits here but a key on the bed. */
export function buildBedroom(room) {
  const name = 'bedroom of the clockmaker';
  const KEY = 'bedside key';
  storeyFloor(room, name, 'planks');
  const [left, right] = [-6, 7.6];
  innerWall(room, 'z', left, [-INSIDE, INSIDE], [0, HEADROOM], [6], 'dark wood', { note: `${name}: walls between the rooms` });
  innerWall(room, 'z', right, [-INSIDE, INSIDE], [0, HEADROOM], [{ at: 8, height: LOW_DOOR }], 'dark wood');

  // The dressing room.
  lining(room, 'left', 0, [-2, INSIDE], 'teal wallpaper');
  lining(room, 'front', 0, [-INSIDE, left - 0.3], 'teal wallpaper');
  windows(room, 'left', 0, [2, 8]);
  for (const [i, z] of [-4.4, -1.4, 1.6].entries()) {
    room.box([-7, 0, z], [1.4, 3.6, 2.6], 'dark wood', i === 0 ? { note: `${name}: wardrobes` } : {});
    room.box([-7, 3.6, z], [1.6, 0.2, 2.8], 'gold', SHOW_ONLY);
    for (const side of BOTH_SIDES) room.ball([-7.74, 1.8, z + side * 0.2], [0.14, 0.14, 0.14], 'gold', SHOW_ONLY);
  }
  mirror(room, [-10, 0.8, INSIDE - 0.05], [2, 3.2], 'z-');
  rug(room, [-10, 0, 6], [5, 5]);
  chair(room, [-12, 0, 10.6], 120);
  for (const [x, high] of [[-12.8, 2.2], [-8, 2.2]]) {
    room.post([x, 0, 12.8], 0.08, high, 'dark bronze');
    room.taper([x, high - 1.3, 12.8], [1, 1.1, 0.6], [0.5, 0.4], x < -10 ? 'wine wallpaper' : 'leather', SHOW_ONLY);
    room.post([x, high, 12.8], 0.3, 0.34, 'dark wood', SHOW_ONLY);
  }
  room.lamp([-10, 4.2, 5], '#ffd08a', 1.3, 16);
  room.lamp([-10, 4.2, -9], '#ffc070', 1, 13);

  // The bedroom: a round bed in a cog, below a clock.
  const bed = [0.8, -7.6];
  lining(room, 'back', 0, [left + 0.3, right - 0.3], 'wine wallpaper');
  lining(room, 'front', 0, [left + 0.3, right - 0.3], 'wine wallpaper');
  rug(room, [bed[0], 0, 3.4], [6, 7]);
  room.cog([bed[0], 0.25, bed[1]], 4, 20, 0, 'brass', [90, 0, 0]);
  room.post([bed[0], 0, bed[1]], 3.2, 0.7, 'dark wood', { note: `${name}: bed` });
  room.post([bed[0], 0.7, bed[1]], 3, 0.3, 'plaster');
  room.post([bed[0], 1, bed[1] + 0.5], 2.5, 0.08, 'blue canvas', SHOW_ONLY);
  for (const side of BOTH_SIDES) room.ball([bed[0] + side * 1, 1.2, bed[1] - 2], [1.5, 0.5, 0.9], 'canvas', SHOW_ONLY);
  room.add('keys', { note: `${name}: on the bed, opens the bathroom`, name: KEY, at: [bed[0], 1.8, bed[1]], color: '#ffc24a' });
  clockFace(room, [bed[0], 3.6, -INSIDE + 0.05], 0, 1.5);
  for (const side of BOTH_SIDES) {
    table(room, [bed[0] + side * 5.2, 0, -12.6], [1.6, 1.4], 'dark wood');
    room.ball([bed[0] + side * 5.2, 1.3, -12.6], [0.5, 0.6, 0.5], 'lantern', SHOW_ONLY);
    for (const z of [-11, -4.2]) column(room, [bed[0] + side * 4.6, 0, z], HEADROOM);
  }
  windows(room, 'front', 0, [-2.6, 4.2]);
  // A desk with a clock that is not finished.
  table(room, [0.8, 0, 12.4], [5, 1.8], 'dark wood');
  chair(room, [0.8, 0, 10.8], 0, 'blue canvas');
  for (const [x, radius, material] of [[-0.6, 0.5, 'brass'], [0.5, 0.34, 'copper'], [2.2, 0.6, 'gold']]) room.cog([x, 1.03, 12.4], radius, 10, 0, material, [90, 0, 0]);
  // Every clock in here goes.
  for (const [z, y, radius] of [[-9, 3.4, 0.7], [-5.6, 2.6, 0.5], [-2.4, 3.6, 0.9], [1.4, 2.8, 0.6]]) clockFace(room, [left + 0.25, y, z], 90, radius);
  for (const [z, y, radius] of [[-8, 2.8, 0.6], [-4.4, 3.5, 0.9], [-0.6, 2.7, 0.5], [3, 3.6, 0.8]]) clockFace(room, [right - 0.25, y, z], -90, radius);
  bookshelf(room, [left + 0.6, 0, 11.6], 4, 3.6, 'x+');
  room.add('checkpoints', { at: [0.8, 0, 6], radius: 2.4 });
  chandelier(room, [0.8, 4.2, 3.4], HEADROOM, { brightness: 1.5, range: 18 });
  room.lamp([bed[0], 4, -8.4], '#ffb878', 1.2, 15);

  // The bathroom, with the stairs.
  room.add('doors', { note: `${name}: opens with the key on the bed`, at: [right, 0, 8], size: [0.3, LOW_DOOR, 2.6], material: 'brass', key: KEY });
  stairs(room, [STAIRS_X, 0, STAIRS_Z], 'z-', { rail: -1, note: `${name}: stairs to the next storey` });
  lining(room, 'right', 0, [2.4, INSIDE], 'teal wallpaper');
  lining(room, 'front', 0, [right + 0.3, INSIDE], 'teal wallpaper');
  room.post([11.6, 0, 12], 1.6, 0.9, 'copper', { note: `${name}: bath` });
  room.post([11.6, 0.9, 12], 1.66, 0.12, 'gold', SHOW_ONLY);
  room.post([11.6, 0.98, 12], 1.44, 0.06, 'hot water', SHOW_ONLY);
  room.add('smoke', { at: [11.6, 1.2, 12], push: [0, 1.4, 0], size: 0.4 });
  wallPipe(room, [13.5, 0, 13.4], HEADROOM, 0.18);
  room.post([13.2, 0, 7], 0.5, 2.2, 'rose copper', { note: `${name}: stove for the hot water` });
  room.box([12.68, 0.4, 7], [0.1, 0.5, 0.5], 'molten', SHOW_ONLY);
  gauge(room, [INSIDE, 3.2, 7], 0.5, 'x-', 20);
  mirror(room, [right + 0.25, 1.2, 12], [1.8, 2.4], 'x+');
  room.add('cogPiles', { note: `${name}: behind the stairs`, at: [9.4, 0.8, -12.4], cogs: 5 });
  crates(room, 0, [[12.8, -12.8, 1.5]]);
  room.lamp([10.8, 4.2, 8], '#ffd8a0', 1.3, 15);
  room.lamp([9.8, 4.2, -8], '#ffc070', 1, 13);
}
