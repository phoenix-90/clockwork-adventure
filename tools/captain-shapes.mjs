// The harpooner: an old captain of the sky fleet, in a long leather coat, with an arm of copper.
// Measurements are in Blockbench units: 16 units are 1 metre.
// Models look towards -Z. x is right, y is up.
import { blob, drum, gear, loft, loftSurface, shell, soft, strand } from './round-shapes.mjs';
import { box, group, pipe, rod, scroll } from './shapes.mjs';

const SIDES = [-1, 1];
const softLoft = soft(loft);
const softBlob = soft(blob);
const softStrand = soft(strand);
const softShell = soft(shell);

const HIP = 12.5;
const SHOULDER = 21.6;
/** Both arms hang this far from the middle. */
const ARM = 6.56;
/** How rectangular the body is. 2 is an ellipse. */
const BODY = 2.5;

/** The outside of the coat: [height, half width, half depth, forwards]. */
const COAT = [
  [9.2, 4.75, 3.75, 0], [11.4, 4.3, 3.25, 0], [12.8, 4.1, 3, 0], [15, 4.4, 3.2, 0], [18, 5, 3.5, 0], [20.2, 5.2, 3.3, 0],
  [21.8, 4.5, 2.8, 0.1], [22.8, 2.9, 2.2, 0.2],
];
/** How far the coat is open at each of those heights, in degrees from the middle. */
const COAT_OPEN = [16, 12, 10, 11, 15, 24, 36, 48];
/** The tails of the coat, which move along with the legs. */
const TAILS = [[13, 3.7, 2.7, 0], [10, 4.3, 3.35, 0], [7, 4.8, 3.9, 0.1], [4.2, 5.2, 4.4, 0.2], [3.7, 5.25, 4.45, 0.2]];
const TAILS_OPEN = [14, 18, 22, 27, 28];

/** A place on the front of the coat, `out` in front of the leather. */
function onCoat(x, y, out = 0) {
  return [x, y, loftSurface(COAT, BODY, y, x, -1) - out];
}

/** A place on the coat, seen from above: 0 degrees is the front, 90 the right. */
function around(levels, y, turn, out = 0) {
  const next = levels.findIndex(([height], i) => i > 0 && (height - y) * (levels[i - 1][0] - y) <= 0);
  const [a, b] = [levels[next - 1], levels[next]];
  const share = (y - a[0]) / (b[0] - a[0]);
  const [wide, deep, move] = [1, 2, 3].map((i) => a[i] + (b[i] - a[i]) * share);
  const angle = ((turn - 90) * Math.PI) / 180;
  const bend = (value) => Math.sign(value) * Math.abs(value) ** (2 / BODY);
  return [bend(Math.cos(angle)) * (wide + out), y, move + bend(Math.sin(angle)) * (deep + out)];
}

/** The frame of a buckle on the front, with its pin. */
const buckle = (color, [x, y, z], width, height, bar) => [
  ...SIDES.flatMap((side) => [
    box('buckle', color, [x + side * (width - bar / 2) - bar / 2, y - height, z - 0.3], [x + side * (width - bar / 2) + bar / 2, y + height, z + 0.1]),
    box('buckle', color, [x - width, y + side * (height - bar / 2) - bar / 2, z - 0.32], [x + width, y + side * (height - bar / 2) + bar / 2, z + 0.12]),
  ]),
  box('buckle_pin', color, [x - width, y - bar * 0.35, z - 0.42], [x + width * 0.5, y + bar * 0.35, z - 0.1]),
];

function leg(side) {
  const x = side * 2.3;
  const turned = (levels, open) => levels.map((level, i) => [...level, side * open[i], side * 180]);
  const stripes = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);
  return group(side === 1 ? 'right_leg' : 'left_leg', [x, HIP, 0], [
    softLoft('trousers', 'stripes', [[13.2, 1.9, 2.1], [11, 2.05, 2.2], [8, 1.85, 1.95], [5.6, 1.7, 1.8]], { x }),
    ...stripes.map((turn) =>
      strand('matte_stripe', 'stripesShade', [[13, 1.95, 2.13], [11, 2.07, 2.22], [8, 1.87, 1.97], [5.8, 1.72, 1.82]].map(
        ([y, wide, deep]) => [x + Math.cos(turn) * wide, y, Math.sin(turn) * deep],
      ), [0.17, 0.06], { around: [x, 0], flat: true, steps: 1, sides: 4 }),
    ),
    // A high boot with a copper cap.
    softLoft('boot', 'boot', [[1.2, 1.2, 1.3, 0.1], [2.4, 1.25, 1.4, 0.1], [4, 1.55, 1.75, 0.15], [5.8, 1.8, 1.95, 0.05]], { x }),
    softLoft('boot_cuff', 'strap', [[5.4, 1.85, 2], [5.6, 2.02, 2.17], [6.5, 2.08, 2.23], [6.7, 1.9, 2.05]], { x }),
    softLoft('boot_strap', 'strap', [[2.6, 1.42, 1.58, 0.1], [3.3, 1.55, 1.72, 0.12]], { x }),
    box('boot_buckle', 'oldCopper', [x - 0.5, 2.55, -1.75], [x + 0.5, 3.4, -1.4]),
    softLoft('foot', 'boot', [[0.4, 1.45, 2.8, -0.95], [1.1, 1.45, 2.75, -0.95], [1.7, 1.35, 2.3, -0.6], [2.4, 1.2, 1.5, 0]], { x, square: 2.3 }),
    softLoft('sole', 'hose', [[0, 1.5, 2.9, -0.95], [0.5, 1.55, 2.95, -0.95]], { x, square: 2.4 }),
    blob('boot_cap', 'oldCopper', [x, 0.95, -3], [1.3, 0.8, 0.95]),
    // Half of the tails of the coat.
    softShell('coat_tail', 'coat', turned(TAILS, TAILS_OPEN), { square: BODY, thickness: 0.35 }),
    softShell('coat_hem', 'coatEdge', turned([[4.4, 5.27, 4.47, 0.2], [3.6, 5.36, 4.56, 0.2]], [27, 28]), { square: BODY, thickness: 0.5 }),
    softStrand('coat_edge', 'coatEdge', [12.4, 10, 7, 4.2].map((y, i) => around(TAILS, y, side * (16 + i * 4.2), 0.03)), [0.34, 0.12], { flat: true }),
    ...[10, 7.4, 5.2].flatMap((y, i) => tab(TAILS, y, side * (24 + i * 3), side * (50 + i * 2))),
  ]);
}

/** A leather tab on the coat with a stud of copper and a little buckle, from one angle to another. */
function tab(levels, y, from, to) {
  const at = (share, out) => around(levels, y, from + (to - from) * share, out);
  return [
    softStrand('tab', 'coatEdge', [0, 0.35, 0.7, 1].map((share) => at(share, 0.12)), [[0.2, 0.12], [0.62, 0.14], [0.62, 0.14], [0.5, 0.12]]),
    blob('tab_stud', 'oldCopper', at(0.32, 0.22), 0.4, {}, 8),
    blob('tab_stud', 'agedBrass', at(0.85, 0.22), 0.26, {}, 8),
  ];
}

function torso() {
  const open = (levels, angles) => levels.map((level, i) => [...level, angles[i], 360 - angles[i]]);
  const edge = (side) => COAT.slice(1).map(([y], i) => around(COAT, y, side * (COAT_OPEN[i + 1] + 3), 0.06));
  return [
    softLoft('vest', 'vest', [[10.6, 3.7, 2.7], [13, 3.6, 2.6], [15, 3.9, 2.8], [18, 4.5, 3.1], [20.2, 4.6, 2.9], [21.8, 3.7, 2.4, 0.1], [22.6, 2.2, 1.8, 0.2]], { square: BODY, sides: 16 }),
    softShell('coat', 'coat', open(COAT, COAT_OPEN), { square: BODY, sides: 28, thickness: 0.35 }),
    ...SIDES.map((side) => softStrand('coat_edge', 'coatEdge', edge(side), [0.36, 0.13], { flat: true, steps: 1 })),
    // Lapels that fold open over the chest.
    ...SIDES.map((side) =>
      softStrand('lapel', 'coatEdge', [onCoat(side * 1.5, 17.2, 0.12), onCoat(side * 2.35, 19.2, 0.2), onCoat(side * 3, 20.8, 0.22), onCoat(side * 2.9, 22, 0.2)],
        [[0.2, 0.1], [0.95, 0.14], [1.15, 0.16], [0.5, 0.14]]),
    ),
    // The straps that close the coat.
    ...[14.7, 16.6].flatMap((y) => [
      softStrand('strap', 'coatEdge', [-2.4, -1, 0.6, 2.3].map((x) => onCoat(x, y, 0.16)), [[0.45, 0.13], [0.62, 0.14], [0.62, 0.14], [0.3, 0.13]]),
      blob('strap_stud', 'oldCopper', onCoat(-1.9, y, 0.28), [0.42, 0.42, 0.25], {}, 8),
      ...buckle('steel', onCoat(0.9, y, 0.3), 0.75, 0.62, 0.22),
    ]),
    ...[18.6, 20.2].map((y) => blob('coat_stud', 'oldCopper', onCoat(-3.8, y, 0.1), [0.42, 0.42, 0.25], {}, 8)),
    // Pockets, and a seam with studs on the back.
    ...SIDES.flatMap((side) => tab(COAT, 11, side * 38, side * 74)),
    softStrand('back_seam', 'coatEdge', [22, 20, 17, 14, 12].map((y) => around(COAT, y, 180, 0.04)), [0.24, 0.1], { flat: true }),
    ...[15.2].flatMap((y) => [...tab(COAT, y, 178, 140), ...tab(COAT, y, 182, 220)]),
    // The belt with its big buckle, and a second one that hangs.
    softLoft('belt', 'strap', [[11.9, 4.45, 3.4], [12.1, 4.55, 3.5], [13.3, 4.5, 3.45], [13.5, 4.4, 3.35]], { square: BODY, sides: 20 }),
    ...buckle('steel', [0, 12.7, -3.55], 1.7, 1.25, 0.42),
    ...[-3.2, 3.2].map((x) => blob('belt_stud', 'oldCopper', [x, 12.7, -3.05], [0.32, 0.32, 0.25], {}, 8)),
    { ...softLoft('belt_low', 'coatEdge', [[10.9, 4.68, 3.62], [11.6, 4.62, 3.56]], { square: BODY, sides: 20 }), origin: [0, 11.2, 0], rotation: [0, 0, 7] },
    // A scarf with a brooch.
    softLoft('scarf', 'shirt', [[21, 1.5, 1, -1.6], [21.9, 2, 1.7, -0.5], [22.9, 1.9, 1.75, -0.1], [23.3, 1.5, 1.45, 0]]),
    ...[-0.75, 0, 0.75].map((x, i) =>
      softStrand('scarf_fold', i === 1 ? 'shirt' : 'white', [[x * 0.6, 21.9, -2.35], [x, 20.7, -2.95], [x * 1.5, 19.3, -3.15]], [[0.4, 0.3], [0.62, 0.3], [0.35, 0.12]]),
    ),
    drum('brooch', 'armBrass', 'z', [0, 21.5, -2.75], 0.75, 0.5),
    drum('matte_brooch', 'glass', 'z', [0, 21.5, -2.95], 0.45, 0.4),
    // The high collar, open at the front.
    softShell('collar', 'coat', [[21.9, 3.5, 2.7, 0.2, 50, 310], [23.2, 2.9, 2.6, 0.35, 48, 312], [24.9, 3.35, 3.05, 0.65, 58, 302]], { sides: 20, thickness: 0.4 }),
    softShell('collar_edge', 'coatEdge', [[24.7, 3.4, 3.1, 0.65, 58, 302], [25.05, 3.45, 3.15, 0.7, 59, 301]], { sides: 20, thickness: 0.5 }),
  ];
}

function head() {
  const eye = 26.9;
  /** The eye with the monocle is on the side of the copper arm. */
  const glass = 0.98;
  return [
    softLoft('neck', 'weatheredShade', [[21.6, 1.6, 1.5, 0.3], [23, 1.35, 1.35, 0.15], [25, 1.35, 1.4, 0.1]]),
    softLoft('head', 'weathered', [
      [23.2, 0.8, 0.6, -1.2], [23.7, 1.4, 1.2, -0.95], [24.6, 1.85, 1.8, -0.45], [25.8, 2, 2.1, -0.12], [27, 2.08, 2.3, 0], [28.2, 2.1, 2.4, 0.1], [29.2, 1.8, 2.1, 0.15],
    ], { square: 2.2, sides: 16 }),
    softStrand('nose', 'weathered', [[0, 27.3, -2.2], [0, 26.5, -2.6], [0, 25.95, -2.95], [0, 25.65, -2.45]], [[0.24, 0.22], [0.32, 0.34], [0.45, 0.4], [0.26, 0.18]]),
    ...SIDES.flatMap((side) => [
      softBlob('nostril', 'weatheredShade', [side * 0.37, 25.88, -2.5], [0.23, 0.22, 0.27]),
      softStrand('wrinkle', 'weatheredShade', [[side * 0.55, 26.05, -2.3], [side * 0.95, 25.65, -2.25], [side * 1.15, 25.2, -2.05]], [0.05, 0.09, 0.04]),
      softBlob('ear', 'weatheredShade', [side * 2.1, 26.4, 0.2], [0.28, 0.75, 0.48]),
      strand('earring', 'gold', [[0, -0.45], [0.35, -0.75], [0, -1.1], [-0.35, -0.75], [0, -0.45]].map(([z, y]) => [side * 2.28, 26.2 + y, 0.25 + z]), 0.08, { sides: 5 }),
    ]),
    // The eye that you can see looks grim.
    softBlob('eye_socket', 'weatheredShade', [-0.92, eye, -1.98], [0.66, 0.42, 0.3]),
    softBlob('eye_white', 'shirt', [-0.9, eye - 0.03, -2.12], [0.42, 0.22, 0.22]),
    softBlob('eye', 'eye', [-0.88, eye - 0.02, -2.29], [0.18, 0.2, 0.1]),
    softStrand('eye_bag', 'weatheredShade', [[-0.4, eye - 0.35, -2.27], [-0.9, eye - 0.5, -2.24], [-1.4, eye - 0.32, -1.98]], [0.06, 0.1, 0.05]),
    ...SIDES.map((side) =>
      softStrand('brow', 'beard', [[side * 0.32, 27.25, -2.42], [side * 0.9, 27.55, -2.38], [side * 1.6, 27.4, -1.95]], [[0.2, 0.18], [0.26, 0.24], [0.1, 0.1]]),
    ),
    // A monocle of brass, like a small telescope.
    drum('monocle', 'agedBrass', 'z', [glass, eye, -2.2], 1.2, 0.9),
    drum('monocle_ring', 'gold', 'z', [glass, eye, -2.65], 1.3, 0.36),
    drum('monocle_tube', 'armBrass', 'z', [glass, eye, -3], 1.02, 0.7),
    drum('monocle_ring', 'gold', 'z', [glass, eye, -3.35], 1.12, 0.3),
    drum('matte_rim', 'hose', 'z', [glass, eye, -3.4], 0.9, 0.32),
    ...[20, 80, 140, 200, 260, 320].map((angle) => {
      const turn = (angle * Math.PI) / 180;
      return blob('monocle_bolt', 'oldCopper', [glass + Math.cos(turn) * 1.14, eye + Math.sin(turn) * 1.14, -2.9], 0.18, {}, 6);
    }),
    drum('monocle_knob', 'oldCopper', 'x', [glass + 1.4, eye - 0.1, -2.6], 0.34, 0.5),
    strand('monocle_bridge', 'armBrass', [[0.1, 27.05, -2.75], [-0.1, 27.4, -2.62], [-0.4, 27.9, -2.45]], 0.1, { sides: 6 }),
    softStrand('monocle_strap', 'strap', [[1.9, 27, -1.75], [2.2, 27.1, 0], [1.6, 27.2, 2.05], [0, 27.3, 2.62], [-1.6, 27.5, 2.05], [-2.2, 27.7, 0]], [0.3, 0.1], { flat: true }),
    // The game lets the lens light up when the captain aims.
    group('eyes', [glass, eye, -3.6], [
      drum('glow_lens', 'monocle', 'z', [glass, eye, -3.5], 0.72, 0.24),
      drum('glow_lens', 'fireInner', 'z', [glass, eye, -3.56], 0.3, 0.24),
    ]),
    ...beard(),
    ...cap(),
  ];
}

/** A short white beard with a moustache that hangs down. */
function beard() {
  const tufts = Array.from({ length: 11 }, (_, i) => i / 10 - 0.5);
  return [
    softLoft('beard', 'beard', [
      [22.2, 0.6, 0.5, -1.75], [22.7, 1.35, 1.05, -1.45], [23.6, 1.95, 1.75, -0.95], [24.5, 2.12, 2.05, -0.6], [25, 2.08, 1.95, -0.45],
    ], { square: 2.3, sides: 16 }),
    // Locks, so that it does not look like one smooth ball.
    ...tufts.map((share, i) => {
      const turn = share * 2.6;
      const reach = (wide, deep, y, move) => [Math.sin(turn) * wide, y, move - Math.cos(turn) * deep];
      const low = i % 2 ? 22.35 : 21.95;
      return softStrand('beard_lock', i % 2 ? 'beardShade' : 'beard', [reach(2.05, 2.02, 24.9, -0.5), reach(2.08, 1.98, 23.9, -0.8), reach(1.55, 1.35, 22.9, -1.35), reach(0.9, 0.75, low, -1.7)],
        [[0.2, 0.12], [0.36, 0.2], [0.36, 0.22], [0.06, 0.05]]);
    }),
    ...SIDES.flatMap((side) => [
      softStrand('sideburn', 'beard', [[side * 2.05, 27.6, -0.75], [side * 2.12, 26.4, -0.8], [side * 2.12, 25.2, -0.85], [side * 2, 24.2, -1]], [[0.35, 0.12], [0.5, 0.16], [0.75, 0.2], [0.6, 0.2]]),
      softStrand('hair_back', 'beardShade', [[side * 1.9, 27.8, 1.1], [side * 1.95, 26.4, 1.2], [side * 1.6, 25, 1.35]], [[0.8, 0.3], [0.85, 0.35], [0.4, 0.2]]),
      softStrand('moustache', 'beard', [[side * 0.05, 25.5, -2.65], [side * 0.6, 25.4, -2.6], [side * 1.2, 24.95, -2.35], [side * 1.5, 24.2, -2.1]], [[0.25, 0.24], [0.36, 0.3], [0.32, 0.26], [0.06, 0.06]]),
    ]),
    softBlob('hair_back', 'beardShade', [0, 26.4, 1.5], [1.7, 1.6, 0.95]),
    softBlob('mouth', 'weatheredShade', [0, 24.88, -2.52], [0.5, 0.1, 0.16]),
  ];
}

/** A puffy cap of leather panels with copper studs. */
function cap() {
  const crown = [[28.6, 2.35, 2.65, 0.1], [29.1, 3.3, 3.55, 0.1], [29.8, 3.65, 3.95, 0.2], [30.5, 3, 3.25, 0.3], [30.95, 1.6, 1.75, 0.3], [31.1, 0.6, 0.6, 0.3]];
  const over = (turn, out) => crown.map(([y, wide, deep, move]) => [Math.sin(turn) * (wide + out), y + out * 0.5, move - Math.cos(turn) * (deep + out)]);
  const panels = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);
  return [
    softLoft('cap', 'coat', crown, { sides: 16 }),
    softLoft('cap_band', 'coatEdge', [[27.85, 2.3, 2.6, 0.1], [28, 2.42, 2.72, 0.1], [28.8, 2.45, 2.75, 0.1], [28.95, 2.35, 2.65, 0.1]], { sides: 16 }),
    ...panels.map((turn) => softStrand('cap_seam', 'coatEdge', over(turn, 0.04), [0.2, 0.16], { flat: true, sides: 6 })),
    ...panels.map((turn) => {
      const middle = turn + Math.PI / 8;
      return blob('cap_stud', 'oldCopper', [Math.sin(middle) * 3.2, 30.2, 0.25 - Math.cos(middle) * 3.45], [0.4, 0.34, 0.4], {}, 8);
    }),
    blob('cap_button', 'oldCopper', [0, 31.15, 0.3], [0.65, 0.3, 0.65]),
    softBlob('cap_peak', 'coat', [0, 28.05, -2.75], [2, 0.2, 1], { rotation: [-14, 0, 0] }, 14),
  ];
}

/** The right arm: copper and pistons, with the harpoon gun and its reel of chain. Points ahead. */
function gunArm() {
  const [x, y] = [ARM, SHOULDER];
  const tip = -17.6;
  const spring = Array.from({ length: 33 }, (_, i) => {
    const turn = (i / 4) * Math.PI;
    return [x + Math.cos(turn) * 0.72, y + 1.9 + Math.sin(turn) * 0.72, -7 - i * 0.115];
  });
  return group('gun_arm', [x, y, 0], [
    // The shoulder: a ball under plates, with scrolls and a knob.
    blob('shoulder', 'oldCopper', [x, y, 0], [2.35, 2.45, 2.45], {}, 14),
    drum('shoulder_knob', 'agedBrass', 'x', [x + 2.1, y, 0], 1.35, 0.8),
    drum('shoulder_knob', 'gold', 'x', [x + 2.5, y, 0], 0.75, 0.7),
    ...SIDES.map((side) => scroll('shoulder_scroll', 'armBrass', [x + 1.9, y + 0.9, side * 1.5], 0.85, 90, side)).flat(),
    // The upper arm: a cylinder with rings, and pistons that come out of it.
    drum('cylinder', 'oldCopper', 'z', [x, y, -3], 2, 2.6),
    ...[-1.9, -4.2].map((z) => drum('cylinder_ring', 'darkCopper', 'z', [x, y, z], 2.2, 0.5)),
    drum('cylinder_band', 'armBrass', 'z', [x, y, -3.05], 2.08, 0.4),
    ...[-0.5, 0.5].map((dy) => box('matte_slot', 'hose', [x + 1.9, y + dy - 0.18, -3.9], [x + 2.12, y + dy + 0.18, -3.4])),
    ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([dx, dy]) => rod('piston', 'steel', [x + dx * 1.1, y + dy * 1.1, -4.2], [x + dx * 0.95, y + dy * 0.95, -6.6], 0.6)),
    // The elbow, between two wheels.
    drum('elbow', 'darkCopper', 'x', [x, y, -6.8], 1.6, 3),
    ...gear('gold', [x + 1.8, y, -6.8], 2, 0.45, 12),
    // The gun: a long copper barrel, a spring above it, and a thin rail below.
    drum('gun', 'gunmetal', 'z', [x, y, -9.2], 1.35, 4.6),
    ...[-8.2, -9.6].map((z) => drum('gun_ring', 'oldCopper', 'z', [x, y, z], 1.6, 0.5)),
    drum('gun_mouth', 'oldCopper', 'z', [x, y, -11.2], 1.75, 0.9),
    drum('gun_mouth', 'armBrass', 'z', [x, y, -11.7], 1.95, 0.35),
    rod('spring_rod', 'gunmetal', [x, y + 1.9, -6.4], [x, y + 1.9, -11.2], 0.55),
    strand('spring', 'steel', spring, 0.17, { around: [x, 0], steps: 1, sides: 5 }),
    drum('spring_end', 'armBrass', 'z', [x, y + 1.9, -11], 0.95, 0.5),
    ...pipe('gun_pipe', 'darkCopper', [[x - 1.5, y + 0.6, -4.4], [x - 1.9, y + 0.6, -6.4], [x - 1.6, y + 0.4, -10.8]], 0.5),
    group('crank', [x, y - 2.2, -5.6], [
      drum('reel', 'steel', 'x', [x, y - 2.2, -5.6], 1.5, 2.2),
      ...SIDES.flatMap((side) => gear('armBrass', [x + side * 1.3, y - 2.2, -5.6], 2, 0.4)),
      rod('handle', 'oldCopper', [x + 1.6, y - 2.2, -5.6], [x + 1.6, y - 4.4, -5.6], 0.5),
      box('matte_grip', 'wood', [x + 1.4, y - 4.8, -6], [x + 2.8, y - 4, -5.2]),
    ]),
    // Turns around its tip, because the game places it there while it flies.
    group('harpoon', [x, y, tip], [
      drum('shaft', 'steel', 'z', [x, y, tip + 4.4], 0.5, 7),
      rod('point', 'steel', [x, y, tip], [x, y, tip + 1.6], 0.5),
      box('point', 'steel', [x - 0.75, y - 0.3, tip + 0.9], [x + 0.75, y + 0.3, tip + 2.4], { origin: [x, y, tip + 1.6], rotation: [0, 45, 0] }),
      ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) =>
        rod('barb', 'oldCopper', [x + dx * 0.2, y + dy * 0.2, tip + 1.4], [x + dx * 1.7, y + dy * 1.7, tip + 3.6], 0.5),
      ),
    ]),
  ]);
}

/** What holds the copper arm: plates over the chest and the back, and a small exhaust. */
const harness = () => [
  ...[[21.6, 0.75], [20.3, 0.6], [19.1, 0.45]].map(([y, half], i) =>
    strand('harness_rib', i % 2 ? 'darkCopper' : 'oldCopper', [[5.4, y + 0.3, -1.9 - i * 0.35], [4.1, y, -3 + i * 0.05], [2.9 + i * 0.35, y - 0.5, -3.55]], [[half, 0.3], [half, 0.28], [half * 0.4, 0.16]]),
  ),
  blob('harness_knob', 'gold', [4.3, 21.5, -2.95], [0.55, 0.55, 0.4], {}, 8),
  loft('harness_plate', 'oldCopper', [[21.6, 1.7, 2.6], [22.6, 1.65, 2.4], [23.3, 1, 1.5], [23.5, 0.4, 0.6]], { x: 4.7 }),
  loft('harness_rim', 'agedBrass', [[21.4, 1.75, 2.7], [21.5, 1.88, 2.82], [21.85, 1.88, 2.82], [21.95, 1.75, 2.65]], { x: 4.7 }),
  loft('exhaust', 'darkCopper', [[19.6, 0.5], [20, 0.85], [25.4, 0.75], [25.5, 1], [26.4, 1.05]], { x: 4.6, z: 3.5 }),
  loft('exhaust_mouth', 'darkIron', [[26.3, 0.8], [26.45, 0.8]], { x: 4.6, z: 3.5 }),
  ...[21.2, 23.6].map((y) => drum('exhaust_ring', 'armBrass', 'y', [4.6, y, 3.5], 0.98, 0.45)),
];

/** The left arm: a leather sleeve, fingers of brass, and an anchor that hangs from them. */
function anchorArm() {
  const x = -ARM;
  const wrist = 13.4;
  const ring = 9.6;
  const circle = Array.from({ length: 13 }, (_, i) => {
    const turn = (i / 12) * Math.PI * 2;
    return [x, ring + Math.cos(turn) * 1.55, Math.sin(turn) * 1.55];
  });
  return group('anchor_arm', [x, SHOULDER, 0], [
    softLoft('sleeve', 'coat', [
      [23, 0.7, 0.8, 0, 0.7], [22.5, 1.6, 1.8, 0, 0.4], [21.2, 1.95, 2.05, 0, 0.1], [19, 1.7, 1.85], [17.2, 1.55, 1.75], [15.4, 1.6, 1.75, -0.1], [14, 1.6, 1.7, -0.1],
    ], { x }),
    softLoft('shoulder_flap', 'coatEdge', [[21, 2.1, 2.2, 0, 0.1], [21.3, 2.12, 2.22, 0, 0.1], [22.6, 1.72, 1.92, 0, 0.4], [23.15, 0.8, 0.9, 0, 0.7]], { x }),
    ...[-1, 0, 1].map((z) => blob('shoulder_stud', 'oldCopper', [x - 1.95 + Math.abs(z) * 0.15, 21.5, z * 1.05], [0.25, 0.34, 0.34], {}, 8)),
    // A wide cuff, folded back.
    softLoft('cuff', 'coatEdge', [[13.4, 1.5, 1.6], [13.5, 1.95, 2.05], [15.6, 2.1, 2.2], [15.8, 1.7, 1.8]], { x }),
    ...[14.1, 15].map((y) => blob('cuff_stud', 'oldCopper', [x - 2, y, -0.5], [0.22, 0.3, 0.3], {}, 8)),
    softLoft('shirt_cuff', 'shirt', [[12.8, 1.05, 1.2], [13.6, 1.15, 1.3]], { x }),
    // The hand, and the brass on it.
    softBlob('palm', 'weathered', [x, wrist - 0.95, 0], [0.75, 1.2, 1.25]),
    blob('hand_plate', 'armBrass', [x - 0.42, wrist - 0.9, 0], [0.55, 0.95, 1.15]),
    ...[-0.96, -0.32, 0.32, 0.96].flatMap((z, i) => {
      const y = wrist - 1.6;
      const long = [1.05, 1.25, 1.2, 0.95][i];
      const finger = [[x - 0.35, y, z], [x - 0.5, y - long * 0.75, z], [x + 0.15, y - long * 1.35, z], [x + 0.8, y - long * 0.9, z]];
      return [
        strand('finger', i % 2 ? 'gold' : 'armBrass', finger, [0.33, 0.34, 0.32, 0.16], { around: [x, 9], sides: 6 }),
        blob('knuckle', 'oldCopper', [x - 0.62, y - long * 0.55, z], [0.24, 0.3, 0.32], {}, 6),
      ];
    }),
    softStrand('thumb', 'weathered', [[x + 0.3, wrist - 0.5, -1], [x + 0.65, wrist - 1.4, -1.45], [x + 0.75, wrist - 2.1, -1.1]], [0.38, 0.36, 0.26], { around: [x, 9], sides: 6 }),
    // The anchor.
    strand('anchor_ring', 'oldCopper', circle, 0.32, { steps: 1, sides: 6 }),
    rod('anchor', 'steel', [x, 8.5, 0], [x, 2.6, 0], 1.1),
    drum('anchor_top', 'oldCopper', 'y', [x, 7.9, 0], 0.95, 0.7),
    rod('anchor_bar', 'oldCopper', [x, 6.9, -2.3], [x, 6.9, 2.3], 0.75),
    ...SIDES.flatMap((side) => [
      blob('anchor_knob', 'oldCopper', [x, 6.9, side * 2.4], 0.6, {}, 8),
      ...pipe('anchor', 'steel', [[x, 2.7, 0], [x, 3.2, side * 2.4], [x, 5.1, side * 3.9]], 1),
      box('fluke', 'steel', [x - 1, 4.3, side * 3.8 - 0.8], [x + 1, 5.9, side * 3.8 + 0.8], { origin: [x, 5.1, side * 3.8], rotation: [side * 35, 0, 0] }),
    ]),
  ]);
}

export const harpoonerParts = [
  ...SIDES.map(leg),
  group('body', [0, HIP, 0], [...torso(), ...harness(), ...head(), gunArm(), anchorArm()]),
];
