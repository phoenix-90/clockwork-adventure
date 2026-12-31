// The ticket inspector of the night train: a tall machine in a dark blue coat, with a lantern for a head, a steam whistle
// on its shoulder and giant ticket pliers.
// Measurements are in Blockbench units: 16 units are 1 metre.
// Models look towards -Z. x is right, y is up. The origin is on the floor.
import { blob, drum, gear, loft, shell, soft, strand } from './round-shapes.mjs';
import { box, group, rod } from './shapes.mjs';

const SIDES = [-1, 1];
const [softLoft, softBlob, softStrand, softShell] = [loft, blob, strand, shell].map(soft);
const WAIST = 14;
const NECK = [0, 28.4, 0];
const SHOULDER = 25.4;
/** The bolt that both halves of the pliers turn around. */
const BOLT = [7.4, 15, -9.4];

function coat() {
  const chest = [[WAIST, 4.5, 3.7], [18, 4.7, 3.9], [22, 5.5, 4.2], [25, 5.7, 4], [26.8, 4.4, 3.4], [27.8, 2.4, 2.4]];
  return [
    softLoft('coat', 'inspectorCoat', chest, { square: 2.5, sides: 16 }),
    // The skirts are open in front, so that the legs have space.
    softShell('coat_skirt', 'inspectorCoat', [[WAIST + 0.4, 4.7, 3.9, 0, 16, 344], [11, 5.6, 4.7, 0.2, 20, 340], [6.4, 6.7, 5.9, 0.5, 26, 334]], { square: 2.4, sides: 20, thickness: 0.5 }),
    softShell('coat_hem', 'inspectorGold', [[6.9, 6.75, 5.95, 0.5, 26, 334], [6.3, 6.9, 6.1, 0.5, 26, 334]], { square: 2.4, sides: 20, thickness: 0.6 }),
    softLoft('belt', 'inspectorDark', [[WAIST - 0.5, 4.9, 4.1], [WAIST + 1.1, 4.9, 4.1]], { square: 2.5, sides: 16 }),
    box('buckle', 'inspectorBrass', [-1.2, WAIST - 0.7, -4.5], [1.2, WAIST + 1.3, -4]),
    // Lapels, and two rows of buttons.
    ...SIDES.map((side) => softStrand('lapel', 'inspectorCoatLight', [[side * 1.6, 27.6, -2.6], [side * 2.7, 24.6, -4.1], [side * 0.7, 20.6, -4.4]], [[0.9, 0.3], [1.3, 0.3], [0.3, 0.25]], { steps: 3 })),
    ...SIDES.flatMap((side) => [17, 19.4, 21.8].map((y) => blob('button', 'inspectorGold', [side * 2.3, y, -4.15], 0.42, {}, 6))),
    softLoft('collar', 'inspectorCoatLight', [[26.6, 3.3, 3], [28.6, 2.9, 2.7]], { sides: 14 }),
    ...SIDES.flatMap((side) => [
      loft('epaulette', 'inspectorGold', [[25.9, 2.2, 2.3], [26.7, 1.7, 1.8], [27, 0.6, 0.7]], { x: side * 5.4, sides: 12 }),
      ...[-1.2, 0, 1.2].map((z) => rod('fringe', 'inspectorBrass', [side * 7.2, 26, z], [side * 7.5, 24.6, z], 0.35)),
    ]),
    // A badge with a cog, a roll of tickets, and a watch on a chain.
    ...gear('inspectorBrass', [-2.9, 23.6, -4.3], 1.1, 0.35, 9, 'z'),
    drum('ticket_roll', 'white', 'x', [-5.5, WAIST - 1.2, -2.4], 1.5, 1.4),
    drum('ticket_core', 'inspectorDark', 'x', [-5.5, WAIST - 1.2, -2.4], 0.5, 1.6),
    box('matte_ticket', 'white', [-6, WAIST - 6, -3.9], [-5, WAIST - 1.4, -3.8]),
    strand('watch_chain', 'inspectorGold', [[1.6, 17, -4.2], [2.8, 15.9, -4.3], [4, 16.8, -3.7]], 0.16, { sides: 5 }),
  ];
}

/** Its head is a lantern of brass and glass, under the cap of a railwayman. */
function head() {
  const [, y] = NECK;
  const [low, high] = [y + 1.4, y + 6.8];
  return group('head', NECK, [
    drum('neck', 'inspectorDark', 'y', [0, y + 0.2, 0], 1.2, 1.8),
    loft('lantern_foot', 'inspectorBrass', [[y + 0.6, 1.6], [y + 1, 3], [low + 0.2, 3.1], [low + 0.4, 2.6]], { sides: 14 }),
    group('lantern', [0, (low + high) / 2, 0], [loft('glow_lantern', 'inspectorLight', [[low, 2.2], [low + 1.6, 2.6], [high - 1.4, 2.5], [high, 2]], { sides: 14 })]),
    ...[45, 135, 225, 315].map((angle) => {
      const [x, z] = [Math.sin((angle * Math.PI) / 180) * 2.8, Math.cos((angle * Math.PI) / 180) * 2.8];
      return rod('lantern_bar', 'inspectorBrass', [x, low, z], [x * 0.92, high + 0.2, z * 0.92], 0.42);
    }),
    drum('lantern_ring', 'inspectorBrass', 'y', [0, low + 2.7, 0], 2.85, 0.35),
    // Two lenses are its eyes, and a grille its moustache.
    ...SIDES.flatMap((side) => [
      drum('eye_ring', 'inspectorDark', 'z', [side * 1.15, low + 3.7, -2.6], 1, 0.5),
      drum('glow_eye', 'inspectorEye', 'z', [side * 1.15, low + 3.7, -2.85], 0.62, 0.3),
      strand('moustache', 'inspectorBrass', [[0, low + 1.9, -2.9], [side * 1.5, low + 1.5, -3], [side * 2.7, low + 2.2, -2.4]], [[0.3, 0.5], [0.3, 0.45], [0.12, 0.12]], { steps: 3 }),
    ]),
    // The cap.
    loft('lantern_lid', 'inspectorBrass', [[high, 2.6], [high + 0.5, 2.9], [high + 0.7, 2.8]], { sides: 14 }),
    softLoft('cap_band', 'inspectorDark', [[high + 0.6, 2.95], [high + 2, 3]], { sides: 16 }),
    loft('cap_braid', 'inspectorGold', [[high + 1, 3.1], [high + 1.5, 3.1]], { sides: 16 }),
    softLoft('cap', 'inspectorCoat', [[high + 2, 3.1], [high + 3, 3.9], [high + 3.8, 3.8], [high + 4.2, 2.6]], { sides: 16 }),
    softBlob('visor', 'inspectorDark', [0, high + 0.8, -2.9], [2.5, 0.28, 1.9], { rotation: [14, 0, 0] }, 14),
    ...gear('inspectorGold', [0, high + 2.4, -3.6], 1, 0.4, 8, 'z'),
  ]);
}

/** It stands on the left shoulder, with a chain to pull. The game lets steam out of it. */
function whistle() {
  const [x, z] = [-5.2, 0.6];
  return group('whistle', [x, 26.6, z], [
    drum('whistle_foot', 'inspectorCopper', 'y', [x, 27.2, z], 0.8, 1),
    drum('whistle_pipe', 'inspectorBrass', 'y', [x, 28.6, z], 0.5, 2.2),
    loft('whistle_bowl', 'inspectorBrass', [[29.4, 0.6], [30, 1.3], [30.5, 1.3]], { x, z, sides: 12 }),
    loft('whistle_bell', 'inspectorBrass', [[31, 1.25], [33.8, 1.25], [34.6, 0.9], [34.9, 0.3]], { x, z, sides: 12 }),
    drum('whistle_rod', 'inspectorCopper', 'y', [x, 30.8, z], 0.35, 1),
    rod('whistle_lever', 'inspectorCopper', [x, 28.4, z], [x - 2.6, 28.8, z - 0.6], 0.4),
    ...Array.from({ length: 5 }, (_, i) => rod('whistle_chain', i % 2 ? 'inspectorCopper' : 'inspectorGold', [x - 2.6, 28.7 - i * 0.9, z - 0.6], [x - 2.6, 27.6 - i * 0.9, z - 0.6], i % 2 ? 0.2 : 0.4, i % 2 ? 0.4 : 0.2)),
    drum('whistle_grip', 'inspectorCopper', 'x', [x - 2.6, 23.6, z - 0.6], 0.6, 0.5),
  ]);
}

function sleeve(side, elbow, hand) {
  const top = [side * 5.9, SHOULDER, 0];
  return [
    softStrand('sleeve', 'inspectorCoat', [top, [(top[0] + elbow[0]) / 2 + side * 0.3, (top[1] + elbow[1]) / 2, 0.3], elbow], [1.9, 1.7, 1.45], { steps: 3 }),
    drum('elbow', 'inspectorBrass', 'x', elbow, 1.4, 1.9),
    softStrand('cuff', 'inspectorCoatLight', [elbow, elbow.map((value, i) => value + (hand[i] - value) * 0.62)], [1.4, 1.7], { steps: 1 }),
    rod('wrist', 'inspectorBrass', elbow.map((value, i) => value + (hand[i] - value) * 0.6), hand, 0.9),
    softBlob('glove', 'inspectorDark', hand, [1.2, 1.2, 1.3]),
  ];
}

function leftArm() {
  const hand = [-6.8, 13.4, -1.6];
  return group('left_arm', [-5.9, SHOULDER, 0], [
    ...sleeve(-1, [-7.2, 19.2, 0.6], hand),
    ...[-0.7, 0, 0.7].map((z) => softStrand('finger', 'inspectorDark', [[-7.1, 12.9, z - 1.6], [-7.2, 11.6, z - 1.9], [-6.8, 10.8, z - 2.1]], 0.36, { sides: 5 })),
  ]);
}

/** Half of the pliers: a jaw in front of the bolt, and the handle of the other side behind it. */
function jaw(name, up, more) {
  const [x, y, z] = BOLT;
  const tip = z - 9.5;
  return group(name, BOLT, [
    rod('handle', 'inspectorCopper', [x, y, z], [x, y - up * 1.9, z + 6.6], 0.9, 1.2),
    softStrand('grip', 'inspectorDark', [[x, y - up * 1.25, z + 4.2], [x, y - up * 2, z + 7], [x, y - up * 1.6, z + 9]], 0.75, { steps: 2 }),
    strand('jaw', 'inspectorSteel', [[x, y, z + 0.6], [x, y + up * 1.9, z - 3], [x, y + up * 1.7, z - 6.4], [x, y + up * 0.85, tip]], [[1, 1.3], [1.15, 1.2], [1.1, 0.9], [0.95, 0.6]], { steps: 3 }),
    ...[2.6, 4.4, 6.2].map((ahead, i) => rod('jaw_tooth', 'inspectorBrass', [x, y + up * (1.1 - i * 0.16), z - ahead], [x, y + up * 0.12, z - ahead], 0.7)),
    ...more,
  ]);
}

function rightArm() {
  const [x, y, z] = BOLT;
  return group('right_arm', [5.9, SHOULDER, 0], [
    ...sleeve(1, [7.4, 19, 1.2], [7.4, 15, -2.4]),
    jaw('upper_jaw', 1, [drum('punch', 'inspectorGold', 'y', [x, y + 0.7, z - 8.4], 0.55, 1.6)]),
    jaw('lower_jaw', -1, [drum('die', 'inspectorGold', 'y', [x, y - 0.8, z - 8.4], 1, 0.6)]),
    drum('bolt', 'inspectorGold', 'x', BOLT, 1.25, 2.8),
    drum('bolt_head', 'inspectorCopper', 'x', BOLT, 0.6, 3.3),
  ]);
}

function leg(side) {
  const x = side * 2.3;
  return group(side > 0 ? 'right_leg' : 'left_leg', [x, WAIST - 1, 0], [
    softLoft('trouser', 'inspectorTrousers', [[WAIST - 0.6, 1.9, 2.1], [8, 1.6, 1.8, -0.1], [3.4, 1.5, 1.7, 0.1]], { x, sides: 10 }),
    drum('ankle', 'inspectorBrass', 'y', [x, 3, 0.1], 1.6, 0.7),
    softLoft('boot', 'inspectorDark', [[0, 1.75, 2.9, -0.9], [1, 1.75, 2.8, -0.8], [2, 1.5, 1.9, -0.1], [3, 1.4, 1.6, 0.1]], { x, square: 2.6 }),
    blob('toe_cap', 'inspectorBrass', [x, 0.9, -3], [1.4, 0.85, 1], {}, 8),
  ]);
}

export const inspectorParts = [
  group('body', [0, WAIST, 0], [...coat(), head(), whistle(), leftArm(), rightArm()]),
  ...SIDES.map(leg),
];
