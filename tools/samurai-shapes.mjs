// The samurai: a clockwork warrior in brass and teal armour, with two swords of light.
// Measurements are in Blockbench units: 16 units are 1 metre.
// Models look towards -Z. x is right, y is up.
import { blob, drum, gear, loft, loftSurface, shell, shift, soft, strand } from './round-shapes.mjs';
import { box, group, rod } from './shapes.mjs';

const SIDES = [-1, 1];
const softLoft = soft(loft);
const softBlob = soft(blob);
const softStrand = soft(strand);

/** The body is drawn as if the legs were shorter by this much, and then lifted. */
const LIFT = 3;
const HIP = 13;
const SHOULDER = 22.2;
const ELBOW = 17;
const GRIP = 10.6;
/** Both arms hang this far from the middle. */
const ARM = 6.5;
/** How rectangular the body is. 2 is an ellipse. */
const BODY = 2.6;

/** The breastplate: [height, half width, half depth, forwards]. */
const CHEST = [[13.6, 4.1, 3.1, 0], [15.5, 4.5, 3.35, 0], [18, 5.05, 3.6, 0], [20.2, 5.1, 3.5, 0], [21.8, 4.4, 3, 0]];
/** What hangs from the belt, which gets wider towards the knees. */
const SKIRT = [[13.2, 4.7, 3.6], [7, 6.7, 5.4]];
const GREAVE = [[1.6, 1.3, 1.45, 0.1], [3.4, 1.55, 1.7, 0.1], [6.4, 1.85, 1.95, 0], [7.9, 1.8, 1.9, 0]];

const lift = (part) => shift(part, [0, LIFT, 0]);

/** The numbers of `levels` at a height. Below the last one, they go on in the same way. */
function levelAt(levels, y) {
  const found = levels.findIndex(([height], i) => i > 0 && (height - y) * (levels[i - 1][0] - y) <= 0);
  const next = found < 0 ? levels.length - 1 : found;
  const [a, b] = [levels[next - 1], levels[next]];
  return a.map((value, i) => value + ((b[i] - value) * (y - a[0])) / (b[0] - a[0]));
}

/** A place on the front of the breastplate, `out` in front of it. */
const onChest = (x, y, out = 0) => [x, y, loftSurface(CHEST, BODY, y, x, -1) - out];

/** A star of springs in a ring, seen from the front. */
function star([x, y, z], radius) {
  return [
    drum('star_ring', 'samuraiGold', 'z', [x, y, z], radius, 0.3),
    drum('star_plate', 'samuraiDark', 'z', [x, y, z - 0.08], radius * 0.8, 0.3),
    ...Array.from({ length: 5 }, (_, i) => {
      const turn = Math.PI / 2 + (i / 5) * Math.PI * 2;
      const at = (reach) => [x + Math.cos(turn) * reach, y + Math.sin(turn) * reach, z - 0.3];
      return rod('star_arm', 'samuraiGold', at(0), at(radius * 0.95), 0.28);
    }),
    blob('star_middle', 'samuraiBrass', [x, y, z - 0.35], [0.34, 0.34, 0.2], {}, 8),
  ];
}

/** A row of golden studs, and pale ones between them. `at` returns the place for an x. */
const studs = (xs, at) => xs.map((x, i) => {
  const [size, origin] = [i % 2 ? 0.2 : 0.3, at(x)];
  return box('stud', i % 2 ? 'samuraiPale' : 'samuraiGold', origin.map((v) => v - size), origin.map((v, axis) => v + (axis === 2 ? 0 : size)), { origin, rotation: [0, 0, 45] });
});

/**
 * Overlapping rows of armour plates with golden edges. Each row starts inside the one above it.
 * It goes around the body from `start` to `end` in degrees: 0 is the front, 90 the right.
 */
function rows(levels, count, start, end, { colors, square = BODY, sides = 10, narrow = 0 }) {
  const [top, bottom] = [levels[0][0], levels.at(-1)[0]];
  const height = (top - bottom) / count;
  const ring = (y, out, share) => {
    const [, wide, deep, move = 0] = levelAt(levels, y);
    const cut = narrow * share * Math.sign(end - start);
    return [y, wide + out, deep + out, move, start + cut, end - cut];
  };
  return Array.from({ length: count }, (_, i) => {
    const [y, share] = [top - i * height, i / count];
    const low = y - height;
    const options = { square, sides, thickness: 0.28 };
    return [
      shell('row', colors[i % colors.length], [ring(y, -0.12, share), ring(low, 0.2, share)], options),
      shell('row_edge', 'samuraiGold', [ring(low + 0.3, 0.26, share), ring(low, 0.3, share)], { ...options, thickness: 0.4 }),
    ];
  }).flat();
}

const SKIRT_COLORS = ['samuraiTeal', 'samuraiNavy', 'samuraiTeal', 'samuraiSea', 'samuraiBronze'];

function leg(side) {
  const x = side * 2.5;
  /** A place on the front of the greave. */
  const onGreave = (dx, y) => [x + dx, y, loftSurface(GREAVE, 2, y, dx, -1) - 0.05];
  const hem = levelAt(SKIRT, 7.1);
  return group(side === 1 ? 'right_leg' : 'left_leg', [x, HIP + LIFT, 0], [
    softLoft('trousers', 'samuraiCloth', [[16.6, 2.2, 2.4], [14, 2.55, 2.7], [11, 2.75, 2.85], [9.6, 2.5, 2.6], [8.6, 1.75, 1.85]], { x }),
    // A steel knee with a golden star.
    blob('knee', 'steel', [x, 8.6, -1], [1.8, 1.9, 1.6], {}, 12),
    strand('knee_rim', 'samuraiGold', [[-1.75, 9, -1.3], [-1.15, 10.1, -1.85], [0, 10.5, -2.05], [1.15, 10.1, -1.85], [1.75, 9, -1.3]].map(([dx, y, z]) => [x + dx, y, z]), 0.2),
    ...star([x, 8.6, -2.55], 0.9),
    drum('knee_bolt', 'samuraiBrass', 'x', [x + side * 1.75, 8.6, -0.5], 0.6, 0.5),
    // A dark greave with golden scrolls.
    loft('greave', 'samuraiDark', GREAVE, { x }),
    loft('greave_edge', 'samuraiGold', [[6.7, 1.97, 2.07], [7.1, 1.97, 2.07]], { x }),
    loft('greave_edge', 'samuraiGold', [[1.5, 1.42, 1.57, 0.1], [1.9, 1.48, 1.63, 0.1]], { x }),
    strand('scroll', 'samuraiGold', [[0, 6.6], [0, 4.4], [0, 2.3]].map(([dx, y]) => onGreave(dx, y)), 0.1, { steps: 1, sides: 5 }),
    ...SIDES.flatMap((turn) => [
      strand('scroll', 'samuraiGold', [[0, 4.6], [0.75, 5.1], [1.05, 5.8], [0.65, 6.2], [0.4, 5.8]].map(([dx, y]) => onGreave(turn * dx, y)), 0.1, { sides: 5 }),
      strand('scroll', 'samuraiGold', [[0, 2.5], [0.7, 3.1], [0.95, 3.8], [0.55, 4.1], [0.35, 3.7]].map(([dx, y]) => onGreave(turn * dx, y)), 0.1, { sides: 5 }),
    ]),
    // A boot of overlapping plates.
    softLoft('foot', 'samuraiCloth', [[0, 1.45, 2.8, -0.9], [0.9, 1.5, 2.75, -0.9], [1.6, 1.3, 2, -0.4], [2.3, 1.2, 1.4, 0]], { x, square: 2.4 }),
    ...[[-3.1, 0.9, 1.25], [-2.1, 1.25, 1.4], [-1.1, 1.65, 1.4]].map(([z, y, wide]) => blob('boot_plate', 'samuraiDark', [x, y - 0.25, z], [wide, 0.75, 0.95])),
    // The plates over the thigh go along with the leg. Their edge glows.
    ...rows(SKIRT, 5, side * 36, side * 104, { colors: SKIRT_COLORS, narrow: 6 }).map(lift),
    lift(shell('glow_hem', 'samuraiGlow', [7.08, 6.9].map((y) => [y, hem[1] + 0.34, hem[2] + 0.34, 0, side * 41, side * 99]), { square: BODY, sides: 10, thickness: 0.3 })),
    // Chains of iron plates behind them.
    ...[112, 124].flatMap((turn) => {
      const angle = ((side * turn - 90) * Math.PI) / 180;
      return [12, 10.7, 9.4, 8.1, 6.6].map((y) => {
        const [, wide, deep] = levelAt(SKIRT, y);
        const at = [Math.cos(angle) * wide, y + LIFT, Math.sin(angle) * deep];
        return box('chain', 'gunmetal', at.map((v, i) => v - [0.5, 0.6, 0.2][i]), at.map((v, i) => v + [0.5, 0.6, 0.2][i]), { origin: at, rotation: [0, -side * turn, 0] });
      });
    }),
  ]);
}

/** The long plates in the middle, which the game lifts so that the legs do not poke through. */
function apron() {
  const onRow = (y) => (x) => [x, y, loftSurface(SKIRT, BODY, y, x, -1) - 0.22];
  return [
    group('front_plate', [0, HIP, -3], [
      ...rows(SKIRT, 5, -27, 27, { colors: SKIRT_COLORS, narrow: 2 }),
      ...studs([-1.8, -0.9, 0, 0.9, 1.8], onRow(12.3)),
      ...studs([-2, -1, 0, 1, 2], onRow(9.9)),
      ...studs([-2.2, -1.1, 0, 1.1, 2.2], onRow(8.6)),
    ]),
    group('back_plate', [0, HIP, 3], rows(SKIRT, 5, 142, 218, { colors: SKIRT_COLORS, narrow: 3 })),
  ];
}

function torso() {
  const gem = [0, 18.7];
  const colors = ['samuraiTeal', 'samuraiBronze', 'samuraiSea', 'samuraiNavy', 'samuraiTeal'];
  const steps = [[21.6, 20.6], [20.7, 19.7], [19.8, 17.9], [18, 16], [16.1, 14.2]];
  const at = (y, out) => {
    const [height, wide, deep, move] = levelAt(CHEST, y);
    return [height, wide + out, deep + out, move];
  };
  return [
    softLoft('body', 'samuraiCloth', [[12.4, 4, 3], ...CHEST, [22.6, 3, 2.4]], { square: BODY, sides: 16 }),
    ...steps.flatMap(([top, low], i) => [
      loft('chest_row', colors[i], [at(top, 0.05), at(low, 0.32)], { square: BODY, sides: 20 }),
      loft('chest_edge', 'samuraiGold', [at(low + 0.28, 0.36), at(low, 0.4)], { square: BODY, sides: 20 }),
    ]),
    // The heart: a gem of light in a golden ring, held by two pipes.
    ...SIDES.flatMap((side) => [
      rod('heart_pipe', 'samuraiGold', onChest(side * 1.2, gem[1], 0.6), onChest(side * 4, gem[1], 0.45), 0.6),
      ...[2, 3.3].map((x) => blob('heart_pipe_ring', 'samuraiBrass', onChest(side * x, gem[1], 0.6), [0.3, 0.5, 0.45], {}, 8)),
    ]),
    drum('heart_ring', 'samuraiGold', 'z', onChest(...gem, 0.55), 1.6, 0.6),
    drum('heart_ring', 'samuraiBronze', 'z', onChest(...gem, 0.75), 1.32, 0.6),
    drum('heart_ring', 'samuraiBrass', 'z', onChest(...gem, 0.9), 1.12, 0.5),
    blob('glow_heart', 'samuraiGlow', onChest(...gem, 1.05), [0.86, 0.86, 0.42], {}, 12),
    ...studs([-3.6, -2.4, -1.2, 0, 1.2, 2.4, 3.6], (x) => onChest(x, 21.1, 0.22)),
    ...studs([-3.9, -2.6, 2.6, 3.9], (x) => onChest(x, 20.15, 0.22)),
    // Cogs and dials below it.
    ...SIDES.flatMap((side) => [
      ...gear('samuraiGold', onChest(side * 3.2, 17, 0.4), 0.8, 0.3, 10, 'z'),
      ...gear('samuraiBronze', onChest(side * 1.75, 16.8, 0.4), 0.62, 0.3, 8, 'z'),
      drum('dial', 'samuraiPale', 'z', onChest(side * 0.55, 17.05, 0.42), 0.36, 0.24),
    ]),
    ...[-2.4, -0.8, 0.8, 2.4].map((x) => blob('chest_drop', 'samuraiPale', onChest(x, 15.2, 0.4), [0.5, 0.2, 0.16], {}, 8)),
    // The collar.
    loft('collar', 'samuraiNavy', [[21.4, 4.3, 3.1], [22.3, 3.5, 2.75], [23.3, 2.3, 2.1]], { square: 2.3, sides: 16 }),
    loft('collar_edge', 'samuraiGold', [[21.35, 4.42, 3.22], [21.65, 4.3, 3.1]], { square: 2.3, sides: 16 }),
    loft('collar_edge', 'samuraiGold', [[23.1, 2.55, 2.3], [23.4, 2.35, 2.15]], { sides: 16 }),
    blob('collar_jewel', 'samuraiGold', [0, 22, -3.05], [1.35, 0.7, 0.4]),
    blob('collar_jewel', 'samuraiPale', [0, 22, -3.3], [0.95, 0.42, 0.3]),
    // The belt with its big medal.
    softLoft('sash', 'samuraiSash', [[12, 4.75, 3.65], [12.3, 4.85, 3.75], [13, 4.7, 3.6]], { square: BODY, sides: 20 }),
    softStrand('sash_end', 'samuraiSash', [[-3.9, 12.6, -3.4], [-4.1, 10.6, -4.6], [-3.8, 8.6, -5.3], [-4.2, 7, -5.7]], [[0.5, 0.14], [0.65, 0.14], [0.6, 0.12], [0.3, 0.1]]),
    loft('belt', 'samuraiNavy', [[12.9, 4.75, 3.7], [14.4, 4.6, 3.6]], { square: BODY, sides: 20 }),
    ...[12.85, 14.3].map((y) => loft('belt_edge', 'samuraiGold', [[y, 4.86, 3.8], [y + 0.25, 4.84, 3.78]], { square: BODY, sides: 20 })),
    ...gear('samuraiGold', [0, 13.6, -3.95], 2.1, 0.5, 20, 'z'),
    drum('medal', 'samuraiBronze', 'z', [0, 13.6, -4.15], 1.55, 0.5),
    drum('medal', 'samuraiGold', 'z', [0, 13.6, -4.3], 1.1, 0.5),
    drum('medal', 'samuraiBronze', 'z', [0, 13.6, -4.42], 0.78, 0.5),
    blob('medal', 'samuraiBrass', [0, 13.6, -4.65], [0.45, 0.45, 0.25], {}, 8),
    ...SIDES.flatMap((side) => [
      box('belt_plate', 'samuraiBronze', [side * 3.55 - 1, 12.5, -3.75], [side * 3.55 + 1, 14.9, -3.2], { origin: [side * 3.55, 13.6, -3.4], rotation: [0, -side * 24, side * 6] }),
      ...star([side * 3.65, 13.8, -3.85], 0.75),
    ]),
    // Straps and a round plate on the back.
    ...SIDES.map((side) => strand('back_strap', 'samuraiBronze', [[side * 3.6, 21.8, 2.6], [side * 2.4, 19.5, 3.95], [side * 1, 17.2, 3.95]], [0.5, 0.16], { flat: true })),
    ...gear('samuraiGold', [0, 18.2, 3.95], 1.9, 0.5, 12, 'z'),
    ...SIDES.flatMap(boiler),
  ];
}

/** The two little boilers behind the shoulders, which let off steam. */
function boiler(side) {
  const [x, z] = [side * 4.5, 3.3];
  return [
    strand('matte_hose', 'hose', [[x, 22.6, z], [side * 5.6, 20.6, z + 0.6], [side * 4.6, 18.4, z + 0.7], [side * 2.6, 17.4, z + 0.5]], 0.42),
    loft('boiler', 'samuraiBronze', [[21.6, 0.7], [22, 1.05], [23, 1.1], [23.2, 0.95]], { x, z }),
    loft('boiler', 'samuraiGold', [[23, 0.92], [25.4, 0.92]], { x, z }),
    ...[23.3, 24.3, 25.3].map((y) => drum('boiler_ring', 'samuraiBrass', 'y', [x, y, z], 1.12, 0.36)),
    loft('boiler_mouth', 'samuraiGold', [[25.4, 0.7], [26.2, 0.7], [26.3, 0.98], [27, 0.98]], { x, z }),
    loft('boiler_inside', 'darkIron', [[26.9, 0.72], [27.05, 0.72]], { x, z }),
    rod('boiler_pipe', 'samuraiBrass', [x + side * 1.35, 22.2, z - 0.3], [x + side * 1.35, 26, z - 0.3], 0.5),
    drum('boiler_pipe', 'samuraiGold', 'y', [x + side * 1.35, 26.1, z - 0.3], 0.42, 0.5),
    drum('gauge', 'samuraiBrass', 'z', [x, 24, z - 1.05], 0.72, 0.4),
    drum('gauge_face', 'samuraiPale', 'z', [x, 24, z - 1.2], 0.5, 0.3),
  ];
}

/** A mask of bronze: one eye glows, and the other one is a clockwork. */
function mask() {
  const eye = 27.1;
  const line = (points, size = 0.07) => SIDES.map((side) => strand('mask_line', 'samuraiDark', points.map(([x, y, z]) => [side * x, y, z]), size, { sides: 5 }));
  return [
    softLoft('neck', 'samuraiCloth', [[22, 1.7, 1.6, 0.3], [23.4, 1.45, 1.45, 0.15], [25.4, 1.45, 1.5, 0.1]]),
    loft('mask', 'samuraiMask', [
      [23.3, 0.65, 0.5, -1.45], [23.8, 1.2, 1.1, -1.05], [24.7, 1.75, 1.75, -0.5], [25.9, 2, 2.1, -0.12], [27.1, 2.1, 2.3, 0], [28.4, 2.1, 2.4, 0.1],
    ], { square: 2.2, sides: 16 }),
    strand('mask_nose', 'samuraiMask', [[0, 27.6, -2.25], [0, 26.8, -2.65], [0, 26.1, -2.95], [0, 25.8, -2.4]], [[0.26, 0.22], [0.34, 0.32], [0.48, 0.36], [0.3, 0.16]]),
    strand('mask_mouth', 'samuraiDark', [[-1.05, 25.02, -2.05], [-0.55, 25.02, -2.32], [0, 25.08, -2.42], [0.55, 25.02, -2.32], [1.05, 25.02, -2.05]], [0.05, 0.12, 0.12, 0.12, 0.05]),
    ...line([[0.5, 26.1, -2.3], [1.1, 25.8, -2.05], [1.5, 25.1, -1.55]]),
    ...line([[0.9, 26.3, -2.2], [1.5, 26, -1.75], [1.85, 25.4, -1.1]]),
    ...line([[0.3, 24.5, -2.15], [0.35, 24, -1.95], [0.25, 23.5, -1.8]]),
    ...SIDES.map((side) => strand('mask_brow', 'samuraiBronze', [[side * 0.3, 27.4, -2.5], [side * 1, 27.85, -2.4], [side * 1.8, 27.95, -1.75]], [[0.16, 0.2], [0.26, 0.24], [0.1, 0.12]])),
    blob('mask_socket', 'samuraiDark', [-0.98, eye, -1.95], [0.78, 0.46, 0.36]),
    blob('glow_eye', 'samuraiGlow', [-0.96, eye, -2.18], [0.56, 0.27, 0.22]),
    ...gear('samuraiGold', [1.02, eye, -2.15], 0.92, 0.3, 10, 'z'),
    drum('eye_cog', 'samuraiDark', 'z', [1.02, eye, -2.4], 0.4, 0.26),
    ...gear('samuraiBrass', [1.75, eye - 0.95, -1.6], 0.55, 0.26, 8, 'z'),
    ...SIDES.flatMap((side) => [
      drum('ear', 'samuraiGold', 'x', [side * 2.2, 25.7, -0.3], 0.66, 0.5),
      drum('ear', 'samuraiPale', 'x', [side * 2.42, 25.7, -0.3], 0.4, 0.3),
    ]),
  ];
}

function helmet() {
  const bowl = [[28, 2.55, 2.95, 0.15], [29.3, 2.7, 3.05, 0.15], [30.5, 2.25, 2.55, 0.2], [31.3, 1.35, 1.55, 0.25], [31.6, 0.4, 0.4, 0.25]];
  const ribs = Array.from({ length: 8 }, (_, i) => ((i + 0.5) / 8) * Math.PI * 2);
  // The neck guard: three rows that spread out, open at the face.
  const guard = [[28.3, 27.1, 2.85, 3.9], [27.2, 26.1, 3.7, 4.6], [26.2, 25.1, 4.4, 5.15]];
  return [
    loft('helmet', 'samuraiDark', bowl, { sides: 16 }),
    ...ribs.map((turn) => strand('helmet_rib', 'samuraiGold', bowl.map(([y, wide, deep, move]) => [Math.sin(turn) * (wide + 0.04), y, move - Math.cos(turn) * (deep + 0.04)]), [0.16, 0.12], { flat: true, steps: 1, sides: 5 })),
    ...guard.flatMap(([top, low, from, to], i) => [
      shell('neck_guard', i === 1 ? 'samuraiDark' : 'samuraiNavy', [[top, from, from + 0.25, 0.3, 62, 298], [low, to, to + 0.15, 0.4, 60, 300]], { sides: 18, thickness: 0.25 }),
      shell('neck_guard_edge', 'samuraiGold', [[low + 0.24, to + 0.02, to + 0.17, 0.4, 59, 301], [low, to + 0.12, to + 0.27, 0.4, 59, 301]], { sides: 18, thickness: 0.4 }),
    ]),
    // Its front corners are folded back.
    ...SIDES.flatMap((side) => [
      strand('fold', 'samuraiGold', [[side * 2.6, 28.4, -2], [side * 3.5, 28.2, -2.3], [side * 4.4, 27.4, -2.1]], [[0.4, 0.14], [0.95, 0.16], [0.8, 0.14]]),
      strand('fold', 'samuraiTeal', [[side * 2.7, 28.4, -2.14], [side * 3.5, 28.2, -2.46], [side * 4.3, 27.45, -2.26]], [[0.25, 0.1], [0.72, 0.12], [0.58, 0.1]]),
    ]),
    // The peak over the eyes.
    shell('matte_peak', 'samuraiDark', [[28.5, 2.6, 2.95, 0.1, -62, 62], [27.95, 3, 3.95, 0.1, -62, 62]], { sides: 14, thickness: 0.25 }),
    shell('peak_edge', 'samuraiGold', [[28.1, 3, 3.92, 0.1, -63, 63], [27.85, 3.08, 4.05, 0.1, -63, 63]], { sides: 14, thickness: 0.4 }),
    ...crest(),
  ];
}

/** On the helmet: two horns like blades, wings, and a sun in a cog. */
function crest() {
  const horn = [[0.7, 29.2, -3.5], [1.5, 30.9, -3.85], [2.5, 33, -3.85], [3.05, 35.2, -3.5], [2.95, 37.8, -2.9]];
  const beside = (out, back) => horn.map(([x, y, z], i) => [x + out * [0.3, 1, 1, 0.8, 0.15][i], y + (i === 4 ? out * 0.6 : 0), z + back]);
  const mirror = (points, side) => points.map(([x, y, z]) => [side * x, y, z]);
  return [
    ...SIDES.flatMap((side) => [
      strand('horn', 'samuraiGold', mirror(beside(0, 0), side), [[0.4, 0.2], [0.62, 0.2], [0.68, 0.18], [0.46, 0.15], [0.05, 0.05]], { steps: 3 }),
      strand('horn_blade', 'samuraiTeal', mirror(beside(0.62, 0.14), side), [[0.3, 0.14], [0.6, 0.16], [0.66, 0.15], [0.5, 0.12], [0.05, 0.05]], { steps: 3 }),
      strand('horn_hook', 'samuraiGold', mirror([[2.3, 32.4, -3.95], [1.75, 33.3, -3.95], [1.7, 34.2, -3.8]], side), [[0.4, 0.14], [0.26, 0.12], [0.04, 0.04]]),
      // Feathers, from the lowest to the highest.
      ...Array.from({ length: 6 }, (_, i) => {
        const turn = 0.05 + i * 0.24;
        const long = 3.5 - i * 0.14;
        const out = (reach, drop) => [1.7 + Math.cos(turn) * reach, 29.3 + i * 0.12 + Math.sin(turn) * reach - drop, -2.75 + reach * 0.2 + i * 0.05];
        return strand('feather', i % 2 ? 'samuraiBrass' : 'samuraiGold', mirror([out(0, 0), out(long * 0.5, 0.25), out(long, -0.25)], side), [[0.24, 0.1], [0.42, 0.12], [0.06, 0.05]], { sides: 6 });
      }),
    ]),
    ...gear('samuraiGold', [0, 32.3, -3.15], 1.85, 0.4, 14, 'z'),
    drum('crest_plate', 'samuraiDark', 'z', [0, 32.3, -3.3], 1.3, 0.35),
    ...gear('samuraiBrass', [0, 32.5, -3.42], 0.85, 0.3, 10, 'z'),
    rod('crest_post', 'samuraiBronze', [0, 29.6, -3.05], [0, 32, -3.05], 1.1, 0.4),
    // The sun.
    ...Array.from({ length: 12 }, (_, i) => box('sun_ray', 'samuraiGold', [-0.13, 31.4, -3.98], [0.13, 32.05, -3.78], { origin: [0, 30.8, -3.88], rotation: [0, 0, i * 30] })),
    drum('sun', 'samuraiGold', 'z', [0, 30.8, -3.85], 0.92, 0.3),
    blob('sun_face', 'samuraiPale', [0, 30.8, -4], [0.58, 0.62, 0.3], {}, 10),
    // An anchor of teal steel between the horns.
    blob('crest_foot', 'samuraiTeal', [0, 29, -4], [0.42, 1.05, 0.3], {}, 8),
    ...SIDES.map((side) => strand('crest_foot', 'samuraiSea', mirror([[0, 28.5, -4.1], [0.8, 28.6, -4.05], [1.4, 29.3, -3.85]], side), [[0.36, 0.14], [0.34, 0.14], [0.05, 0.05]])),
  ];
}

/** The big plates over a shoulder. The game turns them a little when the arm moves. */
function shoulderPlates(side) {
  const x = side * (ARM - 0.3);
  const at = (levels, from, to, options) => rows(levels, 1, side * from, side * to, { square: 2.2, sides: 12, ...options }).map((shape) => shift(shape, [x, 0, 0]));
  return group(side === 1 ? 'right_plates' : 'left_plates', [x, SHOULDER, 0], [
    blob('shoulder', 'samuraiBronze', [x, 22.5, 0], [2.15, 1.35, 2.5], {}, 14),
    strand('shoulder_scroll', 'samuraiGold', [[-1.1, 23.3, -1.3], [0, 23.65, -1.3], [1.1, 23.3, -1.2], [1.6, 22.95, -0.4], [1.3, 23.3, 0.3]].map(([dx, y, z]) => [x + side * dx, y, z]), 0.18, { sides: 6 }),
    ...at([[23, 2.25, 2.6], [20.6, 2.9, 3.3]], -50, 185, { colors: ['samuraiBronze'] }),
    ...at([[20.9, 2.6, 3], [18.7, 3.05, 3.4]], -22, 164, { colors: ['samuraiBrown'] }),
    ...at([[19, 2.8, 3.15], [17.4, 3.25, 3.5]], 8, 158, { colors: ['samuraiBronze'] }),
    ...at([[17.7, 2.95, 3.25], [16.2, 3.4, 3.6]], 30, 150, { colors: ['samuraiBrown'] }),
    ...star([x + side * 0.7, 20.3, -3.45], 1.15),
    ...[[-1.3, 21.9, -2.75], [1.7, 21.9, -2.55], [2.6, 19.4, -2.2], [2.9, 17.9, -2]].map(([dx, y, z]) => blob('rivet', 'samuraiBrass', [x + side * dx, y, z], 0.24, {}, 6)),
  ]);
}

function arm(side) {
  const name = side === 1 ? 'right' : 'left';
  const x = side * ARM;
  const sleeve = [[22, 1.6, 1.7], [19.6, 1.6, 1.65], [17.6, 1.4, 1.45], [16.4, 1.2, 1.25]];
  return group(`${name}_arm`, [x, SHOULDER, 0], [
    softLoft('sleeve', 'samuraiCloth', sleeve, { x }),
    ...[18.9, 17.7].map((y) => drum('sleeve_band', 'samuraiGold', 'y', [x, y, 0], 1.66, 0.3)),
    shift(shell('elbow_plate', 'samuraiTeal', [[18.6, 1.75, 1.8, 0, side * 30, side * 170], [16.4, 2.05, 2.1, 0, side * 50, side * 150]], { sides: 10, thickness: 0.25 }), [x, 0, 0]),
    group(`${name}_forearm`, [x, ELBOW, 0], [
      blob('elbow', 'samuraiGold', [x, ELBOW, 0.1], [1.35, 1, 1.4], {}, 10),
      // A gauntlet of bronze and copper, with a wing that points up.
      loft('gauntlet', 'samuraiBronze', [[16.7, 1.55, 1.6], [16.3, 1.85, 1.9], [14.8, 1.75, 1.8], [13, 1.4, 1.5], [12.4, 1.3, 1.4]], { x }),
      ...[[16.2, 1.98], [14.9, 1.88], [13.7, 1.66], [12.5, 1.52]].map(([y, wide], i) => drum('gauntlet_band', i % 2 ? 'samuraiBrass' : 'samuraiGold', 'y', [x, y, 0], wide, 0.42)),
      strand('wing', 'samuraiGold', [[1.3, 12.2, 0], [1.75, 14.2, 0.1], [2.15, 16.4, 0.3], [2.75, 18.9, 0.6]].map(([dx, y, z]) => [x + side * dx, y, z]), [[0.7, 0.2], [1.2, 0.22], [1.15, 0.2], [0.06, 0.06]], { around: [x, 0] }),
      strand('wing_inlay', 'samuraiTeal', [[1.5, 12.8, 0], [1.93, 14.4, 0.1], [2.32, 16.3, 0.3], [2.75, 18, 0.5]].map(([dx, y, z]) => [x + side * dx, y, z]), [[0.35, 0.14], [0.75, 0.16], [0.7, 0.14], [0.05, 0.05]], { around: [x, 0] }),
      ...[15.6, 14.3].map((y) => drum('gauntlet_knob', 'samuraiBrass', 'z', [x, y, -1.75], 0.5, 0.5)),
      // A black glove around the grip.
      softBlob('hand', 'samuraiGlove', [x, 11.1, 0], [1, 1.25, 1.15]),
      ...[-0.84, -0.28, 0.28, 0.84].map((z) =>
        softStrand('finger', 'samuraiGlove', [[0.75, 11.3], [0.95, 10.4], [0.2, 9.8], [-0.7, 10.2], [-0.75, 10.9]].map(([dx, y]) => [x + side * dx, y, z]), [0.34, 0.35, 0.34, 0.32, 0.26], { around: [x, 9], sides: 6 }),
      ),
      sword(name, x),
    ]),
  ]);
}

/** A long curved blade of light. Points ahead, with its edge down. */
function sword(name, x) {
  const curve = [[-2.4, 0], [-7, 0.12], [-12, 0.5], [-17, 1.15], [-20.6, 1.9]];
  // The flat sides of the blade look to the left and right.
  const flat = { around: [x - 1000, 0], steps: 2, sides: 6 };
  return group(`${name}_sword`, [x, GRIP, 0], [
    { ...softLoft('grip', 'samuraiGlove', [[GRIP - 2, 0.4, 0.5], [GRIP + 3, 0.4, 0.5]], { x }), origin: [x, GRIP, 0], rotation: [90, 0, 0] },
    ...[-1.4, 1.3, 2.2].map((z) => drum('grip_band', 'samuraiBronze', 'z', [x, GRIP, z], 0.52, 0.2)),
    drum('pommel', 'samuraiGold', 'z', [x, GRIP, 3], 0.6, 0.5),
    drum('hand_guard', 'samuraiBronze', 'z', [x, GRIP, -1.95], 1.55, 0.32),
    drum('hand_guard', 'samuraiGold', 'z', [x, GRIP, -2.1], 1.15, 0.3),
    box('collar', 'samuraiGold', [x - 0.24, GRIP - 0.6, -3.2], [x + 0.24, GRIP + 0.6, -2.1]),
    strand('glow_blade', 'samuraiBlade', curve.map(([z, up]) => [x, GRIP + up - 0.1, z]), [[0.46, 0.13], [0.46, 0.13], [0.44, 0.12], [0.36, 0.1], [0.03, 0.03]], flat),
    strand('blade_back', 'steel', curve.map(([z, up]) => [x, GRIP + up + 0.36, z]), [[0.16, 0.16], [0.16, 0.16], [0.15, 0.15], [0.13, 0.12], [0.03, 0.03]], flat),
  ]);
}

export const samuraiParts = [
  ...SIDES.map(leg),
  lift(group('body', [0, HIP, 0], [
    ...torso(),
    ...apron(),
    ...SIDES.map(shoulderPlates),
    ...SIDES.map(arm),
    group('head', [0, 23.4, 0.2], [...mask(), ...helmet()]),
  ])),
];
