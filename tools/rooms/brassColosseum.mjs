import { between, flat, plus, rod } from './placeParts.mjs';
import { RoomBuilder } from './RoomBuilder.mjs';

// Level 9: the Brass Colosseum. You fight the last boss here in the mech.

const BOTH_SIDES = [-1, 1];
/** The radius of the sand. */
const SAND = 120;
/** From the inside to the outside: where each row of the stands begins and ends, and how high it is. */
const ROWS = [[SAND, 133, 14], [133, 146, 22], [146, 159, 30]];
const WALL = { from: 159, to: 166, high: 46 };
/** The stands are a ring of so many pieces. The first one is above the tunnel, and the one across above the way out. */
const PIECES = 36;
const PIECE = 360 / PIECES;
/** The tunnel of the gladiators, and the hall behind the exit. Both are this wide and high. */
const HALL = { half: 7, high: 9, wall: 5.2 };
const TUNNEL_BACK = 160.5;
const GATE = 122;
const GATE_SIZE = [10, 7, 0.5];
const EXIT = -146;
/** The boss comes up here. */
const HATCH = 17;

const radians = (degrees) => (degrees * Math.PI) / 180;
/** A point at this angle around the middle. 0 is towards +Z, where you come from. */
const around = (degrees, out, up = 0) => [Math.sin(radians(degrees)) * out, up, Math.cos(radians(degrees)) * out];
const wideAt = (out) => 2 * out * Math.tan(radians(PIECE / 2)) + 0.25;

export function buildBrassColosseum() {
  const sky = { color: '#e9a267', top: '#46598c' };
  const room = new RoomBuilder({
    name: 'The Brass Colosseum',
    spawn: { at: [0, 0, 157], facing: 0 },
    killHeight: -12,
    sky: { ...sky, light: '#ffdcb4', ground: '#8a5a3c', brightness: 2 },
    sun: { from: [-52, 58, 30], color: '#ffc68c', brightness: 3.3 },
    arena: { note: 'the gate shuts behind you here', at: [0, -1, 0], size: [240, 90, 233], start: [0, 0, 111], mech: { at: [0, 0, 62], turn: 0 } },
    exit: { at: [0, 0, EXIT], size: [4, 4, 0.6] },
    // Everything is open ground for the mech, up to the round edge.
    field: {
      at: [0, 0, 0],
      size: [420, 420],
      landing: [0, 0, 62],
      sky,
      clearView: 3.4,
      land: { from: [-125, -125], to: [125, 125], ceiling: 62, round: SAND },
      places: [],
      hot: [],
      bouncers: [],
    },
    crowd: { note: 'the spectators, on two benches in each row', at: [0, 0, 0], rows: ROWS.flatMap(([from, , high]) => [[from + 4.6, high + 0.9], [from + 9, high + 2.1]]) },
  });
  buildSand(room);
  for (let i = 0; i < PIECES; i++) stands(room, i);
  buildTunnel(room);
  buildEnd(room);
  buildWorks(room);
  buildTablet(room);
  room.add('enemies', { note: 'the last boss', kind: 'crownEngine', at: [0, 0, 0], turn: 0 });
  return room;
}

function buildSand(room) {
  room.post([0, -2, 0], SAND + 0.4, 2, 'sandstone', { note: 'the ground of the arena' });
  room.post([0, -0.5, 0], SAND + 0.5, 0.56, 'arena sand', { ...flat, note: 'sand' });
  room.post([0, -0.5, 0], HATCH + 2.4, 0.58, 'brass', { ...flat, note: 'the hatch in the middle, where the boss comes up' });
  room.post([0, -0.5, 0], HATCH + 1, 0.6, 'dark bronze', flat);
  room.post([0, -0.5, 0], HATCH, 0.61, 'grate', flat);
  for (let n = 0; n < 6; n++) room.box([0, 0.1, 0], [HATCH * 2, 0.04, 0.7], 'brass', { ...flat, turn: [0, n * 30 + 15, 0] });
  // Two rings and twelve lines in the sand, like a clock.
  for (const out of [58, 98]) room.add('rings', { at: [0, 0.05, 0], radius: out, thickness: 0.34, material: 'dark bronze', turn: [90, 0, 0] });
  for (let n = 0; n < 12; n++) room.box(around(n * 30, 78, 0.02), [1.1, 0.08, 38], 'dark bronze', { ...flat, turn: [0, n * 30, 0] });
  for (let n = 0; n < 12; n++) {
    room.post(plus(around(n * 30 + 15, 78), 0, -0.5, 0), 6.4, 0.58, 'dark bronze', { ...flat, ...(n === 0 ? { note: 'gratings in the sand' } : {}) });
    room.post(plus(around(n * 30 + 15, 78), 0, -0.5, 0), 5.7, 0.6, 'grate', flat);
  }
}

/** One piece of the stands with its part of the wall behind it. */
function stands(room, i) {
  const degrees = i * PIECE;
  const turn = [0, degrees, 0];
  // Below these two there is a way through.
  const bottom = i % (PIECES / 2) === 0 ? HALL.high : -1;
  ROWS.forEach(([from, to, high], row) => {
    const [middle, deep] = [(from + to) / 2, to - from];
    const way = i === 0 || i === PIECES / 2 ? {} : { turn };
    room.box(around(degrees, middle, bottom), [wideAt(to), high - bottom, deep], 'sandstone', { ...way, ...(i + row === 0 ? { note: 'stands' } : {}) });
    room.box(around(degrees, from + 0.5, high), [wideAt(from + 1), 1, 1], 'dark bronze', { ...flat, turn });
    for (let bench = 0; bench < 2; bench++) {
      const out = from + 4.6 + bench * 4.4;
      room.box(around(degrees, out, high), [wideAt(out) - 1.6, 0.9 + bench * 1.2, 2.2], 'planks', { ...flat, turn });
    }
  });
  // The front wall, with stripes of copper and brass, and a plate with rivets.
  room.box(around(degrees, SAND - 0.15, 9.6), [wideAt(SAND), 1.2, 0.6], 'copper', { ...flat, turn });
  room.box(around(degrees, SAND - 0.25, 12.6), [wideAt(SAND), 1.5, 0.9], 'brass', { ...flat, turn });
  if (bottom < 0) {
    room.box(around(degrees, SAND - 0.1, 1.2), [wideAt(SAND) * 0.62, 7, 0.5], i % 3 ? 'dark bronze' : 'grate', { ...flat, turn });
    for (const side of BOTH_SIDES) room.post(around(degrees + side * PIECE * 0.5, SAND - 0.2, -1), 1, 14.4, 'copper', flat);
  }
  if (i % 3 === 1) {
    const at = around(degrees, SAND + 2.6, ROWS[0][2]);
    room.post(at, 0.8, 3, 'dark bronze', flat);
    room.post(plus(at, 0, 2.8, 0), 1.7, 0.8, 'brass', flat);
    room.ball(plus(at, 0, 4.8, 0), [2.3, 3.2, 2.3], 'lantern', flat);
  }

  const { from, to, high } = WALL;
  const middle = (from + to) / 2;
  // With its turn written down also at 0, so that the map does not seem to begin behind the tunnel.
  room.box(around(degrees, middle, bottom), [wideAt(to), high - bottom, to - from], 'sandstone', { turn });
  room.box(around(degrees, middle, high), [wideAt(to + 0.8), 1.6, to - from + 1.8], 'dark bronze', { ...flat, turn });
  room.box(around(degrees, middle, high * 0.82), [wideAt(to + 0.4), 1.2, to - from + 0.9], 'brass', { ...flat, turn });
  for (const side of BOTH_SIDES) room.box(around(degrees + side * PIECE * 0.26, middle, high + 1.6), [3.6, 2.8, 3.6], 'sandstone', { ...flat, turn });
  if (i % 2) banner(room, degrees, i);
  else {
    // Tall windows with the light of the evening in them.
    for (const side of BOTH_SIDES) {
      const at = around(degrees + side * PIECE * 0.24, from - 0.05, 32.4);
      room.box(at, [4.2, 4.6, 0.4], 'amber window', { ...flat, turn });
      room.ball(plus(at, 0, 4.6, 0), [4.2, 4.2, 0.4], 'amber window', { ...flat, turn });
    }
  }
}

/** It hangs on the inside of the wall, and a flag flies above it. */
function banner(room, degrees, i) {
  const turn = [0, degrees, 0];
  const cloth = ['red canvas', 'blue canvas', 'amber canvas'][((i - 1) / 2) % 3];
  const out = WALL.from - 0.4;
  room.box(around(degrees, out, 31.4), [8, 13, 0.3], cloth, { ...flat, turn });
  room.box(around(degrees, out - 0.1, 44.2), [9.4, 0.6, 0.7], 'brass', { ...flat, turn });
  room.cog(around(degrees, out - 0.5, 38), 2.6, 10, 0, 'brass', turn);
  const pole = around(degrees, 163, WALL.high + 1.6);
  room.post(pole, 0.3, 17, 'dark bronze', flat);
  room.box(plus(pole, 3.6, 12, 0.8), [7, 4.4, 0.2], cloth, { ...flat, turn: [0, -14, 4] });
}

/** The walls, the floor and the light of a hall below the stands. `side` is 1 for the tunnel and -1 for the way out. */
function hall(room, side, back, floor, note) {
  const { half, high, wall } = HALL;
  const [front, end] = [SAND - 0.4, Math.abs(back)];
  const middle = side * ((front + end) / 2);
  const deep = end - front;
  room.box([0, -2, middle], [2 * half, 2, deep], floor, { note });
  for (const way of BOTH_SIDES) {
    room.box([way * (half + wall / 2), -1, side * ((SAND + 0.4 + end) / 2)], [wall, high + 1, end - SAND - 0.4], 'sandstone');
    room.box([way * (half - 0.08), 0, middle], [0.24, 0.9, deep], 'dark bronze', flat);
    room.box([way * (half - 0.08), 6.6, middle], [0.24, 0.4, deep], 'brass', flat);
  }
  room.box([0, high - 0.16, middle], [2 * half, 0.2, deep], 'dark bronze', flat);
  // The gate to the sand, in a wall of its own.
  const [width, height] = GATE_SIZE;
  room.wallWithDoorway(side * GATE, [-half, half], [0, high], { width, height }, 'tower bronze', { thickness: 1.6, step: 'stone' });
  for (const way of BOTH_SIDES) room.box([way * (width / 2 + 0.3), 0, side * GATE], [0.6, height, 2.2], 'brass', flat);
  room.box([0, height + 0.02, side * GATE], [width + 1.4, 0.6, 2.2], 'brass', flat);
  // Seen from the sand: a frame, and a cog above it that lifts the gate.
  room.box([0, high + 0.6, side * (SAND - 0.5)], [17, 1.2, 1.4], 'brass', flat);
  for (const way of BOTH_SIDES) {
    room.post([way * 7.9, -0.5, side * (SAND - 0.5)], 1.2, 11, 'dark bronze', flat);
    room.post([way * 7.9, 10.4, side * (SAND - 0.5)], 1.6, 0.8, 'brass', flat);
    room.ball([way * 7.9, 12.4, side * (SAND - 0.5)], [2.2, 2.8, 2.2], 'lantern', flat);
  }
  room.cog([0, 17.4, side * (SAND - 0.7)], 4.6, 16, side * 14, 'brass');
  room.cog([0, 17.4, side * (SAND - 1.3)], 2.2, 10, side * -22, 'copper');
}

/** You come from below the stands. Here you can buy something for the last time. */
function buildTunnel(room) {
  const { half, high, wall } = HALL;
  hall(room, 1, TUNNEL_BACK, 'cobbles', 'tunnel of the gladiators');
  room.add('doors', { note: 'gate: onto the sand', at: [0, 0, GATE], size: GATE_SIZE, material: 'gold', arena: 'entrance' });
  room.box([0, -1, TUNNEL_BACK + 0.6], [2 * (half + wall), high + 1, 1.2], 'tower bronze', { note: 'tunnel: its back wall' });
  room.box([0, 0, TUNNEL_BACK - 0.1], [3.4, 4, 0.3], 'dark wood', flat);
  room.box([0, 4, TUNNEL_BACK - 0.1], [4.2, 0.4, 0.4], 'brass', flat);
  for (const side of BOTH_SIDES) room.box([side * 1.9, 0, TUNNEL_BACK - 0.1], [0.4, 4, 0.4], 'brass', flat);
  // Ribs of brass along the whole way.
  for (let z = 126; z < 160; z += 5.5) {
    for (const side of BOTH_SIDES) {
      room.box([side * (half - 0.25), 0, z], [0.5, high, 0.8], 'dark bronze', flat);
      room.box([side * (half - 0.35), 5.4, z], [0.7, 0.5, 1.1], 'brass', flat);
      rod(room, [side * (half - 0.4), 6.4, z], [side * (half - 3), high - 0.3, z], 0.2, 'brass', flat);
    }
    room.box([0, high - 0.6, z], [2 * half, 0.5, 0.6], 'brass', flat);
  }
  for (const side of BOTH_SIDES) room.pipe([side * (half - 0.7), 7.6, 141], 38, 'z', 0.24, 'copper', flat);
  room.add('safeZones', { note: 'the tunnel', at: [0, -0.4, 143.2], size: [2 * half - 0.2, 8, 33.4] });
  room.add('shops', { at: [-5.9, 0, 151], turn: -90 });
  room.add('workbenches', { at: [-5.9, 0, 145.5], turn: -90 });
  room.add('mechShops', { note: 'weapons for the mech', at: [5.6, 0, 137], turn: 90 });
  room.add('checkpoints', { at: [0, 0, 130], radius: 5 });
  // The only sign in the levels, because nobody finds out these keys without help.
  room.sign([4.2, 0, 127.6], 'Go out on the sand. Arrow keys\nup, left, down, right\ncall the Eva: unit zx\nPress {shop} at its feet to get in', -14, 1.4);
  // Shields and spears of those who fought here before.
  for (const [z, n] of [[153, 0], [148, 1]]) {
    const at = [half - 0.3, 2.9, z];
    room.add('cylinders', { at: [at[0], at[1] - 0.12, at[2]], radius: 1.1, height: 0.24, turn: [0, 0, 90], material: n ? 'copper' : 'brass', solid: false });
    room.add('cylinders', { at: [at[0] - 0.12, at[1] - 0.12, at[2]], radius: 0.4, height: 0.24, turn: [0, 0, 90], material: 'dark bronze', solid: false });
    for (const way of BOTH_SIDES) rod(room, [half - 0.24, 0.9, z + way * 1.7], [half - 0.24, 5, z - way * 1.7], 0.06, 'iron', flat);
  }
  for (const [x, y, z] of [[-5.4, 0, 132], [-5.2, 0, 133.6], [5.6, 0, 144.4]]) {
    room.post([x, y, z], 0.62, 1.5, 'planks');
    for (const up of [0.24, 1.1]) room.post([x, y + up, z], 0.66, 0.14, 'dark bronze', flat);
  }
  room.lamp([0, 7.2, 150], '#ffc98a', 1.5, 20);
  room.lamp([2.6, 6.6, 137], '#ffd9a8', 1.6, 17);
  room.lamp([0, 7.2, 127], '#ffb870', 1.1, 15);
}

/** The way out opens when the boss is destroyed. */
function buildEnd(room) {
  const { half, high, wall } = HALL;
  hall(room, -1, 150.4, 'cobbles', 'hall behind the way out');
  room.add('doors', { note: 'gate: the way out', at: [0, 0, -GATE], size: GATE_SIZE, material: 'gold', arena: 'exit' });
  room.exitWall([-half, half], [0, high], 'tower bronze', { note: 'the exit' });
  for (const side of BOTH_SIDES) room.box([side * (half / 2 + 1), 0, EXIT - 1.2], [half - 2, high, 3.2], 'tower bronze');
  room.box([0, 4, EXIT - 1.2], [4, high - 4, 3.2], 'tower bronze');
  room.box([0, -1, -150.8], [2 * (half + wall), high + 1, 0.8], 'tower bronze');
  for (let z = 126; z < 145; z += 5.5) {
    for (const side of BOTH_SIDES) room.box([side * (half - 0.25), 0, -z], [0.5, high, 0.8], 'brass', flat);
    room.box([0, high - 0.6, -z], [2 * half, 0.5, 0.6], 'brass', flat);
  }
  room.add('checkpoints', { at: [0, 0, -130], radius: 5 });
  room.lamp([0, 7, -134], '#ffd9a8', 1.6, 24);
}

/** Behind the wall: what makes the colosseum move. Nobody gets there, so it is only to look at. */
function buildWorks(room) {
  for (let n = 0; n < 8; n++) {
    const degrees = n * 45 + 22.5;
    const turn = [0, degrees, 0];
    const big = n % 2 === 0;
    room.box(around(degrees, 176, 20), [30, 34, 16], 'brick', { ...flat, turn, ...(n === 0 ? { note: 'steam engines and huge cogs behind the wall' } : {}) });
    room.box(around(degrees, 176, 54), [31.6, 1.6, 17.6], 'dark bronze', { ...flat, turn });
    for (const side of BOTH_SIDES) {
      const at = around(degrees + side * 3, 178, 55);
      room.post(at, 2.8, 30 + between(n, 71 + side, 0, 8), 'copper', flat);
      for (const up of [8, 20]) room.post(plus(at, 0, up, 0), 3.2, 1.2, 'brass', flat);
      room.post(plus(at, 0, 28, 0), 3.4, 3, 'brass', flat);
      if (side === (big ? 1 : -1)) room.add('smoke', { at: plus(at, 0, 33, 0), push: [10, 18, 5], size: 7 });
    }
    room.cog(around(degrees - 9, 169, 50), big ? 17 : 13, big ? 28 : 22, big ? 7 : -9, 'brass', turn);
    room.cog(around(degrees + 8.4, 170, 53), big ? 11 : 15, big ? 18 : 24, big ? -11 : 8, 'copper', turn);
    room.cog(around(degrees - 0.6, 168, 58), 7, 14, big ? 15 : -15, 'dark bronze', turn);
  }
}

/** Four arrows of light on a tablet: the keys that call the mech. */
function buildTablet(room) {
  const z = 107.6;
  room.box([0, 0, z], [13.4, 0.8, 2], 'sandstone', { ...flat, note: 'tablet: the keys that call the mech' });
  room.box([0, 0.8, z], [12.6, 3.4, 0.5], 'dark bronze', flat);
  room.box([0, 4.2, z], [13.2, 0.4, 0.8], 'brass', flat);
  for (const side of BOTH_SIDES) room.post([side * 6.5, 0.6, z], 0.34, 4.2, 'brass', flat);
  const middle = 2.5;
  // Up, left, down and right, as turns of an arrow that points up.
  [0, 90, 180, -90].forEach((degrees, i) => {
    const x = -4.5 + i * 3;
    const part = (dx, dy, size, more) => {
      const [sin, cos] = [Math.sin(radians(degrees)), Math.cos(radians(degrees))];
      const [mx, my] = [x + dx * cos - dy * sin, middle + dx * sin + dy * cos];
      room.box([mx, my - size[1] / 2, z + 0.34], size, 'lantern', { ...flat, turn: [0, 0, degrees + more] });
    };
    part(0, -0.25, [0.34, 1.7, 0.16], 0);
    part(-0.4, 0.62, [0.34, 1.3, 0.16], -45);
    part(0.4, 0.62, [0.34, 1.3, 0.16], 45);
    room.box([x, middle - 1.25, z + 0.24], [2.5, 2.5, 0.08], 'iron', flat);
  });
}
