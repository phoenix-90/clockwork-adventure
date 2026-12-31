// The Hourkeeper: the boss on top of the clocktower. A thin, bent swordsman with white hair and a copper mask, in
// purple cloth with golden edges. It carries a huge sword on its shoulder and a short one in the other hand.
// Drawn at the size of a person and then made larger. Measurements are in Blockbench units: 16 units are 1 metre.
// Models look towards -Z. x is right, y is up.
import { blob, drum, gear, loft, loftSurface, resize, shell, soft, solid, strand } from './round-shapes.mjs';
import { box, group, rod } from './shapes.mjs';

const SIDES = [-1, 1];
const softLoft = soft(loft);
const softBlob = soft(blob);
const softStrand = soft(strand);
const softShell = soft(shell);

/** The game expects its joints where they are at this size. See `JOINTS` in hourkeeperPose.ts. */
const SIZE = 3;
const HIP = 18;
const WAIST = 19.5;
const KNEE = 10;
const ANKLE = 2.4;
const SHOULDER = 29;
const ELBOW = 21;
const WRIST = 13;
const LEG = 2.8;
const ARM = 5.6;
const NECK = 30.6;

const CHEST = [[23, 2.9, 2.2, 0.1], [25, 3.7, 2.7, 0], [27.4, 4.4, 3, 0], [29.2, 4.3, 2.8, 0.1], [30.4, 2.9, 2.2, 0.2]];
const sideName = (side) => (side === 1 ? 'right' : 'left');
const mirror = (points, side) => points.map(([x, y, z]) => [side * x, y, z]);

/** Wide trousers that are tied below the knee, and bare feet in bandages with red straps. */
function leg(side) {
  const name = sideName(side);
  const x = side * LEG;
  return group(`${name}_leg`, [x, HIP, 0], [
    softLoft('thigh', 'hourCloth', [[18.6, 2.5, 2.6], [16, 3.1, 3.2], [13, 3.5, 3.6], [10.4, 3.5, 3.6], [8.8, 2.9, 3]], { x, sides: 14 }),
    // Folds, and a golden stripe down the outside.
    ...[-1.9, 0, 1.9].map((z, i) => softStrand('fold', i === 1 ? 'hourClothLight' : 'hourClothDark', [[x + side * 2.3, 17.6, z * 0.7], [x + side * 3.3, 14, z], [x + side * 3.45, 10.6, z]], [[0.2, 0.12], [0.5, 0.2], [0.24, 0.12]], { around: [x, 0] })),
    ...[-1.2, 1.1].map((dx) => softStrand('fold', 'hourClothDark', [[x + dx * 0.6, 17.4, -2.7], [x + dx, 13.6, -3.45], [x + dx * 1.1, 10.4, -3.5]], [[0.12, 0.1], [0.42, 0.18], [0.2, 0.1]], { around: [x, 0] })),
    group(`${name}_shin`, [x, KNEE, 0], [
      softLoft('trousers', 'hourCloth', [[11.6, 2.9, 3], [9.6, 3.55, 3.65], [7, 3.95, 4.05], [5, 3.5, 3.6], [4, 2.2, 2.3], [3.6, 1.5, 1.6]], { x, sides: 14 }),
      ...[-40, 20, 80, 150, 210, 270].map((turn, i) => {
        const angle = (turn * Math.PI) / 180;
        const at = (y, out) => [x + Math.sin(angle) * out, y, -Math.cos(angle) * out];
        return softStrand('fold', i % 2 ? 'hourClothLight' : 'hourClothDark', [at(10.6, 3.2), at(7.2, 3.98), at(4.8, 3.3)], [[0.14, 0.1], [0.5, 0.18], [0.2, 0.1]], { around: [x, 0] });
      }),
      loft('cuff', 'hourGold', [[4.5, 2.35, 2.45], [4.2, 2.5, 2.6], [3.5, 1.9, 2], [3.3, 1.6, 1.7]], { x }),
      softLoft('ankle', 'hourWrap', [[3.7, 1.15, 1.25], [2.2, 1, 1.15]], { x }),
      group(`${name}_foot`, [x, ANKLE, 0], [
        softBlob('ankle', 'hourWrap', [x, 2.2, 0.1], [1.1, 1.1, 1.25]),
        softLoft('foot', 'hourSkin', [[0.1, 1.15, 2.7, -1.5], [0.8, 1.2, 2.6, -1.4], [1.5, 1.05, 1.9, -0.8], [2.2, 0.9, 1.15, -0.1]], { x, square: 2.4 }),
        ...[-0.75, -0.25, 0.25, 0.75].map((dx) => softBlob('toe', 'hourSkin', [x + dx, 0.45, -4.15 + Math.abs(dx) * 0.4], [0.27, 0.36, 0.62], {}, 6)),
        softLoft('strap', 'hourRed', [[1.95, 1.1, 1.5, -0.45], [1.45, 1.22, 2, -0.8]], { x }),
        softLoft('strap', 'hourRed', [[1, 1.28, 1.1, -2.5], [0.55, 1.28, 1.1, -2.5]], { x }),
        box('matte_sole', 'hourLeather', [x - 1.15, 0, -4], [x + 1.15, 0.28, 1.2]),
      ]),
    ]),
  ]);
}

/** A strip of purple cloth with a wide golden edge that hangs down from the belt. */
function sash(name, side, [wide, long]) {
  const z = side * 2.75;
  const at = (dx, y, out = 0) => [dx, y, side * (2.75 + (HIP + 1 - y) * 0.13 + out)];
  const [top, low] = [HIP + 1, HIP + 1 - long];
  const strip = (part, color, half, bottom, out, thick) => softStrand(part, color, [at(0, top, out), at(0, (top + bottom) / 2, out + 0.12), at(0, bottom, out)], [half, thick], { flat: true, steps: 3, around: [0, -side * 100] });
  return group(name, [0, HIP + 1, z], [
    strip('sash_edge', 'hourGold', wide, low, 0, 0.18),
    strip('sash', 'hourClothLight', wide * 0.72, low + 0.9, 0.12, 0.18),
    strip('sash_line', 'hourOrange', wide * 0.12, low + 1.6, 0.26, 0.14),
    ...[0.3, 0.55, 0.8].map((share) => softBlob('sash_mark', 'hourOrange', at(0, top - long * share, 0.3), [0.75, 0.32, 0.14], {}, 8)),
  ]);
}

/** A clock on its shoulder: the round golden plate of the picture. */
function shoulderClock(side) {
  const at = [side * 6.6, 30.4, -0.7];
  const [x, y, z] = at;
  const flat = (part) => ({ ...part, origin: part.origin ?? at });
  const face = (out) => [x, y, z - out];
  const dial = [
    blob('clock_back', 'hourOrange', [x, y, z + 0.3], [3.1, 3.1, 1.7], {}, 14),
    drum('clock_rim', 'hourGold', 'z', face(1.05), 2.7, 0.7),
    drum('clock_plate', 'hourCopperDark', 'z', face(1.2), 2.25, 0.7),
    drum('matte_clock_face', 'hourDial', 'z', face(1.3), 2.05, 0.7),
    ...Array.from({ length: 12 }, (_, i) => box('clock_mark', 'hourCopperDark', [x - 0.12, y + 1.45, z - 1.75], [x + 0.12, y + (i % 3 ? 1.75 : 1.9), z - 1.6], { origin: [x, y, z - 1.7], rotation: [0, 0, i * 30] })),
    box('clock_hand', 'hourSteel', [x - 0.13, y - 0.3, z - 1.86], [x + 0.13, y + 1.6, z - 1.72], { origin: [x, y, z - 1.8], rotation: [0, 0, 28] }),
    box('clock_hand', 'hourSteel', [x - 0.16, y - 0.3, z - 1.96], [x + 0.16, y + 1.05, z - 1.82], { origin: [x, y, z - 1.9], rotation: [0, 0, -46] }),
    drum('clock_hub', 'hourGold', 'z', face(1.95), 0.32, 0.2),
  ].map(flat);
  return dial;
}

function shoulderCap(side) {
  const x = side * ARM;
  return [
    softBlob('shoulder', 'hourCloth', [x, 28.9, 0], [2.3, 2.1, 2.5], {}, 14),
    ...[[2.35, 27.9, 0.42], [2.15, 27.1, 0.3]].map(([wide, y, high], i) => drum('shoulder_edge', i ? 'hourOrange' : 'hourGold', 'y', [x, y, 0], wide, high)),
  ];
}

/** Long, thin arms. The gauntlets get wider towards the elbow, and the hands are bare. */
function arm(side, sword) {
  const name = sideName(side);
  const x = side * ARM;
  return group(`${name}_arm`, [x, SHOULDER, 0], [
    ...shoulderCap(side),
    softLoft('upper_arm', 'hourSkin', [[28, 1.3, 1.45], [25.6, 1.42, 1.6], [23.4, 1.2, 1.3], [21, 0.98, 1.05]], { x }),
    ...[25.4, 24.7].map((y) => softLoft('arm_band', 'hourWrap', [[y + 0.28, 1.5, 1.68], [y - 0.28, 1.48, 1.62]], { x })),
    softBlob('elbow', 'hourSkinShade', [x, ELBOW, 0], [1.08, 1.05, 1.15]),
    group(`${name}_forearm`, [x, ELBOW, 0], [
      softLoft('forearm', 'hourSkin', [[21, 0.95, 1], [18, 1.1, 1.15], [13, 0.75, 0.85]], { x }),
      loft('gauntlet_edge', 'hourGold', [[20.6, 2.35, 2.5], [20.1, 2.4, 2.55], [19.5, 2.15, 2.3]], { x, sides: 14 }),
      softLoft('gauntlet', 'hourCloth', [[19.8, 2.1, 2.25], [18, 2, 2.15], [15.8, 1.55, 1.7], [14.2, 1.25, 1.4]], { x, sides: 14 }),
      loft('gauntlet_edge', 'hourGold', [[17.7, 2.06, 2.22], [17.1, 1.94, 2.1]], { x, sides: 14 }),
      loft('gauntlet_edge', 'hourGold', [[14.6, 1.45, 1.6], [14.1, 1.5, 1.65], [13.7, 1.3, 1.45]], { x, sides: 14 }),
      ...gear('hourCopper', [x + side * 2, 18.9, 0], 1, 0.4, 9, 'x'),
      group(`${name}_hand`, [x, WRIST, 0], [
        softBlob('hand', 'hourSkin', [x, 11.6, 0], [0.85, 1.4, 1.25]),
        ...[-0.95, -0.32, 0.32, 0.95].map((z) =>
          softStrand('finger', 'hourSkin', [[0.6, 11.6], [0.95, 10.7], [0.3, 9.9], [-0.65, 10.2], [-0.75, 11]].map(([dx, y]) => [x + side * dx, y, z]), [0.36, 0.38, 0.36, 0.33, 0.26], { around: [x, 9], sides: 6 }),
        ),
        softStrand('thumb', 'hourSkin', [[x - side * 0.6, 12, -0.7], [x - side * 0.95, 11, -1.2], [x - side * 0.3, 10.3, -1.35]], [0.36, 0.34, 0.24], { sides: 6 }),
        ...sword(x),
      ]),
    ]),
  ]);
}

/** Rings of a blade along Z that is flat on its left and right. Each level is [z, back, edge, half the thickness]. */
function blade(name, color, x, levels, sharp = true) {
  return solid(name, color, levels.map(([z, back, edge, thick]) => [
    [x - thick, back, z], [x + thick, back, z], [x + thick, (back + edge) / 2, z], [x + (sharp ? 0.04 : thick), edge, z], [x - (sharp ? 0.04 : thick), edge, z], [x - thick, (back + edge) / 2, z],
  ]));
}

const GRIP = 10.6;

/** Broad and longer than its owner is tall while it is bent. The edge glows like iron out of a fire. */
function greatSword(x) {
  const y = GRIP;
  return [
    group('great_sword', [x, y, 0], [
      rod('matte_grip', 'hourLeather', [x, y, 4.4], [x, y, -2.4], 0.85),
      ...[-1.6, 1.6, 2.6, 3.6].map((z) => drum('grip_band', 'hourGold', 'z', [x, y, z], 0.58, 0.26)),
      ...gear('hourGold', [x, y, 5], 1.15, 0.5, 9, 'x'),
      drum('hand_guard', 'hourCopperDark', 'z', [x, y, -2.6], 1.7, 0.5),
      drum('hand_guard', 'hourGold', 'z', [x, y, -2.95], 1.35, 0.4),
      blade('blade', 'hourSteel', x, [[-2.9, y + 1, y - 0.7, 0.42], [-4.4, y + 1.7, y - 0.75, 0.42], [-16, y + 1.85, y - 0.65, 0.38], [-26.6, y + 2, y - 0.5, 0.32], [-27.6, y + 1.2, y - 0.5, 0.22]], false),
      blade('blade_back', 'hourGold', x, [[-4.2, y + 1.95, y + 1.5, 0.5], [-16, y + 2.1, y + 1.65, 0.46], [-26.4, y + 2.25, y + 1.85, 0.4]], false),
      blade('glow_edge', 'hourBlade', x, [[-3.8, y - 0.45, y - 1.1, 0.34], [-5.4, y - 0.45, y - 2.1, 0.34], [-16, y - 0.35, y - 2.15, 0.31], [-26.4, y - 0.2, y - 1.95, 0.26], [-29.4, y + 0.5, y + 0.1, 0.08]]),
      blade('glow_hot', 'hourBladeHot', x, [[-5, y - 0.4, y - 0.95, 0.46], [-16, y - 0.3, y - 0.95, 0.43], [-27, y - 0.15, y - 0.65, 0.36]], false),
      // The hours, cut into the steel.
      ...[-7, -10.2, -13.4, -16.6, -19.8, -23].flatMap((z) => SIDES.map((side) => box('glow_mark', 'hourBlade', [x + side * 0.42 - 0.03, y + 0.55, z - 0.16], [x + side * 0.42 + 0.03, y + 1.35, z + 0.16]))),
    ]),
  ];
}

function shortSword(x) {
  const y = GRIP;
  return [
    group('short_sword', [x, y, 0], [
      rod('matte_grip', 'hourLeather', [x, y, 2.4], [x, y, -1.9], 0.75),
      drum('pommel', 'hourGold', 'z', [x, y, 2.6], 0.72, 0.6),
      drum('hand_guard', 'hourGold', 'z', [x, y, -2], 1.2, 0.4),
      blade('blade', 'hourSteel', x, [[-2.1, y + 0.8, y - 0.4, 0.34], [-9, y + 1, y - 0.3, 0.28], [-12.4, y + 0.7, y - 0.1, 0.18]], false),
      blade('glow_edge', 'hourBlade', x, [[-2.4, y - 0.2, y - 0.9, 0.28], [-4, y - 0.2, y - 1.4, 0.28], [-10, y - 0.1, y - 1.3, 0.24], [-14.4, y + 0.6, y + 0.3, 0.05]]),
      blade('glow_hot', 'hourBladeHot', x, [[-3.4, y - 0.15, y - 0.6, 0.37], [-11.4, y, y - 0.4, 0.27]], false),
    ]),
  ];
}

/** Two halves of its chest, which open like the doors of a clock. */
function flap(side) {
  const levels = (low, high) => [low, high].map(([y, out]) => {
    const found = CHEST.findIndex(([height]) => height >= y);
    const [a, b] = [CHEST[Math.max(0, found - 1)], CHEST[found]];
    const share = b[0] === a[0] ? 0 : (y - a[0]) / (b[0] - a[0]);
    const [wide, deep, move] = [1, 2, 3].map((i) => a[i] + (b[i] - a[i]) * share);
    return [y, wide + out, deep + out, move, side * 2, side * 56];
  });
  return group(`${sideName(side)}_flap`, [side * 3.5, 26, -1.7], [
    softShell('flap', 'hourCloth', levels([23.6, 0.42], [27, 0.6]), { sides: 8, thickness: 0.35 }),
    softShell('flap', 'hourCloth', levels([27, 0.6], [29, 0.46]), { sides: 8, thickness: 0.35 }),
    shell('flap_edge', 'hourGold', levels([23.4, 0.58], [24, 0.64]), { sides: 8, thickness: 0.4 }),
    shell('flap_edge', 'hourGold', levels([28.7, 0.62], [29.2, 0.58]), { sides: 8, thickness: 0.4 }),
    ...[24.9, 26.4, 27.9].map((y) => blob('flap_hinge', 'hourOrange', [side * 0.75, y, loftSurface(CHEST, 2, y, side * 0.75, -1) - 0.68], [0.4, 0.3, 0.22], {}, 8)),
  ]);
}

function torso() {
  return [
    // Bare and very thin between the belt and the chest.
    softLoft('belly', 'hourSkin', [[18.6, 2.5, 1.9], [20.4, 2.15, 1.65], [22, 2.3, 1.75], [23.4, 2.9, 2.15]], { sides: 14 }),
    ...SIDES.flatMap((side) => [21.9, 22.7].map((y, i) => softStrand('rib', 'hourSkinShade', mirror([[0.5, y - 0.5, -1.72 - i * 0.12], [1.5, y, -1.55 - i * 0.12], [2.35, y + 0.35, -0.6]], side), [0.1, 0.16, 0.08], { sides: 5 }))),
    softLoft('chest', 'hourClothDark', CHEST, { sides: 16 }),
    // The clockwork behind the flaps, and the heart in it.
    drum('heart_frame', 'hourCopperDark', 'z', [0, 26.3, -2.68], 2.1, 0.5),
    drum('heart_frame', 'hourGold', 'z', [0, 26.3, -2.74], 1.8, 0.46),
    ...gear('hourOrange', [0, 26.3, -2.9], 1.55, 0.24, 12, 'z'),
    blob('glow_heart', 'hourHeart', [0, 26.3, -2.95], [1, 1, 0.26], {}, 12),
    ...SIDES.map(flap),
    // Cloth over the shoulders with a golden hem, and a high collar.
    softShell('mantle', 'hourCloth', [[31.4, 2.4, 2.3, 0.4, 34, 326], [29.8, 5, 3.5, 0.4, 46, 314], [27.4, 6.2, 4.4, 0.5, 66, 294]], { sides: 18, thickness: 0.4 }),
    shell('mantle_edge', 'hourGold', [[27.8, 6.2, 4.4, 0.5, 65, 295], [27, 6.45, 4.65, 0.5, 67, 293]], { sides: 18, thickness: 0.5 }),
    softShell('mantle', 'hourClothLight', [[27.6, 5.6, 4, 0.5, 110, 250], [22.4, 5, 4.2, 1.1, 132, 228]], { sides: 12, thickness: 0.3 }),
    softShell('collar', 'hourClothLight', [[30.2, 2.7, 2.4, 0.3, 40, 320], [32.6, 3.1, 2.9, 0.7, 62, 298]], { sides: 14, thickness: 0.35 }),
    shell('collar_edge', 'hourGold', [[32.4, 3.16, 2.95, 0.7, 61, 299], [32.9, 3.2, 3, 0.75, 62, 298]], { sides: 14, thickness: 0.45 }),
    ...shoulderClock(-1),
    // Loose ends of cloth down its back.
    ...[[-2.4, 0.4], [0, -0.3], [2.4, 0.3]].map(([x, long], i) => softStrand('rag', i === 1 ? 'hourCloth' : 'hourClothDark', [[x, 23, 5], [x * 1.1, 19, 6], [x * 1.25, 14.6 + long, 6.7], [x * 1.3, 11 + long * 3, 6.6]], [[1.3, 0.16], [1.35, 0.16], [1, 0.14], [0.12, 0.06]])),
  ];
}

function hips() {
  return [
    softLoft('hips', 'hourCloth', [[20, 2.7, 2.2], [18.4, 4.1, 3], [16.4, 5, 3.4], [15.4, 4.6, 3]], { sides: 16 }),
    loft('belt', 'hourGold', [[20.4, 2.75, 2.25], [20, 3.1, 2.55], [19, 3.6, 2.85], [18.7, 3.5, 2.75]], { sides: 18 }),
    softLoft('belt_cloth', 'hourOrange', [[19.8, 3.24, 2.68], [19.3, 3.5, 2.86]], { sides: 18 }),
    ...gear('hourGold', [0, 19.4, -3], 1.5, 0.4, 12, 'z'),
    drum('buckle', 'hourCopperDark', 'z', [0, 19.4, -3.2], 0.95, 0.4),
    blob('buckle', 'hourOrange', [0, 19.4, -3.42], [0.5, 0.5, 0.26], {}, 8),
    // A knot of rope at the side.
    ...[[4.2, 13.4], [5, 14.4]].map(([out, low], i) => softStrand('rope', i ? 'hourWrap' : 'hourOrange', [[3.3, 19.3, 0.6], [out - 0.2, 17, 1], [out, low, 1.2]], [0.26, 0.28, 0.2], { sides: 6 })),
    sash('front_sash', -1, [2, 11]),
    sash('back_sash', 1, [2.6, 12.5]),
    ...SIDES.map(leg),
  ];
}

/** A smooth copper mask with narrow, burning eyes, and a seam down the middle. */
function mask() {
  const face = [[31, 0.7, 0.55, -1.9], [31.7, 1.15, 1.2, -1.45], [32.9, 1.8, 1.95, -0.75], [34.4, 2.15, 2.4, -0.3], [35.9, 2.2, 2.4, -0.1], [37, 1.9, 2, 0.1], [37.6, 1.1, 1.1, 0.3]];
  const front = (x, y, out = 0) => [x, y, loftSurface(face, 2.1, y, x, -1) - out];
  const line = (name, color, points, size, out = 0.04) => SIDES.map((side) => strand(name, color, points.map(([x, y]) => front(side * x, y, out)), size, { sides: 6 }));
  return [
    softLoft('neck', 'hourSkinShade', [[29.6, 1.4, 1.3, 0.4], [31, 1.15, 1.15, 0.2], [33, 1.3, 1.3, 0.2]]),
    loft('mask', 'hourCopper', face, { square: 2.1, sides: 18 }),
    strand('mask_ridge', 'hourCopperLight', [37, 36, 34.9, 33.7, 32.6].map((y, i) => front(0, y, [0.02, 0.1, 0.22, 0.42, 0.1][i])), [0.1, 0.16, 0.22, 0.32, 0.1], { sides: 6 }),
    // Eyes that slant like those of a fox.
    ...line('mask_socket', 'hourSteel', [[0.36, 34.3], [1, 34.6], [1.75, 35.2]], [[0.16, 0.14], [0.36, 0.16], [0.1, 0.1]], 0.05),
    ...line('glow_eye', 'hourEye', [[0.5, 34.42], [1.02, 34.64], [1.56, 35.04]], [[0.07, 0.12], [0.2, 0.16], [0.05, 0.08]], 0.14),
    ...line('mask_brow', 'hourCopperLight', [[0.3, 34.95], [1, 35.35], [1.95, 36.1]], [[0.12, 0.14], [0.2, 0.18], [0.06, 0.08]], 0.08),
    // Cheeks, a thin mouth, and lines like cracks in old metal.
    ...line('mask_line', 'hourCopperDark', [[0.85, 33.9], [1.25, 33.1], [0.95, 32.2]], [0.05, 0.08, 0.04]),
    strand('mask_mouth', 'hourSteel', [[-0.85, 32.5], [-0.35, 32.32], [0.35, 32.32], [0.85, 32.5]].map(([x, y]) => front(x, y, 0.03)), [0.05, 0.1, 0.1, 0.05], { sides: 6 }),
    strand('mask_line', 'hourCopperDark', [[1.5, 36.4], [1, 36.1], [1.15, 35.7]].map(([x, y]) => front(x, y, 0.05)), [0.03, 0.06, 0.03], { sides: 5 }),
    ...SIDES.flatMap((side) => [
      drum('mask_bolt', 'hourGold', 'x', [side * 2.2, 34.2, 0.1], 0.72, 0.5),
      ...gear('hourCopperDark', [side * 2.4, 34.2, 0.1], 0.95, 0.24, 9, 'x'),
    ]),
    // A dial on its forehead, always at midnight.
    drum('brow_dial', 'hourGold', 'z', front(0, 36.4, 0.12), 0.62, 0.3),
    drum('matte_brow_dial', 'hourDial', 'z', front(0, 36.4, 0.24), 0.46, 0.24),
    box('brow_hand', 'hourSteel', [-0.06, 36.4, -2.72], [0.06, 36.78, -2.55]),
  ];
}

/** Long white hair that stands off in all directions and falls down its back. */
function hair() {
  const lock = (points, wide, i) => softStrand('hair', i % 3 === 1 ? 'hourHairShade' : 'hourHair', points, points.map((_, at) => [[0.6, 1, 0.8, 0.05][at] * wide, [0.35, 0.5, 0.36, 0.05][at] * wide]), { steps: 2, sides: 6, around: [0, 0.4] });
  const spikes = Array.from({ length: 13 }, (_, i) => {
    const angle = ((i / 12) * 230 - 115) * (Math.PI / 180);
    const [out, back] = [Math.sin(angle), Math.cos(angle)];
    const long = 1 + 0.28 * Math.sin(i * 2.7);
    return lock([[out * 1.5, 37, 0.4 + back * 0.9], [out * 2.9, 37.2 - (i % 2) * 0.8, 0.5 + back * 2.6], [out * 4.2 * long, 35 - (i % 3) * 0.8, 0.8 + back * 4.6 * long], [out * 5.4 * long, 31.6 - (i % 2) * 2, 1.2 + back * 6.6 * long]], 1.25, i);
  });
  const fringe = [[-1.7, -0.5], [-0.8, 0.2], [0.9, 0.1], [1.8, -0.7]].map(([x, low], i) => lock([[x * 0.6, 37.7, -0.6], [x * 1.05, 37.7, -2.1], [x * 1.4, 36.6 + low * 0.5, -2.75], [x * 1.55, 35.3 + low, -2.7]], 0.72, i));
  const top = [[-1, 0.5], [0.2, 1.3], [1.2, 0.3]].map(([x, z], i) => lock([[x * 0.5, 37.2, z], [x * 0.9, 38.5, z + 0.7], [x * 1.5, 38.8, z + 2.2], [x * 2, 37.8, z + 4]], 0.95, i));
  return [softBlob('hair', 'hourHairShade', [0, 36, 0.9], [2.35, 2.2, 2.4], {}, 14), ...spikes, ...fringe, ...top];
}

/** The part of the hair that swings when it moves. */
function mane() {
  return group('mane', [0, 35, 2.2], [[-3, 0], [-1.8, 2.4], [-0.6, 0.8], [0.7, 3.2], [1.9, 1.4], [3, 0.2]].map(([x, long], i) =>
    softStrand('mane', i % 2 ? 'hourHairShade' : 'hourHair', [[x * 0.8, 35.6, 2.4], [x * 1.25, 32.2, 4.8], [x * 1.5, 27.4 - long, 6.2], [x * 1.45, 21.6 - long, 6]], [[1, 0.6], [1.35, 0.65], [1.05, 0.5], [0.05, 0.05]], { sides: 6, around: [0, 0] })));
}

export const hourkeeperParts = [
  group('hips', [0, HIP, 0], [
    ...hips(),
    group('body', [0, WAIST, 0], [
      ...torso(),
      arm(-1, shortSword),
      arm(1, greatSword),
      group('head', [0, NECK, 0.2], [...mask(), ...hair(), mane()]),
    ]),
  ]),
].map((part) => resize(part, [0, 0, 0], SIZE));
