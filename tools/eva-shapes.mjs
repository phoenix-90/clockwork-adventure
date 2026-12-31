// The Eva: unit zx, the giant that you call in the open field and drive: flat plates of dull, rust-red armor that are
// sewn together, a closed helmet with one round eye and a horn, two smoking spikes on its back, and two weapon arms.
// Measurements are in Blockbench units: 16 units are 1 metre. It is about 25 metres high.
// Models look towards -Z. x is right, y is up. All limbs hang straight down.
import { dagger, ELBOW, laser, missiles, rail, sword, WRIST } from './eva-weapon-shapes.mjs';
import { blob, drum, loft, panel, slab, solid, strand } from './round-shapes.mjs';
import { box, group, rod } from './shapes.mjs';
import { turned } from './weapon-shapes.mjs';

const SIDES = [-1, 1];
const nameOf = (side) => (side === 1 ? 'right' : 'left');

/** The joints, for the right side. The game measures the limbs between them. */
const HIP = [30, 198, 0];
const KNEE = [33, 112, -2];
const ANKLE = [34, 29, 3];
const WAIST = [0, 218, 0];
const NECK = [0, 338, -4];
const SHOULDER = [70, 316, 3];

const mirror = ([x, y, z], side) => [x * side, y, z];
const between = (a, b, share) => a.map((value, i) => value + (b[i] - value) * share);
const rivet = (at, size = 1.8, color = 'evaSteel') => blob('rivet', color, at, size, {}, 6);

/** Points for the right side, or mirrored for the left. */
const sided = (side, points) => points.map(([x, y, z]) => [x * side, y, z]);

/** Seams that are sewn together with thick wire, as on the picture. */
const stitches = (points, wide = 3.4) =>
  points.map(([x, y, z], i) => rod('stitch', 'evaDark', [x - wide, y + (i % 2 ? 1 : -1), z], [x + wide, y - (i % 2 ? 1 : -1), z], 1.1, 1.5));

/** A round light in a ring. It looks towards -Z. */
const light = ([x, y, z], size, color = 'evaLight') => [
  drum('light_ring', 'evaDark', 'z', [x, y, z + 0.8], size * 1.45, 3),
  drum('glow_light', color, 'z', [x, y, z - 0.6], size, 2.4),
];

const PELVIS = [[178, 16, 14, 0], [190, 31, 21, 1], [204, 35, 23, 1], [214, 27, 20, 0]];
const BELLY = [[210, 25, 19, 0], [232, 29, 23, -1], [262, 43, 28, 0]];
const CHEST = [[254, 41, 26, 0], [276, 55, 31, 0], [304, 61, 33, 1], [322, 51, 29, 3], [334, 27, 20, 3]];

function hips() {
  const shield = [[-20, 219, -24], [20, 219, -24], [22, 205, -26], [10, 181, -27], [0, 163, -25], [-10, 181, -27], [-22, 205, -26]];
  return [
    slab('pelvis', 'evaRustDark', PELVIS),
    slab('waist', 'evaDark', [[206, 24, 20], [222, 24, 20]]),
    // A pointed plate in front.
    panel('plate_edge', 'evaRustLight', shield.map(([x, y, z]) => [x * 1.13, 194 + (y - 194) * 1.1, z + 2]), { thick: 5, rise: 0.4, inset: 0.05 }),
    panel('front_plate', 'evaRust', shield, { rise: 5, inset: 0.4 }),
    ...stitches([[0, 208, -31.4], [0, 200, -31.6], [0, 192, -31.6]]),
    ...SIDES.flatMap((side) => [
      // Blades over the hips, which stand out and point up.
      panel('hip_blade', 'evaRust', sided(side, [[25, 216, -20], [42, 220, -18], [66, 250, -8], [62, 218, -11], [55, 190, -13], [41, 174, -16], [29, 194, -20]]), { out: [side * 0.45, 0, -1], thick: 7, rise: 3 }),
      panel('hip_blade', 'evaRustDark', sided(side, [[46, 216, -14], [58, 236, 6], [55, 214, 18], [49, 180, 16], [49, 172, -2], [51, 192, -14]]), { out: [side, 0, 0], thick: 7, rise: 3 }),
      panel('back_plate', 'evaRust', sided(side, [[3, 216, 23], [26, 216, 22], [32, 196, 23], [24, 168, 22], [8, 176, 24]]), { out: [0, 0, 1], rise: 4 }),
      strand('matte_hose', 'evaHose', [[side * 26, 218, 12], [side * 46, 206, 20], [side * 44, 184, 16], [side * 31, 178, 8]], 3.2),
      rivet([side * 36, 209, -21.5], 1.8),
    ]),
  ];
}

/** The grille of its furnace, low on its belly. Dark ribs lie in front of the embers. */
function furnace() {
  const [y, z] = [234, -24];
  const outline = [[-9, 20], [9, 20], [17, 9], [17, -6], [10, -19], [-10, -19], [-17, -6], [-17, 9]];
  const at = (size, dz) => outline.map(([x, dy]) => [x * size, y + dy * size, z + dz]);
  return group('ember', [0, y, z], [
    panel('ember_frame', 'evaRustLight', at(1.12, 0), { thick: 7, rise: 2, inset: 0.12 }),
    panel('ember_hole', 'evaDark', at(0.94, -2), { rise: 0.6, inset: 0.06 }),
    panel('glow_ember', 'evaEmber', at(0.74, -2.8), { thick: 1, rise: 0.4, inset: 0.1 }),
    rod('ember_rib', 'evaRustDark', [0, y - 17, z - 4.6], [0, y + 18, z - 4.6], 3.4, 3),
    ...[-9, -3, 3, 9].flatMap((dy) => SIDES.map((side) => rod('ember_rib', 'evaRustDark', [0, y + dy + 3, z - 4.4], [side * 14, y + dy - 2, z - 3.4], 2.2, 2.4))),
  ]);
}

/** One half of its chest: a broad, flat plate with a sloped edge. It swings open for the pilot. */
function hatch(side) {
  // One light on its right, and two on its left.
  const lights = side === 1 ? [[27, 300, -46.4]] : [[17, 303, -47.6], [25, 294, -47.4]];
  return group(`hatch_${nameOf(side)}`, [side * 55, 290, -18], [
    panel('breast', 'evaRust', sided(side, [[0.4, 315, -40], [30, 323, -35], [56, 314, -26], [63, 294, -22], [55, 270, -25], [30, 258, -35], [0.4, 267, -42]]), { thick: 9, inset: 0.3, rise: 8 }),
    panel('breast_top', 'evaRustDark', sided(side, [[3, 324, -36], [28, 332, -31], [54, 324, -23], [57, 312, -26], [29, 317, -39], [3, 311, -43]]), { thick: 6, inset: 0.3, rise: 2.4 }),
    panel('breast_fold', 'evaRustDark', sided(side, [[3, 268, -40], [30, 262, -34], [54, 272, -25], [49, 258, -23], [28, 249, -31], [5, 256, -36]]), { thick: 6, inset: 0.3, rise: 2 }),
    ...lights.flatMap(([x, y, z]) => light([side * x, y, z], 2.7)),
    ...(side === 1 ? stitches([[0, 308, -43], [0, 299, -43.6], [0, 290, -44], [0, 281, -44.4], [0, 272, -44]], 4.4) : []),
    ...stitches(sided(side, [[43, 281, -39.6], [39, 274, -39]]), 2.6),
    ...[[8, 319, -42.6], [48, 318, -31]].map(([x, y, z]) => rivet([side * x, y, z], 1.5)),
  ]);
}

/** The place of the pilot, behind the hatches. */
function cockpit() {
  return group('cockpit', [0, 290, -20], [
    box('cockpit_hole', 'evaDark', [-20, 266, -34], [20, 314, -14]),
    // A frame that is deep enough for the pilot to stand in.
    box('cockpit_floor', 'evaDark', [-20, 264, -43], [20, 268, -33]),
    box('cockpit_roof', 'evaDark', [-20, 311, -42], [20, 315, -33]),
    ...SIDES.map((side) => box('cockpit_wall', 'evaRustDark', [side * 18.4 - 1.8, 264, -42], [side * 18.4 + 1.8, 315, -33])),
    box('glow_cockpit', 'evaSeat', [-15, 306, -34.8], [15, 309, -33]),
    box('glow_cockpit', 'evaSeat', [-15, 270, -34.8], [15, 272, -33]),
    box('matte_seat', 'evaCloth', [-7, 272, -35.2], [7, 303, -33]),
    ...SIDES.flatMap((side) => [
      box('cockpit_rail', 'evaSteel', [side * 15 - 1.2, 268, -43.4], [side * 15 + 1.2, 312, -41]),
      rod('lever', 'evaSteel', [side * 13, 268, -39], [side * 10, 286, -41], 1.6, 1.6),
      rivet([side * 9.8, 287, -41.2], 1.7, 'evaWarning'),
    ]),
  ]);
}

/** One engine of its jet pack, below a tank on its back, with a wing that folds down when it does not fly. */
function jet(side) {
  const x = side * 23;
  const wing = [[30, 304, 42], [30, 268, 42], [62, 262, 47], [112, 250, 56], [104, 272, 54], [70, 296, 48]];
  return [
    group(`jet_${nameOf(side)}`, [x, 262, 40], [
      slab('jet_pump', 'evaDark', [[250, 8, 8], [264, 10.5, 10.5]], { x, z: 40 }),
      slab('jet_bell', 'evaSteel', [[226, 15.5, 15.5], [238, 12.6, 12.6], [252, 8, 8]], { x, z: 41 }),
      slab('jet_rim', 'evaRustDark', [[224, 16.6, 16.6], [228.4, 16.4, 16.4]], { x, z: 41 }),
      drum('glow_jet', 'evaBlade', 'y', [x, 224.4, 41], 13, 2),
      ...[0, 90, 180, 270].map((angle) => {
        const [dx, dz] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
        return rod('jet_rib', 'evaDark', [x + dx * 9, 252, 41 + dz * 9], [x + dx * 16, 227, 41 + dz * 16], 2, 2.4);
      }),
      strand('matte_hose', 'evaHose', [[x + side * 10, 262, 44], [x + side * 17, 254, 48], [x + side * 14, 243, 46]], 2.4),
    ]),
    group(`wing_${nameOf(side)}`, [side * 32, 288, 42], [
      panel('wing', 'evaRust', sided(side, wing), { out: [0, 0, 1], thick: 4, inset: 0.2, rise: 2 }),
      panel('wing_tip', 'evaHazard', sided(side, [[96, 270, 59], [96, 256, 59], [109, 253, 60.5], [103, 269, 60]]), { out: [0, 0, 1], thick: 3, inset: 0.1, rise: 1 }),
      rod('wing_spar', 'evaDark', [side * 32, 290, 39], [side * 100, 262, 50], 3.4, 3.4),
    ]),
  ];
}

function backSpikes() {
  return SIDES.flatMap((side) => {
    /** Height, half width, half depth, then its middle. */
    const blade = [[300, 12, 13, 26, side * 40], [336, 12, 12, 33, side * 49], [372, 9, 10, 35, side * 53], [402, 5.4, 7, 33, side * 53], [413, 1.6, 3, 35, side * 54]];
    return [
      slab('back_spike', 'evaRust', blade, { cut: 0.5, keel: 3 }),
      slab('spike_band', 'evaDark', [[336, 13.4, 13.4, 33, side * 49], [342, 13, 13, 33.4, side * 50]], { cut: 0.5, keel: 3 }),
      slab('spike_band', 'evaRustDark', [[346, 13, 13, 33.6, side * 50.4], [354, 12, 12.4, 34, side * 51.4]], { cut: 0.5, keel: 3 }),
      slab('spike_mouth', 'evaDark', [[400, 6, 7.4, 33, side * 53], [404, 5.8, 7, 33, side * 53]], { cut: 0.5, keel: 1 }),
      ...[366, 373, 380].map((y) => box('spike_vent', 'evaDark', [side * 52.8 - 5, y, 22], [side * 52.8 + 5, y + 2.6, 30])),
      // Pale hoses from the spikes to its neck.
      strand('hose_ring', 'evaPale', [[side * 46, 326, 20], [side * 36, 349, 17], [side * 21, 345, 6], [side * 17, 330, -4]], 4, { sides: 8 }),
      strand('hose_ring', 'evaPale', [[side * 38, 316, 26], [side * 27, 338, 26], [side * 14, 338, 18]], 3.4, { sides: 8 }),
    ];
  });
}

function torso() {
  return [
    slab('belly', 'evaRustDark', BELLY),
    slab('chest', 'evaRustDark', CHEST, { cut: 0.45 }),
    furnace(),
    cockpit(),
    ...SIDES.map(hatch),
    ...SIDES.flatMap((side) => [
      // Plates on its belly, and three at the side that overlap.
      panel('belly_plate', 'evaRust', sided(side, [[17, 256, -28], [38, 262, -26], [40, 248, -23], [31, 236, -23], [19, 243, -26]]), { rise: 2.6 }),
      panel('belly_plate', 'evaRustDark', sided(side, [[20, 239, -26], [32, 234, -22], [28, 214, -19], [14, 210, -21], [18, 224, -26]]), { rise: 2.6 }),
      ...[0, 1, 2].map((i) =>
        panel('side_plate', i === 1 ? 'evaRustDark' : 'evaRust', sided(side, [[42 - i * 5, 266 - i * 15, -18], [45 - i * 5, 266 - i * 15, 14], [38 - i * 4, 247 - i * 15, 16], [36 - i * 4, 245 - i * 15, -16]]), { out: [side, -0.2, 0], thick: 6, rise: 2.4 }),
      ),
      // Copper pipes that come out of its sides and curl.
      strand('pipe', 'evaPipe', [[side * 18, 257, -34], [side * 28, 252, -38], [side * 40, 256, -34], [side * 52, 262, -24]], 2.8, { sides: 8 }),
      drum('pipe_ring', 'evaDark', 'x', [side * 28, 252.4, -37.6], 3.8, 3),
      strand('matte_hose', 'evaHose', [[side * 30, 224, 12], [side * 50, 232, 16], [side * 58, 256, 20], [side * 50, 284, 26]], 3.6),
    ]),
    strand('pipe', 'evaPipe', [[-46, 262, -28], [-58, 260, -26], [-67, 250, -22], [-62, 241, -21], [-56, 247, -23]], [2.8, 2.8, 2.6, 2.4, 2], { sides: 8 }),
    // A spine of plates, and two tanks at its back.
    ...[0, 1, 2, 3, 4].map((i) => box('spine', i % 2 ? 'evaRust' : 'evaDark', [-7 + i * 0.4, 222 + i * 18, 22 + i * 3], [7 - i * 0.4, 236 + i * 18, 34 + i * 3])),
    ...SIDES.flatMap((side) => [
      slab('tank', 'evaRust', [[260, 8, 8], [264, 12.6, 12.6], [304, 12.6, 12.6], [310, 7, 7]], { x: side * 22, z: 36 }),
      ...[270, 298].map((y) => slab('tank_band', 'evaDark', [[y - 1.8, 13.4, 13.4], [y + 1.8, 13.4, 13.4]], { x: side * 22, z: 36 })),
      ...jet(side),
      panel('shoulder_blade', 'evaRustDark', sided(side, [[36, 322, 30], [56, 312, 26], [56, 282, 26], [40, 268, 27], [34, 290, 32]]), { out: [0, 0, 1], rise: 3 }),
      // The collar.
      panel('collar', 'evaRust', sided(side, [[1, 336, -30], [22, 342, -22], [38, 334, -14], [38, 322, -20], [18, 324, -34], [1, 322, -38]]), { out: [side * 0.3, 0.3, -1], rise: 2 }),
    ]),
    strand('neck', 'evaDark', [[0, 322, 2], [0, 340, -2], [0, 352, -6]], [18, 15, 14], { sides: 8 }),
    // What you see of its neck from the cockpit.
    drum('neck_ring', 'evaSteel', 'y', [0, 351, -6], 11.4, 4),
    drum('neck_ring', 'evaDark', 'y', [0, 352, -6], 8.6, 4),
    ...[0, 1, 2, 3, 4, 5].map((i) => rivet([Math.cos(i * 1.047) * 10, 353.2, -6 + Math.sin(i * 1.047) * 10], 1, 'evaPale')),
    group('back_spikes', [0, 300, 26], backSpikes()),
  ];
}

/** A closed helmet. Its face is only plates and one round eye. */
function head() {
  const eye = [9, 378, -34];
  return group('head', NECK, [
    slab('helmet', 'evaRust', [[346, 14, 15, -6], [356, 21, 23, -6], [370, 24, 27, -5], [385, 23, 26, -4], [396, 16, 19, -3], [402, 7, 9, -2]], { cut: 0.42, keel: 2 }),
    slab('helmet_back', 'evaRustDark', [[344, 14, 12, 8], [354, 19, 17, 9], [380, 19, 18, 9], [391, 11, 11, 7]], { cut: 0.5 }),
    // Plates that overlap: over the brow, the cheeks, and a wedge in front down to the chin.
    panel('brow', 'evaRustDark', [[-25, 381, -20], [-21, 390, -21], [-4, 397, -24], [18, 396, -21], [25, 386, -20], [20, 390, -29], [-2, 388, -34], [-15, 380, -32]], { thick: 6, inset: 0.16, rise: 2 }),
    panel('face', 'evaRust', [[-21, 377, -25], [-4, 387, -31], [18, 384, -26], [21, 366, -26], [17, 350, -26], [6, 340, -30], [-6, 340, -30], [-17, 350, -26]], { thick: 7, inset: 0.5, rise: 7 }),
    ...SIDES.flatMap((side) => [
      panel('cheek', 'evaRustDark', sided(side, [[15, 368, -28], [26, 370, -12], [25, 354, -9], [18, 342, -14], [13, 348, -28]]), { out: [side * 0.8, 0, -0.6], thick: 5, rise: 2.4 }),
      drum('ear', 'evaDark', 'x', [side * 24.6, 374, -1], 7.6, 5),
      drum('ear', 'evaSteel', 'x', [side * 26, 374, -1], 4.6, 6),
      strand('face_hose', 'evaPale', [[side * 23, 366, 4], [side * 27, 352, 2], [side * 18, 341, -4]], 2.4, { sides: 8 }),
    ]),
    ...stitches([[-11, 371, -36], [-8, 364, -39], [-7, 357, -39.6]], 2.8),
    ...stitches([[0, 392, -27.8], [0, 397, -20], [0, 401.4, -11], [0, 402.6, -2]], 3.4),
    // One big round eye, on one side of its face.
    drum('eye_ring', 'evaDark', 'z', [eye[0], eye[1], eye[2] + 3], 12.4, 10),
    drum('eye_ring', 'evaPale', 'z', eye, 11, 8),
    drum('eye_ring', 'evaDark', 'z', [eye[0], eye[1], eye[2] - 3], 8.6, 4),
    blob('glow_eye', 'evaEye', [eye[0], eye[1], eye[2] - 4], [6.8, 6.8, 2.8], {}, 14),
    ...[0, 1, 2, 3, 4, 5].map((i) => rivet([eye[0] + Math.cos(i * 1.047) * 9.8, eye[1] + Math.sin(i * 1.047) * 9.8, eye[2] - 4.2], 1.1, 'evaDark')),
    // The horn.
    strand('horn', 'evaRustLight', [[5, 394, -8], [7, 409, -6], [13, 424, 1]], [6, 4.2, 0.4], { sides: 5, steps: 1 }),
    slab('horn_band', 'evaDark', [[398, 8, 8], [402, 7, 7]], { x: 5.6, z: -7 }),
  ]);
}

/** A hand with claws. The left one is open, or a fist when it holds something too. The game shows one of them. */
function hand(side) {
  const name = nameOf(side);
  const [x, y, z] = mirror(WRIST, side);
  const at = (dx, dy, dz) => [x + side * dx, y + dy, z + dz];
  const fingers = (fist) =>
    [-10, -3.4, 3.4, 10].flatMap((dz, i) => {
      const long = [0.86, 1, 0.98, 0.82][i];
      // A fist goes around HOLLOW in eva-weapon-shapes.mjs.
      const points = fist
        ? [at(4, -14, dz), at(5.4, -26, dz), at(-3, -32, dz), at(-12, -28, dz), at(-12, -20, dz)]
        : [at(3, -16, dz), at(6, -27 * long, dz * 1.15), at(2, -39 * long, dz * 1.3), at(-5, -48 * long, dz * 1.36)];
      return [
        strand('finger', i % 2 ? 'evaRust' : 'evaRustDark', points, fist ? [4.2, 4.2, 4, 3.8, 3.2] : [3.8, 3.5, 2.8, 0.7], { sides: 6, steps: 1 }),
        blob('knuckle', 'evaRustDark', points[1], [4.2, 4, 4], {}, 6),
        ...(fist ? [blob('knuckle', 'evaDark', points[2], [3.8, 3.8, 3.4], {}, 6)] : []),
      ];
    });
  const thumb = (fist) =>
    strand('thumb', 'evaRustDark', fist ? [at(1, -9, -14), at(-7, -15, -16), at(-13, -22, -14), at(-11, -30, -12)] : [at(-3, -8, -12), at(-8, -18, -19), at(-9, -30, -20)], fist ? [4.4, 4.2, 3.8, 2.6] : [4.2, 3.6, 0.7], { sides: 6, steps: 1 });
  const shape = (fist) => group(`${name}_${fist ? 'fist' : 'open'}`, [x, y, z], [...fingers(fist), thumb(fist)]);
  return group(`${name}_hand`, [x, y, z], [
    drum('wrist', 'evaDark', 'y', at(0, -1, 0), 10.5, 9),
    slab('palm', 'evaRust', [[y - 2, 7, 10], [y - 10, 7.4, 13.4], [y - 17, 5, 14]], { x: x + side * 2, z }),
    // The bright light on the back of its hand.
    drum('light_ring', 'evaDark', 'x', at(10, -10, 0), 7, 4),
    drum('glow_light', 'evaLight', 'x', at(11.6, -10, 0), 5, 3),
    shape(true),
    ...(side === 1 ? [] : [shape(false)]),
  ]);
}

function arm(side) {
  const name = nameOf(side);
  const [shoulder, elbow, wrist] = [SHOULDER, ELBOW, WRIST].map((joint) => mirror(joint, side));
  const [sx, sy, sz] = shoulder;
  const [ex, ey, ez] = elbow;
  const lower = (share) => between(elbow, wrist, share);
  /** Plates around the forearm. They open while the arm changes its weapon. */
  const flap = (number, angle) => {
    const [fx, fz] = [Math.sin(angle), Math.cos(angle)];
    const point = (share, out) => {
      const [x, y, z] = lower(share);
      return [x + fx * out, y, z + fz * out];
    };
    // Long plates that end in a point.
    const outline = [[-0.04, 0], [0.1, 9], [0.45, 11], [0.8, 7.4], [1.02, 0], [0.8, -7.4], [0.45, -11], [0.1, -9]];
    const points = outline.map(([share, wide]) => {
      const [x, y, z] = point(share, share > 0.9 ? 12 : 15);
      return [x + fz * wide, y, z - fx * wide];
    });
    return group(`${name}_flap_${number}`, point(0.12, 15), [
      panel('forearm_plate', number % 2 ? 'evaRust' : 'evaRustDark', points, { out: [fx, 0, fz], thick: 5, inset: 0.4, rise: 3.6 }),
      rivet(point(0.3, 18.8), 1.6),
      rivet(point(0.62, 18.6), 1.5),
    ]);
  };
  const upperX = (sx + ex) / 2;
  return group(`${name}_arm`, shoulder, [
    slab('shoulder', 'evaDark', [[sy - 16, 13, 14], [sy + 12, 15, 16]], { x: sx, z: sz }),
    // Two caps over the shoulder, one on top of the other.
    slab('shoulder_cap', 'evaRust', [[sy - 5, 21, 23], [sy + 12, 20, 22], [sy + 22, 12, 14]], { x: sx + side * 5, z: sz, cut: 0.38 }),
    slab('shoulder_cap', 'evaRustDark', [[sy - 24, 16, 18], [sy - 6, 19.4, 21]], { x: sx + side * 5, z: sz, cut: 0.38 }),
    panel('shoulder_plate', 'evaRustLight', [[sx + side * 26, sy + 14, sz - 14], [sx + side * 26, sy + 14, sz + 14], [sx + side * 28, sy - 6, sz + 15], [sx + side * 26, sy - 22, sz], [sx + side * 28, sy - 6, sz - 15]], { out: [side, 0, 0], thick: 5, rise: 2.4 }),
    ...[-7, 7].map((dx) => rivet([sx + side * 5 + dx, sy + 6, sz - 23], 1.8)),
    slab('upper_arm', 'evaRustDark', [[sy - 14, 11, 12], [sy - 32, 13, 14], [sy - 54, 11.6, 12.6], [ey + 8, 9, 10]], { x: upperX, z: sz }),
    panel('upper_plate', 'evaRust', [[upperX - 9, sy - 26, sz - 13], [upperX + 9, sy - 26, sz - 13], [upperX + 10, sy - 48, sz - 13], [upperX, sy - 62, sz - 12], [upperX - 10, sy - 48, sz - 13]], { rise: 3 }),
    panel('upper_plate', 'evaRust', [[upperX + side * 12, sy - 26, sz - 9], [upperX + side * 12, sy - 26, sz + 9], [upperX + side * 12, sy - 50, sz + 9], [upperX + side * 10, sy - 62, sz], [upperX + side * 12, sy - 50, sz - 9]], { out: [side, 0, 0], rise: 3 }),
    ...stitches([[upperX, sy - 34, sz - 16.4], [upperX, sy - 42, sz - 16.4]], 2.8),
    strand('matte_hose', 'evaHose', [[sx - side * 8, sy - 20, sz + 14], [sx, sy - 48, sz + 22], [ex, ey - 6, ez + 17]], 3),
    group(`${name}_forearm`, elbow, [
      drum('elbow', 'evaDark', 'x', elbow, 11, 24),
      drum('elbow_bolt', 'evaSteel', 'x', elbow, 5.6, 27),
      strand('elbow_spike', 'evaRustLight', [[ex, ey + 1, ez + 10], [ex + side * 2, ey + 9, ez + 22], [ex + side * 3, ey + 24, ez + 28]], [6, 4, 0.4], { sides: 5, steps: 1 }),
      slab('forearm', 'evaRustDark', [[ey - 8, 10, 11, 0, 0], [ey - 26, 14, 15, -1, side], [ey - 50, 13, 14, -3, side * 2], [wrist[1] + 4, 9, 10, -5, side * 2]], { x: ex, z: ez }),
      ...[1, 2, 3].map((number) => flap(number, [side * 1.35, side * 2.65, side * -1.5][number - 1])),
      hand(side),
      ...(side === 1 ? [sword(), dagger(), rail()] : [missiles(), laser()]),
    ]),
  ]);
}

function leg(side) {
  const name = nameOf(side);
  const [hip, knee, ankle] = [HIP, KNEE, ANKLE].map((joint) => mirror(joint, side));
  const [hx, hy] = hip;
  const [kx, ky, kz] = knee;
  const [ax, ay, az] = ankle;
  const shieldAt = (size, dz) => [[-16, 25], [16, 25], [18, 4], [11, -20], [0, -31], [-11, -20], [-18, 4]].map(([dx, dy]) => [kx + dx * size, ky + dy * size, kz + dz]);
  return group(`${name}_leg`, hip, [
    slab('hip', 'evaDark', [[hy - 14, 14, 15], [hy + 14, 14, 15]], { x: hx }),
    slab('thigh', 'evaRust', [[hy + 4, 15, 18, 0, side], [hy - 14, 22, 24, 0, side * 3], [hy - 50, 21, 23, -1, side * 3], [hy - 72, 17, 18, -2, side * 3], [ky + 4, 14, 15, -2, side * 3]], { x: hx }),
    // Long plates in front and outside, with a sewn seam between them.
    panel('thigh_plate', 'evaRust', sided(side, [[20, hy - 6, -21], [38, hy - 8, -21], [45, hy - 30, -21], [43, hy - 56, -21], [32, hy - 68, -19], [23, hy - 50, -23]]), { rise: 4 }),
    panel('thigh_plate', 'evaRustDark', sided(side, [[54, hy - 8, -12], [54, hy - 8, 12], [55, hy - 36, 15], [52, hy - 66, 8], [52, hy - 66, -10], [55, hy - 36, -15]]), { out: [side, 0, 0], rise: 4 }),
    strand('thigh_seam', 'evaDark', sided(side, [[17, hy - 8, -21], [19, hy - 36, -24.4], [28, hy - 68, -20]]), 1.2, { sides: 4 }),
    ...stitches(sided(side, [[17.6, hy - 18, -23.6], [18.6, hy - 28, -24.6], [19.6, hy - 38, -25], [22, hy - 48, -24.6]])),
    group(`${name}_shin`, knee, [
      drum('knee', 'evaDark', 'x', knee, 13.4, 30),
      drum('knee_bolt', 'evaSteel', 'x', knee, 7, 35),
      // The grey shield in front of its knee, with a dark field in a thick frame.
      panel('knee_shield', 'evaPale', shieldAt(1, -23), { thick: 6, inset: 0.12, rise: 3 }),
      panel('knee_field', 'evaSteel', shieldAt(0.68, -25.6), { thick: 3, inset: 0.2, rise: 1.4 }),
      ...[[-12.4, 17], [12.4, 17], [-12.6, -4], [12.6, -4]].map(([dx, dy]) => rivet([kx + dx, ky + dy, kz - 26.4], 1.4, 'evaDark')),
      // A wide cuff below the knee, sewn onto a straight, ribbed lower leg.
      slab('greave', 'evaRust', [[ky - 4, 17, 17, 1], [ky - 14, 23, 23, 2], [ky - 42, 22.6, 24, 3], [ky - 54, 19, 21, 3]], { x: kx, z: kz }),
      panel('greave_plate', 'evaRust', sided(side, [[Math.abs(kx) + 21, ky - 10, kz - 12], [Math.abs(kx) + 21, ky - 10, kz + 16], [Math.abs(kx) + 21, ky - 40, kz + 17], [Math.abs(kx) + 17, ky - 58, kz + 4], [Math.abs(kx) + 21, ky - 40, kz - 12]]), { out: [side, 0, 0], rise: 4 }),
      slab('shin', 'evaRustDark', [[ky - 46, 18, 19.4, 3], [ky - 62, 15.6, 17.4, 3], [ay + 8, 13.6, 15.4, 3]], { x: kx, z: kz }),
      ...[-10, -3.4, 3.4, 10].map((dx) => rod('shin_rib', 'evaRust', [kx + dx, ky - 54, kz - (Math.abs(dx) > 5 ? 13.6 : 15.6)], [kx + dx * 0.86, ay + 9, kz - (Math.abs(dx) > 5 ? 11.4 : 13)], 2.6, 2.4)),
      ...stitches([-13, -6.5, 0, 6.5, 13].map((dx) => [kx + dx, ky - 47, kz - (Math.abs(dx) > 10 ? 18.6 : 20.6)]), 2.4),
      strand('calf_spike', 'evaRustLight', [[kx + side * 16, ky - 30, kz + 14], [kx + side * 27, ky - 14, kz + 20], [kx + side * 32, ky + 16, kz + 24]], [9, 6.4, 0.5], { sides: 4, steps: 1 }),
      strand('calf_spike', 'evaRust', [[kx + side * 16, ky - 54, kz + 12], [kx + side * 26, ky - 42, kz + 17], [kx + side * 31, ky - 20, kz + 21]], [7.4, 5, 0.4], { sides: 4, steps: 1 }),
      ...[0, 1, 2].map((i) => box('calf_vent', 'evaDark', [kx - 9, ky - 34 - i * 9, kz + 26], [kx + 9, ky - 30 - i * 9, kz + 31])),
      group(`${name}_foot`, ankle, [
        slab('ankle', 'evaDark', [[ay - 10, 12, 13], [ay + 10, 12, 13]], { x: ax, z: az }),
        slab('foot', 'evaRustDark', [[0, 20, 31, -10], [7, 20, 31, -10], [17, 16, 23, -5], [29, 13, 14, 0]], { x: ax, z: az }),
        // Broad toe caps, like those of a boot.
        ...[-1, 0, 1].map((toe) => panel('toe', 'evaRust', [[ax + toe * 13 - 6, 17, az - 26], [ax + toe * 13 + 6, 17, az - 26], [ax + toe * 14 + 6.4, 9, az - 44], [ax + toe * 14 + 4, 2, az - 52], [ax + toe * 14 - 4, 2, az - 52], [ax + toe * 14 - 6.4, 9, az - 44]], { out: [0, 0.8, -0.5], thick: 9, rise: 2 })),
        panel('heel', 'evaRust', [[ax - 9, 20, az + 14], [ax + 9, 20, az + 14], [ax + 10, 4, az + 28], [ax - 10, 4, az + 28]], { out: [0, 0.4, 1], rise: 4 }),
        slab('sole', 'evaDark', [[0, 21, 32, -10], [3.4, 21, 32, -10]], { x: ax, z: az }),
      ]),
    ]),
  ]);
}

/** These stay round. Everything else has flat faces and hard edges. */
const ROUND = /hose|pipe|light|eye|ear|rivet|tube|missile|barrel|laser_ring|laser_coil|laser_mouth|lens|grip|knee|elbow_?b?/;
const harden = (part) => {
  if (part.boxes) return { ...part, boxes: part.boxes.map(harden) };
  return part.faces && !(ROUND.test(part.name) && !/shield|field|spike|forearm/.test(part.name)) ? { ...part, hard: true } : part;
};

export const evaParts = [
  group('hips', [0, HIP[1], 0], [
    ...hips(),
    ...SIDES.map(leg),
    group('torso', WAIST, [...torso(), head(), ...SIDES.map(arm)]),
  ]),
].map(harden);

/** A missile in the air. It flies towards -Z, and its centre is the middle. */
export const missileParts = [
  turned('missile', 'evaPale', 'z', [0, 0], [[-10, 3.3], [-9, 3.5], [8, 3.5], [10.4, 3]], { sides: 12 }),
  ...[-9, 4.6].map((z) => turned('missile_ring', 'evaRust', 'z', [0, 0], [[z - 1.2, 3.5], [z - 0.8, 3.9], [z + 0.8, 3.9], [z + 1.2, 3.5]], { sides: 12 })),
  ...[-5.6, -4].map((z) => turned('missile_line', 'evaWarning', 'z', [0, 0], [[z - 0.5, 3.6], [z + 0.5, 3.6]], { sides: 12 })),
  turned('missile_tip', 'evaWarning', 'z', [0, 0], [[-19.4, 0.3], [-18, 1.3], [-15, 2.5], [-12, 3.2], [-9.8, 3.4]], { sides: 12 }),
  // Four fins, swept back.
  ...[45, 135, 225, 315].map((degrees) => {
    const angle = (degrees * Math.PI) / 180;
    const [a, b] = [Math.cos(angle), Math.sin(angle)];
    const outline = [[3, 3], [7.8, 9.4], [8, 14], [3, 11.4]];
    return solid('fin', 'evaDark', [-0.45, 0.45].map((side) => outline.map(([out, z]) => [a * out - b * side, b * out + a * side, z])));
  }),
  turned('missile_nozzle', 'evaDark', 'z', [0, 0], [[9.6, 2.2], [11, 2.4], [13.4, 3.3], [13, 2.7], [11.6, 2]], { sides: 12 }),
  drum('glow_engine', 'evaBlade', 'z', [0, 0, 11.9], 2.2, 1),
];

/** A huge practice dummy of old boilers, about 11 metres high. */
export const giantDummyParts = [
  drum('base', 'darkIron', 'y', [0, 5, 0], 40, 10),
  drum('base_ring', 'brass', 'y', [0, 11, 0], 32, 4),
  drum('post', 'darkIron', 'y', [0, 32, 0], 9, 42),
  loft('body', 'copper', [[48, 20, 18], [58, 32, 27], [108, 36, 30], [122, 24, 20]], { square: 2.8, sides: 18 }),
  ...[62, 104].map((y) => loft('band', 'brass', [[y - 3, 35 + (y - 62) * 0.05, 30], [y + 3, 35.4 + (y - 62) * 0.05, 30.4]], { square: 2.8, sides: 18 })),
  drum('ring_red', 'red', 'z', [0, 84, -30], 22, 5),
  drum('ring_white', 'white', 'z', [0, 84, -31.4], 15, 5),
  drum('bullseye', 'red', 'z', [0, 84, -32.8], 7.4, 5),
  drum('arms', 'darkIron', 'x', [0, 112, 0], 6, 130),
  ...[-1, 1].flatMap((side) => [
    blob('fist', 'brass', [side * 66, 112, 0], [12, 13, 12], {}, 12),
    blob('shoulder', 'brass', [side * 36, 113, 0], [12, 13, 14], {}, 12),
  ]),
  drum('neck', 'darkIron', 'y', [0, 126, 0], 9, 12),
  loft('head', 'copper', [[131, 14, 14], [138, 19, 19], [158, 19, 19], [170, 10, 10], [174, 3, 3]], { sides: 16 }),
  drum('head_band', 'brass', 'y', [0, 147, 0], 20, 3),
  ...[-1, 1].map((side) => drum('eye', 'darkIron', 'z', [side * 8, 153, -17.4], 4.4, 5)),
];
