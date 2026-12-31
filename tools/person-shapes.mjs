// The people around the open field. They have the body, the face and the hair of the player, but
// plain clothes. The game shows what somebody wears and holds, and gives it its colour.
import { captainHat, furHat, HEAD, hat, hats, hood, rainHat } from './hat-shapes.mjs';
import { CHEST, FEMALE_CHEST, fingers, MALE_CHEST } from './body-basics.mjs';
import { face, features, hair } from './player-shapes.mjs';
import { blob, drum, gear, loft, panel, shell, soft, strand, torus } from './round-shapes.mjs';
import { box, cloth, group } from './shapes.mjs';

const softLoft = soft(loft);
const softBlob = soft(blob);
const softStrand = soft(strand);
const softShell = soft(shell);

const SIDES = [-1, 1];
const WAIST = [0, 13, 0];
const ROUND = { square: CHEST, sides: 16 };
const HIP = 12.8;
const KNEE = 7.2;
const ANKLE = 1.6;
const SHOULDER = 22;
const ELBOW = 17.5;
const WRIST = 13.9;

/** Everything in it takes the colour of the clothes. */
const dyed = (kind, name, shapes) => group(`${kind}_${name}`, WAIST, shapes);

function chest(gender, levels, extras = []) {
  return group(`${gender}_chest`, WAIST, [softLoft('chest', 'plain', levels, ROUND), ...extras]);
}

function leg(side, name) {
  const x = side * 2;
  return group(`${name}_leg`, [side * 2.1, HIP, 0], [
    group(`legs_${name}thigh`, [side * 2.1, HIP, 0], [
      softLoft('thigh', 'plain', [
        [13, 1.2, 1.4], [12, 1.65, 1.85], [10.4, 1.62, 1.8, -0.05], [8.6, 1.38, 1.52, -0.1], [7.2, 1.24, 1.38, -0.1], [6.3, 0.95, 1], [6, 0.4, 0.4],
      ], { x }),
    ]),
    group(`${name}_shin`, [side * 2.1, KNEE, 0], [
      group(`legs_${name}knee`, [side * 2.1, KNEE, 0], [
        softLoft('knee', 'plain', [[8.2, 0.5, 0.5], [7.8, 1.12, 1.18, -0.1], [7, 1.24, 1.32, -0.1], [5.4, 1.3, 1.42], [4.6, 1.38, 1.5, 0.1], [4.4, 1.1, 1.2, 0.1]], { x }),
      ]),
      group(`boots_${name}shaft`, [side * 2.1, KNEE, 0], [
        softLoft('boot', 'plain', [[1, 0.95, 1.05, 0.1], [2, 1, 1.12, 0.1], [3.4, 1.12, 1.24, 0.12], [4.5, 1.24, 1.38, 0.12], [4.9, 1.1, 1.2, 0.1]], { x }),
      ]),
      group(`${name}_foot`, [side * 2.1, ANKLE, 0], [
        group(`boots_${name}foot`, [side * 2.1, ANKLE, 0], [
          softLoft('foot', 'plain', [
            [0.3, 1.18, 2.3, -0.75], [0.9, 1.2, 2.3, -0.75], [1.35, 1.12, 1.95, -0.5], [1.8, 1.02, 1.35, -0.05], [2.3, 0.95, 1.05, 0.1],
          ], { x, square: 2.3 }),
        ]),
        softLoft('sole', 'hose', [[0, 1.2, 2.35, -0.75], [0.4, 1.28, 2.45, -0.75]], { x, square: 2.4 }),
      ]),
    ]),
  ]);
}

/** The mechanical arm of Baron Ferrum, over the right one, in three parts that bend with it. */
const ironArm = (pivot, shapes) => group('wear_ironarm', pivot, shapes);
const IRON_ARM = {
  upper: (x) => ironArm([x, SHOULDER, 0], [
    blob('iron_shoulder', 'gold', [x + 0.2, 22, 0], [1.9, 1.7, 2], {}, 14),
    loft('iron_sleeve', 'gunmetal', [[21, 1.7, 1.75], [19.4, 1.5, 1.6], [17.8, 1.35, 1.45]], { x }),
    ...[20.4, 18.6].map((y) => drum('iron_band', 'brass', 'y', [x, y, 0], 1.82, 0.4)),
    strand('iron_pipe', 'oldCopper', [[x + 1.4, 21.4, 1], [x + 2, 19.6, 1.4], [x + 1.4, 17.6, 1.2]], 0.24),
  ]),
  lower: (x) => ironArm([x, ELBOW, 0], [
    ...gear('gold', [x + 1.5, ELBOW, 0], 1.5, 0.5, 10),
    loft('iron_cuff', 'gunmetal', [[17.4, 1.35, 1.4], [16, 1.5, 1.55], [14.6, 1.3, 1.4]], { x }),
    ...[16.6, 14.5].map((y) => drum('iron_band', 'brass', 'y', [x, y, 0], 1.62, 0.4)),
    drum('glow_dial', 'swordLaser', 'z', [x, 15.6, -1.5], 0.55, 0.3),
  ]),
  hand: (x) => ironArm([x, WRIST, 0], [
    blob('iron_palm', 'brass', [x, 13, -0.02], [0.85, 1.25, 1.25]),
    ...fingers(strand, 'iron_finger', 'antiqueBrass', 1, 0.36),
  ]),
};

function arm(side, name, held = []) {
  const x = side * 5.4;
  const inwards = -side;
  return group(`${name}_arm`, [x, SHOULDER, 0], [
    group(`top_${name}sleeve`, [x, SHOULDER, 0], [
      softLoft('sleeve', 'plain', [
        [23, 0.6, 0.6, 0, inwards * 0.35], [22.6, 1.2, 1.2, 0, inwards * 0.2], [21.4, 1.5, 1.55], [19.8, 1.36, 1.45], [18.4, 1.25, 1.35], [17.2, 1.2, 1.25], [16.9, 0.9, 0.9],
      ], { x }),
    ]),
    ...(side === 1 ? [IRON_ARM.upper(x)] : []),
    group(`${name}_forearm`, [x, ELBOW, 0], [
      group(`top_${name}cuff`, [x, ELBOW, 0], [
        softLoft('sleeve_low', 'plain', [[18.2, 0.8, 0.85], [17.6, 1.2, 1.26], [16.2, 1.16, 1.22], [14.8, 1.02, 1.08], [14.3, 1.05, 1.12], [14.1, 0.8, 0.86]], { x }),
      ]),
      ...(side === 1 ? [IRON_ARM.lower(x)] : []),
      group(`${name}_hand`, [x, WRIST, 0], [
        group(`skin_${name}hand`, [x, WRIST, 0], [
          softBlob('palm', 'plain', [x, 13.05, -0.02], [0.52, 1.1, 1.05]),
          ...fingers(softStrand, 'finger', 'plain', side, 0.27),
        ]),
        ...(side === 1 ? [IRON_ARM.hand(x)] : []),
        ...held,
      ]),
    ]),
  ]);
}

// What they wear. Whatever hangs below the waist is at the hips, so that it does not swing when they bend.

const upperClothes = () => [
  group('wear_apron', WAIST, [
    dyed('cloth', 'apron', [softShell('apron', 'plain', [[20.4, 3.7, 2.75, -0.15, -34, 34], [17.4, 3.95, 2.5, -0.1, -48, 48], [13, 3.75, 2.25, -0.1, -76, 76]], ROUND)]),
    ...SIDES.map((side) => softStrand('apron_strap', 'strap', [[side * 1.9, 20.3, -2.7], [side * 1.9, 22.5, -1.6], [side * 1.6, 23, 0.4], [side * 1.2, 21, 2.45]], [0.32, 0.1], { flat: true })),
  ]),
  group('wear_coat', WAIST, [
    dyed('cloth', 'coat', [
      softShell('coat', 'plain', [[22.7, 2.4, 1.75, 0.15, 14, 346], [21.7, 3.85, 2.25, 0.1, 14, 346], [19.4, 4.55, 2.8, -0.1, 12, 348], [15.6, 3.7, 2.45, 0, 9, 351], [13, 3.85, 2.45, 0, 8, 352]], ROUND),
      ...SIDES.map((side) => softStrand('lapel', 'plainShade', [[side * 1.1, 23, -1.4], [side * 1.35, 21, -2.5], [side * 0.8, 18.4, -2.95]], [[0.4, 0.16], [0.75, 0.18], [0.15, 0.1]])),
    ]),
    ...[14.6, 16.4, 18].map((y) => blob('button', 'gold', [0.75, y, -2.72 - (y - 14.6) * 0.08], [0.26, 0.26, 0.16])),
  ]),
  group('wear_robe', WAIST, [
    dyed('cloth', 'robe', [softLoft('robe', 'plain', [[23, 1.7, 1.55, 0.1], [22.2, 3.4, 2, 0.1], [20.4, 4.45, 2.6], [17, 4.05, 2.55], [13, 3.9, 2.45]], ROUND)]),
    softStrand('rope_belt', 'canvas', [[-1.2, 14, -2.6], [0, 13.7, -2.75], [0.6, 11.6, -2.9], [0.8, 9.4, -3.1]], 0.24),
  ]),
  group('wear_scarf', WAIST, [
    dyed('cloth', 'scarf', [
      softLoft('scarf', 'plain', [[21.9, 1.7, 1.55, 0.05], [22.2, 2.35, 2.2, 0.05], [23, 2.45, 2.3], [23.7, 2.15, 2.05], [23.9, 1.6, 1.6]], { sides: 16 }),
      softStrand('scarf_end', 'plainShade', [[0.9, 22.6, -2.1], [1.3, 21, -2.65], [1.5, 18.6, -2.75], [1.6, 16.6, -2.6]], [[0.6, 0.25], [0.8, 0.2], [0.85, 0.16], [0.85, 0.14]]),
    ]),
  ]),
  group('wear_fur', WAIST, [
    dyed('cloth', 'fur', [softLoft('fur_coat', 'plain', [[22.8, 2.2, 1.8, 0.1], [22, 3.9, 2.4, 0.05], [19.6, 4.75, 3, -0.05], [16, 4.35, 2.9], [13, 4.4, 2.9]], ROUND)]),
    softLoft('fur_collar', 'shirt', [[21.8, 2.6, 2.2, 0.1], [22.2, 3.2, 2.75, 0.1], [23.1, 3, 2.6, 0.1], [23.5, 2.2, 2, 0.1]], { sides: 12 }),
    softStrand('fur_edge', 'shirt', [[0, 21.6, -2.85], [0, 19, -3.15], [0, 16, -2.95], [0, 13, -2.95]], [0.5, 0.2], { flat: true }),
  ]),
  group('wear_plates', WAIST, [
    dyed('cloth', 'plates', [
      loft('breast_plate', 'plain', [[14.4, 3.45, 2.2], [15.4, 3.6, 2.4], [18.6, 4.35, 2.85, -0.1], [20.8, 4.3, 2.6], [21.8, 3.4, 2.1, 0.1]], ROUND),
      ...SIDES.map((side) => blob('shoulder_plate', 'plain', [side * 4.9, 21.6, 0], [1.75, 1.5, 1.95])),
    ]),
    ...SIDES.flatMap((side) => [blob('plate_stud', 'gold', [side * 2.2, 20.6, -2.6], 0.3), blob('plate_stud', 'gold', [side * 2, 15.6, -2.3], 0.3)]),
    softLoft('plate_belt', 'strap', [[13.4, 3.6, 2.2], [14.5, 3.55, 2.2]], ROUND),
  ]),
  group('wear_backpack', WAIST, [
    softLoft('pack', 'strap', [[13.6, 2.5, 1.2, 3.4], [14, 2.9, 1.5, 3.5], [18.4, 2.8, 1.5, 3.5], [20, 2.4, 1.3, 3.4], [20.4, 1.6, 0.9, 3.4]], { square: 3.4, sides: 16 }),
    cloth('pack_pocket', 'leather', [-1.6, 14.2, 4.8], [1.6, 16.8, 5.4]),
    box('pack_buckle', 'gold', [-0.35, 16.3, 5.35], [0.35, 17.2, 5.55]),
    { ...softLoft('bedroll', 'canvas', [[17.7, 0.9, 0.9, 3.5], [18, 1.15, 1.15, 3.5], [25, 1.15, 1.15, 3.5], [25.3, 0.9, 0.9, 3.5]]), origin: [0, 21.5, 3.5], rotation: [0, 0, 90] },
    ...SIDES.map((side) => softStrand('pack_strap', 'leather', [[side * 2.3, 20.8, 2.4], [side * 2.5, 22.6, 0.6], [side * 2.6, 21, -2.2], [side * 2.9, 17.6, -2.1], [side * 3.4, 15.4, 1.8]], [0.4, 0.14], { flat: true })),
  ]),
  group('wear_cape', WAIST, [
    dyed('cloth', 'cape', [
      softShell('cape', 'plain', [[23, 2.2, 1.9, 0.1, 40, 320], [21.8, 4.9, 2.5, 0.1, 66, 294], [18, 6.6, 3.6, 0.3, 92, 268], [12, 6.2, 4.4, 0.4, 104, 256], [5, 6.6, 5.2, 0.5, 110, 250]], ROUND),
    ]),
    blob('cape_clasp', 'gold', [1.4, 22.4, -1.75], [0.5, 0.5, 0.3]),
    blob('cape_clasp', 'gold', [-1.4, 22.4, -1.75], [0.5, 0.5, 0.3]),
  ]),
  group('wear_sash', WAIST, [
    dyed('cloth', 'sash', [
      softStrand('sash', 'plain', [[3.3, 21.9, 0.4], [2.7, 21.3, -2.2], [0, 18, -2.9], [-2.6, 14.8, -2.4], [-3.7, 13.8, 0], [-2.4, 15.2, 2.35], [0, 18, 2.75], [2.6, 21, 2.3], [3.3, 21.9, 0.4]], [0.8, 0.14], { flat: true }),
    ]),
    blob('sash_pin', 'gold', [-2.6, 14.8, -2.55], [0.6, 0.6, 0.25]),
  ]),
];

const lowerClothes = () => [
  group('wear_apron', WAIST, [
    dyed('cloth', 'apronlow', [softShell('apron_low', 'plain', [[13.6, 3.9, 2.5, -0.1, -78, 78], [11.5, 4.5, 3.15, -0.1, -74, 74], [9, 5, 3.75, -0.1, -68, 68], [6.6, 5.4, 4.3, -0.1, -60, 60]], ROUND)]),
    softLoft('apron_belt', 'strap', [[13, 3.95, 2.45], [13.8, 3.85, 2.4]], ROUND),
    cloth('apron_pocket', 'leather', [-1.6, 9.6, -3.95], [1.6, 11.6, -3.2]),
  ]),
  group('wear_coat', WAIST, [
    dyed('cloth', 'coatlow', [softShell('coat_low', 'plain', [[13.4, 3.85, 2.45, 0, 8, 352], [11, 4.45, 3.35, 0.05, 11, 349], [8.5, 4.8, 3.95, 0.05, 14, 346], [5.4, 5.2, 4.4, 0.1, 18, 342]], ROUND)]),
  ]),
  group('wear_robe', WAIST, [
    dyed('cloth', 'robelow', [softLoft('robe_low', 'plain', [[13.5, 3.9, 2.45], [11, 4.2, 2.8], [6, 4.7, 3.4], [1, 5.3, 4], [0.7, 4.8, 3.6]], ROUND)]),
    softLoft('robe_belt', 'strap', [[13.1, 4.05, 2.6], [14, 4, 2.6]], ROUND),
  ]),
  group('wear_skirt', WAIST, [
    dyed('cloth', 'skirt', [softLoft('skirt', 'plain', [[14, 3.2, 1.95], [12.8, 3.8, 2.4], [9, 4.8, 3.5], [3.2, 5.9, 4.6], [2.9, 5.4, 4.2]], ROUND)]),
  ]),
  group('wear_fur', WAIST, [
    dyed('cloth', 'furlow', [softLoft('fur_low', 'plain', [[13.4, 4.4, 2.9], [10.6, 4.7, 3.55], [7.4, 5.1, 4.2]], ROUND)]),
    softLoft('fur_hem', 'shirt', [[6.5, 4.9, 4], [6.8, 5.45, 4.55], [7.7, 5.4, 4.5], [8, 4.9, 4]], ROUND),
    softLoft('fur_belt', 'strap', [[12.8, 4.55, 3.05], [13.8, 4.55, 3.05]], ROUND),
  ]),
  group('wear_plates', WAIST, [
    dyed('cloth', 'tassets', SIDES.map((side) => blob('tasset', 'plain', [side * 2.4, 11.2, -1.2], [1.7, 2.1, 1.3]))),
  ]),
];

// The hats that only they have.

function strawHat() {
  return hat('straw', [
    softLoft('hat_brim', 'plain', [[27.9, 2.3, 2.5, 0.1], [27.5, 5.2, 5.4, 0.1], [27.65, 5.3, 5.5, 0.1], [28.2, 2.6, 2.8, 0.1]], HEAD),
    softLoft('hat_crown', 'plain', [[28, 2.5, 2.7, 0.1], [29.6, 2.35, 2.55, 0.1], [30.4, 1.9, 2.05, 0.1], [30.6, 1, 1.1, 0.1]], HEAD),
  ], [softLoft('hat_band', 'red', [[28.15, 2.56, 2.76, 0.1], [28.9, 2.52, 2.72, 0.1]], HEAD)]);
}

function witchHat() {
  return hat('witch', [
    softLoft('hat_brim', 'plain', [[27.9, 2.3, 2.5, 0.1], [27.6, 5, 5.2, 0.1], [27.75, 5.15, 5.35, 0.1], [28.2, 2.6, 2.8, 0.1]], HEAD),
    softLoft('hat_cone', 'plain', [[28, 2.55, 2.75, 0.1], [30, 2, 2.15, 0.2], [32.4, 1.35, 1.45, 0.5, 0.2], [34.4, 0.8, 0.85, 1.3, 0.6], [35.6, 0.35, 0.4, 2.4, 1.2], [35.7, 0.1, 0.1, 3, 1.6]], HEAD),
  ], [
    softLoft('hat_band', 'verdigris', [[28.15, 2.6, 2.8, 0.1], [29, 2.42, 2.6, 0.12]], HEAD),
    softBlob('hat_mushroom', 'red', [1.7, 29.6, -2.1], [0.75, 0.45, 0.75]),
    softStrand('hat_stem', 'shirt', [[1.7, 28.7, -2.1], [1.7, 29.5, -2.1]], 0.25, { steps: 1 }),
  ]);
}

function helmet() {
  return hat('helmet', [
    loft('hat_dome', 'plain', [[27.4, 2.6, 2.8, 0.1], [28.6, 2.66, 2.86, 0.1], [30, 2.1, 2.3, 0.1], [30.8, 1.1, 1.2, 0.1], [31, 0.3, 0.3, 0.1]], HEAD),
    ...SIDES.map((side) => blob('cheek_plate', 'plain', [side * 2.35, 25.7, -0.5], [0.3, 1.9, 1.05])),
  ], [
    loft('hat_rim', 'gold', [[27.3, 2.62, 2.82, 0.1], [27.45, 2.8, 3, 0.1], [27.9, 2.8, 3, 0.1], [28.05, 2.64, 2.84, 0.1]], HEAD),
    strand('hat_ridge', 'gold', [[0, 28, -2.85], [0, 30.3, -1.7], [0, 31.2, 0.1], [0, 30.3, 1.9], [0, 28, 3.05]], 0.3, { around: [0, -40] }),
  ]);
}

function nightCap() {
  return hat('nightcap', [
    softLoft('hat_cap', 'plain', [[28.2, 2.6, 2.8, 0.1], [29.6, 2.3, 2.5, 0.2], [30.8, 1.6, 1.8, 0.6, 0.3]], HEAD),
    softStrand('hat_tail', 'plain', [[0.2, 30.2, 0.6], [1.4, 31.4, 1.2], [3, 30.4, 1.8], [3.6, 28, 2]], [1.6, 1.1, 0.7, 0.3], { around: [0, -4] }),
  ], [
    softLoft('hat_edge', 'shirt', [[27.6, 2.5, 2.7, 0.1], [27.8, 2.85, 3.05, 0.1], [28.4, 2.85, 3.05, 0.1], [28.6, 2.5, 2.7, 0.1]], HEAD),
    softBlob('hat_ball', 'shirt', [3.7, 27.4, 2.05], 0.75),
  ]);
}

function turban() {
  const roll = (y, wide, thick) => softLoft('hat_roll', 'plain', [[y - thick, wide - 0.4, wide - 0.2, 0.1], [y, wide, wide + 0.2, 0.1], [y + thick, wide - 0.4, wide - 0.2, 0.1]], HEAD);
  return hat('turban', [
    { ...roll(28.2, 2.9, 0.75), rotation: [0, 0, 5] },
    { ...roll(29.2, 2.8, 0.75), rotation: [0, 0, -5] },
    softBlob('hat_top', 'plain', [0, 29.7, 0.1], [2.2, 1.2, 2.4]),
  ], [blob('hat_jewel', 'red', [0, 28.9, -2.95], [0.42, 0.5, 0.3])]);
}

const ownHats = () => [strawHat(), hood(), furHat(), witchHat(), rainHat(), helmet(), nightCap(), turban(), captainHat()];

// What they hold. All of it is upright around the middle of the right hand. The game keeps it upright.

const [HX, HY] = [5.4, 12.8];
/** A point, seen from the hand. */
const h = (x, y, z = 0) => [HX + x, HY + y, z];
const pole = (from, to, radius = 0.32, color = 'wood') => softStrand('pole', color, [h(0, from), h(0, to)], radius, { steps: 1 });
const block = (name, color, [x, y, z], [w, tall, d], turn) => box(name, color, h(x - w / 2, y - tall / 2, z - d / 2), h(x + w / 2, y + tall / 2, z + d / 2), turn);
const upright = (name, color, levels, make = loft) => make(name, color, levels.map(([y, ...rest]) => [HY + y, ...rest]), { x: HX });

const HELD = {
  wrench: () => [
    strand('wrench_handle', 'steel', [h(0, -1.6), h(0, 3.6)], [0.42, 0.24], { steps: 1, flat: true }),
    ...SIDES.map((side) => strand('wrench_jaw', 'steel', [h(0, 3.3), h(side * 1, 4.1), h(side * 0.85, 5.4)], [0.5, 0.45, 0.28])),
  ],
  lantern: () => [
    strand('lantern_ring', 'gunmetal', [h(-0.9, -1.2), h(-0.7, -0.1), h(0.7, -0.1), h(0.9, -1.2)], 0.16),
    upright('lantern_top', 'armBrass', [[-1.9, 1.5], [-1.6, 1.5], [-1, 0.5], [-0.8, 0.2]]),
    upright('glow_lantern', 'monocle', [[-4.2, 0.9], [-3, 1.15], [-1.9, 0.9]]),
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => strand('lantern_bar', 'gunmetal', [h(x * 0.95, -1.8, z * 0.95), h(x * 0.95, -4.4, z * 0.95)], 0.14, { steps: 1 })),
    upright('lantern_foot', 'armBrass', [[-4.8, 1.3], [-4.6, 1.5], [-4.2, 1.5]]),
  ],
  broom: () => [
    pole(-9, 7),
    upright('broom_band', 'red', [[-9.6, 0.7], [-8.6, 0.6]], softLoft),
    upright('bristles', 'canvas', [[-13.6, 2.1, 0.9], [-11.4, 1.6, 0.8], [-9.4, 0.7, 0.6]], softLoft),
  ],
  book: () => [
    ...SIDES.flatMap((side) => [
      cloth('book_cover', 'red', h(Math.min(0, side * 2.6) - 1.4, 0.75, -2.6), h(Math.max(0, side * 2.6) - 1.4, 0.95, 1), { origin: h(-1.4, 0.8, 0), rotation: [28, 0, side * 14] }),
      cloth('book_pages', 'white', h(Math.min(0, side * 2.35) - 1.4, 0.95, -2.35), h(Math.max(0, side * 2.35) - 1.4, 1.35, 0.75), { origin: h(-1.4, 0.8, 0), rotation: [28, 0, side * 14] }),
    ]),
  ],
  rod: () => [
    softStrand('fishing_rod', 'wood', [h(0, -1.5, 0.8), h(0, 5, -5), h(0, 11, -14), h(0, 12.5, -21)], [0.34, 0.26, 0.16, 0.08]),
    drum('reel', 'armBrass', 'x', h(0, 0.4, -1.4), 0.8, 0.8),
    softStrand('line', 'shirt', [h(0, 12.5, -21), h(0, 0, -21.3), h(0, -14, -21)], 0.05),
    blob('float', 'red', h(0, -13.6, -21), 0.6),
  ],
  staff: () => [
    pole(-14.5, 11, 0.38),
    softBlob('staff_knob', 'wood', h(0, 11.2), 0.85),
    upright('staff_band', 'armBrass', [[9.4, 0.5], [9.6, 0.62], [10, 0.62], [10.2, 0.5]]),
  ],
  ladle: () => [
    strand('ladle_handle', 'steel', [h(0, 2.4), h(0, -3.6), h(0, -4.8, -0.6)], 0.2),
    upright('ladle_bowl', 'steel', [[-6.6, 0.6, 0.6, -1.2], [-6, 1.3, 1.3, -1.2], [-5.1, 1.5, 1.5, -1.2], [-5, 1.1, 1.1, -1.2]]),
  ],
  hammer: () => [
    pole(-2.2, 4.4, 0.34),
    block('hammer_head', 'iron', [0, 4.8, 0], [1.7, 1.8, 3.8]),
    block('hammer_face', 'steel', [0, 4.8, -2.05], [1.9, 2, 0.5]),
  ],
  umbrella: () => [
    pole(-2, 14.5, 0.22),
    group('cloth_umbrella', h(0, 0), [upright('canopy', 'plain', [[10.6, 9.4], [10.9, 9.6], [12.4, 7.4], [13.8, 4], [14.5, 0.6]], softLoft)]),
    softBlob('umbrella_tip', 'gold', h(0, 14.8), 0.4),
  ],
  letter: () => [
    cloth('letter', 'white', h(-1.9, 0.6, -0.2), h(1.9, 3.2, 0)),
    cloth('letter_flap', 'canvas', h(-1.1, 1.8, -0.24), h(1.1, 2.6, -0.1), { origin: h(0, 2.2, -0.2), rotation: [0, 0, 0] }),
    softBlob('letter_seal', 'red', h(0, 1.9, -0.28), [0.45, 0.45, 0.14]),
  ],
  brush: () => [
    pole(-2.4, 3, 0.24),
    upright('brush_band', 'armBrass', [[2.8, 0.34], [3.6, 0.5]]),
    group('cloth_brush', h(0, 0), [upright('bristles', 'plain', [[3.6, 0.5], [4.6, 0.72], [5.8, 0.12]], softLoft)]),
  ],
  net: () => [
    pole(-6, 8, 0.26),
    strand('net_ring', 'armBrass', Array.from({ length: 13 }, (_, i) => h(Math.cos((i / 12) * Math.PI * 2) * 2.3, 10.3 + Math.sin((i / 12) * Math.PI * 2) * 2.3)), 0.17),
    softStrand('net_bag', 'shirt', [h(0, 10.3, 0), h(0, 10, 2), h(0, 8.6, 4), h(0, 7.4, 4.6)], [2.2, 1.9, 1.1, 0.2], { around: [HX, -9] }),
  ],
  fork: () => [
    pole(-11, 7, 0.32),
    strand('fork_bar', 'steel', [h(-1.4, 7.4), h(1.4, 7.4)], 0.22, { steps: 1 }),
    ...[-1.4, 0, 1.4].map((x) => strand('fork_prong', 'steel', [h(x, 7.4), h(x, 11)], [0.2, 0.06], { steps: 1 })),
  ],
  spyglass: () => [
    drum('spyglass_back', 'armBrass', 'z', h(0, 0.5, 0.6), 0.6, 3),
    drum('spyglass_middle', 'strap', 'z', h(0, 0.5, -1.9), 0.78, 2.6),
    drum('spyglass_front', 'armBrass', 'z', h(0, 0.5, -4.2), 0.95, 2.4),
  ],
  shovel: () => [
    pole(-9.5, 7, 0.34),
    strand('shovel_grip', 'wood', [h(-1.1, 7.2), h(1.1, 7.2)], 0.32, { steps: 1 }),
    upright('shovel_blade', 'steel', [[-14, 0.3, 0.12], [-12.8, 1.4, 0.24], [-10, 1.7, 0.3], [-9.2, 0.6, 0.4]]),
  ],
  flag: () => [
    pole(-3, 12, 0.24),
    softBlob('flag_knob', 'gold', h(0, 12.2), 0.5),
    group('cloth_flag', h(0, 0), [
      softStrand('flag', 'plain', [h(0.2, 9.4, 0), h(2.6, 9.6, -0.7), h(5, 9.2, 0.6), h(7.4, 9.5, 0)], [[0.12, 2.3], [0.12, 2.3], [0.12, 2.2], [0.1, 2.1]], { around: [HX, -40] }),
    ]),
  ],
  trowel: () => [
    pole(-0.9, 1.2, 0.36),
    strand('trowel_neck', 'steel', [h(0, 1.2), h(0, 1.8, -0.8), h(0, 1.5, -1.6)], 0.16),
    panel('trowel_blade', 'steel', [h(-1.2, 1.4, -1.6), h(1.2, 1.4, -1.6), h(0, 1.4, -5)], { out: [0, 1, 0], thick: 0.15, rise: 0.05, inset: 0.1 }),
  ],
  cup: () => [
    upright('cup', 'white', [[0.4, 0.8], [0.7, 1], [2.2, 1.35], [2.3, 1.1]], softLoft),
    upright('tea', 'copper', [[2.15, 1.15], [2.34, 1.05]], softLoft),
    softStrand('cup_handle', 'white', [h(1.1, 1.9), h(2, 1.6), h(1, 0.9)], 0.16),
    upright('saucer', 'white', [[0.1, 1.2], [0.4, 2.1], [0.5, 1.9]], softLoft),
  ],
  horn: () => [
    { ...upright('horn', 'armBrass', [[-7, 2.3], [-6.6, 2], [-4, 1], [1, 0.45], [2, 0.5]]), origin: h(0, 0.4), rotation: [90, 0, 0] },
  ],
  flower: () => [
    softStrand('stem', 'verdigris', [h(0, -2), h(0.1, 1.6), h(-0.2, 4.6)], 0.16),
    ...Array.from({ length: 6 }, (_, i) => softBlob('petal', 'red', h(-0.2 + Math.cos((i / 6) * Math.PI * 2) * 0.85, 5 + Math.sin((i / 6) * Math.PI * 2) * 0.85, -0.1), [0.6, 0.6, 0.25])),
    softBlob('flower_middle', 'monocle', h(-0.2, 5, -0.25), 0.5),
  ],
  sword: () => [
    pole(-1.4, 1.1, 0.34, 'strap'),
    strand('sword_guard', 'gold', [h(-1.7, 1.2), h(1.7, 1.2)], 0.3, { steps: 1 }),
    strand('sword_blade', 'steel', [h(0, 1.3), h(0, 9.6), h(0, 11.4)], [[0.55, 0.14], [0.5, 0.12], [0.05, 0.05]], { around: [HX, -40], steps: 1 }),
  ],
  // Up in the wind on a long string.
  kite: () => [
    softStrand('string', 'shirt', [h(0, 0), h(3, 26, 12), h(8, 56, 34)], 0.07),
    softStrand('kite_tail', 'shirt', [h(8, 50, 34), h(6.4, 44, 36), h(8.6, 38, 37), h(7, 32, 39)], 0.16),
    group('cloth_kite', h(0, 0), [
      panel('kite', 'plain', [h(8, 67, 31), h(14, 60, 33), h(8, 49, 35), h(2, 60, 33)], { out: [0, -0.3, -1], thick: 0.3, rise: 0.2, inset: 0.1 }),
    ]),
    ...[[[8, 67, 30.6], [8, 49, 34.6]], [[14, 60, 32.6], [2, 60, 32.6]]].map(([a, b]) => softStrand('kite_bar', 'wood', [h(...a), h(...b)], 0.24, { steps: 1 })),
    ...[44, 38].map((y, i) => softBlob('kite_bow', 'red', h(i ? 8.6 : 6.4, y, i ? 37 : 36), [1.3, 0.7, 0.3])),
  ],
};

/** The game shows only one of each kind: a gender, hair, a beard, a hat, and what they hold. */
export function personParts() {
  const bust = SIDES.map((side) => softBlob('bust', 'plain', [side * 1.35, 19.1, -1.55], [1.5, 1.35, 1]));
  const held = group('held', h(0, 0), Object.entries(HELD).map(([name, make]) => group(`hold_${name}`, h(0, 0), make())));
  return [
    group('hips', WAIST, [
      dyed('legs', 'seat', [softLoft('seat', 'plain', [[10.9, 1.9, 1.3], [11.5, 3, 1.8], [12.6, 3.45, 2], [14, 3.2, 1.9]], ROUND)]),
      softLoft('belt', 'strap', [[12.8, 3.6, 2.15], [13.8, 3.45, 2.1]], ROUND),
      box('buckle', 'armBrass', [-0.6, 12.8, -2.4], [0.6, 13.8, -2.05]),
      leg(-1, 'left'),
      leg(1, 'right'),
      ...lowerClothes(),
    ]),
    group('body', WAIST, [
      dyed('top', 'chest', [chest('male', MALE_CHEST), chest('female', FEMALE_CHEST, bust)]),
      softLoft('shirt_collar', 'shirt', [[22.4, 1.8, 1.65, 0.1], [23, 1.5, 1.42, 0.05], [23.7, 1.32, 1.32, 0.05], [23.75, 1.2, 1.2, 0.05]], { sides: 16 }),
      ...upperClothes(),
      group('head', [0, 23, 0], [
        group('skin_head', [0, 23, 0], face()),
        ...features(),
        group('hair', [0, 23, 0], hair()),
        ...hats(),
        ...ownHats(),
        group('wear_monocle', [0, 23, 0], [
          torus('monocle_ring', 'gold', 'z', [0.95, 25.95, -2.75], 0.78, 0.17, 0.17, { sides: 16 }),
          drum('glow_monocle', 'monocle', 'z', [0.95, 25.95, -2.72], 0.62, 0.12),
          softStrand('monocle_chain', 'gold', [[1.7, 25.7, -2.6], [2.3, 24.4, -2], [2.2, 22.6, -1.9]], 0.09),
        ]),
      ]),
      arm(-1, 'left'),
      arm(1, 'right', [held]),
    ]),
  ];
}

/** Floats above somebody who has a quest for you. */
export const questCogParts = () => [group('rotor_cog', [0, 0, 0], [...gear('gold', [0, 0, 0], 4.4, 1.3, 10, 'z').map((part) => ({ ...part, name: `glow_${part.name}` }))])];
