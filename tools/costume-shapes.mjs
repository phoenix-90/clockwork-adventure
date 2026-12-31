// More outfits for the player: the plate suit, overalls, the ball gown, the doctor's robe, the sky captain's coat, the
// explorer outfit, the tweed suit, the raincoat and the jester suit. How the names of the groups work is explained in
// outfit-shapes.mjs.
import { ANKLE, ARM_X, CHEST, CHESTS, ELBOW, KNEE, LEG_X, onVest, SHOULDER, SIDES, WAIST } from './body-basics.mjs';
import { around, button, cloth, coatPiece, cuffOn, edges, forBoth, inOutfit, lapels, lowerSleeve, onCoat, openAt, ROUND, SEAM, sizeAt, underCoat, upperSleeve } from './cloth-basics.mjs';
import { blob, drum, loft, shell, soft, strand, torus } from './round-shapes.mjs';
import { box, group } from './shapes.mjs';

const softLoft = soft(loft);
const softBlob = soft(blob);
const softStrand = soft(strand);
const softShell = soft(shell);
const nameOf = (side) => (side < 0 ? 'left' : 'right');
const trousers = (name, pivot, parts) => group(`trousers_${name}`, pivot, parts);

/** A coat that is closed all around, for a `loft`. */
const closed = (levels) => levels.map((level) => level.slice(0, 4));
/** A band around such a coat, from one height to another. */
function girdle(make, name, color, levels, low, high, out = 0.12) {
  const rows = [[low, out - 0.1], [low + 0.1, out], [high - 0.1, out], [high, out - 0.1]];
  return make(name, color, rows.map(([y, more]) => {
    const [wide, deep, ahead] = sizeAt(levels, y);
    return [y, wide + more, deep + more, ahead];
  }), ROUND);
}
/** A flat strip across a coat: `turns` are in degrees from the front. */
const strip = (make, name, color, levels, y, turns, size, out = 0.06) => make(name, color, turns.map((turn) => onCoat(levels, y, turn, out)), size, { flat: true });
/** A pocket with a flap and a button. */
const pocket = (levels, y, turn, [wide, tall], color = 'plain') => [
  strip(softStrand, 'pocket', color, levels, y, [turn - wide, turn, turn + wide], [tall, 0.13], 0.08),
  strip(softStrand, 'pocket_flap', 'plainShade', levels, y + tall * 0.75, [turn - wide - 1, turn, turn + wide + 1], [tall * 0.36, 0.13], 0.17),
];
/** A shirt that fits the body. */
const shirt = (gender, color) => [
  softLoft('chest_shirt', color, CHESTS[gender], ROUND),
  ...(gender === 'female' ? SIDES.map((side) => softBlob('bust', color, [side * 1.35, 19.1, -1.55], [1.5, 1.35, 1])) : []),
];
const onShirt = (gender, x, y, out = 0.12, side = -1) => [x, y, onVest(gender, x, y, side) + side * out];

// The plate suit of the knight.

const PLATE = [[14.4, 0], [15.6, 0], [17.4, 0], [19.4, 0], [20.9, 0], [21.9, 0], [22.7, 0]];

const plateBody = () => [
  ...forBoth('plate', (gender) => {
    const levels = around(gender, 0.62, PLATE);
    const front = (y, out) => onCoat(levels, y, 0, out);
    return [
      softLoft('mail', 'gunmetal', closed(around(gender, 0.32, [[12.4, 0], [13.6, 0], [15, 0], [16.4, 0]])), ROUND),
      cloth('plate', WAIST, [
        loft('breast_plate', 'plain', closed(levels), { ...ROUND, sides: 22 }),
        // Two plates over the belly, that slide over each other.
        ...[[13.5, 14.5, 0.62], [14.3, 15.4, 0.74]].map(([low, high, out]) => girdle(loft, 'belly_plate', 'plainShade', around(gender, 0, [[12.8, 0], ...PLATE]), low, high, out)),
        strand('keel', 'plainShade', [front(21, 0.02), front(19.2, 0.22), front(17.2, 0.16), front(15.4, 0.02)], [[0.12, 0.08], [0.3, 0.2], [0.26, 0.18], [0.12, 0.08]]),
        loft('gorget', 'plain', [[21.7, 3.05, 2.45, 0.15], [22.4, 2.5, 2.25, 0.15], [23.3, 1.95, 1.9, 0.1], [23.6, 1.95, 1.9, 0.1], [23.6, 1.6, 1.6, 0.1]], { sides: 18 }),
      ]),
      loft('gorget_rim', 'gold', [[23.45, 1.94, 1.89, 0.1], [23.5, 2.08, 2.03, 0.1], [23.72, 2.08, 2.03, 0.1], [23.78, 1.9, 1.86, 0.1]], { sides: 18 }),
      // Edges of brass over the chest.
      ...SIDES.map((side) => strand('plate_edge', 'gold', [[21.4, 34], [19.8, 30], [18, 32], [16.4, 42]].map(([y, turn]) => onCoat(levels, y, side * turn, 0.04)), [0.13, 0.08], { flat: true })),
      ...SIDES.flatMap((side) => [[20.6, 48], [17.2, 58]].map(([y, turn]) => blob('rivet', 'gold', onCoat(levels, y, side * turn, 0.04), 0.17, {}, 6))),
      softLoft('coat_belt', 'strap', [[12.75, 4.1, 2.7], [12.85, 4.24, 2.84], [13.5, 4.24, 2.84], [13.6, 4.1, 2.7]], ROUND),
      drum('belt_buckle', 'gold', 'z', [0, 13.18, -2.9], 0.66, 0.3),
    ];
  }),
];

/**
 * [height, half width, half depth, where it starts in front in degrees]. Whatever hangs in front of the thighs has room
 * for the dash legs.
 */
const TASSETS = [[13.3, 4, 2.7, 12], [12, 4.6, 3.45, 13], [10.4, 5, 3.9, 15]];
const TASSETS_LOW = [[10.9, 4.84, 3.72, 18], [9.4, 5.12, 4.12, 21], [8, 5.24, 4.3, 27]];
const metalPiece = (side, levels, from, to, inside) =>
  [['tasset', 'plain', 0, 0], ['tasset_rim', 'gold', 0.05, 1]].map(([name, color, out, rim]) => {
    const rows = rim ? [0.16, 0].map((share) => levels.at(-1).map((value, i) => value + (levels.at(-2)[i] - value) * share)) : levels;
    return shell(name, color, rows.map((level) => [level[0], level[1] + out - inside, level[2] + out - inside, 0, side * from(level), side * to]), { ...ROUND, sides: 8, thickness: 0.2 });
  });

/** Layers of round plates over the shoulder, and a tube around the arm. */
const plateArm = (side, pivot) => {
  const x = side * ARM_X;
  return [
    softLoft('mail_sleeve', 'gunmetal', [[22.6, 1, 1], [21.4, 1.52, 1.56], [19.8, 1.38, 1.44], [18.4, 1.28, 1.36], [17.2, 1.18, 1.22], [16.9, 0.9, 0.9]], { x }),
    cloth(`${nameOf(side)}plate`, pivot, [
      loft('arm_plate', 'plain', [[17.9, 1.3, 1.38], [18, 1.44, 1.52], [19.6, 1.56, 1.66], [19.8, 1.4, 1.5]], { x }),
      loft('shoulder_low', 'plainShade', [[19.4, 1.72, 1.82, 0, side * 0.12], [19.5, 1.9, 2, 0, side * 0.12], [20.7, 1.84, 1.94, 0, side * 0.08]], { x, sides: 14 }),
      loft('shoulder_plate', 'plain', [[20.4, 2, 2.14, 0, side * 0.12], [20.5, 2.16, 2.3, 0, side * 0.12], [21.8, 2.08, 2.2, 0, side * 0.05], [22.9, 1.56, 1.7, 0, -side * 0.1], [23.5, 0.8, 0.9, 0, -side * 0.15], [23.6, 0.2, 0.2, 0, -side * 0.15]], { x, sides: 16 }),
    ]),
    loft('shoulder_rim', 'gold', [[20.32, 2.08, 2.22], [20.4, 2.24, 2.38], [20.62, 2.24, 2.38], [20.7, 2.08, 2.22]], { x: x + side * 0.12, sides: 16 }),
    blob('shoulder_bolt', 'gold', [x + side * 1.9, 21.9, 0], [0.3, 0.42, 0.42], {}, 8),
  ];
};
const plateForearm = (side, pivot) => {
  const x = side * ARM_X;
  return [
    softLoft('mail_low', 'gunmetal', [[18, 0.9, 0.95], [17, 1.1, 1.16], [15, 0.95, 1], [13.9, 0.8, 0.86]], { x }),
    cloth(`${nameOf(side)}platelow`, pivot, [
      blob('elbow_plate', 'plain', [x + side * 0.1, 17.5, 0.12], [1.5, 1.05, 1.62], {}, 12),
      loft('forearm_plate', 'plain', [[14, 1.3, 1.36], [14.1, 1.44, 1.5], [15, 1.26, 1.34], [16.4, 1.4, 1.48], [16.6, 1.24, 1.32]], { x, sides: 14 }),
    ]),
    drum('elbow_bolt', 'gold', 'x', [x + side * 1.5, 17.5, 0.12], 0.46, 0.3),
    cuffOn(side, 'gold', 13.92, 14.2, 1.5, loft),
  ];
};
/** Around the shin, over the knee and over the foot. */
const plateShin = (side, pivot) => {
  const x = side * LEG_X;
  return [
    softLoft('mail_shin', 'gunmetal', [[1.6, 0.95, 1.05, 0.05], [3.4, 1.05, 1.15, 0.1], [6.8, 1.15, 1.25]], { x }),
    cloth(`${nameOf(side)}greave`, pivot, [
      loft('greave', 'plain', [[1.7, 1.24, 1.36, 0.05], [1.9, 1.32, 1.44, 0.05], [3.2, 1.24, 1.38, 0.1], [5, 1.5, 1.68, 0.16], [6.2, 1.52, 1.62, 0.05], [6.4, 1.36, 1.46, 0.05]], { x, sides: 14 }),
      blob('knee_plate', 'plain', [x, 7.15, -0.5], [1.44, 1.2, 1.36], {}, 12),
      strand('greave_edge', 'plainShade', [[x, 6, -1.64], [x, 4.4, -1.6], [x, 2.2, -1.42]], [0.16, 0.12], { flat: true, around: [x, 0] }),
    ]),
    loft('greave_rim', 'gold', [[6.1, 1.48, 1.6, 0.05], [6.2, 1.62, 1.74, 0.05], [6.46, 1.62, 1.74, 0.05], [6.54, 1.46, 1.58, 0.05]], { x, sides: 14 }),
    ...SIDES.map((way) => drum('knee_bolt', 'gold', 'x', [x + way * 1.42, 7.15, -0.4], 0.44, 0.24)),
  ];
};
const plateFoot = (side, pivot) => {
  const x = side * LEG_X;
  return [
    cloth(`${nameOf(side)}sabaton`, pivot, [
      loft('sabaton', 'plain', [[0.42, 1.26, 2.4, -0.78], [0.95, 1.28, 2.38, -0.78], [1.42, 1.18, 2.02, -0.52], [1.95, 1.08, 1.42, -0.06], [2.3, 0.9, 1, 0.05]], { x, square: 2.3, sides: 16 }),
      ...[[-2.3, 0.98], [-1.5, 1.35]].map(([z, y]) => strand('sabaton_edge', 'plainShade', [[x - 1.12, y - 0.5, z + 0.25], [x, y + 0.24, z], [x + 1.12, y - 0.5, z + 0.25]], [0.13, 0.1], { flat: true, around: [x, 0] })),
    ]),
  ];
};

// The overalls of the stoker: a bib with straps over a shirt.

const BIB = [[12.3, 0], [13.6, 0], [15, 0], [15.6, 0], [17.4, 0], [19.4, 0], [20.9, 0], [21.9, 0], [22.7, 0]];

const overallsBody = () =>
  forBoth('overalls', (gender) => {
    const levels = around(gender, 0.34, BIB);
    const wide = { female: 40, male: 36 }[gender];
    const bib = [[15, 100], [15.8, 74], [16.8, 50], [18, wide], [20.2, wide - 2]];
    const row = ([y, half]) => {
      const [w, d, ahead] = sizeAt(levels, y);
      const bust = gender === 'female' && y > 16.5 ? 0.42 : 0;
      return [y, w, d + bust, ahead, -half, half];
    };
    const top = (side, y, out = 0.2) => onCoat(levels, y, side * (wide - 9), out + (gender === 'female' && y > 17.5 ? 0.4 : 0));
    return [
      ...shirt(gender, 'shirt'),
      cloth('overalls', WAIST, [
        softLoft('overalls_waist', 'plain', closed(around(gender, 0.34, [[12.3, 0], [13.6, 0], [15.1, 0], [15.3, 0]])), ROUND),
        softShell('bib', 'plain', bib.map(row), { ...ROUND, sides: 16, thickness: 0.24 }),
        softShell('bib_edge', 'plainShade', [[19.75, wide - 2], [20.35, wide - 2]].map(row).map(([y, w, d, ...rest]) => [y, w + 0.07, d + 0.07, ...rest]), { ...ROUND, sides: 14, thickness: 0.34 }),
        ...SIDES.map((side) =>
          softStrand('overalls_strap', 'plainShade', [top(side, 20, 0.16), top(side, 21, 0.16), [side * 2.35, 22.4, -0.9], [side * 2.3, 22.65, 0.4], onShirt(gender, side * 1.9, 21.2, 0.16, 1), onShirt(gender, side * 0.6, 18, 0.16, 1), onShirt(gender, -side * 1.6, 14.8, 0.3, 1)], [0.42, 0.11], { flat: true }),
        ),
        softStrand('bib_pocket', 'plainShade', [-15, 0, 15].map((turn) => onCoat(levels, 18.2, turn, 0.12 + (gender === 'female' ? 0.42 : 0))), [0.82, 0.12], { flat: true }),
      ]),
      ...SIDES.map((side) => button(top(side, 19.9, 0.36), 0.32)),
      // A small wrench looks out of the pocket.
      strand('pocket_wrench', 'steel', [18.6, 19.6].map((y) => onCoat(levels, y, 9, 0.3 + (gender === 'female' ? 0.42 : 0))), 0.13, { steps: 1 }),
      blob('pocket_wrench_head', 'steel', onCoat(levels, 19.75, 9, 0.3 + (gender === 'female' ? 0.42 : 0)), [0.32, 0.26, 0.14], {}, 6),
      softLoft('coat_belt', 'strap', [[12.9, 3.96, 2.56], [13, 4.08, 2.68], [13.8, 4.06, 2.66], [13.9, 3.92, 2.52]], ROUND),
      box('belt_buckle', 'armBrass', [-0.65, 12.8, -2.95], [0.65, 14, -2.6]),
      softBlob('pouch', 'leather', [-3.2, 12.6, -1.95], [0.95, 1.05, 0.75]),
      strand('belt_wrench', 'iron', [[3.5, 13.7, -1.9], [3.6, 11.6, -2.1], [3.6, 10.2, -2.2]], [0.24, 0.24, 0.2], { steps: 1 }),
      blob('belt_wrench_head', 'iron', [3.5, 14.1, -1.85], [0.55, 0.6, 0.26], {}, 8),
    ];
  });

/** A sleeve that is rolled up over the elbow, and the bare arm below it. */
const rolledSleeve = (side, color) =>
  softLoft('sleeve_roll', color, [[16.3, 1.15, 1.2], [16.45, 1.42, 1.48], [17, 1.45, 1.52], [17.15, 1.3, 1.36], [17.3, 1.42, 1.48], [17.9, 1.35, 1.42], [18.1, 1, 1]], { x: side * ARM_X });

// The ball gown of the doll.

const GOWN = [[12.8, 0], [13.6, 0], [15.6, 0], [17.4, 0], [19.4, 0], [20.6, 0], [21.4, 0]];

const gownBody = () =>
  forBoth('gown', (gender) => {
    const levels = around(gender, 0.3, GOWN);
    const bust = gender === 'female' ? [softBlobs(1.62, 1.42, 1.12)] : [];
    const middle = (y, out) => onShirt(gender, 0, y, out);
    return [
      softLoft('chest_shirt', 'shirt', CHESTS[gender], ROUND),
      cloth('gown', WAIST, [
        softLoft('bodice', 'plain', closed(levels), ROUND),
        ...bust.flat(),
        softStrand('bodice_seam', 'plainShade', [20.6, 18, 15.4, 13.4].map((y) => onCoat(levels, y, 180, 0.03)), [0.14, 0.08], { flat: true }),
        softLoft('sash', 'plainShade', [[12.8, 3.98, 2.6], [12.95, 4.12, 2.74], [13.6, 4, 2.64], [14.1, 3.62, 2.36], [14.2, 3.4, 2.2]], ROUND),
        // A large bow on the back.
        ...SIDES.map((side) => softBlob('sash_bow', 'plain', [side * 1.5, 13.9, 3.1], [1.5, 0.95, 0.5], { rotation: [0, 0, side * 14] })),
        softBlob('sash_knot', 'plainShade', [0, 13.8, 3.25], [0.55, 0.6, 0.45], {}, 8),
      ]),
      // A panel with laces in front.
      softStrand('stomacher', 'shirt', [middle(20.9, 0.2), middle(19.2, 0.42), middle(17, 0.4), middle(14.6, 0.44)], [[1.35, 0.14], [1.2, 0.14], [0.8, 0.14], [0.3, 0.14]]),
      ...[19.9, 18.6, 17.3, 16].map((y, i) => strand('lacing', 'gold', [-1, 0, 1].map((x) => [x * (0.95 - i * 0.16), y + Math.abs(x) * 0.3, middle(y, 0.6)[2]]), 0.075, { steps: 1, sides: 5 })),
      // Lace around the neck line.
      softStrand('neck_lace', 'glove', Array.from({ length: 33 }, (_, i) => {
        const at = onCoat(levels, 21.35, (i / 32) * 360, 0.02);
        return [at[0], at[1] + (i % 2 ? 0.14 : -0.14), at[2]];
      }), [0.36, 0.14], { flat: true, steps: 1, sides: 6 }),
      blob('brooch', 'red', middle(21.1, 0.42), [0.36, 0.44, 0.2], {}, 8),
      torus('brooch_ring', 'gold', 'z', middle(21.1, 0.4), 0.42, 0.1, 0.1, { sides: 12 }),
    ];
  });
const softBlobs = (wide, tall, deep) => SIDES.map((side) => softBlob('bust', 'plain', [side * 1.35, 19.1, -1.6], [wide, tall, deep]));

const SKIRT = [[13.5, 3.75, 2.45, 16], [12, 4.7, 3.7, 24], [9, 5.35, 4.7, 30], [6, 6, 5.5, 34], [3, 6.6, 6.2, 37]];
/** How far each half goes past the middle, so that no gap opens between them. */
const PAST_MIDDLE = 24;
/** The left half is inside the right one. */
const petticoat = (side) => SKIRT.map(([y, wide, deep]) => [y - 0.35, wide - (side < 0 ? 0.48 : 0.26), deep - (side < 0 ? 0.48 : 0.26), -PAST_MIDDLE]);
/** The skirt opens in front over layers of lace. */
const skirtFront = (side, pivot) => [
  cloth(`${nameOf(side)}skirtfront`, pivot, coatPiece('skirt_front', side, SKIRT, (level) => level[3], SEAM.front)),
  ...coatPiece('petticoat', side, petticoat(side), () => -PAST_MIDDLE, SEAM.front - 30, 0, { color: 'glove', hemColor: 'shirt' }),
  ...[9.6, 6.6].map((y) => {
    const [wide, deep] = sizeAt(petticoat(side).reverse(), y);
    return softShell('frill', 'shirt', [[y - 0.5, wide + 0.16, deep + 0.16, 0, side * -PAST_MIDDLE, side * 58], [y + 0.4, wide + 0.04, deep + 0.04, 0, side * -PAST_MIDDLE, side * 58]], { ...ROUND, sides: 8, thickness: 0.2 });
  }),
  strand('skirt_edge', 'gold', SKIRT.map((level) => onPiece(level, side * (level[3] + 1), 0.05)), [0.13, 0.08], { flat: true }),
];
/** A place on a piece of a coat. */
const onPiece = ([y, wide, deep], turn, out) => onCoat([[y - 1, wide, deep], [y + 1, wide, deep]], y, turn, out);

// The long robe of the plague doctor.

const ROBE = [[12.7, 0], [13.6, 0], [14.6, 0], [15.6, 0], [17.4, 0], [19.4, 0], [20.9, 0], [21.9, 0], [22.7, 0]];

const robeBody = () => [
  ...forBoth('robe', (gender) => {
    const levels = around(gender, 0.6, ROBE);
    const mantle = around(gender, 0.98, ROBE);
    return [
      cloth('robe', WAIST, [
        softLoft('coat', 'plain', closed(levels), { ...ROUND, sides: 26 }),
        softStrand('coat_edge', 'plainShade', [18.4, 17, 14.8, 12.8].map((y) => onCoat(levels, y, 0, 0.05)), [0.34, 0.1], { flat: true }),
        // A short cape around the shoulders, with a point in front and behind.
        softLoft('mantle', 'plainShade', [[18.6, 4.95, 3.2, -0.1], [18.75, 5.1, 3.35, -0.1], [20.4, 5.05, 3.25], [21.8, 4.25, 2.8, 0.08], [22.7, 2.9, 2.3, 0.15], [23, 2.1, 1.9, 0.15]], { ...ROUND, sides: 24 }),
        softLoft('robe_collar', 'plain', [[22.5, 2.2, 2, 0.12], [23, 2.05, 1.95, 0.1], [24.1, 1.95, 1.95, 0.05], [24.1, 1.6, 1.6, 0.05]], { sides: 18 }),
      ]),
      ...[13.9, 15.1, 16.3, 17.5].map((y) => button(onCoat(levels, y, 0, 0.18), 0.2)),
      drum('mantle_clasp', 'gold', 'z', onCoat(mantle, 21.3, 0, 0.1), 0.62, 0.34),
      blob('mantle_jewel', 'verdigris', onCoat(mantle, 21.3, 0, 0.3), [0.36, 0.36, 0.2], {}, 8),
      softLoft('coat_belt', 'strap', [[12.9, 4.24, 2.84], [13, 4.36, 2.96], [13.7, 4.34, 2.94], [13.8, 4.22, 2.82]], ROUND),
      box('belt_buckle', 'armBrass', [-0.6, 12.8, -3.16], [0.6, 13.9, -2.86]),
      // Small bottles with medicine.
      ...[[-38, 'tankGreen'], [-56, 'potion'], [40, 'monocle']].flatMap(([turn, color]) => {
        const [x, , z] = onCoat(levels, 13, turn, 0.95);
        return [
          loft('glow_bottle', color, [[11.7, 0.34], [11.8, 0.44], [12.7, 0.44], [12.95, 0.24]], { x, z, sides: 8 }),
          loft('bottle_neck', 'canvas', [[12.9, 0.2], [13.35, 0.24]], { x, z, sides: 8 }),
          torus('bottle_ring', 'gold', 'y', [x, 12.3, z], 0.44, 0.08, 0.1, { sides: 10 }),
        ];
      }),
    ];
  }),
];
const ROBE_LONG = [[13.2, 4.2, 2.84, 0.5], [12, 4.62, 3.45, 0.5], [9, 5.15, 4.2, 1], [6, 5.5, 4.75, 2], [2.3, 5.9, 5.25, 4]];

// The coat of a sky captain: wide lapels, brass everywhere, and epaulettes with fringes.

const CAPTAIN = [[12.7, 24], [13.6, 20], [14.6, 17], [15.6, 16], [17.4, 17], [19.4, 21], [20.9, 28], [21.9, 38], [22.7, 50]];

const captainBody = () => [
  ...forBoth('captain', (gender) => {
    const levels = around(gender, 0.66, CAPTAIN);
    return [
      ...underCoat(gender, 'crownRed'),
      // Frills of the shirt.
      ...[21.9, 21, 20.1, 19.2].map((y, i) => softBlob('jabot', i % 2 ? 'shirt' : 'glove', onShirt(gender, 0, y, 0.34), [0.95 - i * 0.1, 0.55, 0.3], {}, 8)),
      cloth('captain', WAIST, [
        softShell('coat', 'plain', levels, { ...ROUND, sides: 26, thickness: 0.3 }),
        ...lapels(levels, [[14.4, 0.3], [16.2, 0.75], [17.8, 1.05], [19.6, 1.3], [21.2, 1.25], [22.3, 0.6]]),
        softShell('coat_collar', 'plain', [[21.9, 3.15, 2.35, 0.2, 46, 314], [22.8, 2.6, 2.3, 0.3, 44, 316], [23.9, 2.6, 2.5, 0.42, 52, 308]], { sides: 20, thickness: 0.32 }),
      ]),
      shell('collar_edge', 'gold', [[23.82, 2.64, 2.54, 0.42, 51, 309], [24, 2.67, 2.57, 0.43, 52, 308]], { sides: 20, thickness: 0.4 }),
      ...edges('coat_edge', 'gold', levels, [12.8, 14.6, 17.4, 19.4, 21.2], [0.12, 0.07], 0.05, strand),
      // Loops of cord with a button at each end.
      ...[14.6, 16.2, 17.8, 19.4].flatMap((y) => SIDES.flatMap((side) => [
        strand('coat_loop', 'gold', [0, 9, 20].map((more) => onCoat(levels, y, side * (openAt(levels, y) + 7 + more), 0.3)), [0.12, 0.08], { flat: true }),
        button(onCoat(levels, y, side * (openAt(levels, y) + 29), 0.12), 0.27),
      ])),
      softLoft('sash', 'crownRed', [[12.7, 3.98, 2.58], [12.85, 4.12, 2.72], [13.9, 4.06, 2.68], [14.05, 3.9, 2.54]], ROUND),
      softLoft('coat_belt', 'strap', [[13.1, 4.36, 2.96], [13.15, 4.42, 3.02], [13.65, 4.42, 3.02], [13.7, 4.34, 2.94]], ROUND),
      box('belt_buckle', 'gold', [-0.85, 12.75, -3.24], [0.85, 14.05, -2.9]),
      box('belt_buckle_hole', 'strap', [-0.5, 13.08, -3.32], [0.5, 13.72, -3]),
    ];
  }),
];
const goldEdge = (side, levels) => strand('tail_edge', 'gold', levels.map((level) => onPiece(level, side * (level[3] + 1), 0.05)), [0.13, 0.08], { flat: true });
const CAPTAIN_LONG = [[13.2, 4.2, 2.86, 24], [12, 4.66, 3.5, 27], [9, 5.2, 4.25, 34], [6.4, 5.6, 4.75, 42], [4.2, 5.85, 5.05, 48]];

// The explorer: a shirt with pockets, rolled up sleeves and a bottle at a strap.

const explorerBody = () =>
  forBoth('explorer', (gender) => {
    const levels = around(gender, 0.16, [[12.4, 0], [13.6, 0], [15.6, 0], [17.4, 0], [19.4, 0], [20.9, 0], [21.9, 0], [22.7, 0]]);
    const at = (x, y, out) => onShirt(gender, x, y, out);
    const strap = (side) => [0, 0.25, 0.5, 0.75, 1].map((t) => onShirt(gender, -(2.4 - t * 5.1), 21.7 - t * 7.6, 0.34, side));
    const patch = (side, y, tall, out, color) => softStrand('chest_pocket', color, [0.75, 1.7, 2.6].map((x) => at(side * x * (gender === 'female' ? 0.86 : 1), y, out)), [tall, 0.12], { flat: true });
    return [
      cloth('explorer', WAIST, [
        softLoft('shirt', 'plain', closed(levels), ROUND),
        ...(gender === 'female' ? softBlobs(1.6, 1.42, 1.1) : []),
        softStrand('shirt_edge', 'plainShade', [21.8, 20, 18, 16, 14.2].map((y) => at(0, y, gender === 'female' && y > 17.6 && y < 20.4 ? 0.34 : 0.24)), [0.34, 0.09], { flat: true }),
        ...SIDES.flatMap((side) => [
          patch(side, 18.7, 0.95, 0.3, 'plain'),
          patch(side, 19.4, 0.36, 0.4, 'plainShade'),
          softStrand('shirt_collar', 'plain', [[side * 0.3, 22.4, -1.95], [side * 1.2, 22.7, -1.85], [side * 1.95, 23, -0.6], [side * 1.7, 23.1, 1], [0, 23.2, 1.75]], [[0.12, 0.12], [0.62, 0.14], [0.55, 0.16], [0.5, 0.16], [0.5, 0.16]]),
          // Large pockets below the belt.
          ...pocket(around(gender, 0.34, [[11.4, 0], [13, 0]]), 12, side * 42, [16, 0.8]),
        ]),
        softLoft('shirt_low', 'plain', [[11.2, 3.86, 2.44], [11.4, 3.98, 2.56], [13.2, 3.8, 2.4]], ROUND),
      ]),
      ...[20.9, 17.2, 15.4].map((y) => button(at(0, y, 0.34), 0.18)),
      ...SIDES.map((side) => button(at(side * 1.7 * (gender === 'female' ? 0.86 : 1), 19.25, 0.5), 0.17)),
      softStrand('bottle_strap', 'strap', [...strap(-1), [3.75, 13.4, 0], ...strap(1).reverse(), [-2.5, 22.45, 0.2], strap(-1)[0]], [0.34, 0.1], { flat: true }),
      // The bottle hangs behind the hip.
      drum('bottle', 'verdigris', 'z', [2.2, 12.3, 3.1], 1.35, 0.95),
      torus('bottle_edge', 'armBrass', 'z', [2.2, 12.3, 3.55], 1.06, 0.12, 0.1, { sides: 16 }),
      drum('bottle_cap', 'gold', 'y', [2.2, 13.85, 3.1], 0.34, 0.5),
      softLoft('coat_belt', 'strap', [[12.9, 3.86, 2.46], [13, 3.98, 2.58], [13.8, 3.96, 2.56], [13.9, 3.84, 2.44]], ROUND),
      box('belt_buckle', 'armBrass', [-0.65, 12.8, -2.85], [0.65, 14, -2.5]),
      drum('compass', 'gold', 'z', [-1.9, 13.2, -2.75], 0.62, 0.34),
      drum('compass_dial', 'crownDial', 'z', [-1.9, 13.2, -2.9], 0.46, 0.14),
    ];
  });

// The tweed suit of the professor.

const TWEED = [[11.7, 26], [12.6, 16], [13.6, 11], [14.6, 9], [15.6, 8], [17.4, 13], [19.4, 18], [20.9, 25], [21.9, 36], [22.7, 50]];

const tweedBody = () => [
  ...forBoth('tweed', (gender) => {
    const levels = around(gender, 0.62, TWEED);
    const chain = around(gender, 0.42, TWEED);
    const check = (name, points) => softStrand(name, 'plainMid', points, [0.07, 0.05], { flat: true, steps: 1, sides: 4 });
    return [
      ...underCoat(gender, 'leather'),
      strand('watch_chain', 'gold', [onCoat(chain, 16.4, 0), onCoat(chain, 15.5, 6), onCoat(chain, 15.9, 12)], 0.08, { sides: 5 }),
      cloth('tweed', WAIST, [
        softShell('coat', 'plain', levels, { ...ROUND, sides: 28, thickness: 0.28 }),
        ...lapels(levels, [[16, 0.1], [17.6, 0.7], [19.6, 1.1], [21.2, 1.1], [22.3, 0.55]]),
        // The checks of the cloth.
        ...[...SIDES.flatMap((side) => [44, 72, 100, 128, 156].map((turn) => turn * side)), 180].map((turn) => check('check', [12, 13.6, 15.6, 17.4, 19.4, 20.8].map((y) => onCoat(levels, y, turn, 0.03)))),
        ...[12.8, 14.6, 16.4, 18.2, 20].map((y) => check('check', Array.from({ length: 19 }, (_, i) => onCoat(levels, y, 42 + (i / 18) * 276, 0.03)))),
        ...SIDES.flatMap((side) => pocket(levels, 13.4, side * 46, [15, 0.75])),
        softShell('coat_collar', 'plain', [[21.9, 3.05, 2.3, 0.2, 44, 316], [22.8, 2.4, 2.1, 0.25, 40, 320], [23.4, 2.2, 2.1, 0.3, 46, 314]], { sides: 20, thickness: 0.3 }),
      ]),
      ...[14.6, 16].map((y) => button(onCoat(levels, y, openAt(levels, y) + 5, 0.08), 0.26)),
      softStrand('pocket_square', 'glove', [-3, 0, 3].map((more) => onCoat(levels, 19.7, -46 + more, 0.12)), [[0.1, 0.08], [0.5, 0.12], [0.1, 0.08]]),
      strip(softStrand, 'chest_pocket', 'strap', levels, 19.25, [-53, -46, -39], [0.16, 0.1], 0.1),
    ];
  }),
];

// The raincoat of the lantern keeper.

const RAIN = [[12.7, 0], [13.6, 0], [14.6, 0], [15.6, 0], [17.4, 0], [19.4, 0], [20.9, 0], [21.9, 0], [22.7, 0]];
const RAIN_LONG = [[13.2, 4.3, 2.94, 1], [12, 4.6, 3.35, 2], [9, 5.15, 4.1, 4], [6, 5.7, 4.85, 7], [5, 5.85, 5.05, 8]];

const raincoatBody = () => [
  ...forBoth('raincoat', (gender) => {
    const levels = around(gender, 0.8, RAIN);
    return [
      cloth('raincoat', WAIST, [
        softLoft('coat', 'plain', closed(levels), { ...ROUND, sides: 26 }),
        softStrand('coat_edge', 'plainShade', [21, 19.4, 17, 14.8, 12.8].map((y) => onCoat(levels, y, 5, 0.05)), [0.62, 0.1], { flat: true }),
        // Water runs off a second layer over the shoulders.
        softShell('rain_cape', 'plainShade', around(gender, 1.12, [[18.6, 24], [19.4, 22], [20.9, 20], [21.9, 21], [22.7, 24]]), { ...ROUND, sides: 26, thickness: 0.24 }),
        softShell('coat_collar', 'plain', [[21.9, 3.2, 2.5, 0.2, 24, 336], [23, 2.55, 2.4, 0.25, 26, 334], [24.4, 2.75, 2.7, 0.35, 38, 322]], { sides: 20, thickness: 0.34 }),
      ]),
      // Metal clips.
      ...[14.2, 16.2, 18.2, 20.2].flatMap((y) => [
        strip(softStrand, 'clip_strap', 'strap', levels, y, [-13, -2, 9, 18], [0.2, 0.08], 0.2),
        box('clip', 'steel', onCoat(levels, y, 3, 0.36).map((value, i) => value - [0.34, 0.32, 0.1][i]), onCoat(levels, y, 3, 0.36).map((value, i) => value + [0.34, 0.32, 0.1][i])),
      ]),
    ];
  }),
];

// The jester: one half in the colour of the outfit, the other in that of the trousers.

const JESTER = [[12.4, 0], [13.6, 0], [15.6, 0], [17.4, 0], [19.4, 0], [20.9, 0], [21.9, 0], [22.7, 0]];
/** What takes the colour of the outfit on one side, takes that of the trousers on the other. */
const halfOf = (side, name, pivot, parts) => (side < 0 ? cloth : trousers)(`${nameOf(side)}${name}`, pivot, parts);
const bell = (at, size = 0.34) => blob('bell', 'brass', at, size, {}, 8);

const jesterBody = () => [
  ...forBoth('jester', (gender) => {
    const levels = around(gender, 0.3, JESTER);
    const half = (side) => levels.map(([y, wide, deep, ahead]) => [y, wide, deep, ahead, 0, side * 180]);
    const patch = (y, turn, out) => [[0, 0.85], [8, 0], [0, -0.85], [-8, 0]].map(([more, up]) => onCoat(levels, y + up, turn + more, out));
    return [
      softLoft('chest_shirt', 'shirt', CHESTS[gender], ROUND),
      ...SIDES.map((side) => halfOf(side, 'jester', WAIST, [
        softShell('jester_half', 'plain', half(side), { ...ROUND, sides: 16, thickness: 0.3 }),
        ...(gender === 'female' ? [softBlob('bust', 'plain', [side * 1.35, 19.1, -1.6], [1.56, 1.4, 1.08])] : []),
      ])),
      // Diamonds of brass thread, larger on the chest.
      ...[14.9, 16.9, 18.9, 20.7].flatMap((y) => [-150, -100, -58, -26, 26, 58, 100, 150].map((turn) => {
        const points = patch(y, turn, (gender === 'female' && Math.abs(turn) < 40 && y > 18 && y < 20) ? 0.5 : 0.05);
        return softStrand('diamond', 'gold', [...points, points[0]], [0.07, 0.05], { flat: true, steps: 1, sides: 4 });
      })),
      ...[14, 15.9, 17.8, 19.7].map((y) => softBlob('pompom', 'glove', onShirt(gender, 0, y, 0.5), 0.42, {}, 8)),
      softLoft('coat_belt', 'strap', [[12.9, 3.92, 2.52], [13, 4.04, 2.64], [13.7, 4.02, 2.62], [13.8, 3.9, 2.5]], ROUND),
      drum('belt_buckle', 'gold', 'z', [0, 13.35, -2.7], 0.62, 0.3),
    ];
  }),
  // A collar of points, each with a bell.
  ...Array.from({ length: 8 }, (_, i) => {
    const turn = ((i + 0.5) / 8) * Math.PI * 2;
    const at = (reach, y) => [Math.sin(turn) * reach * 1.12, y, 0.1 - Math.cos(turn) * reach * 0.86];
    const side = i % 2 ? -1 : 1;
    return [
      halfOf(side, `collar${i}`, WAIST, [softStrand('collar_point', 'plain', [at(1.4, 23.1), at(2.7, 22.9), at(3.9, 21.9), at(4.5, 20.9)], [[0.7, 0.18], [1.2, 0.2], [0.75, 0.18], [0.08, 0.08]])]),
      bell(at(4.55, 20.7)),
    ];
  }).flat(),
];

/** Points that hang from the belt over the hips. */
const jesterPoints = (side, turns, pivot) =>
  turns.flatMap((turn, i) => {
    const at = (y, out) => onPiece([y, 3.75 + out, 2.4 + out], side * turn, 0);
    return [
      halfOf(i % 2 ? side : -side, `point${turn}`, pivot, [softStrand('belt_point', 'plain', [at(13.2, 0.1), at(12, 0.45), at(10.6, 0.85), at(9.2, 1.15)], [[1.1, 0.15], [1.35, 0.16], [0.95, 0.15], [0.08, 0.08]])]),
      bell(at(9, 1.2)),
    ];
  });

// All of them together.

export const costumesOnBody = () => [
  inOutfit(['plate'], WAIST, plateBody()),
  inOutfit(['overalls'], WAIST, overallsBody()),
  inOutfit(['gown'], WAIST, gownBody()),
  inOutfit(['robe'], WAIST, robeBody()),
  inOutfit(['captain'], WAIST, captainBody()),
  inOutfit(['explorer'], WAIST, explorerBody()),
  inOutfit(['tweed'], WAIST, tweedBody()),
  inOutfit(['raincoat'], WAIST, raincoatBody()),
  inOutfit(['jester'], WAIST, jesterBody()),
];

/** What hangs from the hips in `place`, which is front or back. */
export function costumeTails(side, place, pivot) {
  const name = `${nameOf(side)}${place}`;
  const isFront = place === 'front';
  /** A piece of a coat that starts where its levels say. */
  const piece = (what, levels, options) =>
    isFront ? coatPiece(what, side, levels, (level) => level[3], SEAM.front, 0, options) : coatPiece(what, side, levels, () => SEAM.back, 179.5, SEAM.inside, options);
  return [
    inOutfit(['plate'], pivot, [
      ...[TASSETS, TASSETS_LOW].slice(0, isFront ? 2 : 1).map((levels, i) => {
        const [plate, rim] = isFront ? metalPiece(side, levels, (level) => level[3], 88 - i * 8, 0) : metalPiece(side, levels, () => 86, 178, 0.1);
        return group(`plates_${name}${i}`, pivot, [cloth(`${name}tasset${i}`, pivot, [plate]), rim]);
      }),
    ]),
    inOutfit(['gown'], pivot, isFront ? skirtFront(side, pivot) : [cloth(`${name}skirt`, pivot, coatPiece('skirt_back', side, SKIRT, () => SEAM.back, 179.5, SEAM.inside))]),
    inOutfit(['robe'], pivot, [cloth(`${name}robe`, pivot, piece('robe_low', ROBE_LONG))]),
    inOutfit(['captain'], pivot, [cloth(`${name}captain`, pivot, piece('captain_low', CAPTAIN_LONG)), ...(isFront ? [goldEdge(side, CAPTAIN_LONG)] : [])]),
    inOutfit(['raincoat'], pivot, [
      cloth(`${name}rain`, pivot, [
        ...piece('rain_low', RAIN_LONG),
        ...(isFront ? pocket([[10, 5.0, 3.86], [12, 4.6, 3.35]], 10.6, side * 48, [15, 1]) : []),
      ]),
    ]),
    inOutfit(['jester'], pivot, jesterPoints(side, isFront ? [16, 48, 80] : [112, 142, 168], pivot)),
  ];
}

/** The part of the sleeves above the elbow. */
export function costumeSleeves(side) {
  const x = side * ARM_X;
  const pivot = [x, SHOULDER, 0];
  const name = nameOf(side);
  /** A cape over the shoulder, that goes on where the one on the body ends. */
  const shoulderCape = (color) =>
    softLoft('sleeve_cape', color, [[18.9, 1.86, 1.95, 0, side * 0.12], [19.05, 2.02, 2.1, 0, side * 0.1], [21, 1.95, 2.02], [22.3, 1.6, 1.7, 0, -side * 0.15], [23.05, 0.95, 1, 0, -side * 0.3], [23.2, 0.3, 0.3, 0, -side * 0.3]], { x });
  return [
    inOutfit(['plate'], pivot, plateArm(side, pivot)),
    inOutfit(['overalls'], pivot, [upperSleeve(side, 0, 'shirt')]),
    inOutfit(['gown'], pivot, [
      softLoft('sleeve', 'glove', [[20.4, 1.2, 1.25], [18.4, 1.22, 1.32], [17.2, 1.16, 1.22], [16.9, 0.9, 0.9]], { x }),
      cloth(`${name}puff`, pivot, [softLoft('puff', 'plain', [[19.3, 1.4, 1.48], [19.5, 1.75, 1.85], [20.6, 2.25, 2.4, 0, side * 0.15], [21.8, 2.2, 2.35, 0, side * 0.12], [22.8, 1.6, 1.75], [23.2, 0.8, 0.9, 0, -side * 0.2]], { x, sides: 16 })]),
      ...[-0.9, 0, 0.9].map((z) => softStrand('puff_fold', 'glove', [[x + side * 1.2, 22.9, z * 0.7], [x + side * 2.36, 21.4, z], [x + side * 1.85, 19.6, z * 0.8]], [0.16, 0.08], { flat: true, around: [x, 0] })),
      softLoft('puff_band', 'glove', [[19, 1.4, 1.48], [19.1, 1.6, 1.68], [19.4, 1.6, 1.68], [19.5, 1.4, 1.48]], { x }),
    ]),
    inOutfit(['robe'], pivot, [cloth(`${name}robe`, pivot, [upperSleeve(side, 0.18), shoulderCape('plainShade')])]),
    inOutfit(['captain'], pivot, [
      cloth(`${name}captain`, pivot, [upperSleeve(side, 0.2)]),
      blob('epaulette', 'gold', [x + side * 0.55, 23, 0], [1.7, 0.3, 1.25], { rotation: [0, 0, -side * 20] }, 12),
      // Fringes all around its edge.
      ...Array.from({ length: 9 }, (_, i) => {
        const turn = ((i / 8 - 0.5) * 210 * Math.PI) / 180;
        const [out, z] = [Math.cos(turn), Math.sin(turn)];
        return strand('fringe', 'gold', [[x + side * (0.6 + out * 1.45), 22.75 - out * 0.5, z * 1.2], [x + side * (0.6 + out * 1.6), 21.5 - out * 0.35, z * 1.45]], 0.15, { steps: 1, sides: 5 });
      }),
    ]),
    inOutfit(['explorer'], pivot, [
      cloth(`${name}explorer`, pivot, [upperSleeve(side, 0.06), softBlob('epaulette', 'plainShade', [x + side * 0.3, 22.95, 0], [1.2, 0.18, 0.55], { rotation: [0, 0, -side * 24] })]),
      softLoft('sleeve_patch', 'strap', [[20.2, 1.5, 1.58], [20.3, 1.6, 1.68], [20.6, 1.62, 1.7], [20.7, 1.5, 1.58]], { x }),
    ]),
    inOutfit(['tweed'], pivot, [cloth(`${name}tweed`, pivot, [
      upperSleeve(side, 0.12),
      ...[21.2, 19.4].map((y) => softLoft('check', 'plainMid', [[y - 0.06, 1.5, 1.58], [y - 0.04, y > 20 ? 1.66 : 1.52, y > 20 ? 1.72 : 1.6], [y + 0.04, y > 20 ? 1.66 : 1.52, y > 20 ? 1.72 : 1.6], [y + 0.06, 1.5, 1.58]], { x })),
    ])]),
    inOutfit(['raincoat'], pivot, [cloth(`${name}raincoat`, pivot, [upperSleeve(side, 0.24), shoulderCape('plainShade')])]),
    inOutfit(['jester'], pivot, [
      halfOf(-side, 'jester', pivot, [upperSleeve(side, 0.1), softLoft('jester_puff', 'plain', [[20, 1.4, 1.48], [20.2, 1.8, 1.9], [21.4, 2.02, 2.14], [22.6, 1.6, 1.7], [23.1, 0.8, 0.9, 0, -side * 0.25]], { x, sides: 14 })]),
      halfOf(side, 'jesterband', pivot, [softLoft('jester_band', 'plain', [[19.7, 1.4, 1.48], [19.8, 1.62, 1.7], [20.1, 1.62, 1.7], [20.2, 1.4, 1.48]], { x })]),
    ]),
  ];
}

/** The part of the sleeves below it. `bare` is the arm itself, for sleeves that are rolled up. */
export function costumeCuffs(side, bare) {
  const x = side * ARM_X;
  const pivot = [x, ELBOW, 0];
  const name = nameOf(side);
  return [
    inOutfit(['plate'], pivot, plateForearm(side, pivot)),
    inOutfit(['overalls', 'explorer'], pivot, bare),
    inOutfit(['overalls'], pivot, [
      rolledSleeve(side, 'shirt'),
      cuffOn(side, 'leather', 13.95, 14.9, 1.06),
    ]),
    inOutfit(['gown'], pivot, [
      lowerSleeve(side, -0.08, 'glove'),
      // Lace that opens towards the hand.
      softLoft('lace_cuff', 'shirt', [[13.5, 1.7, 1.78], [13.6, 1.78, 1.86], [14.4, 1.3, 1.38], [15.2, 1.02, 1.08]], { x }),
      cloth(`${name}gowncuff`, pivot, [cuffOn(side, 'plain', 14.9, 15.3, 1.18)]),
    ]),
    inOutfit(['robe'], pivot, [
      cloth(`${name}robelow`, pivot, [
        softLoft('sleeve_low', 'plain', [[18.3, 0.8, 0.85], [17.7, 1.38, 1.44], [16.2, 1.42, 1.5], [14.8, 1.62, 1.75], [13.9, 1.84, 2], [13.9, 1.5, 1.6]], { x }),
        softLoft('cuff', 'plainShade', [[13.75, 1.7, 1.86], [13.85, 1.94, 2.1], [14.4, 1.82, 1.98], [14.5, 1.6, 1.74]], { x }),
      ]),
    ]),
    inOutfit(['captain'], pivot, [
      cloth(`${name}captainlow`, pivot, [lowerSleeve(side, 0.18), softLoft('cuff', 'plainShade', [[14, 1.2, 1.28], [14.1, 1.46, 1.54], [15.9, 1.72, 1.82], [16, 1.4, 1.5]], { x })]),
      loft('cuff_edge', 'gold', [[15.7, 1.6, 1.7], [15.78, 1.76, 1.86], [16, 1.78, 1.88], [16.08, 1.55, 1.65]], { x }),
      ...[-0.75, 0, 0.75].map((z) => blob('cuff_button', 'gold', [x + side * 1.62, 15.1, z], [0.14, 0.22, 0.22], {}, 8)),
      softLoft('lace_cuff', 'glove', [[13.4, 1.3, 1.38], [13.5, 1.4, 1.48], [14.1, 1.12, 1.2]], { x }),
    ]),
    inOutfit(['explorer'], pivot, [
      cloth(`${name}explorerlow`, pivot, [rolledSleeve(side, 'plainShade')]),
      ...(side < 0
        ? [cuffOn(side, 'strap', 14.1, 14.6, 1), drum('wrist_dial', 'gold', 'x', [x + side * 1.02, 14.35, 0], 0.5, 0.24), drum('wrist_glass', 'crownDial', 'x', [x + side * 1.12, 14.35, 0], 0.36, 0.14)]
        : [cuffOn(side, 'strap', 14, 15.5, 1.12), cuffOn(side, 'armBrass', 14.6, 14.9, 1.2, loft)]),
    ]),
    inOutfit(['tweed'], pivot, [
      cloth(`${name}tweedlow`, pivot, [lowerSleeve(side, 0.1), cuffOn(side, 'plainShade', 14.05, 14.7, 1.2)]),
      softBlob('elbow_patch', 'strap', [x, 17.3, 1.1], [0.8, 1, 0.36]),
      cuffOn(side, 'glove', 13.8, 14.15, 1.08),
    ]),
    inOutfit(['raincoat'], pivot, [
      cloth(`${name}raincoatlow`, pivot, [lowerSleeve(side, 0.26), cuffOn(side, 'plainShade', 13.95, 14.9, 1.44)]),
    ]),
    inOutfit(['jester'], pivot, [
      halfOf(-side, 'jesterlow', pivot, [lowerSleeve(side, 0.06)]),
      ...Array.from({ length: 6 }, (_, i) => {
        const turn = (i / 6) * Math.PI * 2;
        const at = (out, y) => [x + Math.cos(turn) * out, y, Math.sin(turn) * out];
        return halfOf(side, `cuffpoint${i}`, pivot, [softStrand('cuff_point', 'plain', [at(1.05, 14.3), at(1.35, 14.9), at(1.85, 15.7)], [[0.5, 0.12], [0.6, 0.13], [0.06, 0.06]], { around: [x, 0] })]);
      }),
      cuffOn(side, 'gold', 14, 14.35, 1.2, loft),
    ]),
  ];
}

/** Around the shins, for the outfits without the high boots. */
export function costumeShins(side) {
  const x = side * LEG_X;
  const pivot = [side * 2.1, KNEE, 0];
  return [
    inOutfit(['plate'], pivot, plateShin(side, pivot)),
    inOutfit(['jester'], pivot, [
      halfOf(side, 'stocking', pivot, [
        softLoft('stocking', 'plain', [[8.1, 0.6, 0.6], [7.7, 1.2, 1.26, -0.1], [6.8, 1.24, 1.34], [5, 1.24, 1.38, 0.12], [3, 1.06, 1.16, 0.08], [1.7, 0.98, 1.08, 0.05]], { x }),
      ]),
      ...[6.7, 3.4].map((y) => softLoft('stocking_band', 'gold', [[y - 0.14, 1.1, 1.2, 0.05], [y - 0.08, y > 5 ? 1.32 : 1.18, y > 5 ? 1.42 : 1.28, 0.06], [y + 0.08, y > 5 ? 1.32 : 1.18, y > 5 ? 1.42 : 1.28, 0.06], [y + 0.14, 1.1, 1.2, 0.05]], { x })),
    ]),
  ];
}

/** What goes over the shoes. */
export function costumeFeet(side) {
  const x = side * LEG_X;
  const pivot = [side * 2.1, ANKLE, 0];
  return [
    inOutfit(['plate'], pivot, plateFoot(side, pivot)),
    inOutfit(['jester'], pivot, [
      halfOf(-side, 'shoe', pivot, [
        softLoft('shoe', 'plain', [[0.42, 1.24, 2.36, -0.76], [0.95, 1.26, 2.36, -0.76], [1.4, 1.16, 2, -0.5], [1.9, 1.08, 1.4, -0.05], [2.5, 1.12, 1.24, 0.08], [2.6, 0.9, 1, 0.08]], { x, square: 2.3 }),
        // The toe curls up.
        softStrand('shoe_toe', 'plain', [[x, 0.9, -2.4], [x, 1, -3.4], [x, 1.8, -4.1], [x, 2.6, -3.8]], [[0.95, 0.5], [0.6, 0.42], [0.32, 0.28], [0.12, 0.12]], { around: [x, -40] }),
      ]),
      bell([x, 2.8, -3.65], 0.36),
    ]),
  ];
}
