/** Building blocks of the night train. The sandbox has them too. */
import { railing } from './towerParts.mjs';

const BOTH_SIDES = [-1, 1];
const SHOW_ONLY = { solid: false };
/** From the middle to the outside of a wall, and to its inside. */
export const HALF = 5;
export const INSIDE = 4.6;
export const CEILING = 5.6;
export const ROOF = 6.1;
/** From one car to the next, along the coupling. */
export const GAP = 1.6;
/** The open end of a car behind its last wall. */
export const BALCONY = 1.8;
const END_WALL = 0.5;
/** From the end of a car to its inside. */
export const ENTRY = BALCONY + END_WALL;
export const DOORWAY = { width: 2.4, height: 2.9 };
/** What each window begins and ends with, and how far they are apart. */
const WINDOW = { low: 1.5, high: 4, every: 3.6, post: 1.1 };

/** The way over the coupling, from z = 0 to where the next car begins. */
export function coupling(room, note) {
  room.box([0, -0.42, -GAP / 2], [1.7, 0.4, GAP + 0.4], 'grate', { note: `${note}: coupling` });
  room.box([0, -1.1, -GAP / 2], [0.7, 0.5, GAP + 0.6], 'iron', SHOW_ONLY);
  for (const side of BOTH_SIDES) {
    room.pipe([side * 1.7, -0.75, -GAP / 2], GAP + 0.3, 'z', 0.12, 'copper', SHOW_ONLY);
    room.post([side * 1.05, -1, -GAP / 2], 0.3, 0.4, 'brass', SHOW_ONLY);
  }
}

/** The floor, the wheels and the roof of a car, from its `front` (the smaller number) to its `back`. */
export function chassis(room, note, back, front, { floor = 'dark wood', roof = 'dark bronze', holes = [], eaves = [0.7, 0.7] } = {}) {
  const [z, length] = [(back + front) / 2, back - front];
  room.box([0, -0.5, z], [2 * HALF, 0.5, length], floor, { note: `${note}: floor, wheels, roof` });
  room.box([0, -1.3, z], [2 * HALF - 1.6, 0.8, length - 0.6], 'dark bronze', SHOW_ONLY);
  for (const side of BOTH_SIDES) {
    room.box([side * (HALF + 0.03), -0.42, z], [0.12, 0.2, length], 'gold', SHOW_ONLY);
    for (const end of [back - 3, back - 5.4, front + 5.4, front + 3]) {
      room.pipe([side * 2, -1.55, end], 0.3, 'x', 0.85, 'iron', SHOW_ONLY);
      room.pipe([side * 2.2, -1.55, end], 0.2, 'x', 0.3, 'brass', SHOW_ONLY);
    }
  }
  // The roof is over the inside, and ends this far before the floor does. Holes are [left, right, back, front].
  const [roofBack, roofFront] = [back - eaves[0], front + eaves[1]];
  const lid = (left, right, from, to) => {
    if (right - left < 0.01 || from - to < 0.01) return;
    room.box([(left + right) / 2, CEILING, (from + to) / 2], [right - left, ROOF - CEILING, from - to], roof);
  };
  let from = roofBack;
  for (const [left, right, holeBack, holeFront] of holes) {
    lid(-HALF, HALF, from, holeBack);
    lid(-HALF, left, holeBack, holeFront);
    lid(right, HALF, holeBack, holeFront);
    from = holeFront;
  }
  lid(-HALF, HALF, from, roofFront);
  for (const side of BOTH_SIDES) room.box([side * (HALF + 0.05), CEILING - 0.05, z], [0.2, 0.6, length - 1.2], 'gold', SHOW_ONLY);
}

/** Both walls along a car. `windows` is false where nothing can be seen through them. */
export function sides(room, back, front, { outside = 'midnight plates', inside = 'wine wallpaper', windows = true, trim = 'dark wood' } = {}) {
  const [z, length] = [(back + front) / 2, back - front];
  const { low, high, every, post } = WINDOW;
  for (const side of BOTH_SIDES) {
    // The outer and the inner half of the wall have different colours.
    const wall = (y, height, at, long) => {
      room.box([side * (HALF - 0.13), y, at], [0.26, height, long], outside);
      room.box([side * (INSIDE + 0.07), y, at], [0.14, height, long], inside);
    };
    if (!windows) {
      wall(0, CEILING, z, length);
      const count = Math.floor(length / every);
      // Small round windows that are lit from inside, only to look at.
      for (let i = 0; i < count; i++) room.pipe([side * (HALF + 0.02), 3, back - ((i + 0.5) * length) / count], 0.12, 'x', 0.5, 'porthole light', SHOW_ONLY);
    } else {
      wall(0, low, z, length);
      wall(high, CEILING - high, z, length);
      const count = Math.max(1, Math.round((length - post) / every));
      const step = (length - post) / count;
      for (let i = 0; i <= count; i++) wall(low, high - low, back - post / 2 - i * step, post);
      for (let i = 0; i < count; i++) {
        const middle = back - post / 2 - (i + 0.5) * step;
        room.box([side * (HALF - 0.2), low, middle], [0.08, high - low, step - post], 'train glass');
        room.box([side * INSIDE, high - 0.62, middle], [0.08, 0.06, step - post], 'gold', SHOW_ONLY);
      }
      room.box([side * (INSIDE - 0.08), low - 0.08, z], [0.3, 0.1, length], trim, SHOW_ONLY);
    }
    room.box([side * (HALF + 0.02), 1.1, z], [0.08, 0.14, length], 'gold', SHOW_ONLY);
    room.box([side * (INSIDE - 0.02), 0, z], [0.1, 0.34, length], trim, SHOW_ONLY);
  }
}

/** The wall at an end of a car, with its doorway. `lock` is what opens a door in it. */
export function endWall(room, note, z, { material = 'midnight plates', lock, door = 'gold' } = {}) {
  const { width, height } = DOORWAY;
  room.wallWithDoorway(z, [-HALF, HALF], [0, ROOF], DOORWAY, material, { note, thickness: END_WALL });
  for (const face of BOTH_SIDES) {
    const out = z + face * (END_WALL / 2 + 0.03);
    for (const side of BOTH_SIDES) {
      room.box([side * (width / 2 + 0.14), 0, out], [0.28, height, 0.1], 'gold', SHOW_ONLY);
      room.box([side * 3.4, 1.7, out], [1.1, 1.9, 0.08], 'amber window', SHOW_ONLY);
    }
    room.box([0, height, out], [width + 0.9, 0.3, 0.14], 'gold', SHOW_ONLY);
  }
  if (lock) room.add('doors', { note, at: [0, 0, z], size: [width, height, 0.3], material: door, ...lock });
}

/** The open end of a car. `out` is the z of its edge, and `wall` the one of the wall behind it. `open` is as wide as the way. */
export function balcony(room, out, wall, open = 1.9) {
  const away = Math.sign(out - wall);
  const edge = out - away * 0.12;
  for (const side of BOTH_SIDES) {
    const [near, far] = [wall + away * 0.35, edge].sort((a, b) => a - b);
    railing(room, 0, [side * (HALF - 0.12), near], [side * (HALF - 0.12), far]);
    const [left, right] = [side * (open / 2 + 0.1), side * (HALF - 0.12)].sort((a, b) => a - b);
    railing(room, 0, [left, edge], [right, edge]);
    room.post([side * (HALF - 0.3), 0, edge - away * 0.1], 0.09, CEILING, 'gold');
  }
  room.ball([0, CEILING - 0.3, (out + wall) / 2], [0.4, 0.5, 0.4], 'lantern', SHOW_ONLY);
}

/**
 * A whole car without anything in it, from the coupling behind it to its front end. Its inside is from `back` - ENTRY to
 * `front` + ENTRY. `lock` is for the door at its front.
 */
export function car(room, note, back, front, { lock, ...look } = {}) {
  chassis(room, note, back, front, look);
  sides(room, back - BALCONY, front + BALCONY, look);
  endWall(room, `${note}: back wall`, back - BALCONY - END_WALL / 2, { material: look.outside });
  endWall(room, `${note}: front wall`, front + BALCONY + END_WALL / 2, { material: look.outside, lock });
  balcony(room, back, back - BALCONY);
  balcony(room, front, front + BALCONY);
}

/** A carpet along the middle of a car. */
export function carpet(room, back, front, x = 0, width = 2) {
  room.box([x, 0, (back + front) / 2], [width, 0.03, back - front], 'carpet', SHOW_ONLY);
  for (const side of BOTH_SIDES) room.box([x + side * (width / 2 - 0.1), 0, (back + front) / 2], [0.08, 0.045, back - front], 'gold', SHOW_ONLY);
}

/** Lamps along both walls. They only glow. */
export function wallLamps(room, places, y = 4.6) {
  for (const z of places) for (const side of BOTH_SIDES) {
    room.box([side * (INSIDE - 0.1), y - 0.3, z], [0.2, 0.5, 0.2], 'gold', SHOW_ONLY);
    room.ball([side * (INSIDE - 0.28), y + 0.25, z], [0.3, 0.4, 0.3], 'lantern', SHOW_ONLY);
  }
}

/** An old suitcase that really is one. It looks like the snapping ones while they sleep. `at` is the middle of its underside. */
export function luggage(room, [x, y, z], turn = 0, leather = 'leather') {
  const angle = (turn * Math.PI) / 180;
  const put = (across, up, forward, size, material) => {
    const at = [x + Math.cos(angle) * across + Math.sin(angle) * forward, y + up, z - Math.sin(angle) * across + Math.cos(angle) * forward];
    room.box(at, size, material, { ...SHOW_ONLY, turn: [0, turn, 0] });
  };
  put(0, 0, 0, [0.95, 0.45, 0.62], leather);
  for (const side of BOTH_SIDES) {
    put(side * 0.26, 0.01, 0, [0.1, 0.45, 0.66], 'dark wood');
    for (const end of BOTH_SIDES) for (const up of [-0.01, 0.35]) put(side * 0.42, up, end * 0.26, [0.13, 0.12, 0.13], 'brass');
    put(side * 0.26, 0.14, 0.34, [0.08, 0.09, 0.04], 'brass');
  }
  put(0, 0.17, 0.38, [0.24, 0.05, 0.05], 'dark wood');
}

/** A big trunk that you can stand on. */
export function trunk(room, [x, y, z], [width, height, depth], material = 'leather', more = {}) {
  room.box([x, y, z], [width, height, depth], material, more);
  for (const side of BOTH_SIDES) {
    room.box([x + side * width * 0.3, y, z], [0.16, height + 0.03, depth + 0.06], 'dark wood', SHOW_ONLY);
    for (const end of BOTH_SIDES) room.box([x + side * (width / 2 - 0.09), y, z + end * (depth / 2 - 0.09)], [0.24, height + 0.02, 0.24], 'brass', SHOW_ONLY);
  }
  room.box([x, y + height * 0.62, z], [width + 0.04, 0.07, depth + 0.04], 'brass', SHOW_ONLY);
}

/** A lamp under the ceiling that really gives light. */
export function ceilingLamp(room, [x, z], brightness = 1.2, range = 17, color = '#ffc878') {
  room.post([x, CEILING - 0.9, z], 0.05, 0.9, 'dark bronze', SHOW_ONLY);
  room.taper([x, CEILING - 1.05, z], [0.9, 0.3, 0.9], [0.3, 0.3], 'gold', SHOW_ONLY);
  room.ball([x, CEILING - 1.15, z], [0.46, 0.4, 0.46], 'lantern', SHOW_ONLY);
  room.lamp([x, CEILING - 1.5, z], color, brightness, range);
}
