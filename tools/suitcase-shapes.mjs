// The snapping suitcase of the night train: an old suitcase of leather with teeth of brass, a red lining, and four little legs.
// Measurements are in Blockbench units: 16 units are 1 metre.
// Models look towards -Z. x is right, y is up. It stands on its legs here. The game sinks it to the floor while it sleeps.
import { blob, drum, solid, soft, strand } from './round-shapes.mjs';
import { box, group } from './shapes.mjs';

const SIDES = [-1, 1];
const softStrand = soft(strand);
/** How far its legs lift it. Also in `SuitcaseView.ts`. */
const LIFT = 3;
const [HALF_X, HALF_Z] = [7.6, 5];
/** Where both halves meet, and the hinge at the back. */
const SEAM = LIFT + 3.8;
const TOP = SEAM + 3.4;
const WALL = 0.6;
const leather = (name, color, from, to) => box(`matte_${name}`, color, from, to);

/** A box that is open on the side of the seam. `outer` is the height of its closed side. */
function half(outer) {
  const [low, high] = outer < SEAM ? [outer, SEAM] : [SEAM, outer];
  const [plateLow, plateHigh] = outer < SEAM ? [outer, outer + WALL] : [outer - WALL, outer];
  const inside = outer < SEAM ? [plateHigh, plateHigh + 0.1] : [plateLow - 0.1, plateLow];
  return [
    leather('case', 'caseLeather', [-HALF_X, plateLow, -HALF_Z], [HALF_X, plateHigh, HALF_Z]),
    ...SIDES.flatMap((side) => [
      leather('case_side', 'caseLeather', [side > 0 ? HALF_X - WALL : -HALF_X, low, -HALF_Z], [side > 0 ? HALF_X : -HALF_X + WALL, high, HALF_Z]),
      leather('case_front', 'caseLeather', [-HALF_X + WALL, low, side > 0 ? HALF_Z - WALL : -HALF_Z], [HALF_X - WALL, high, side > 0 ? HALF_Z : -HALF_Z + WALL]),
    ]),
    leather('lining', 'caseLining', [-HALF_X + WALL, inside[0], -HALF_Z + WALL], [HALF_X - WALL, inside[1], HALF_Z - WALL]),
    // Two straps around it, a rim of brass at the seam, and caps on the corners.
    ...SIDES.map((side) => leather('strap', 'caseStrap', [side * 4.2 - 0.8, low + (outer < SEAM ? -0.15 : 0.35), -HALF_Z - 0.2], [side * 4.2 + 0.8, high + (outer < SEAM ? -0.35 : 0.15), HALF_Z + 0.2])),
    ...SIDES.flatMap((x) => SIDES.map((z) => box('corner', 'caseBrass', cornerOf(x, z, low, high, outer)[0], cornerOf(x, z, low, high, outer)[1]))),
  ];
}

function cornerOf(x, z, low, high, outer) {
  const out = 0.25;
  const size = 1.7;
  const [from, to] = outer < SEAM ? [low - 0.12, low + size] : [high - size, high + 0.12];
  const span = (side, reach) => (side > 0 ? [reach - size, reach + out] : [-reach - out, -reach + size]);
  const [[x0, x1], [z0, z1]] = [span(x, HALF_X), span(z, HALF_Z)];
  return [[x0, from, z0], [x1, to, z1]];
}

/** A pointed tooth on the seam. `way` is 1 if it points up. */
function tooth([x, z], way, long) {
  const square = (y, size) => [[-size, -size], [size, -size], [size, size], [-size, size]].map(([dx, dz]) => [x + dx, y, z + dz]);
  return solid('tooth', 'caseTooth', [square(SEAM - way * 0.8, 0.62), square(SEAM + way * long, 0.08)]);
}

/** Along the front and both sides. The upper ones fit between the lower ones. */
function teeth(way) {
  const inset = WALL + 0.35;
  const shift = way > 0 ? 0 : 0.95;
  const front = Array.from({ length: 7 }, (_, i) => [-5.7 + shift + i * 1.9, -HALF_Z + inset]).filter(([x]) => x < 6.4);
  const beside = SIDES.flatMap((side) => [-2.4, -0.4, 1.6].map((z) => [side * (HALF_X - inset), z + shift]));
  return [...front, ...beside].map((at, i) => tooth(at, way, i % 3 === 0 ? 2.3 : 1.7));
}

function lid() {
  return group('lid', [0, SEAM, HALF_Z - 0.3], [
    ...half(TOP),
    ...teeth(-1),
    // Deep in the lid, so that nobody sees them while it is shut.
    group('eyes', [0, SEAM + 1.6, -2], SIDES.map((side) => blob('glow_eye', 'caseEye', [side * 2.8, SEAM + 1.7, -2.4], [1.1, 0.9, 0.9], {}, 10))),
    ...SIDES.map((side) => drum('eye_ring', 'caseBrass', 'y', [side * 2.8, SEAM + 2.4, -2.4], 1.4, 0.5)),
    // Stickers of the places where it has been.
    leather('sticker', 'white', [-1.9, TOP, -2.6], [1.1, TOP + 0.08, 0.2]),
    leather('sticker_stripe', 'caseLining', [-1.9, TOP + 0.02, -1.6], [1.1, TOP + 0.12, -0.9]),
    drum('matte_sticker_round', 'caseTeal', 'y', [1.4, TOP + 0.04, 2.6], 1.3, 0.12),
  ]);
}

function front() {
  const z = -HALF_Z - 0.2;
  return [
    strand('handle', 'caseStrap', [[-2, LIFT + 2.4, z], [-1.7, LIFT + 2.7, z - 1.2], [1.7, LIFT + 2.7, z - 1.2], [2, LIFT + 2.4, z]], 0.42, { steps: 2, sides: 6 }),
    ...SIDES.flatMap((side) => [
      box('handle_foot', 'caseBrass', [side * 2 - 0.6, LIFT + 1.8, z - 0.15], [side * 2 + 0.6, LIFT + 3, z + 0.3]),
      box('latch', 'caseBrass', [side * 4.2 - 0.6, SEAM - 1.5, z - 0.3], [side * 4.2 + 0.6, SEAM - 0.1, z + 0.2]),
    ]),
  ];
}

function tongue() {
  return group('tongue', [0, LIFT + 1.2, 1], [
    softStrand('tongue', 'caseTongue', [[0, LIFT + 1, 2.6], [0, LIFT + 2.6, -2], [0, SEAM - 0.1, -5], [0, LIFT + 2.4, -7.6], [0, LIFT + 1, -8.4]], [[1.5, 0.3], [1.6, 0.35], [1.6, 0.3], [1.5, 0.3], [0.6, 0.2]], { steps: 3 }),
  ]);
}

function leg(side, isFront) {
  const [x, z] = [side * 5.4, isFront ? -3 : 3];
  return group(`${isFront ? 'front' : 'back'}_${side > 0 ? 'right' : 'left'}_leg`, [x, LIFT + 0.4, z], [
    drum('hip', 'caseBrass', 'x', [x, LIFT, z], 0.8, 1.3),
    strand('leg', 'caseBrass', [[x, LIFT, z], [x + side * 0.7, 1.7, z - 0.3], [x + side * 0.5, 0.5, z]], [0.55, 0.42, 0.45], { sides: 6 }),
    blob('foot', 'caseTooth', [x + side * 0.5, 0.42, z - 0.5], [0.8, 0.42, 1.1], {}, 8),
  ]);
}

export const suitcaseParts = [
  group('body', [0, LIFT, 0], [...half(LIFT), ...teeth(1), ...front(), tongue(), lid()]),
  ...SIDES.flatMap((side) => [leg(side, true), leg(side, false)]),
];
