// The Furnace Colossus, the boss on the bridge: a walking furnace with a crest of brass, one red eye, two huge
// arms with claws, and four thin legs behind them.
// Measurements are in Blockbench units: 16 units are 1 metre. It is about 9 metres high.
// Models look towards -Z. x is right, y is up.
import { blob, drum, gear, loft, loftSurface, strand } from './round-shapes.mjs';
import { box, group, rod } from './shapes.mjs';

const SIDES = [-1, 1];

/** The joints. The game measures the limbs between them, so they can be moved. x is for the right side. */
const SHOULDER = [36, 96, -12];
const ELBOW = [58, 62, 2];
const WRIST = [48, 21, -30];
const LEGS = [
  { hip: [20, 68, 30], knee: [48, 86, 36], foot: [62, 0, 42] },
  { hip: [16, 66, 44], knee: [34, 84, 68], foot: [44, 0, 86] },
];

/** The hull: [height, half width, half depth, forwards or back]. */
const HULL = [[54, 17, 15, 10], [62, 25, 22, 9], [76, 31, 29, 7], [92, 34, 32, 5], [104, 31, 30, 7], [113, 23, 23, 10]];
const HULL_SQUARE = 2.6;

const mirror = ([x, y, z], side) => [x * side, y, z];
const between = (a, b, share) => a.map((value, i) => value + (b[i] - value) * share);
const add = (a, b) => a.map((value, i) => value + b[i]);
const rivet = (at, size = 1.1, color = 'colossusGold') => blob('rivet', color, at, size, {}, 6);

/** Places around the hull at a height, `out` in front of it. */
function aroundHull(y, count, out = 0) {
  const next = HULL.findIndex(([height]) => height >= y);
  const [a, b] = [HULL[next - 1], HULL[next]];
  const [, wide, deep, move] = a.map((value, i) => value + ((b[i] - value) * (y - a[0])) / (b[0] - a[0]));
  const bend = (value) => Math.sign(value) * Math.abs(value) ** (2 / HULL_SQUARE);
  return Array.from({ length: count }, (_, i) => {
    const angle = ((i + 0.5) / count) * Math.PI * 2;
    return [bend(Math.cos(angle)) * (wide + out), y, move + bend(Math.sin(angle)) * (deep + out)];
  });
}

function band(y, height, color, out) {
  const next = Math.max(1, HULL.findIndex(([level]) => level >= y));
  const [a, b] = [HULL[next - 1], HULL[next]];
  const at = (level) => {
    const share = (level - a[0]) / (b[0] - a[0]);
    const [, wide, deep, move] = a.map((value, i) => value + (b[i] - value) * share);
    return [level, wide + out, deep + out, move];
  };
  return loft('hull_band', color, [at(y - height / 2), at(y + height / 2)], { square: HULL_SQUARE, sides: 20 });
}

function hull() {
  return [
    loft('hull', 'colossusSteel', HULL, { square: HULL_SQUARE, sides: 20 }),
    band(66, 4, 'colossusDark', 0.8),
    band(84, 5, 'colossusCopper', 1),
    band(104, 4, 'colossusDark', 1),
    ...aroundHull(84, 22, 1.4).map((at) => rivet(at)),
    ...aroundHull(104, 18, 1.4).map((at) => rivet(at, 1)),
    // Big slotted screws and vents on the plates.
    ...SIDES.flatMap((side) => {
      const x = side * 17;
      const z = loftSurface(HULL.slice(2, 4), HULL_SQUARE, 88, x, 1) + 5 - 5;
      return [
        drum('screw', 'colossusGold', 'z', [x, 94, z], 4.4, 2.4),
        box('screw_slot', 'colossusDark', [x - 3.6, 93.3, z + 1], [x + 3.6, 94.7, z + 1.6], { origin: [x, 94, z], rotation: [0, 0, side * 35] }),
        ...[0, 1, 2, 3].map((i) => box('vent', 'colossusDark', [x - 6, 70 + i * 3, z - 3], [x + 6, 71.4 + i * 3, z + 1.4])),
      ];
    }),
    // The dark works in its chest: cogs, and hoses that hang down.
    loft('chest_hole', 'colossusDark', [[68, 15, 8, -20], [80, 19, 9, -23], [92, 17, 8, -23]], { square: 2.4 }),
    ...gear('colossusGold', [-9, 74, -31], 8.5, 2.6, 12, 'z'),
    ...gear('colossusCopper', [7, 72, -31.5], 7, 2.6, 10, 'z'),
    ...gear('colossusBrass', [0, 62, -21], 7, 2.6, 10, 'z'),
    ...SIDES.flatMap((side) => [
      strand('matte_hose', 'hose', [[side * 8, 66, -26], [side * 15, 54, -30], [side * 25, 56, -26], [side * 31, 72, -18]], 1.6),
      strand('matte_hose', 'hose', [[side * 12, 70, -27], [side * 19, 62, -31], [side * 27, 66, -25], [side * 31, 80, -18]], 1.2),
      rod('chest_pipe', 'colossusPipe', [side * 20, 60, -18], [side * 24, 88, -26], 3),
    ]),
    // Two copper boilers at the back of its belly.
    ...SIDES.flatMap((side) => [
      blob('boiler', 'colossusCopper', [side * 13, 68, 34], [15, 19, 17], {}, 14),
      ...[-9, 0, 9].map((dy) => drum('boiler_ring', 'colossusPipe', 'y', [side * 13, 68 + dy, 34], dy ? 14.6 : 16.2, 1.8)),
      drum('valve', 'colossusGold', 'x', [side * 30, 72, 36], 3.4, 4),
    ]),
    drum('spine', 'colossusDark', 'z', [0, 72, 44], 11, 18),
    // A skirt of brass blades over the legs.
    ...Array.from({ length: 11 }, (_, i) => {
      const angle = ((i - 5) / 5) * 1.45;
      const [out, back] = [Math.sin(angle), Math.cos(angle)];
      return [
        rod('skirt', i % 2 ? 'colossusBrass' : 'colossusGold', [out * 17, 88, 34 + back * 12], [out * 36, 72, 36 + back * 30], 9.5, 1.8),
        rivet([out * 33, 76, 36 + back * 26.5], 1.2, 'colossusDark'),
      ];
    }).flat(),
  ];
}

// The cracks. The game shows them only in its second stage: the shapes of a group come out one after another,
// so each crack is made of short pieces, in the order in which it grows.

/** Repeatable random numbers from 0 to 1. */
function randomFrom(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

/**
 * A jagged crack with branches. `on(u, v, out)` is a point on a surface, `out` above it. The crack starts at
 * `from` and goes on by `step` in u and v, `count` times. It lies flat on the surface: `on.around` is the [x, z] of
 * an upright line behind it.
 */
function crack(random, on, from, step, count, size = 1) {
  const pieces = [];
  let [u, v] = from;
  let turn = random() < 0.5 ? 1 : -1;
  for (let i = 0; i < count; i++) {
    const wide = size * (1.15 - (0.8 * i) / count);
    const swerve = turn * (0.35 + 0.6 * random());
    turn = -turn;
    const next = [u + step[0] - swerve * step[1] * CRACK_SHAPE, v + step[1] + (swerve * step[0]) / CRACK_SHAPE];
    // The burnt edge is wider and lies deeper than the light. In the middle it is the hottest.
    const flat = { steps: 1, sides: 4, around: on.around };
    const layer = (name, color, out, width, height) =>
      pieces.push(strand(name, color, [on(u, v, out), on(...next, out)], [[wide * width, height], [wide * width * 0.85, height]], flat));
    layer('matte_crack_edge', 'crackEdge', 0, 2.7, 0.8);
    layer('glow_crack', 'crackGlow', 0.5, 1.35, 0.7);
    if (i < count * 0.7) layer('glow_crack', 'crackHeart', 0.9, 0.5, 0.6);
    if (i > 0 && count > 3 && random() < 0.55) {
      const side = random() < 0.5 ? 1 : -1;
      const branch = [step[0] * 0.5 - side * step[1] * CRACK_SHAPE * 0.8, step[1] * 0.5 + (side * step[0] * 0.8) / CRACK_SHAPE];
      pieces.push(...crack(random, on, next, branch, 2, wide * 0.7));
    }
    [u, v] = next;
  }
  return pieces;
}
/** Angles in radians against heights in units: this many radians look as long as one unit. */
const CRACK_SHAPE = 1 / 30;

/** Notes where the upright line behind a surface is. */
const facingFrom = (around, on) => Object.assign(on, { around });

/** Points on the hull: u is the angle around it (0 is the right side, a quarter turn back the front), v the height. */
const onHull = facingFrom([0, 7], (u, v, out) => {
  const y = Math.max(HULL[0][0], Math.min(HULL.at(-1)[0], v));
  const next = Math.max(1, HULL.findIndex(([height]) => height >= y));
  const [a, b] = [HULL[next - 1], HULL[next]];
  const [, wide, deep, move] = a.map((value, i) => value + ((b[i] - value) * (y - a[0])) / (b[0] - a[0]));
  const bend = (value) => Math.sign(value) * Math.abs(value) ** (2 / HULL_SQUARE);
  return [bend(Math.cos(u)) * (wide + out + 0.8), y, move + bend(Math.sin(u)) * (deep + out + 0.8)];
});

/** Points on a ball. v is the height above its middle, in units. */
const onBall = ([x, y, z], [rx, ry, rz]) => facingFrom([x, z], (u, v, out) => {
  const up = Math.max(-0.95, Math.min(0.95, v / ry));
  const around = Math.sqrt(1 - up ** 2);
  return [x + Math.cos(u) * around * (rx + out), y + up * (ry + out), z + Math.sin(u) * around * (rz + out)];
});

/** Points on a limb. v goes from one joint to the other, in units. */
function onLimb(from, to, radius) {
  const way = to.map((value, i) => value - from[i]);
  const length = Math.hypot(...way);
  const ahead = way.map((value) => value / length);
  const across = [ahead[1], -ahead[0], 0].map((value) => value / Math.hypot(ahead[0], ahead[1]));
  const up = [ahead[1] * across[2] - ahead[2] * across[1], ahead[2] * across[0] - ahead[0] * across[2], ahead[0] * across[1] - ahead[1] * across[0]];
  const middle = between(from, to, 0.5);
  return facingFrom([middle[0], middle[2]], (u, v, out) => from.map((value, i) => value + ahead[i] * v + (across[i] * Math.cos(u) + up[i] * Math.sin(u)) * (radius + out)));
}

const FRONT = -Math.PI / 2;
const BACK = Math.PI / 2;

function hullCracks() {
  const random = randomFrom(41);
  /** Where each one starts, and how it goes on. */
  const starts = [
    [FRONT - 0.42, 72, 0.12, -3, 6], [FRONT + 0.4, 73, -0.1, -3.2, 6], [FRONT - 0.1, 66, -0.14, -2.4, 5], [FRONT + 0.15, 63, 0.2, -1.6, 5],
    [FRONT - 0.55, 88, -0.13, -3.6, 7], [FRONT + 0.55, 90, 0.12, -3.8, 7], [FRONT - 0.75, 94, -0.1, 3, 5], [FRONT + 0.8, 95, 0.1, 3, 5],
    [0.1, 98, 0.06, -5, 7], [Math.PI - 0.1, 98, -0.06, -5, 7], [0.5, 78, 0.16, 3, 6], [Math.PI - 0.5, 78, -0.16, 3, 6],
    [BACK - 0.5, 96, -0.05, 3, 5], [BACK + 0.5, 97, 0.05, 3, 5], [-0.35, 72, -0.1, 4.4, 6], [Math.PI + 0.35, 72, 0.1, 4.4, 6],
  ];
  return group('cracks_body', [0, 80, 5], [
    ...starts.flatMap(([u, v, du, dv, count]) => crack(random, onHull, [u, v], [du, dv], count, 1.7)),
    ...SIDES.flatMap((side) => crack(random, onBall([side * 13, 68, 34], [15.2, 19.2, 17.2]), [BACK - side * 0.3, 12], [-side * 0.16, -4], 6, 1.5)),
  ]);
}

function headCracks() {
  const random = randomFrom(52);
  // On the tall frame around its head, and down over its face.
  const crest = facingFrom([0, 200], (u, v, out) => [u * 30, v, -47 + (v - 92) * 0.3 - 2.6 - out]);
  return group('cracks_head', [0, 92, -47], [
    ...crack(random, crest, [-0.2, 100], [-0.08, 6], 6, 1.3),
    ...crack(random, crest, [0.18, 112], [0.07, 5], 6, 1.3),
    ...crack(random, onBall([0, 86, -48], [12.4, 13.4, 11.4]), [FRONT - 0.7, 8], [-0.1, -3], 4, 0.8),
    ...crack(random, onBall([0, 86, -48], [12.4, 13.4, 11.4]), [FRONT + 0.7, 9], [0.12, -3], 4, 0.8),
  ]);
}

/** The furnace on its back. It burns behind a window on each side. */
function furnace() {
  const [low, high, z] = [112, 134, 12];
  const [wide, deep] = [19, 17];
  /** A tongue of fire that comes out of a window and bends upwards. */
  const flame = (x, dz, height, size) => {
    const at = (share, lean) => [x * (1 + lean * 0.1), low + 10 + height * share, z + dz * (1 + lean * 0.12)];
    return [
      strand('glow_flame', 'fireOuter', [at(0, 0), at(0.3, 1.4), at(0.7, 1), at(1, 1.6)], [size * 0.7, size, size * 0.6, 0.1], { sides: 6 }),
      strand('glow_flame', 'fireInner', [at(-0.05, 0.6), at(0.2, 2.4), at(0.5, 1.9)], [size * 0.5, size * 0.7, 0.1], { sides: 6 }),
    ];
  };
  const windows = [[0, -1], [0, 1], [1, 0], [-1, 0]].flatMap(([dx, dz]) => {
    /** A box on this side: from left to right, from low to high, and how far it stands out. */
    const on = (name, color, left, right, bottom, top, from, to) => {
      const reach = dx ? wide : deep;
      const [a, b] = [reach + from, reach + to];
      const corners = dx
        ? [[dx * a, bottom, z + left], [dx * b, top, z + right]]
        : [[left, bottom, z + dz * a], [right, top, z + dz * b]];
      const sorted = (pick) => corners[0].map((value, i) => pick(value, corners[1][i]));
      return box(name, color, sorted(Math.min), sorted(Math.max));
    };
    return [
      on('window', 'colossusDark', -11.5, 11.5, low + 3, high - 3, -2, 1.2),
      on('glow_fire', 'fireMiddle', -9, 9, low + 5, high - 5, 0, 1.6),
      on('glow_fire', 'fireInner', -6, 6, low + 5, low + 11, 0, 1.9),
      ...[-6, 0, 6].map((at) => on('window_bar', 'colossusDark', at - 0.8, at + 0.8, low + 4, high - 4, 1, 2.8)),
      on('window_frame', 'colossusCopper', -12, 12, high - 4.5, high - 2, 0, 3.6),
      on('window_frame', 'colossusCopper', -12, 12, low + 2, low + 4.5, 0, 3.6),
      ...[-11, 11].map((at) => on('window_frame', 'colossusCopper', at - 1.4, at + 1.4, low + 2, high - 2, 0, 3.4)),
    ];
  });
  return group('furnace', [0, low, z], [
    loft('furnace_wall', 'colossusSteel', [[low - 4, wide + 3, deep + 3], [low, wide, deep], [high, wide, deep]], { z, square: 5, sides: 20 }),
    ...windows,
    loft('furnace_roof', 'colossusCopper', [[high, wide + 3, deep + 3], [high + 3, wide + 3, deep + 3], [high + 9, 13, 12], [high + 10, 12, 11]], { z, square: 3.4, sides: 20 }),
    loft('furnace_mouth', 'colossusDark', [[high + 9.5, 10, 9], [high + 11, 10, 9]], { z, square: 3 }),
    group('flames', [0, low + 10, z], [
      flame(-7, -17.5, 24, 4.4), flame(1, -18, 32, 5), flame(8, -17.5, 21, 3.8),
      flame(-6, 17.5, 22, 4.2), flame(5, 18, 28, 4.6),
      flame(-19.5, 2, 24, 4.4), flame(19.5, -2, 27, 4.4),
    ].flat()),
  ]);
}

/** Two chimneys that lean back, and a tank with a valve on top. */
function chimneys() {
  const chimney = (points, size) => {
    const [x, y, z] = points.at(-1);
    return [
      strand('chimney', 'colossusPipe', points, size),
      drum('chimney_ring', 'colossusCopper', 'y', [x, y - 1, z], size * 1.35, 4),
      drum('chimney_hole', 'colossusDark', 'y', [x, y + 1, z], size * 0.95, 1),
      ...points.slice(1, -1).map((at) => drum('chimney_ring', 'colossusCopper', 'y', at, size * 1.25, 2.4)),
    ];
  };
  return [
    ...chimney([[12, 110, 28], [24, 119, 38], [30, 131, 41], [30, 152, 42]], 4.6),
    ...chimney([[4, 112, 30], [11, 126, 38], [13, 142, 41]], 3.6),
    loft('tank', 'colossusCopper', [[108, 6.5], [112, 7], [128, 7], [130, 5.6]], { x: -26, z: 4, sides: 14 }),
    ...[113, 126].map((y) => drum('tank_ring', 'colossusGold', 'y', [-26, y, 4], 7.8, 2)),
    rod('tank_valve', 'colossusDark', [-26, 130, 4], [-26, 138, 4], 2),
    drum('tank_valve', 'colossusPipe', 'y', [-26, 137, 4], 5, 1.6),
    drum('tank_valve', 'colossusGold', 'y', [-26, 138, 4], 1.8, 2),
  ];
}

/** A tall frame of brass bars around its head, which leans back. */
function crest() {
  const at = (x, y, forwards = 0) => [x, y, -47 + (y - 92) * 0.3 - forwards];
  const outline = [[-9, 90], [-29, 122], [-18, 143], [0, 150], [18, 143], [29, 122], [9, 90]];
  const bars = [[[-5, 94], [-15, 141]], [[0, 95], [0, 147]], [[5, 94], [15, 141]]];
  return [
    ...outline.slice(1).map((point, i) => rod('crest_edge', 'colossusBrass', at(...outline[i]), at(...point), 6.5, 4.5)),
    ...outline.slice(1, -1).map((point) => drum('crest_corner', 'colossusGold', 'z', at(...point), 4, 6)),
    ...bars.map(([from, to]) => rod('crest_bar', 'colossusBrass', at(...from), at(...to), 5, 3)),
    ...bars.map(([from, to]) => rod('crest_line', 'colossusDark', at(...from, 1.6), at(...between(from, to, 0.92), 1.6), 0.8, 0.8)),
    ...[0.3, 0.55, 0.8].flatMap((share) => SIDES.map((side) => rivet(at(...between([side * 9, 90], [side * 29, 122], share), 2.6), 1.1, 'colossusDark'))),
    // A plate low between the bars, with a cog.
    rod('crest_plate', 'colossusGold', at(0, 92, -0.6), at(0, 112, -0.6), 22, 1.6),
    ...gear('colossusCopper', at(0, 106, 3.4), 7.5, 2.2, 12, 'z'),
  ];
}

function head() {
  const eye = [0, 90, -60];
  return group('head', [0, 92, -26], [
    strand('neck', 'colossusDark', [[0, 90, -20], [0, 88, -36], [0, 86, -46]], [11, 9.5, 9]),
    ...[-28, -34].map((z) => drum('neck_ring', 'colossusCopper', 'z', [0, 88.5, z], 11, 2.4)),
    ...crest(),
    blob('skull', 'colossusBrass', [0, 86, -48], [12, 13, 11], {}, 14),
    ...SIDES.flatMap((side) => [
      box('cheek', 'colossusBrass', [side * 9 - 3.4, 75, -60], [side * 9 + 3.4, 90, -44], { origin: [side * 9, 84, -52], rotation: [0, -side * 16, side * 10] }),
      rivet([side * 9.6, 86, -60.5], 1, 'colossusDark'),
      rivet([side * 8.6, 78.5, -60.5], 1, 'colossusDark'),
      rod('brow', 'colossusGold', [side * 1, 97, -59], [side * 12, 94, -53], 4, 3.4),
      // Pins that stand out like whiskers.
      ...Array.from({ length: 6 }, (_, i) => {
        const angle = -0.75 + i * 0.26;
        const from = [side * 11, 82 + Math.sin(angle) * 6, -46];
        return rod('whisker', i % 2 ? 'colossusGold' : 'colossusDark', from, add(from, [side * Math.cos(angle) * 13, Math.sin(angle) * 13, -2]), 1.7);
      }),
    ]),
    headCracks(),
    drum('eye_ring', 'colossusDark', 'z', add(eye, [0, 0, 1.4]), 6.4, 4),
    drum('eye_ring', 'colossusGold', 'z', eye, 5.2, 3),
    blob('glow_eye', 'colossusEye', add(eye, [0, 0, -1.2]), [3.7, 3.7, 2], {}, 12),
    // The mouth is full of fire.
    box('throat', 'colossusDark', [-7, 71, -57], [7, 83, -44]),
    box('glow_throat', 'fireMiddle', [-5.4, 74, -58], [5.4, 81.5, -50]),
    box('glow_throat', 'fireInner', [-3.4, 75, -58.4], [3.4, 79, -50]),
    ...[-4.8, -1.6, 1.6, 4.8].map((x) => box('tooth', 'colossusDark', [x - 0.8, 79.4, -60], [x + 0.8, 83.4, -57.5])),
    group('jaw', [0, 77, -44], [
      box('jaw', 'colossusBrass', [-8, 69.5, -61], [8, 74, -44]),
      box('jaw_edge', 'colossusGold', [-8.8, 73, -62], [8.8, 75, -59]),
      ...[-6.2, -3.1, 0, 3.1, 6.2].map((x) => box('tooth', 'colossusDark', [x - 0.8, 74.8, -61.4], [x + 0.8, 78, -59.4])),
      drum('jaw_bolt', 'colossusCopper', 'x', [0, 74.5, -46], 3.4, 20),
    ]),
  ]);
}

function arm(side) {
  const name = side === 1 ? 'right' : 'left';
  const [shoulder, elbow, wrist] = [SHOULDER, ELBOW, WRIST].map((joint) => mirror(joint, side));
  const upper = (share) => between(shoulder, elbow, share);
  const lower = (share) => between(elbow, wrist, share);
  const out = (at, x, y = 0, z = 0) => add(at, [side * x, y, z]);
  const plate = out(shoulder, 10, 0, -3);

  const finger = (x, forwards, height) => {
    const from = out(wrist, x * 0.8, -9, -7);
    const knuckle = out(wrist, x * 1.25, -7 + height, -15 - forwards);
    const tip = [knuckle[0], 0.4, knuckle[2] - 1];
    return [
      strand('finger', 'colossusDark', [from, knuckle, between(knuckle, tip, 0.5)], [3.6, 3.8, 3], { steps: 1, sides: 6 }),
      blob('knuckle', 'colossusCopper', knuckle, [3.6, 4, 4.4], {}, 8),
      strand('claw', 'colossusClaw', [between(knuckle, tip, 0.35), out(between(knuckle, tip, 0.7), 0, 0, -3.4), tip], [3.2, 2.4, 0.3], { sides: 6 }),
    ];
  };

  const random = randomFrom(side === 1 ? 63 : 74);
  /** The side that looks ahead and away from the body. */
  const outside = side === 1 ? -0.7 : Math.PI + 0.7;
  const onPlate = onBall(plate, [13.8, 23.3, 19.3]);

  return group(`${name}_arm`, shoulder, [
    group(`cracks_${name}_arm`, shoulder, [
      ...crack(random, onPlate, [outside, 16], [side * 0.1, -4.4], 8, 1.7),
      ...crack(random, onPlate, [FRONT + side * 0.35, 8], [-side * 0.1, -4], 5, 1.5),
      ...crack(random, onPlate, [side === 1 ? 0.6 : Math.PI - 0.6, 12], [side * 0.12, -4], 6, 1.5),
      ...crack(random, onLimb(shoulder, elbow, 14.4), [FRONT, 24], [0.12, 3], 4, 1.4),
    ]),
    blob('shoulder', 'colossusDark', shoulder, 15, {}, 12),
    // The big plate over the shoulder.
    blob('shoulder_plate', 'colossusBrass', plate, [13.5, 23, 19], {}, 14),
    drum('shoulder_bolt', 'colossusDark', 'z', out(plate, 2, 4, -18.4), 4.6, 4),
    drum('shoulder_bolt', 'colossusGold', 'z', out(plate, 2, 4, -20), 2.4, 2.6),
    drum('shoulder_bolt', 'colossusCopper', 'x', out(plate, 13, 2, 0), 6, 3),
    ...[[-12, -14.6], [14, -14]].map(([y, z]) => rivet(out(plate, 5, y, z), 1.4, 'colossusDark')),
    strand('upper_arm', 'colossusDark', [shoulder, elbow], [10, 9], { steps: 1, sides: 10 }),
    // A copper cuff with vents.
    strand('cuff', 'colossusCopper', [upper(0.42), upper(0.6), upper(0.94)], [12, 14.5, 15.5], { steps: 1, sides: 10 }),
    strand('cuff_edge', 'colossusPipe', [upper(0.88), upper(0.98)], [16.4, 16.4], { steps: 1, sides: 10 }),
    ...[0, 1, 2].map((i) => box('cuff_vent', 'colossusDark', add(upper(0.72), [-5, -3.5 + i * 3.4, -16]), add(upper(0.72), [5, -1.8 + i * 3.4, -13]))),
    group(`${name}_forearm`, elbow, [
      group(`cracks_${name}_forearm`, elbow, [0, 1.6, 3.2, 4.8].flatMap((angle) => crack(random, onLimb(elbow, wrist, 14.2), [angle, 13 + 4 * random()], [0.1, 4], 6, 1.5))),
      drum('elbow', 'colossusSteel', 'x', elbow, 14, 22),
      ...gear('colossusBrass', out(elbow, 12.4), 14, 3, 14),
      ...gear('colossusBrass', out(elbow, -12), 12, 2.4, 14),
      strand('forearm', 'colossusBrass', [lower(0.2), lower(0.34), lower(0.68), lower(0.86)], [10.5, 14.5, 14, 10.5], { steps: 1, sides: 8 }),
      strand('forearm_band', 'colossusGold', [lower(0.36), lower(0.42)], [15.4, 15.4], { steps: 1, sides: 8 }),
      strand('forearm_band', 'colossusCopper', [lower(0.66), lower(0.72)], [14.8, 14.6], { steps: 1, sides: 8 }),
      ...[0.5, 0.6].flatMap((share) => SIDES.map((turn) => rivet(add(lower(share), [turn * 9, 5, -12]), 1.3, 'colossusDark'))),
      ...SIDES.map((turn) => rod('piston', 'steel', add(lower(0.1), [turn * 13, 4, 6]), add(lower(0.96), [turn * 9, 4, 5]), 3)),
      strand('wrist', 'colossusDark', [lower(0.8), wrist], [9, 8], { steps: 1, sides: 8 }),
      group(`${name}_claw`, wrist, [
        blob('palm', 'colossusDark', out(wrist, 0, -7, -2), [12.5, 10, 12.5], {}, 12),
        drum('wrist_ring', 'colossusGold', 'y', wrist, 10, 4),
        ...finger(-9, 1, 1).flat(),
        ...finger(-3, 4, 2).flat(),
        ...finger(3, 4, 2).flat(),
        ...finger(9, 1, 1).flat(),
        strand('thumb', 'colossusClaw', [out(wrist, -9, -11, 4), out(wrist, -15, -13, 1), out(wrist, -14, -20.6, -4)], [3.6, 3.2, 0.4], { sides: 6 }),
      ]),
    ]),
  ]);
}

/** A thin leg: a blade of brass, and a dark piston that stands on its point. Odd ones are on the right. */
function leg(side, pair) {
  const [hip, knee, foot] = ['hip', 'knee', 'foot'].map((joint) => mirror(LEGS[pair][joint], side));
  const number = pair * 2 + (side === 1 ? 1 : 2);
  const shin = (share) => between(knee, foot, share);
  return group(`leg_${number}`, hip, [
    blob('hip', 'colossusDark', hip, 8, {}, 10),
    strand('thigh', 'colossusBrass', [hip, between(hip, knee, 0.5), knee], [6, 7.5, 6], { steps: 1, sides: 8 }),
    group(`cracks_leg_${number}`, hip, crack(randomFrom(80 + number), onLimb(hip, knee, 7), [side === 1 ? 0 : Math.PI, 5], [0.15, 4], 5, 1.1)),
    group(`shin_${number}`, knee, [
      drum('knee', 'colossusDark', 'x', knee, 7.5, 13),
      drum('knee_bolt', 'colossusGold', 'x', knee, 4, 15.4),
      strand('blade', 'colossusBrass', [shin(-0.03), shin(0.1), shin(0.36), shin(0.55)], [[5, 7], [6.5, 9.5], [5.5, 8], [3.4, 4.4]], { steps: 1, sides: 8, around: [0, 60] }),
      strand('blade_edge', 'colossusGold', [shin(0.3), shin(0.35)], [[6.4, 9], [6.2, 8.8]], { steps: 1, sides: 8, around: [0, 60] }),
      rod('leg_piston', 'colossusDark', shin(0.35), shin(0.9), 4.4),
      rod('leg_piston', 'steel', shin(0.5), shin(0.8), 2.4, 5.6),
      drum('foot', 'colossusCopper', 'y', shin(0.88), 4.4, 5),
      strand('foot_point', 'colossusClaw', [shin(0.88), shin(0.95), foot], [3.8, 3, 0.7], { steps: 1, sides: 6 }),
    ]),
  ]);
}

export const colossusParts = [
  group('body', [0, 66, 20], [
    ...hull(),
    hullCracks(),
    ...chimneys(),
    furnace(),
    head(),
    ...SIDES.map(arm),
    ...[0, 1].flatMap((pair) => [1, -1].map((side) => leg(side, pair))),
  ]),
];

/** The burning coals that it throws. The centre is the middle. */
export const coalParts = [
  blob('coal', 'colossusDark', [0, 0, 0], [7, 6.4, 7], {}, 8),
  ...[[4, 3, 3], [-4, 2, 4], [2, -3, -5], [-3, 4, -3], [5, -2, -2], [-5, -3, 0]].map((at) => blob('glow_ember', 'fireMiddle', at, 3.6, {}, 6)),
];
