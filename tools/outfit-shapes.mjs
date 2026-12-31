// The clothes of the player: coats, belts and neck pieces. The vest is in player-shapes.mjs, and more outfits are in
// costume-shapes.mjs. The game shows them by the names
// of their groups:
//   outfit_a_b  is there with the outfits a and b
//   cloth_…     takes the colour of the outfit, tint_… that of the neck piece, trousers_… that of the trousers
//   neck_…      is one neck piece
//   hood_down   is the hood on the back, while there is something else on the head
//   over_…      gets wider over thick clothes
// Long coats hang from the hips in four pieces, left_coat_front and so on, which the game swings (CoatTails.ts).
import { ARM_X, CHESTS, ELBOW, LEG_X, onVest, SHOULDER, SIDES, WAIST } from './body-basics.mjs';
import { around, button, cloth, coatPiece, cuffOn, edges, forBoth, inOutfit, lapels, lowerSleeve, onCoat, openAt, ROUND, SEAM, underCoat, upperSleeve } from './cloth-basics.mjs';
import { costumeTails } from './costume-shapes.mjs';
import { blob, drum, gear, loft, shell, soft, strand, torus } from './round-shapes.mjs';
import { box, group } from './shapes.mjs';

const softLoft = soft(loft);
const softBlob = soft(blob);
const softStrand = soft(strand);
const softShell = soft(shell);

// The detective's trench coat: a high collar, a belt and a double row of buttons.

const TRENCH = [[12.7, 5], [13.6, 5], [14.6, 6], [15.6, 7], [17.4, 11], [19.4, 17], [20.9, 25], [21.9, 36], [22.7, 50]];

const trenchBody = () => [
  ...forBoth('trench', (gender) => {
    const levels = around(gender, 0.62, TRENCH);
    const watch = around(gender, 0.42, TRENCH);
    return [
      ...underCoat(gender, 'vest'),
      // The chain of a watch.
      strand('watch_chain', 'gold', [onCoat(watch, 16.5, 0), onCoat(watch, 15.6, 7), onCoat(watch, 16.1, 15)], 0.08, { sides: 5 }),
      cloth('trench', WAIST, [
        softShell('coat', 'plain', levels, { ...ROUND, sides: 26, thickness: 0.3 }),
        ...lapels(levels, [[16.2, 0.1], [17.8, 0.75], [19.6, 1.15], [21.2, 1.2], [22.3, 0.6]]),
        // A second layer over the back and the shoulders keeps the rain out.
        softShell('coat_cape', 'plainShade', levels.slice(5).map(([y, wide, deep, ahead], i) => [y - (i === 0 ? 0.5 : 0), wide + 0.24, deep + 0.24, ahead, 116, 244]), { ...ROUND, thickness: 0.3 }),
        softStrand('back_seam', 'plainShade', [18.6, 16.6, 14.4].map((y) => onCoat(levels, y, 180, 0.03)), [0.14, 0.08], { flat: true }),
      ]),
      ...[14.9, 16.5].flatMap((y) => SIDES.map((side) => button(onCoat(levels, y, side * 24, 0.06)))),
      softLoft('coat_belt', 'strap', [[13, 4.32, 2.92], [13.1, 4.42, 3.02], [14, 4.36, 2.98], [14.1, 4.26, 2.88]], ROUND),
      box('belt_buckle', 'gold', [-0.8, 12.95, -3.24], [0.8, 14.15, -2.9]),
      box('belt_buckle_hole', 'strap', [-0.45, 13.25, -3.32], [0.45, 13.85, -3]),
      softStrand('belt_end', 'strap', [[0.6, 13.55, -3.14], [1.7, 13.3, -3.2], [2.2, 11.9, -3.3], [2.3, 10.6, -3.55]], [[0.4, 0.09], [0.42, 0.09], [0.42, 0.09], [0.36, 0.08]]),
    ];
  }),
  cloth('trenchcollar', WAIST, [
    softShell('coat_collar', 'plain', [[21.9, 3.15, 2.35, 0.2, 46, 314], [23, 2.6, 2.4, 0.35, 44, 316], [24.7, 3, 2.85, 0.6, 58, 302]], { sides: 20, thickness: 0.32 }),
  ]),
  shell('collar_edge', 'gold', [[24.62, 3.05, 2.9, 0.6, 57, 303], [24.82, 3.08, 2.93, 0.61, 58, 302]], { sides: 20, thickness: 0.42 }),
];

// The butler's tailcoat: cut away in front, with two tails behind.

const TAILCOAT = [[13.5, 78], [14.2, 52], [15.2, 30], [16.4, 17], [17.6, 13], [19.4, 17], [20.9, 25], [21.9, 36], [22.7, 50]];

const tailcoatBody = () => [
  ...forBoth('tailcoat', (gender) => {
    const levels = around(gender, 0.72, TAILCOAT);
    return [
      ...underCoat(gender, 'crownDial'),
      cloth('tailcoat', WAIST, [
        softShell('coat', 'plain', levels, { ...ROUND, sides: 26, thickness: 0.24 }),
        ...lapels(levels, [[16.4, 0.1], [17.8, 0.6], [19.6, 0.95], [21.2, 1], [22.3, 0.5]]),
      ]),
      ...[16.2, 17.5, 18.8].flatMap((y) => SIDES.map((side) => button(onCoat(levels, y, side * 40, 0.05), 0.24))),
      ...SIDES.map((side) => button(onCoat(levels, 14, side * 168, 0.05), 0.26)),
    ];
  }),
  cloth('tailcoatcollar', WAIST, [
    softShell('coat_collar', 'plain', [[21.9, 3.05, 2.3, 0.2, 44, 316], [22.8, 2.35, 2.05, 0.25, 40, 320], [23.6, 2.1, 2, 0.3, 44, 316]], { sides: 20, thickness: 0.3 }),
  ]),
];

// The short jacket of a pilot, with a collar of fleece.

const JACKET = [[12.5, 12], [13.4, 12], [14.6, 12], [15.6, 12], [17.4, 13], [19.4, 17], [20.9, 24], [21.9, 35], [22.7, 50]];

const jacketBody = () => [
  ...forBoth('jacket', (gender) => {
    const levels = around(gender, 0.62, JACKET);
    return [
      softLoft('chest_shirt', 'shirt', CHESTS[gender], ROUND),
      cloth('jacket', WAIST, [
        softShell('jacket', 'plain', levels, { ...ROUND, sides: 26, thickness: 0.34 }),
        softShell('jacket_hem', 'plainMid', [[12.2, 4.22, 2.82, 0, 12, 348], [12.4, 4.36, 2.96, 0, 12, 348], [13.3, 4.34, 2.94, 0, 12, 348], [13.5, 4.2, 2.8, 0, 12, 348]], { ...ROUND, thickness: 0.3 }),
        // Pockets with a flap, and a seam across the back.
        ...SIDES.map((side) => softStrand('jacket_pocket', 'plainShade', [26, 40, 54].map((turn) => onCoat(levels, 15.4, side * turn, 0.1)), [0.42, 0.12], { flat: true })),
        softStrand('back_seam', 'plainShade', [130, 155, 180, 205, 230].map((turn) => onCoat(levels, 19.6, turn, 0.03)), [0.13, 0.08], { flat: true }),
      ]),
      ...edges('jacket_zip', 'gold', levels, [12.4, 14.6, 17.4, 19.4, 20.8], [0.13, 0.07], 0.03, strand),
      ...SIDES.map((side) => button(onCoat(levels, 15.2, side * 40, 0.2), 0.18)),
      // The fleece folds open over the chest, too.
      ...SIDES.map((side) =>
        softStrand('fleece', 'shirt', [[18.2, 1], [19.6, 6], [21, 9], [22.2, 8]].map(([y, more]) => onCoat(levels, y, side * (openAt(levels, y) + more), 0.16)), [[0.2, 0.14], [0.75, 0.26], [1, 0.3], [0.7, 0.3]]),
      ),
    ];
  }),
  softShell('fleece_collar', 'shirt', [[21.7, 3.3, 2.5, 0.2, 44, 316], [22.2, 3.45, 2.85, 0.25, 42, 318], [23.2, 3.05, 2.75, 0.35, 42, 318], [23.9, 2.6, 2.5, 0.4, 46, 314]], { sides: 18, thickness: 0.6 }),
];

// A long coat with a hood, closed with toggles.

const HOODED = [[12.7, 0], [13.6, 0], [14.6, 0], [15.6, 0], [17.4, 0], [19.4, 0], [20.9, 0], [21.9, 5], [22.7, 24]];

const hoodedBody = () => [
  ...forBoth('hooded', (gender) => {
    const levels = around(gender, 0.62, HOODED);
    return [
      cloth('hooded', WAIST, [
        softShell('coat', 'plain', levels, { ...ROUND, sides: 28, thickness: 0.3 }),
        softStrand('coat_edge', 'plainShade', [21.7, 19.4, 17, 14.8, 12.8].map((y) => onCoat(levels, y, 4, 0.05)), [0.5, 0.1], { flat: true }),
        softStrand('back_seam', 'plainShade', [21, 18.6, 16.6, 14.4].map((y) => onCoat(levels, y, 180, 0.03)), [0.14, 0.08], { flat: true }),
      ]),
      ...[14.9, 16.7, 18.5, 20.3].flatMap((y) => [
        softStrand('toggle_loop', 'strap', [-15, -4, 6, 18].map((turn) => onCoat(levels, y, turn, 0.16)), [0.13, 0.09], { flat: true }),
        softStrand('toggle', 'walnut', [-4, 3, 10].map((turn) => onCoat(levels, y, turn, 0.36)), [0.16, 0.27, 0.16], { sides: 6 }),
      ]),
      softLoft('coat_belt', 'strap', [[13.1, 4.3, 2.9], [13.2, 4.38, 2.98], [13.8, 4.36, 2.96], [13.9, 4.26, 2.86]], ROUND),
      box('belt_buckle', 'armBrass', [-0.65, 13, -3.18], [0.65, 14, -2.88]),
      softBlob('pouch', 'leather', [3.1, 12.7, -2.35], [1, 1.05, 0.75]),
      softStrand('pouch_flap', 'strap', [[3, 13.6, -2.9], [3.15, 13, -3.2], [3.2, 12.5, -3.2]], [0.85, 0.1], { flat: true }),
      button([3.22, 12.6, -3.3], 0.18),
    ];
  }),
  cloth('cowl', WAIST, [
    softLoft('cowl', 'plain', [[21.3, 3.5, 2.55, 0.1], [21.7, 3.85, 2.95, 0.15], [22.6, 3.5, 2.95, 0.2], [23.4, 2.75, 2.6, 0.25], [23.6, 2.1, 2.1, 0.25]], { sides: 18 }),
    softStrand('cowl_fold', 'plainShade', Array.from({ length: 13 }, (_, i) => {
      const turn = (i / 12) * Math.PI * 2;
      return [Math.sin(turn) * 3.62, 22.35 - Math.cos(turn) * 0.3, 0.18 - Math.cos(turn) * 3.08];
    }), [0.42, 0.2], { flat: true }),
  ]),
  group('hood_down', WAIST, [
    cloth('hooddown', WAIST, [
      softBlob('hood', 'plain', [0, 22.1, 3.1], [2.9, 1.9, 1.5], { rotation: [22, 0, 0] }, 14),
      softStrand('hood_rim', 'plainShade', [[-2.5, 23.2, 0.9], [-2.4, 23.4, 2.7], [0, 23.5, 3.9], [2.4, 23.4, 2.7], [2.5, 23.2, 0.9]], [[0.3, 0.3], [0.45, 0.35], [0.5, 0.4], [0.45, 0.35], [0.3, 0.3]]),
    ]),
  ]),
];

/** Everything on the upper body. */
export const outfitsOnBody = () => [
  inOutfit(['trench'], WAIST, trenchBody()),
  inOutfit(['tailcoat'], WAIST, tailcoatBody()),
  inOutfit(['jacket'], WAIST, jacketBody()),
  inOutfit(['hooded'], WAIST, hoodedBody()),
];

// What hangs from the hips.

/** [height, half width, half depth, where it starts in front in degrees] */
const LONG = [[13.2, 4.05, 2.68, 8], [12, 4.25, 3, 10], [9, 4.72, 3.62, 14], [6.4, 5.1, 4.1, 18], [4.7, 5.35, 4.38, 21]];
/** The tails of the tailcoat, which get narrower: [height, half width, half depth, where they start]. */
const TAILS = [[14, 4.02, 2.62, 112], [12, 4.25, 3, 122], [9, 4.6, 3.5, 134], [6, 4.9, 3.9, 146], [4.6, 5, 4.05, 152]];

/** The four pieces, as groups that the game swings around the hips. */
export function coatTails() {
  return SIDES.flatMap((side) => {
    const name = side < 0 ? 'left' : 'right';
    const pivot = [side * 2.1, 13, 0];
    return [
      group(`${name}_coat_front`, pivot, [
        inOutfit(['trench', 'hooded'], pivot, [cloth(`${name}front`, pivot, coatPiece('coat_front', side, LONG, (level) => level[3], SEAM.front))]),
        ...costumeTails(side, 'front', pivot),
      ]),
      group(`${name}_coat_back`, pivot, [
        inOutfit(['trench', 'hooded'], pivot, [cloth(`${name}back`, pivot, coatPiece('coat_back', side, LONG, () => SEAM.back, 179.5, SEAM.inside))]),
        inOutfit(['tailcoat'], pivot, [cloth(`${name}tail`, pivot, coatPiece('coat_tail', side, TAILS, (level) => level[3], 178))]),
        ...costumeTails(side, 'back', pivot),
      ]),
    ];
  });
}

/** Under a coat there is only a plain belt. */
export const beltUnderCoat = () =>
  inOutfit(['trench', 'jacket', 'hooded', 'captain', 'explorer', 'overalls'], WAIST, [
    softLoft('belt', 'strap', [[12.7, 3.62, 2.12], [13.6, 3.5, 2.1]], ROUND),
    box('buckle', 'armBrass', [-0.6, 12.7, -2.35], [0.6, 13.6, -2]),
  ]);

// The arms.

/** The part of a sleeve above the elbow, for each outfit. */
export function upperSleeves(side) {
  const x = side * ARM_X;
  const inwards = -side;
  const pivot = [x, SHOULDER, 0];
  const sleeve = (out) => upperSleeve(side, out);
  const name = side < 0 ? 'left' : 'right';
  return [
    inOutfit(['trench'], pivot, [
      cloth(`${name}trench`, pivot, [
        sleeve(0.2),
        // The cape over the shoulder.
        softLoft('sleeve_cape', 'plainShade', [[19.9, 1.72, 1.8, 0, side * 0.1], [20.1, 1.92, 2, 0, side * 0.08], [21.5, 1.9, 1.98, 0, 0], [22.6, 1.55, 1.65, 0, inwards * 0.15], [23.2, 0.9, 0.95, 0, inwards * 0.3], [23.35, 0.3, 0.3, 0, inwards * 0.3]], { x }),
        softBlob('epaulette', 'plain', [x + side * 0.55, 23.12, 0], [1.35, 0.2, 0.6], { rotation: [0, 0, -side * 24] }, 10),
      ]),
      blob('epaulette_button', 'gold', [x + side * 1.2, 23, 0], [0.26, 0.24, 0.26], {}, 8),
    ]),
    inOutfit(['tailcoat'], pivot, [cloth(`${name}tailcoat`, pivot, [sleeve(0.05)])]),
    inOutfit(['jacket'], pivot, [
      cloth(`${name}jacket`, pivot, [sleeve(0.22), softLoft('sleeve_seam', 'plainShade', [[20.4, 1.62, 1.7], [20.5, 1.7, 1.78], [20.75, 1.7, 1.78], [20.85, 1.62, 1.7]], { x })]),
    ]),
    inOutfit(['hooded'], pivot, [cloth(`${name}hooded`, pivot, [sleeve(0.2)])]),
  ];
}

/** The part below it, down to the wrist. */
export function lowerSleeves(side) {
  const x = side * ARM_X;
  const pivot = [x, ELBOW, 0];
  const name = side < 0 ? 'left' : 'right';
  const sleeve = (out) => lowerSleeve(side, out);
  const cuff = (color, low, high, radius) => cuffOn(side, color, low, high, radius);
  return [
    inOutfit(['trench'], pivot, [
      cloth(`${name}trenchlow`, pivot, [sleeve(0.18), cuff('plainShade', 14, 15, 1.38)]),
      softLoft('cuff_strap', 'strap', [[15.2, 1.24, 1.3], [15.28, 1.38, 1.44], [15.6, 1.38, 1.44], [15.68, 1.24, 1.3]], { x }),
      blob('cuff_button', 'gold', [x + side * 1.38, 15.44, -0.2], [0.14, 0.24, 0.24], {}, 8),
    ]),
    inOutfit(['tailcoat'], pivot, [
      cloth(`${name}tailcoatlow`, pivot, [sleeve(0.04)]),
      cuff('crownDial', 13.75, 14.3, 1.12),
      blob('cuff_button', 'gold', [x + side * 1.08, 14.75, 0.35], [0.12, 0.18, 0.18], {}, 8),
    ]),
    inOutfit(['jacket'], pivot, [cloth(`${name}jacketlow`, pivot, [sleeve(0.2), cuff('plainMid', 13.95, 14.7, 1.26)])]),
    inOutfit(['hooded'], pivot, [
      cloth(`${name}hoodedlow`, pivot, [sleeve(0.18)]),
      // Bandages keep the wind out.
      ...[14.3, 14.75, 15.2].map((y, i) => softLoft('wrap', i % 2 ? 'canvas' : 'white', [[y - 0.28, 1.2, 1.26], [y - 0.2, 1.34, 1.4], [y + 0.2, 1.34, 1.4], [y + 0.28, 1.2, 1.26]], { x, sides: 10 })),
    ]),
  ];
}

/** Long trousers that end at the shoe. */
export const longTrousers = (side) =>
  softLoft('trouser_leg', 'plain', [[8.2, 0.5, 0.5], [7.8, 1.12, 1.17, -0.1], [7, 1.26, 1.34, -0.1], [4.4, 1.3, 1.44, 0.02], [2.2, 1.34, 1.52, -0.05], [1.75, 1.32, 1.5, -0.08], [1.7, 1.1, 1.2]], { x: side * LEG_X });

// What is around the neck.

export function neckPieces() {
  const tint = (name, parts) => group(`tint_${name}`, WAIST, parts);
  /** Lies on whatever you wear. `on` is a place on the chest, and how far in front of it. */
  const onChest = (name, make) =>
    group(`over_${name}`, WAIST, forBoth(name, (gender) => make((x, y, out) => [x, y, onVest(gender, x, y, -1) - out])));
  return [
    group('neck_tie', WAIST, [
      tint('tie', [
        softBlob('tie_knot', 'plain', [0, 22.75, -1.72], [0.5, 0.5, 0.32], {}, 8),
        ...forBoth('tie', (gender) => {
          const on = (y, out) => [0, y, onVest(gender, 0, y, -1) - out];
          return [
            softStrand('tie', 'plain', [[0, 22.4, -1.9], on(21.4, 0.24), on(19.4, 0.24), on(17, 0.24), on(15.7, 0.24), on(14.9, 0.24)], [[0.3, 0.1], [0.45, 0.09], [0.62, 0.09], [0.78, 0.09], [0.74, 0.09], [0.06, 0.06]]),
            // Slanted stripes.
            ...[20.4, 18.6, 16.8].map((y) => softStrand('tie_stripe', 'plainMid', [[-0.5, y - 0.25, on(y, 0.33)[2]], [0.5, y + 0.25, on(y, 0.33)[2]]], [0.11, 0.05], { flat: true, steps: 1, sides: 4 })),
          ];
        }),
      ]),
    ]),
    group('neck_bowtie', WAIST, [
      tint('bowtie', [
        softBlob('bow_knot', 'plainShade', [0, 22.75, -1.95], [0.34, 0.38, 0.3], {}, 8),
        ...SIDES.map((side) => softStrand('bow', 'plain', [[side * 0.15, 22.75, -1.92], [side * 0.7, 22.8, -1.98], [side * 1.45, 22.85, -1.72]], [[0.2, 0.14], [0.45, 0.2], [0.68, 0.12]], { around: [side * 0.7, 0], steps: 2 })),
      ]),
    ]),
    group('neck_scarf', WAIST, [
      tint('scarf', [
        softLoft('scarf', 'plain', [[22, 1.7, 1.6, 0.05], [22.3, 2.25, 2.1, 0.05], [23, 2.36, 2.24], [23.7, 2.1, 2.05], [23.9, 1.6, 1.6]], { sides: 16 }),
        softStrand('scarf_fold', 'plainShade', Array.from({ length: 13 }, (_, i) => {
          const turn = (i / 12) * Math.PI * 2;
          return [Math.sin(turn) * 2.3, 23 + Math.cos(turn) * 0.4, 0.02 - Math.cos(turn) * 2.2];
        }), [0.36, 0.14], { flat: true }),
        ...forBoth('scarf', (gender) => {
          const on = (x, y) => [x, y, onVest(gender, x, y, -1) - 0.78];
          return [
            softStrand('scarf_end', 'plain', [[0.7, 22.6, -2.15], on(1.1, 21), on(1.3, 19), on(1.35, 17.2)], [[0.5, 0.22], [0.72, 0.16], [0.8, 0.14], [0.8, 0.12]]),
            ...[-0.5, 0, 0.5].map((dx) => softStrand('scarf_fringe', 'plainShade', [on(1.35 + dx, 17.2), on(1.35 + dx * 1.15, 16.5)], [0.14, 0.05], { flat: true, steps: 1, sides: 4 })),
          ];
        }),
      ]),
    ]),
    group('neck_bandana', WAIST, [
      tint('bandana', [
        softLoft('bandana', 'plain', [[22.1, 1.8, 1.65, 0.05], [22.4, 2.2, 2, 0.05], [23.1, 2.1, 1.95], [23.6, 1.7, 1.65], [23.7, 1.4, 1.4]], { sides: 16 }),
        softBlob('bandana_knot', 'plainShade', [0, 22.9, 2.1], [0.45, 0.45, 0.35], {}, 8),
        ...SIDES.map((side) => softStrand('bandana_end', 'plainShade', [[side * 0.15, 22.8, 2.2], [side * 0.8, 21.9, 2.9], [side * 1.1, 21, 3]], [[0.2, 0.12], [0.42, 0.12], [0.08, 0.06]])),
      ]),
      onChest('bandana', (on) => [tint('bandanafront', [
        // A cloth folded to a point.
        softStrand('bandana_front', 'plain', [on(0, 22.5, 0.2), on(0, 21.6, 0.35), on(0, 20.4, 0.3), on(0, 19.1, 0.2)], [[1.9, 0.2], [1.7, 0.2], [0.95, 0.16], [0.05, 0.05]]),
        ...SIDES.map((side) => softStrand('bandana_edge', 'plainShade', [on(side * 1.7, 21.7, 0.5), on(side * 0.95, 20.4, 0.42), on(0, 19.1, 0.3)], [0.12, 0.07], { flat: true, steps: 1 })),
      ])]),
    ]),
    // A wide collar of folded lace.
    group('neck_lace', WAIST, [
      tint('lace', [
        ...[[22.75, 3.35, 0], [23.25, 3.05, 1]].map(([y, reach, row]) =>
          softStrand('lace', row ? 'plain' : 'plainShade', Array.from({ length: 41 }, (_, i) => {
            const turn = (i / 40) * Math.PI * 2;
            const wave = i % 2 ? 0.2 : -0.2;
            return [Math.sin(turn) * (reach - 0.65), y + wave, 0.1 - Math.cos(turn) * (reach - 0.85)];
          }), [0.13, 0.75], { flat: true, steps: 1, sides: 6 }),
        ),
        softLoft('lace_band', 'plainMid', [[22.6, 1.55, 1.5], [22.8, 1.75, 1.7], [23.5, 1.7, 1.65], [23.7, 1.45, 1.4]], { sides: 16 }),
      ]),
    ]),
    group('neck_watch', WAIST, [
      onChest('watch', (on) => [
        tint('watchribbon', SIDES.map((side) => softStrand('watch_ribbon', 'plain', [[side * 1.7, 22.7, 0.6], on(side * 1.55, 21.6, 0.2), on(side * 0.95, 19.6, 0.22), on(0, 17.9, 0.28)], [0.15, 0.07], { flat: true }))),
        drum('watch_case', 'gold', 'z', on(0, 16.9, 0.3), 0.98, 0.44),
        torus('watch_ring', 'gold', 'z', on(0, 17.95, 0.3), 0.24, 0.07, 0.07, { sides: 10 }),
        drum('watch_dial', 'crownDial', 'z', on(0, 16.9, 0.5), 0.8, 0.14),
        ...[[0, 0.5, 0.06], [0.34, 0.14, 0.05]].map(([dx, dy, wide]) => strand('watch_hand', 'gunmetal', [on(0, 16.9, 0.62), [dx, 16.9 + dy, on(0, 16.9, 0.62)[2]]], [wide, 0.04], { flat: true, steps: 1, sides: 4 })),
      ]),
    ]),
    group('neck_medal', WAIST, [
      onChest('medal', (on) => [
        tint('medal', SIDES.map((side) => softStrand('medal_ribbon', 'plain', [[side * 1.6, 22.75, 0.6], on(side * 1.6, 21.6, 0.2), on(side * 1, 20, 0.24), on(side * 0.14, 18.3, 0.26)], [0.42, 0.08], { flat: true }))),
        blob('medal_clasp', 'gold', on(0, 18.2, 0.35), [0.5, 0.26, 0.2], {}, 8),
        ...gear('gold', on(0, 16.95, 0.34), 1.2, 0.26, 10, 'z'),
        drum('medal_middle', 'armBrass', 'z', on(0, 16.95, 0.5), 0.62, 0.2),
        blob('medal_jewel', 'red', on(0, 16.95, 0.62), [0.34, 0.34, 0.16], {}, 8),
      ]),
    ]),
  ];
}
