// The player, made of smooth shapes. Knees, elbows and wrists are groups that the game bends.
import { ANKLE, CHEST, ELBOW, FEMALE_CHEST, fingers, HIP, KNEE, MALE_CHEST, SHOULDER, SIDES, WRIST } from './body-basics.mjs';
import { facePieces } from './face-shapes.mjs';
import { playerHats } from './hat-shapes.mjs';
import { cloth, inOutfit } from './cloth-basics.mjs';
import { costumeCuffs, costumeFeet, costumesOnBody, costumeShins, costumeSleeves } from './costume-shapes.mjs';
import { beltUnderCoat, coatTails, longTrousers, lowerSleeves, neckPieces, outfitsOnBody, upperSleeves } from './outfit-shapes.mjs';
import { forWho, HUMANS, metalForearm, otherHands, otherHeads } from './robot-shapes.mjs';
import { blob, loft, loftSurface, strand } from './round-shapes.mjs';
import { box, cog, group, wheel } from './shapes.mjs';

/** Cloth, leather, skin and hair do not shine. */
const soft = (make) => (name, ...rest) => make(`matte_${name}`, ...rest);
const softLoft = soft(loft);
const softBlob = soft(blob);
const softStrand = soft(strand);

/** The upper body. The settings show the one for your gender. */
function chest(name, levels, extras = []) {
  const on = (x, y, side, out = 0.12) => {
    const z = loftSurface(levels, CHEST, y, x, side);
    return [x, y, z + side * out];
  };
  const button = (x, y) => blob('button', 'gold', on(x, y, -1, 0.02), [0.27, 0.27, 0.18]);
  const steps = [0, 0.2, 0.4, 0.6, 0.8, 1];
  // A strap from the right shoulder to the left hip, in front and behind.
  const top = levels.at(-3)[1] - 0.5;
  const strap = (side) => steps.map((t) => on(top - t * (top + 2.3), 21.7 - t * 7, side));
  return group(name, [0, 13, 0], [
    cloth(`${name}vest`, [0, 13, 0], [
      softLoft('chest', 'plainMid', levels, { square: CHEST, sides: 16 }),
      softStrand('seam', 'plain', steps.map((t) => on(0, 21.6 - t * 7.4, -1, 0)), [0.32, 0.1], { steps: 1, flat: true }),
      ...extras,
    ]),
    softStrand('harness', 'strap', [...strap(1).reverse(), [top + 0.15, 22.5, 0.1], ...strap(-1)], [0.55, 0.16], { flat: true }),
    blob('harness_ring', 'armBrass', on(0.55, 18.9, -1, 0.2), [0.72, 0.72, 0.2]),
    blob('harness_ring', 'armBrass', on(0.55, 18.9, 1, 0.2), [0.72, 0.72, 0.2]),
    ...[15.6, 17.3, 19, 20.7].flatMap((y) => [button(-1, y), button(1, y)]),
  ]);
}

/** The outfits with high boots. */
const BOOTED = ['vest', 'trench', 'jacket', 'hooded', 'overalls', 'gown', 'robe', 'captain', 'explorer', 'raincoat'];

/** Takes the colour of the trousers. */
const trousers = (name, pivot, parts) => group(`trousers_${name}`, pivot, parts);

function hips() {
  const belt = (name, y, size, turn) => ({
    ...softLoft(name, 'strap', [[y - 0.5, size, size * 0.6], [y + 0.5, size, size * 0.6]], { square: CHEST, sides: 16 }),
    ...turn,
  });
  return [
    trousers('hips', [0, 13, 0], [softLoft('seat', 'plain', [[10.9, 1.9, 1.3], [11.5, 3, 1.8], [12.6, 3.45, 2], [14, 3.2, 1.9]], { square: CHEST, sides: 16 })]),
    beltUnderCoat(),
    inOutfit(['vest'], [0, 13, 0], [
      cloth('tails', [0, 13, 0], [softLoft('tails', 'plainMid', [[11.9, 3.75, 2.3], [13, 3.55, 2.15], [14.8, 3.2, 1.95]], { square: CHEST, sides: 16 })]),
      belt('belt', 13.2, 3.75),
      belt('belt_crooked', 14.4, 3.45, { origin: [0, 14.4, 0], rotation: [0, 0, 6] }),
      box('buckle', 'armBrass', [-0.8, 12.6, -2.5], [0.8, 13.9, -2.15]),
      box('buckle_hole', 'strap', [-0.4, 12.95, -2.6], [0.4, 13.55, -2.3]),
      box('buckle_small', 'armBrass', [-1.9, 14, -2.35], [-1.1, 14.9, -1.95]),
      // A dagger at the belt.
      strand('dagger_grip', 'strap', [[2.4, 13.6, -2.35], [2.5, 15.1, -2.35]], 0.28, { steps: 1 }),
      blob('dagger_guard', 'armBrass', [2.4, 13.5, -2.3], [0.75, 0.22, 0.3]),
      softStrand('dagger_sheath', 'boot', [[2.4, 13.4, -2.3], [2.3, 11.4, -2.25], [2.2, 9.9, -2.15]], [[0.42, 0.24], [0.36, 0.2], [0.08, 0.08]]),
    ]),
    ...coatTails(),
  ];
}

export function face() {
  return [
    softLoft('neck', 'plainShade', [[21.8, 1.35, 1.25, 0.25], [23.2, 1.1, 1.1, 0.1], [24.8, 1.1, 1.2, 0.1]]),
    softLoft('head', 'plain', [
      [23.3, 0.6, 0.5, -1.05], [23.6, 1, 0.9, -0.9], [24.4, 1.4, 1.5, -0.45], [25.4, 1.7, 1.9, -0.1], [26.4, 1.82, 2.05, 0],
      [27.4, 1.85, 2.15, 0.1], [28.3, 1.65, 1.9, 0.15], [28.9, 1.05, 1.25, 0.2], [29.15, 0.4, 0.5, 0.2],
    ], { square: 2.2, sides: 16 }),
    group('male_jaw', [0, 24, 0], [
      softLoft('jaw', 'plain', [[23.15, 0.7, 0.55, -1.1], [23.5, 1.2, 1, -0.9], [24.3, 1.6, 1.6, -0.42], [25.4, 1.76, 1.8, -0.1]], { square: 2.4, sides: 16 }),
    ]),
    softStrand('nose', 'plain', [[0, 26.7, -1.95], [0, 25.9, -2.25], [0, 25.4, -2.45], [0, 25.15, -2.1]], [[0.2, 0.2], [0.27, 0.3], [0.36, 0.33], [0.2, 0.15]]),
    ...SIDES.flatMap((side) => [
      softBlob('nostril', 'plainShade', [side * 0.3, 25.3, -2.15], [0.2, 0.2, 0.24]),
      softBlob('eyelid', 'plainShade', [side * 0.8, 26.6, -1.84], [0.52, 0.26, 0.24]),
      softBlob('ear', 'plainShade', [side * 1.85, 26, 0.2], [0.22, 0.65, 0.42]),
    ]),
  ];
}

/** Shapes on the face that are not skin or hair. */
export function features() {
  return [
    ...SIDES.flatMap((side) => [
      softBlob('eye_white', 'shirt', [side * 0.8, 26.36, -1.85], [0.4, 0.24, 0.22]),
      softBlob('eye', 'eye', [side * 0.78, 26.36, -2], [0.17, 0.2, 0.12]),
    ]),
    group('male_mouth', [0, 24.6, 0], [softBlob('mouth', 'strap', [0, 24.55, -1.95], [0.5, 0.07, 0.14])]),
    group('female_mouth', [0, 24.6, 0], [
      softBlob('lips', 'lips', [0, 24.52, -1.88], [0.46, 0.17, 0.2]),
      ...SIDES.map((side) =>
        softStrand('lash', 'eye', [[side * 0.4, 26.56, -2.02], [side * 0.8, 26.66, -2.06], [side * 1.3, 26.6, -1.84]], [0.05, 0.08, 0.05]),
      ),
    ]),
  ];
}

/**
 * The groups `crown_` would stick through a hat, so the game hides them under one. The groups
 * `tucked_` take their place.
 */
export function hair() {
  const brows = (thickness, tilt) =>
    SIDES.map((side) =>
      softStrand('brow', 'plainShade', [[side * 0.32, 26.95 - tilt, -2.08], [side * 0.85, 27.1, -2.02], [side * 1.4, 26.95 + tilt * 0.4, -1.66]],
        [thickness, thickness, thickness * 0.5]),
    );
  /** Lies close around the skull. */
  const cap = [
    softLoft('hair_cap', 'plain', [
      [25.9, 1.5, 0.9, 1.15], [26.8, 1.95, 1.55, 0.72], [27.8, 2.02, 2, 0.28], [28.6, 1.85, 1.98, 0.2], [29.2, 1.3, 1.5, 0.25], [29.5, 0.5, 0.6, 0.3],
    ], { square: 2.2, sides: 16 }),
    softBlob('hair_back', 'plain', [0, 26.2, 1.25], [1.7, 1.7, 1.05]),
  ];
  /** A lock that starts at the forehead and goes over the head to the back. */
  const sweptLock = (x, lift, color) =>
    softStrand('hair_lock', color, [
      [x * 0.85, 28.05, -1.95], [x, 28.8 + lift, -1.85], [x * 1.12, 29.35 + lift, -0.5], [x * 1.1, 28.9 + lift * 0.4, 1.4], [x * 0.9, 27.3, 2.35], [x * 0.7, 26, 2.2],
    ], [[0.2, 0.12], [0.5, 0.3], [0.6, 0.36], [0.6, 0.34], [0.5, 0.25], [0.08, 0.05]], { around: [x, 0] });
  const sideLock = (side, length, color = 'plainShade') =>
    softStrand('hair_side', color, [
      [side * 1.35, 28.4, -1.6], [side * 1.95, 27.4, -1.2], [side * 2.05, 26.4 - length * 0.3, -0.5], [side * 1.95, 26 - length, 0.1],
    ], [[0.3, 0.15], [0.55, 0.22], [0.6, 0.2], [0.1, 0.06]]);
  const moustache = SIDES.map((side) =>
    softStrand('moustache', 'plain', [[side * 0.05, 24.98, -2.2], [side * 0.5, 24.92, -2.12], [side * 0.95, 24.6, -1.85], [side * 1.1, 24.25, -1.65]],
      [[0.2, 0.18], [0.24, 0.2], [0.17, 0.15], [0.04, 0.04]]),
  );
  const goatee = softLoft('goatee', 'plain', [[22.6, 0.12, 0.12, -1.75], [23, 0.45, 0.4, -1.75], [23.6, 0.72, 0.6, -1.5], [24.15, 0.55, 0.35, -1.6], [24.3, 0.25, 0.2, -1.65]]);
  const curls = [];
  /** Those below a hat, closer to the head. */
  const lowCurls = [];
  for (let i = 0; i < 46; i++) {
    // Evenly spread over the top and the back of the head.
    const height = 1 - (i / 46) * 1.35;
    const turn = i * 2.4;
    const flat = Math.sqrt(Math.max(0, 1 - height * height));
    const [x, y, z] = [Math.cos(turn) * flat * 1.95, 27.3 + height * 2.2, 0.25 + Math.sin(turn) * flat * 2.15];
    if (y < 28 && z < -0.6) continue;
    const size = 0.62 + (i % 3) * 0.09;
    curls.push(softBlob('curl', i % 2 ? 'plain' : 'plainShade', [x, y, z], [size, size * 0.9, size], { rotation: [i * 37, 0, i * 29] }, 7));
    if (y < 27.3) lowCurls.push(softBlob('curl', i % 2 ? 'plain' : 'plainShade', [x * 0.88, y - 0.4, 0.2 + (z - 0.2) * 0.9], [size, size * 0.9, size], { rotation: [i * 37, 0, i * 29] }, 7));
  }
  return [
    group('male_brows', [0, 27, 0], brows(0.17, 0.12)),
    group('female_brows', [0, 27, 0], brows(0.09, 0)),
    group('style_swept', [0, 28, 0], [
      ...cap,
      group('crown_swept', [0, 28, 0],
        [[-1.35, 0], [-0.68, 0.2], [0, 0.32], [0.68, 0.2], [1.35, 0]].map(([x, lift], i) => sweptLock(x, lift, i % 2 ? 'plainShade' : 'plain'))),
      ...SIDES.map((side) => sideLock(side, 0.2)),
    ]),
    group('style_long', [0, 28, 0], [
      ...cap,
      softLoft('hair_length', 'plain', [
        [19.2, 0.9, 0.2, 2.1], [20, 1.75, 0.45, 2.1], [22.5, 2.1, 0.6, 1.95], [25, 2.05, 0.85, 1.55], [27.4, 1.95, 1.1, 1.05],
      ], { square: 2.4 }),
      group('crown_long', [0, 28, 0], SIDES.flatMap((side) => [
        softStrand('hair_front', 'plain', [
          [side * 0.1, 29, -1.5], [side * 1.2, 28.5, -1.85], [side * 1.95, 27, -1.35], [side * 2.05, 25, -0.7], [side * 2.05, 22.6, -0.4], [side * 1.75, 20.6, -0.6],
        ], [[0.35, 0.2], [0.65, 0.28], [0.75, 0.25], [0.8, 0.28], [0.65, 0.28], [0.1, 0.08]]),
        softStrand('hair_lock', 'plainShade', [
          [side * 1.7, 28.4, 0.2], [side * 2.1, 26.6, 0.6], [side * 2.15, 24, 0.9], [side * 1.7, 20.6, 1.7],
        ], [[0.5, 0.2], [0.8, 0.26], [0.8, 0.28], [0.12, 0.08]]),
      ])),
      // The same, closer to the face.
      group('tucked_long', [0, 28, 0], SIDES.flatMap((side) => [
        softStrand('hair_front', 'plain', [
          [side * 1.45, 28.2, -1.35], [side * 1.75, 27.3, -1.25], [side * 1.88, 25, -0.7], [side * 1.9, 22.6, -0.4], [side * 1.7, 20.6, -0.6],
        ], [[0.6, 0.2], [0.72, 0.23], [0.8, 0.24], [0.65, 0.26], [0.1, 0.08]]),
        softStrand('hair_lock', 'plainShade', [
          [side * 1.7, 28.2, 0.2], [side * 1.92, 26.6, 0.6], [side * 1.95, 24, 0.9], [side * 1.65, 20.6, 1.7],
        ], [[0.5, 0.2], [0.8, 0.22], [0.8, 0.24], [0.12, 0.08]]),
      ])),
    ]),
    group('style_ponytail', [0, 28, 0], [
      ...cap,
      ...SIDES.flatMap((side) => [
        softStrand('hair_front', 'plainShade', [
          [side * 0.15, 28.55, -1.9], [side * 0.95, 28.6, -1.75], [side * 1.85, 27.8, -0.9], [side * 1.8, 27.4, 0.9], [side * 0.6, 27.6, 2.2],
        ], [[0.3, 0.16], [0.5, 0.24], [0.62, 0.22], [0.6, 0.2], [0.2, 0.15]]),
        softStrand('hair_strand', 'plain', [[side * 1.25, 28.3, -1.75], [side * 1.85, 27, -1.5], [side * 1.85, 25.4, -1.35], [side * 1.6, 24, -1.5]],
          [[0.15, 0.1], [0.24, 0.13], [0.2, 0.1], [0.03, 0.03]]),
      ]),
      group('crown_ponytail', [0, 28, 0], [
        softBlob('hair_tie', 'strap', [0, 27.9, 2.55], [0.55, 0.55, 0.4]),
        softStrand('ponytail', 'plain', [[0, 27.9, 2.4], [0, 28.2, 3.3], [0, 27, 4], [0, 24.6, 3.9], [0, 22.4, 3.5], [0, 20.8, 3.7]],
          [0.4, 0.65, 0.85, 0.85, 0.6, 0.06], { around: [0, -2] }),
      ]),
      // Tied in the neck, below the hat.
      group('tucked_ponytail', [0, 25, 0], [
        softBlob('hair_tie', 'strap', [0, 24.9, 2.5], [0.55, 0.5, 0.45]),
        softStrand('ponytail', 'plain', [[0, 25.3, 2], [0, 24.7, 2.8], [0, 23.4, 3.3], [0, 21.6, 3.3], [0, 19.8, 3.1], [0, 18.6, 3.3]],
          [0.4, 0.5, 0.8, 0.8, 0.55, 0.06], { around: [0, -2] }),
      ]),
    ]),
    group('style_curly', [0, 28, 0], [...cap, group('crown_curly', [0, 28, 0], curls), group('tucked_curly', [0, 28, 0], lowCurls)]),
    group('beard_moustache', [0, 25, 0], moustache),
    group('beard_goatee', [0, 25, 0], [...moustache, goatee]),
    group('beard_full', [0, 25, 0], [
      ...moustache,
      softLoft('beard', 'plain', [[22.5, 0.5, 0.45, -1.4], [22.9, 1.15, 0.95, -1.05], [23.6, 1.68, 1.5, -0.7], [24.2, 1.82, 1.72, -0.42], [24.35, 1.5, 1.5, -0.35]], { square: 2.4, sides: 16 }),
      ...SIDES.map((side) =>
        softStrand('beard_side', 'plainShade', [[side * 1.88, 26.4, -0.3], [side * 1.88, 25.3, -0.5], [side * 1.7, 24.3, -0.9], [side * 1.2, 23.9, -1.75]],
          [[0.3, 0.1], [0.55, 0.16], [0.6, 0.2], [0.3, 0.12]]),
      ),
    ]),
  ];
}

/** `extras` are more shapes for the thigh and for the shin. */
function leg(side, name, { thigh = [], shin = [] }) {
  const x = side * 2;
  return group(`${name}_leg`, [side * 2.1, HIP, 0], [
    trousers(`${name}thigh`, [side * 2.1, HIP, 0], [softLoft('thigh', 'plain', [
      [13, 1.2, 1.4], [12, 1.65, 1.85], [10.4, 1.62, 1.8, -0.05], [8.6, 1.35, 1.5, -0.1], [7.2, 1.2, 1.35, -0.1], [6.3, 0.95, 1], [6, 0.4, 0.4],
    ], { x })]),
    ...thigh,
    group(`${name}_shin`, [side * 2.1, KNEE, 0], [
      trousers(`${name}knee`, [side * 2.1, KNEE, 0], [softLoft('knee', 'plain', [[8.2, 0.5, 0.5], [7.8, 1.1, 1.15, -0.1], [7, 1.22, 1.3, -0.1], [6, 1.2, 1.3]], { x })]),
      inOutfit(['tailcoat', 'tweed'], [side * 2.1, KNEE, 0], [trousers(`${name}long`, [side * 2.1, KNEE, 0], [longTrousers(side)])]),
      inOutfit(BOOTED, [side * 2.1, KNEE, 0], [
        softLoft('boot', 'boot', [
          [1, 0.95, 1.05, 0.1], [2, 1, 1.12, 0.1], [3.4, 1.1, 1.22, 0.15], [5, 1.38, 1.55, 0.2], [6.2, 1.42, 1.55, 0.1], [6.6, 1.5, 1.62, 0.05],
        ], { x }),
        softLoft('boot_cuff', 'strap', [[6.2, 1.55, 1.68, 0.05], [6.4, 1.66, 1.78, 0.05], [6.9, 1.66, 1.78, 0.05], [7.05, 1.5, 1.6, 0.05]], { x }),
        softLoft('boot_strap', 'strap', [[3, 1.2, 1.32, 0.15], [3.6, 1.25, 1.36, 0.15]], { x }),
      ]),
      ...costumeShins(side),
      ...shin,
      group(`${name}_foot`, [side * 2.1, ANKLE, 0], [
        softLoft('foot', 'boot', [
          [0.3, 1.18, 2.3, -0.75], [0.9, 1.2, 2.3, -0.75], [1.35, 1.12, 1.95, -0.5], [1.8, 1.02, 1.35, -0.05], [2.3, 0.95, 1.05, 0.1],
        ], { x, square: 2.3 }),
        softLoft('sole', 'hose', [[0, 1.2, 2.35, -0.75], [0.4, 1.28, 2.45, -0.75]], { x, square: 2.4 }),
        ...costumeFeet(side),
      ]),
    ]),
  ]);
}

/** A band of metal around a leg. */
const band = (x, y, half, radius, depth = radius * 1.08) =>
  loft('brace_band', 'armBrass', [
    [y - half, radius - 0.1, depth - 0.1], [y - half * 0.6, radius, depth], [y + half * 0.6, radius, depth], [y + half, radius - 0.1, depth - 0.1],
  ], { x });

/** The arm below a sleeve that is rolled up: of skin, or of metal. */
function bareForearm(side) {
  const x = side * 5.4;
  const elbow = [x, ELBOW, 0];
  return [
    forWho(HUMANS, elbow, [
      group('skin_forearm', elbow, [
        softLoft('forearm', 'plain', [[17.6, 0.9, 0.95], [16.4, 1.08, 1.15], [15.2, 0.95, 1.02], [14.2, 0.7, 0.78], [13.6, 0.6, 0.72]], { x }),
      ]),
    ]),
    metalForearm(side),
  ];
}

/** With the vest, the left arm has a rolled up sleeve, and a bracer for the grappling hook. */
function leftArm() {
  const x = -5.4;
  const [shoulder, elbow, wrist] = [[x, SHOULDER, 0], [x, ELBOW, 0], [x, WRIST, 0]];
  return group('left_arm', shoulder, [
    inOutfit(['vest'], shoulder, [
      softLoft('sleeve', 'shirt', [
        [23, 0.6, 0.6, 0, 0.35], [22.6, 1.2, 1.2, 0, 0.2], [21.4, 1.5, 1.55], [19.8, 1.35, 1.45], [18.4, 1.25, 1.35], [17.2, 1.2, 1.25], [16.9, 0.9, 0.9],
      ], { x }),
    ]),
    ...upperSleeves(-1),
    ...costumeSleeves(-1),
    group('left_forearm', elbow, [
      inOutfit(['vest'], elbow, [
        softLoft('sleeve_roll', 'shirt', [[16.3, 1.15, 1.2], [16.45, 1.42, 1.48], [17, 1.45, 1.52], [17.15, 1.3, 1.36], [17.3, 1.42, 1.48], [17.9, 1.35, 1.42], [18.1, 1, 1]], { x }),
        ...bareForearm(-1),
        softLoft('bracer', 'strap', [[14.1, 0.85, 0.92], [14.2, 0.95, 1.02], [15.7, 1.16, 1.22], [15.85, 1.05, 1.1]], { x }),
        ...wheel('bracer_reel', 'armBrass', 'x', [-6.6, 15, 0], 0.72, 0.5),
        blob('bracer_bolt', 'gold', [-6.9, 15, 0], [0.18, 0.3, 0.3]),
      ]),
      ...lowerSleeves(-1),
      ...costumeCuffs(-1, bareForearm(-1)),
      group('left_hand', wrist, [
        forWho(['adventurer'], wrist, [
          group('skin_hand', wrist, [
            softBlob('palm', 'plain', [x, 13.05, -0.02], [0.52, 1, 1.05]),
            ...fingers(softStrand, 'finger', 'plain', -1, 0.27),
          ]),
        ]),
        ...otherHands(-1),
      ]),
    ]),
  ]);
}

/** With the vest, the right arm wears a gauntlet of brass, up to a leather plate on the shoulder. */
function rightArm() {
  const x = 5.4;
  const [shoulder, elbow, wrist] = [[x, SHOULDER, 0], [x, ELBOW, 0], [x, WRIST, 0]];
  const rim = (y, radius, color = 'gold') =>
    loft('gauntlet_rim', color, [[y - 0.22, radius - 0.12], [y - 0.1, radius], [y + 0.1, radius], [y + 0.22, radius - 0.12]], { x });
  return group('right_arm', shoulder, [
    inOutfit(['vest'], shoulder, [
      cloth('sleeve', shoulder, [
        softLoft('sleeve', 'plainMid', [
          [22.8, 0.6, 0.6, 0, -0.35], [22.4, 1.2, 1.2, 0, -0.2], [21.4, 1.5, 1.5], [19.8, 1.35, 1.42], [18.4, 1.25, 1.35], [17.2, 1.15, 1.2], [16.9, 0.9, 0.9],
        ], { x }),
      ]),
      softLoft('shoulder_low', 'strap', [[19.5, 1.72, 1.8, 0, 0.15], [20.4, 1.86, 1.95, 0, 0.1], [21.4, 1.7, 1.8]], { x }),
      softLoft('shoulder', 'strap', [[20.7, 2, 2.08, 0, 0.1], [21.6, 1.98, 2.05, 0, 0.05], [22.6, 1.6, 1.7, 0, -0.05], [23.2, 1, 1.05, 0, -0.1], [23.4, 0.4, 0.4, 0, -0.1]], { x }),
      loft('shoulder_rim', 'armBrass', [[20.5, 2.02, 2.1], [20.6, 2.12, 2.2], [20.9, 2.12, 2.2], [21, 2.02, 2.1]], { x: x + 0.1 }),
      loft('shoulder_rim', 'armBrass', [[19.3, 1.76, 1.84], [19.4, 1.84, 1.92], [19.65, 1.84, 1.92], [19.75, 1.76, 1.84]], { x: x + 0.15 }),
      ...[-1.1, 0, 1.1].map((z) => blob('shoulder_stud', 'gold', [7.32 - Math.abs(z) * 0.18, 21.7, z], [0.16, 0.24, 0.24])),
    ]),
    ...upperSleeves(1),
    ...costumeSleeves(1),
    group('right_forearm', elbow, [
      inOutfit(['vest'], elbow, [
        blob('elbow', 'armBrass', [x, 17.5, 0.05], [1.45, 1.35, 1.5]),
        ...wheel('elbow_joint', 'gunmetal', 'x', [x, 17.5, 0], 0.7, 3.2),
        loft('gauntlet', 'armBrass', [[13.8, 1.1, 1.15], [14, 1.22, 1.28], [15.2, 1.42, 1.5], [16.4, 1.5, 1.58], [16.8, 1.35, 1.42]], { x }),
        rim(16.5, 1.68, 'bronze'),
        rim(14.05, 1.4, 'bronze'),
        ...cog('gold', [6.95, 15.4, 0], 0.85, 0.36, 'x'),
        blob('cog_hub', 'copper', [7.1, 15.4, 0], [0.2, 0.32, 0.32]),
        strand('gauntlet_pipe', 'copper', [[5.4, 17.6, 1.5], [5.4, 16.6, 2], [5.4, 15, 1.85], [5.4, 14, 1.25]], 0.22),
      ]),
      ...lowerSleeves(1),
      ...costumeCuffs(1, bareForearm(1)),
      group('right_hand', wrist, [
        // The adventurer never takes the gauntlet off, whatever is over it.
        forWho(['adventurer'], wrist, [
          blob('gauntlet_palm', 'gunmetal', [x, 13.05, -0.02], [0.62, 1.05, 1.12]),
          blob('gauntlet_knuckles', 'armBrass', [x + 0.4, 12.95, 0], [0.42, 0.75, 1.1]),
          ...fingers(strand, 'gauntlet_finger', 'armBrass', 1, 0.3),
        ]),
        ...otherHands(1),
      ]),
    ]),
  ]);
}

/**
 * The settings show only the groups of one gender, one `style_` of hair, one `beard_`, one `hat_`, one
 * `neck_` piece, one `face_` piece, one outfit and one character, and colour the groups that start with `skin`, `hair`,
 * `dyed`, `cloth`, `trousers`, `tint`, `metal` and `eyes`.
 */
export function playerParts() {
  const bust = SIDES.map((side) => softBlob('bust', 'plainMid', [side * 1.35, 19.1, -1.55], [1.5, 1.35, 1]));
  const waist = [0, 13, 0];
  const [thigh, knee] = [HIP, KNEE].map((y) => (side) => [side * 2.1, y, 0]);
  return [
    group('hips', waist, [
      ...hips(),
      // The left leg has a brace of steel and brass.
      leg(-1, 'left', {
        thigh: [inOutfit(['vest'], thigh(-1), [
          band(-2, 11, 0.45, 1.85),
          band(-2, 9.1, 0.35, 1.62),
          strand('brace_bar', 'steel', [[-3.9, 11.4, 0], [-3.75, 9, 0], [-3.6, KNEE, 0]], [0.32, 0.18], { around: [-2, 0], flat: true }),
        ])],
        shin: [inOutfit(['vest'], knee(-1), [
          band(-2, 5.4, 0.45, 1.62, 1.8),
          band(-2, 2.2, 0.38, 1.2, 1.35),
          ...wheel('brace_joint', 'iron', 'x', [-3.55, KNEE, 0], 0.72, 0.5),
          blob('brace_bolt', 'gold', [-3.85, KNEE, 0], [0.18, 0.36, 0.36]),
          strand('brace_bar', 'steel', [[-3.5, KNEE, 0], [-3.6, 5.2, 0.1], [-3.25, 2, 0.1]], [0.3, 0.17], { around: [-2, 0], flat: true }),
          strand('brace_front', 'steel', [[-2, 5.4, -1.72], [-2, 2.2, -1.32]], [0.28, 0.14], { around: [-2, 0], steps: 1, flat: true }),
        ])],
      }),
      leg(1, 'right', {
        thigh: [inOutfit(['vest', 'jacket', 'explorer'], thigh(1), [
          softLoft('holster', 'strap', [[7.9, 0.3, 0.7, -0.1], [8.3, 0.42, 0.95, -0.1], [10.8, 0.5, 1.15, 0.1], [11.3, 0.4, 1.05, 0.1]], { x: 3.65 }),
          softLoft('holster_strap', 'strap', [[9.1, 1.6, 1.75], [9.7, 1.68, 1.82]], { x: 2 }),
          strand('pistol_grip', 'walnut', [[3.7, 10.9, 0.1], [3.75, 11.9, 0.45], [3.75, 12.6, 1.1]], [0.3, 0.36, 0.28]),
          blob('pistol', 'gunmetal', [3.7, 11.3, -0.2], [0.34, 0.6, 0.8]),
        ])],
      }),
    ]),
    group('body', waist, [
      inOutfit(['vest'], waist, [
        chest('male', MALE_CHEST),
        chest('female', FEMALE_CHEST, bust),
        cloth('collar', waist, [softLoft('collar', 'plain', [[21.9, 2.35, 1.85, 0.15], [22.6, 1.95, 1.7, 0.15], [23.3, 1.6, 1.5, 0.15]], { sides: 16 })]),
      ]),
      softLoft('shirt_collar', 'shirt', [[22.8, 1.45, 1.4, 0.05], [23.7, 1.32, 1.32, 0.05], [23.75, 1.2, 1.2, 0.05]], { sides: 16 }),
      ...SIDES.map((side) =>
        softStrand('shirt_tip', 'shirt', [[side * 0.95, 23.65, -1.05], [side * 0.45, 23.2, -1.5], [side * 0.7, 22.4, -1.75]], [[0.4, 0.1], [0.45, 0.1], [0.08, 0.05]]),
      ),
      ...outfitsOnBody(),
      ...costumesOnBody(),
      ...neckPieces(),
      group('head', [0, 23, 0], [
        forWho(HUMANS, [0, 23, 0], [
          group('skin_head', [0, 23, 0], face()),
          ...features(),
          group('hair', [0, 23, 0], hair()),
        ]),
        ...otherHeads(),
        ...facePieces(),
        ...playerHats(),
      ]),
      leftArm(),
      rightArm(),
    ]),
  ];
}
