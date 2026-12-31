// The rusty diver of the stilt village: an old diving suit of brass and canvas, with a round helmet, tanks on its
// back, a hose that shoots water and a heavy anchor.
// Measurements are in Blockbench units: 16 units are 1 metre.
// Models look towards -Z. x is right, y is up.
import { blob, drum, gear, loft, soft, strand } from './round-shapes.mjs';
import { box, group, pipe, rod } from './shapes.mjs';

const SIDES = [-1, 1];
const softLoft = soft(loft);

const HIP = 12;
const SHOULDER = 20.8;
/** Both arms are this far from the middle. */
const ARM = 8;
/** The middle of the helmet. */
const HEAD = [0, 28, -0.4];
const HEAD_RADIUS = 5;
const circle = (count, start = 0) => Array.from({ length: count }, (_, i) => start + (i / count) * Math.PI * 2);

/** Folds of cloth around an arm or a leg. */
const folds = (x, levels, z = 0) => levels.map(([y, radius]) => softLoft('fold', 'diverFold', [[y - 0.35, radius - 0.25], [y, radius + 0.12], [y + 0.35, radius - 0.25]], { x, z }));

function leg(side) {
  const x = side * 3;
  return group(side === 1 ? 'right_leg' : 'left_leg', [x, HIP, 0], [
    softLoft('trousers', 'diverCanvas', [[13.4, 2.6, 2.9], [11, 2.8, 3], [8, 2.5, 2.7], [5.4, 2.3, 2.5], [4.4, 2, 2.2]], { x }),
    ...folds(x, [[10.4, 2.8], [6, 2.45], [5, 2.35]]),
    // A copper plate on the knee, on a strap.
    softLoft('knee_strap', 'strap', [[7.5, 2.58, 2.8], [8.5, 2.62, 2.85]], { x }),
    blob('knee', 'oldCopper', [x, 8, -2.6], [1.5, 1.6, 0.8]),
    drum('knee_bolt', 'gold', 'z', [x, 8, -3.35], 0.45, 0.4),
    // Boots of lead with brass caps.
    loft('boot', 'gunmetal', [[1, 2.5, 3.2, -0.7], [2.4, 2.4, 3, -0.6], [4, 2.3, 2.5, -0.1], [4.9, 2.4, 2.6]], { x, square: 2.4 }),
    loft('boot_ring', 'diverBrass', [[4.6, 2.5, 2.7], [4.8, 2.75, 2.95], [5.3, 2.75, 2.95], [5.5, 2.4, 2.6]], { x }),
    loft('sole', 'darkIron', [[0, 2.8, 4, -1], [0.9, 2.85, 4.05, -1], [1.1, 2.6, 3.7, -1]], { x, square: 2.8 }),
    blob('boot_cap', 'diverBrass', [x, 1.7, -3.6], [2.2, 1.3, 1.5]),
    ...SIDES.map((edge) => blob('boot_bolt', 'oldCopper', [x + edge * 2.45, 3, -0.6], 0.4, {}, 6)),
  ]);
}

function torso() {
  const chest = [[11, 4.7, 3.5], [13, 5.1, 3.9], [16, 5.5, 4.2], [19, 5.8, 4.2], [21.4, 5.2, 3.8], [22.6, 3.8, 3.2]];
  return [
    softLoft('suit', 'diverCanvas', chest, { square: 2.4, sides: 18 }),
    ...[14.6, 16.4].map((y) => softLoft('suit_fold', 'diverFold', [[y - 0.4, 5.15, 3.95], [y, 5.6, 4.35], [y + 0.4, 5.25, 4.05]], { square: 2.4, sides: 18 })),
    // The belt with weights of lead.
    softLoft('belt', 'strap', [[11.4, 5, 3.8], [11.6, 5.25, 4.05], [13, 5.3, 4.1], [13.2, 5.1, 3.9]], { square: 2.4, sides: 18 }),
    ...[-3.4, 3.4].map((x) => box('weight', 'gunmetal', [x - 1.1, 11.2, -4.7], [x + 1.1, 13.4, -3.4])),
    drum('buckle', 'diverBrass', 'z', [0, 12.3, -4.2], 1.4, 0.6),
    drum('buckle_middle', 'oldCopper', 'z', [0, 12.3, -4.5], 0.7, 0.5),
    // The collar of brass that the helmet is screwed to.
    loft('breastplate', 'diverBrass', [[18.4, 3.6, 4.1, -0.2], [19, 5.4, 4.7, -0.1], [21.4, 6, 4.8], [22.8, 4.9, 4.4], [23.6, 4, 3.9]], { square: 2.3, sides: 18 }),
    loft('collar', 'oldCopper', [[23, 4.3, 4.3], [23.2, 4.7, 4.7], [24.2, 4.7, 4.7], [24.4, 4.3, 4.3]], { z: -0.3, sides: 18 }),
    ...circle(10, 0.3).map((turn) => blob('collar_bolt', 'gold', [Math.cos(turn) * 4.6, 23.7, -0.3 + Math.sin(turn) * 4.6], 0.45, {}, 6)),
    ...[-3.2, 3.2].map((x) => blob('plate_bolt', 'gold', [x, 20.4, -4.5], 0.42, {}, 6)),
    // A pressure gauge on the chest.
    drum('gauge', 'oldCopper', 'z', [0, 20, -4.7], 1.5, 0.8),
    drum('matte_gauge_face', 'ninjaDial', 'z', [0, 20, -5.05], 1.15, 0.3),
    rod('matte_gauge_hand', 'red', [0, 20, -5.25], [0.65, 20.6, -5.25], 0.2, 0.1),
    ...rust([[4.9, 21.8, -2.6], [-5.2, 20.6, -2.4], [2.2, 22.4, -4]]),
  ];
}

/** Green spots, where salt water has eaten the brass. */
const rust = (places) => places.map((place, i) => blob('matte_verdigris', 'verdigris', place, [0.9 - (i % 2) * 0.25, 0.7, 0.6], {}, 7));

/** A window in the helmet, seen from its middle along a direction. `turn` is 0 in front and 90 on the right. */
function porthole(turn, radius) {
  const angle = (turn * Math.PI) / 180;
  const at = (reach) => [HEAD[0] + Math.sin(angle) * reach, HEAD[1], HEAD[2] - Math.cos(angle) * reach];
  const axis = turn === 0 ? 'z' : 'x';
  return {
    frame: [
      drum('window_ring', 'oldCopper', axis, at(HEAD_RADIUS - 0.2), radius + 0.75, 1.3),
      drum('window_rim', 'gold', axis, at(HEAD_RADIUS + 0.45), radius + 0.45, 0.5),
      ...circle(6, 0.5).map((bolt) => {
        const [across, up] = [Math.cos(bolt) * (radius + 0.6), Math.sin(bolt) * (radius + 0.6)];
        const [x, y, z] = at(HEAD_RADIUS + 0.5);
        return blob('window_bolt', 'agedBrass', axis === 'z' ? [x + across, y + up, z] : [x, y + up, z + across], 0.32, {}, 6);
      }),
    ],
    glass: drum('glow_window', 'diverLight', axis, at(HEAD_RADIUS + 0.55), radius, 0.4),
  };
}

function head() {
  const windows = [porthole(0, 2.2), porthole(90, 1.3), porthole(-90, 1.3)];
  const front = HEAD[2] - HEAD_RADIUS - 0.95;
  return [
    blob('helmet', 'diverBrass', HEAD, HEAD_RADIUS, {}, 18),
    loft('helmet_neck', 'diverBrass', [[23.8, 4.1], [25.2, 4.5]], { z: HEAD[2], sides: 18 }),
    ...windows.flatMap(({ frame }) => frame),
    // The game makes these brighter before it attacks.
    group('windows', HEAD, windows.map(({ glass }) => glass)),
    // Bars in front of the big window.
    ...[-0.8, 0.8].map((x) => rod('window_bar', 'oldCopper', [x, HEAD[1] - 2.3, front], [x, HEAD[1] + 2.3, front], 0.36)),
    // A small window and a valve on top.
    drum('valve', 'oldCopper', 'y', [0, 33.1, -0.4], 1.5, 1.1),
    drum('valve_wheel', 'red', 'y', [0, 34, -0.4], 1.9, 0.4),
    drum('valve_knob', 'gold', 'y', [0, 34.4, -0.4], 0.6, 0.6),
    // A comb of copper from front to back.
    strand('comb', 'oldCopper', [[0, 31.4, -4.2], [0, 33, -2], [0, 33.3, 0.4], [0, 32.2, 3], [0, 29.4, 5]], [0.35, 0.5], { flat: true, sides: 6 }),
    ...rust([[2.6, 31.9, -2], [-3.6, 30.6, -2.4], [-2.6, 25, -4]]),
  ];
}

/** Two tanks of air on its back, with pipes to the helmet. */
function tanks() {
  return SIDES.flatMap((side) => {
    const x = side * 2.5;
    return [
      loft('tank', side === 1 ? 'oldCopper' : 'diverBrass', [[11.6, 1], [12.4, 2], [14, 2.25], [21.6, 2.25], [23.2, 1.8], [24, 0.8]], { x, z: 6 }),
      ...[14.4, 18, 21].map((y) => drum('tank_ring', 'gunmetal', 'y', [x, y, 6], 2.42, 0.5)),
      drum('tank_valve', 'gold', 'y', [x, 24.4, 6], 0.7, 0.9),
      ...pipe('tank_pipe', 'darkCopper', [[x, 24.6, 6], [x * 1.1, 26.4, 5.8], [x, 27.6, 4]], 0.7),
    ];
  }).concat([
    box('tank_mount', 'darkIron', [-3, 14, 3.4], [3, 21, 4.6]),
    ...gear('gold', [0, 17.4, 8.2], 1.6, 0.5, 10, 'z'),
  ]);
}

/** The right arm holds a nozzle of brass ahead, with a hose to the tanks. */
function hoseArm() {
  const [x, y] = [ARM, SHOULDER];
  return group('hose_arm', [x, y, 0], [
    blob('shoulder', 'diverBrass', [x - 0.5, y, 0], [2.7, 2.7, 2.7], {}, 12),
    drum('shoulder_bolt', 'oldCopper', 'x', [x + 2, y, 0], 1.1, 0.8),
    { ...softLoft('sleeve', 'diverCanvas', [[y - 7, 1.9], [y - 4, 2.1], [y - 0.5, 2.2]], { x }), origin: [x, y, 0], rotation: [90, 0, 0] },
    ...[-2.6, -4.4, -6].map((z) => drum('matte_fold', 'diverFold', 'z', [x, y, z], 2.25, 0.6)),
    drum('cuff', 'oldCopper', 'z', [x, y, -7.4], 2.3, 1),
    softBlobHand([x, y - 0.4, -9]),
    // The nozzle.
    drum('nozzle', 'gunmetal', 'z', [x, y, -10.4], 1.5, 4.6),
    drum('nozzle_ring', 'gold', 'z', [x, y, -9], 1.8, 0.6),
    drum('nozzle_ring', 'gold', 'z', [x, y, -12], 1.8, 0.6),
    { ...loft('nozzle_mouth', 'diverBrass', [[y + 12.4, 1.3], [y + 14.4, 2], [y + 15.2, 2.2]], { x, sides: 14 }), origin: [x, y, 0], rotation: [-90, 0, 0] },
    drum('matte_nozzle_hole', 'hose', 'z', [x, y, -15.05], 1.6, 0.4),
    drum('nozzle_tap', 'red', 'y', [x, y + 2.4, -10.4], 1.2, 0.4),
    rod('nozzle_tap_rod', 'oldCopper', [x, y + 1.2, -10.4], [x, y + 2.4, -10.4], 0.5),
    strand('matte_hose', 'hose', [[x + 0.6, y - 1.2, -9.6], [x + 1.6, y - 3.8, -6], [x + 1, y - 4.6, -0.5], [x - 2, y - 3.4, 3.4], [x - 4.4, y - 2.4, 5]], 0.75, { sides: 7, steps: 3 }),
  ]);
}

const softBlobHand = (at) => blob('matte_glove', 'leather', at, [1.8, 1.9, 1.7]);

/** The left arm hangs down and holds an anchor as large as its leg. */
function anchorArm() {
  const x = -ARM;
  const ring = 9.4;
  return group('anchor_arm', [x, SHOULDER, 0], [
    blob('shoulder', 'diverBrass', [x + 0.5, SHOULDER, 0], [2.7, 2.7, 2.7], {}, 12),
    drum('shoulder_bolt', 'oldCopper', 'x', [x - 2, SHOULDER, 0], 1.1, 0.8),
    softLoft('sleeve', 'diverCanvas', [[20.4, 2.2], [17, 2.1], [14, 1.9]], { x }),
    ...folds(x, [[18.4, 2.2], [16.6, 2.1], [15, 2]]),
    drum('cuff', 'oldCopper', 'y', [x, 13.6, 0], 2.3, 1),
    softBlobHand([x, 11.8, 0]),
    strand('anchor_ring', 'oldCopper', circle(12).concat(0).map((turn) => [x, ring + Math.cos(turn) * 1.9, Math.sin(turn) * 1.9]), 0.42, { steps: 1, sides: 6 }),
    rod('anchor', 'diverIron', [x, 8, 0], [x, 0.4, 0], 1.5),
    rod('anchor_bar', 'oldCopper', [x, 6.4, -3.2], [x, 6.4, 3.2], 1),
    ...SIDES.flatMap((side) => [
      blob('anchor_knob', 'oldCopper', [x, 6.4, side * 3.3], 0.8, {}, 8),
      ...pipe('anchor', 'diverIron', [[x, 0.6, 0], [x, 1.2, side * 3], [x, 3.6, side * 5]], 1.4),
      box('fluke', 'diverIron', [x - 1.3, 2.8, side * 4.9 - 1], [x + 1.3, 5, side * 4.9 + 1], { origin: [x, 3.8, side * 4.9], rotation: [side * 35, 0, 0] }),
    ]),
    ...rust([[x - 0.7, 3.4, 0.4], [x + 0.5, 1.4, -1.8]]),
  ]);
}

export const diverParts = [
  ...SIDES.map(leg),
  group('body', [0, HIP, 0], [...torso(), ...head(), ...tanks(), hoseArm(), anchorArm()]),
];
