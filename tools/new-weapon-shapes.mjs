// The clockwork bow, the steel umbrella, the drill lance, the magnet cannon, the piston fists and the gramophone.
// Measurements are in Blockbench units: 16 units are 1 metre.
// Weapons point towards -Z, with the grip at the centre. x is right, y is up.
// The game moves the groups, so their names and pivots have to stay.
import { blob, drum, resize, solid } from './round-shapes.mjs';
import { box, group } from './shapes.mjs';
import { band, circle, hoop, strand, toothed, turned, winding } from './weapon-shapes.mjs';
import { gauge, triggerParts } from './workshop-shapes.mjs';

const SIDES = [-1, 1];

/** Where the string holds the arrow. The same numbers are in `BowParts.ts`. */
const NOCK = [0, 1.5, 2.1];


/** One arm of the bow: dark wood with a spring of steel in front of it. */
function limb(name, up) {
  const at = (y, z) => [0, up * y, z];
  return group(name, at(2.2, -0.6), [
    strand('matte_wood', 'walnut', [at(1.9, -0.5), at(4.4, -1.45), at(7, -0.55), at(8.9, 1.3), at(9.8, 1.75)], [[0.62, 0.34], [0.58, 0.3], [0.48, 0.26], [0.36, 0.22], [0.24, 0.2]], { sides: 10, steps: 5 }),
    strand('spring', 'swordEdge', [at(2, -0.95), at(4.5, -1.95), at(7.2, -1), at(8.9, 0.75)], [[0.44, 0.12], [0.42, 0.12], [0.34, 0.11], [0.2, 0.09]], { sides: 8, steps: 5 }),
    ...[[2.9, -1.05], [5.2, -1.6], [7.5, -0.35]].map(([y, z], i) => strand('band', 'swordGold', [at(y - 0.16, z), at(y + 0.16, z + (i === 2 ? 0.16 : 0))], [[0.72 - i * 0.07, 0.62 - i * 0.05], [0.72 - i * 0.07, 0.62 - i * 0.05]], { sides: 12, steps: 1 })),
    // The hook for the string.
    blob('tip', 'swordGold', at(9.6, 1.85), [0.34, 0.42, 0.42]),
    drum('tip_wheel', 'swordCopper', 'x', at(9.5, 2), 0.5, 0.4),
  ]);
}

/** A bow with a gearbox at each arm. The string turns the gears when it goes back. */
export function clockworkBowParts() {
  return [
    strand('riser', 'gunmetal', [[0, -3.2, -0.7], [0, -1.9, -0.5], [0, 0, -0.75], [0, 1.9, -0.5], [0, 3.2, -0.7]], [[0.62, 0.66], [0.6, 0.6], [0.42, 0.36], [0.6, 0.6], [0.62, 0.66]], { sides: 12, steps: 5 }),
    strand('matte_grip', 'leather', [[0, -1.5, -0.32], [0, -0.7, -0.1], [0, 0.4, -0.12], [0, 1, -0.4]], [[0.56, 0.66], [0.62, 0.72], [0.6, 0.7], [0.5, 0.56]], { sides: 12, steps: 4 }),
    ...[-1.4, 0.95].map((y) => band('grip_band', 'swordGold', 'y', [0, -0.35], y, 0.12, 0.66, 0.74, { sides: 14 })),
    // The arrow lies on this.
    strand('rest', 'swordGold', [[-0.55, 1.05, -0.7], [0, 1.2, -0.8], [0.55, 1.45, -0.7]], 0.13, { sides: 6, steps: 3 }),
    // Two gearboxes, open at the sides.
    ...SIDES.flatMap((up) => [
      drum('gearbox', 'gunmetal', 'x', [0, up * 2.7, -0.7], 1.02, 0.8),
      group(up > 0 ? 'gear_top' : 'gear_bottom', [0, up * 2.7, -0.7], [
        ...SIDES.flatMap((side) => toothed('swordGold', 'swordCopper', 'x', [side * 0.58, up * 2.7, -0.7], 1.16, 0.24, 12)),
        ...SIDES.map((side) => drum('glow_hub', 'monocle', 'x', [side * 0.74, up * 2.7, -0.7], 0.3, 0.12)),
        ...SIDES.flatMap((side) => circle(3, 0.68).map(([y, z]) => drum('matte_hole', 'eye', 'x', [side * 0.71, up * 2.7 + y, -0.7 + z], 0.17, 0.06))),
      ]),
    ]),
    // A small lamp in front, which gets brighter as you draw.
    turned('lamp', 'swordGold', 'z', [0, 0], [[-1.1, 0.42], [-1.5, 0.5], [-1.7, 0.4]], { sides: 14 }),
    drum('glow_lamp', 'monocle', 'z', [0, 0, -1.64], 0.34, 0.12),
    limb('limb_top', 1),
    limb('limb_bottom', -1),
    group('string', [0, 0, 2.1], [
      strand('string', 'canvas', [[0, -9.5, 2.1], [0, 0, 2.1], [0, 9.5, 2.1]], 0.07, { sides: 5, steps: 1 }),
    ]),
    group('arrow', NOCK, [
      drum('matte_shaft', 'wood', 'z', [0, 1.5, -3.6], 0.13, 11.4),
      turned('head', 'swordEdge', 'z', [0, 1.5], [[-11.4, 0.02], [-10.6, 0.26], [-9.6, 0.42], [-9.2, 0.16]], { sides: 4 }),
      band('glow_neck', 'monocle', 'z', [0, 1.5], -8.9, 0.24, 0.2, 0.2, { sides: 10 }),
      band('neck', 'swordGold', 'z', [0, 1.5], -8.4, 0.16, 0.22, 0.22, { sides: 10 }),
      ...[90, 210, 330].map((angle) => box('matte_feather', 'crownRed', [-0.05, 1.6, -0.2], [0.05, 2.25, 1.7], { origin: [0, 1.5, 0.6], rotation: [0, 0, angle - 90] })),
      blob('nock', 'swordGold', [0, 1.5, 2.05], [0.2, 0.2, 0.26], undefined, 8),
    ]),
  ];
}

/** Where the ribs turn, along the stick. */
const HUB_Z = -14.4;
const PETALS = 8;

/**
 * One plate of the roof, folded back along the stick, and the rib in front of it. The game turns them outwards to open
 * the umbrella, and makes the plate wide enough to meet the next one.
 */
function petal(number) {
  const angle = (number * 2 * Math.PI) / PETALS;
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  /** From a petal that points up to its place around the stick. */
  const turn = ([x, y, z]) => [x * cos - y * sin, x * sin + y * cos, z];
  const ring = (z, y, half, thick) => [[-half, y - thick], [half, y - thick], [half * 0.94, y + thick * 0.4], [0, y + thick], [-half * 0.94, y + thick * 0.4]].map(([x, up]) => turn([x, up, z]));
  const along = [[0, 0.34, 0.09], [2, 0.62, 0.17], [5, 0.86, 0.36], [8, 1.02, 0.53], [10, 1.1, 0.64]];
  const plates = along.map(([at, y, half]) => ring(HUB_Z + at, y, half, 0.1));
  const rim = [[9.7, 1.14, 0.63], [10.3, 1.18, 0.665]].map(([at, y, half]) => ring(HUB_Z + at, y, half, 0.15));
  return [
    group(`petal_${number + 1}`, [0, 0, HUB_Z], [
      solid('plate', number % 2 === 0 ? 'gunmetal' : 'swordCopper', plates),
      solid('rim', 'swordGold', rim),
    ]),
    group(`rib_${number + 1}`, [0, 0, HUB_Z], [
      strand('rib', 'swordEdge', along.map(([at, y]) => turn([0, y + 0.16, HUB_Z + at])), [0.09, 0.12, 0.12, 0.11, 0.1], { sides: 6, steps: 2 }),
      blob('rib_end', 'swordGold', turn([0, 1.26, HUB_Z + 10.4]), 0.2, undefined, 8),
    ]),
  ];
}

/** Closed, with its roof folded around the stick. A spike in front, and a crook to hold it by. */
export function steelUmbrellaParts() {
  const o = [0, 0];
  return [
    turned('stick', 'swordEdge', 'z', o, [[-15, 0.26], [-2, 0.3]], { sides: 12 }),
    strand('matte_crook', 'walnut', [[0, 0, -2.2], [0, 0, 0], [0, 0, 2.6], [0, -0.5, 4.3], [0, -1.9, 4.9], [0, -3, 4.2], [0, -3.2, 3.1]], [0.5, 0.58, 0.56, 0.52, 0.5, 0.46, 0.4], { sides: 12, steps: 5 }),
    blob('crook_end', 'swordGold', [0, -3.2, 2.95], [0.5, 0.5, 0.42]),
    ...[-2.3, 2.5].map((z) => band('crook_band', 'swordGold', 'z', o, z, 0.2, 0.68, 0.68, { sides: 16 })),
    winding('matte_cord', 'swordCopper', [-1.7, 1.9], 6, [0.62, 0.62], 0.07),
    // The button that opens it.
    drum('button_foot', 'swordCopper', 'y', [0, 0.5, -2.9], 0.34, 0.4),
    drum('glow_button', 'enemyLaser', 'y', [0, 0.76, -2.9], 0.22, 0.2),
    // What it stores lights up in this tube.
    turned('store', 'swordGold', 'z', o, [[-4.3, 0.5], [-4.1, 0.7], [-3.6, 0.7], [-3.4, 0.5]], { sides: 16 }),
    band('glow_store', 'fireMiddle', 'z', o, -3.85, 0.16, 0.76, 0.76, { sides: 16 }),
    ...Array.from({ length: PETALS }, (_, i) => petal(i)).flat(),
    // The hub and the spike.
    turned('hub', 'swordGold', 'z', o, [[HUB_Z - 1.1, 0.3], [HUB_Z - 0.8, 0.56], [HUB_Z - 0.2, 0.66], [HUB_Z + 0.4, 0.6]], { sides: 16 }),
    band('glow_hub', 'fireMiddle', 'z', o, HUB_Z - 0.95, 0.12, 0.5, 0.5, { sides: 16 }),
    turned('spike', 'swordEdge', 'z', o, [[-20, 0.02], [-18.6, 0.17], [-16.4, 0.26], [HUB_Z - 0.9, 0.34]], { sides: 10 }),
  ];
}

/** The line around which the drill turns. */
const AXLE = [0, 1.3];

/** A long cone with a ridge that winds around it, driven by a small steam engine right behind your hand guard. */
export function drillLanceParts() {
  const [ax, ay] = AXLE;
  const radiusAt = (z) => 1.75 * Math.min(1, (z + 20) / 10.6) ** 0.85;
  const ridge = (start) => {
    const points = Array.from({ length: 34 }, (_, i) => {
      const share = i / 33;
      const z = -9.6 - 9.6 * share;
      const angle = start + share * Math.PI * 2 * 2.6;
      const reach = radiusAt(z) + 0.05;
      return [ax + Math.cos(angle) * reach, ay + Math.sin(angle) * reach, z];
    });
    return strand('ridge', 'swordGold', points, points.map((_, i) => 0.3 * (1 - i / 38)), { sides: 6, steps: 2 });
  };
  return [
    // The stock lies under your arm.
    strand('matte_stock', 'walnut', [[0, 0.9, -1], [0, 0.9, 2], [0, 0.6, 5], [0, 0.3, 7.6]], [[0.7, 0.86], [0.66, 0.8], [0.76, 1], [0.86, 1.3]], { sides: 12, steps: 4 }),
    strand('butt_plate', 'swordCopper', [[0, 1.7, 7.6], [0, 0.3, 7.9], [0, -1.1, 7.6]], [[0.5, 0.24], [0.92, 0.3], [0.5, 0.24]], { sides: 10, steps: 3 }),
    strand('matte_grip', 'walnut', [[0, 0.5, -0.5], [0, -0.7, 0], [0, -2.2, 0.75], [0, -3, 1.05]], [[0.55, 0.75], [0.6, 0.78], [0.66, 0.84], [0.5, 0.6]], { sides: 12, steps: 4 }),
    strand('grip_cap', 'swordGold', [[0, -2.9, 1.02], [0, -3.2, 1.14]], [[0.72, 0.9], [0.6, 0.76]], { sides: 12, steps: 1 }),
    ...triggerParts(),
    // The engine: a boiler with a piston on each side.
    turned('boiler', 'gunmetal', 'z', AXLE, [[-7.4, 1], [-7, 1.5], [-6, 1.64], [-3.4, 1.64], [-2.4, 1.4], [-1.4, 0.9]], { sides: 18 }),
    ...[-6.4, -3.2].map((z) => band('boiler_band', 'swordGold', 'z', AXLE, z, 0.18, 1.74, 1.74, { sides: 18 })),
    ...circle(8, 1.74).flatMap(([x, y]) => [-6.4, -3.2].map((z) => blob('rivet', 'swordCopper', [ax + x, ay + y, z], 0.13, undefined, 6))),
    ...SIDES.flatMap((side) => [
      turned('cylinder', 'swordCopper', 'z', [side * 1.95, 0.7], [[-5.2, 0.4], [-5, 0.56], [-2.6, 0.56], [-2.4, 0.4]], { sides: 14 }),
      drum('glow_window', 'furnace', 'x', [side * 1.62, 1.9, -4.8], 0.42, 0.3),
      group(side < 0 ? 'piston_left' : 'piston_right', [side * 1.95, 0.7, -5.2], [
        drum('piston', 'steel', 'z', [side * 1.95, 0.7, -6.2], 0.2, 2.6),
        drum('piston_head', 'swordGold', 'z', [side * 1.95, 0.7, -7.5], 0.36, 0.4),
      ]),
      strand('steam_pipe', 'copper', [[side * 1, 2.4, -2.8], [side * 1.5, 2.8, -1.4], [side * 1.3, 2.4, 0.4], [side * 0.9, 1.5, 1.6]], 0.2, { sides: 7, steps: 4 }),
    ]),
    ...gauge([0, 3.8, -1.6], 0.9),
    drum('gauge_foot', 'gunmetal', 'y', [0, 2.9, -2], 0.34, 0.9),
    // A guard like that of a knight, which keeps the splinters off your hand.
    turned('guard_plate', 'swordCopper', 'z', AXLE, [[-8.6, 1.5], [-8.2, 1.9], [-7.4, 2.3], [-7, 2.4], [-7.1, 2.2], [-7.9, 1.5]], { sides: 22 }),
    hoop('guard_rim', 'swordGold', 'z', AXLE, -7, 2.38, 0.15),
    turned('matte_foregrip', 'walnut', 'z', [0, -1], [[-6.4, 0.5, 0.36], [-6, 0.86, 0.58], [-4.6, 0.94, 0.64], [-3.4, 0.8, 0.5]], { square: 2.8 }),
    group('drill', [ax, ay, -9], [
      turned('collar', 'swordGold', 'z', AXLE, [[-9.6, 1.86], [-9.3, 1.98], [-8.8, 1.98], [-8.5, 1.6]], { sides: 18 }),
      ...circle(6, 1.98).map(([x, y]) => blob('collar_bolt', 'swordCopper', [ax + x, ay + y, -9.05], 0.2, undefined, 6)),
      turned('cone', 'swordEdge', 'z', AXLE, [-20, -19.4, -18, -16, -14, -12, -9.6].map((z) => [z, Math.max(0.03, radiusAt(z))]), { sides: 16 }),
      ridge(0),
      ridge(Math.PI),
      ...[-10.6, -12.6].map((z) => band('glow_heat', 'fireOuter', 'z', AXLE, z, 0.12, radiusAt(z) + 0.05, radiusAt(z) + 0.05, { sides: 16 })),
    ]),
  ];
}

/** The arms of the magnet lie at this height, and so far from the middle. */
const MAGNET_Y = 1.3;
const ARM_X = 2.7;

/** A gun with a horseshoe magnet in front, and a coil around its bend. */
export function magnetCannonParts() {
  const half = (side) => {
    const at = (x, z) => [side * x, MAGNET_Y, z];
    return [
      strand('magnet', 'red', [at(0, -5.7), at(1.5, -6), at(2.6, -7.1), at(ARM_X, -8.8), at(ARM_X, -11.4)], [[0.82, 0.92], [0.82, 0.92], [0.8, 0.9], [0.78, 0.88], [0.78, 0.88]], { sides: 12, steps: 4, around: [0, -60] }),
      turned('pole_band', 'swordGold', 'z', [side * ARM_X, MAGNET_Y], [[-11.7, 0.9, 1], [-11.5, 1.02, 1.12], [-11.1, 1.02, 1.12], [-10.9, 0.9, 1]], { square: 3 }),
      turned('pole', 'steel', 'z', [side * ARM_X, MAGNET_Y], [[-14.2, 0.62, 0.74], [-13.9, 0.8, 0.92], [-11.7, 0.84, 0.94]], { square: 3 }),
      drum('glow_pole', 'gauntletGlow', 'z', [side * ARM_X, MAGNET_Y, -14.2], 0.42, 0.16),
      // A cable from the engine to each pole.
      strand('matte_cable', 'hose', [[side * 1.2, 2.2, -3], [side * 2.7, 2.9, -5], [side * 3.6, 2.4, -8], [side * 3.4, 1.7, -10.9]], 0.2, { sides: 7, steps: 4 }),
    ];
  };
  return [
    strand('matte_stock', 'walnut', [[0, 0.9, -1], [0, 0.7, 1.6], [0, 0.1, 4], [0, -0.5, 6.4]], [[0.8, 0.95], [0.66, 0.8], [0.76, 1.1], [0.86, 1.55]], { sides: 12, steps: 4 }),
    strand('butt_plate', 'swordCopper', [[0, 1, 6.6], [0, -0.5, 6.7], [0, -2, 6.2]], [[0.52, 0.24], [0.92, 0.32], [0.52, 0.24]], { sides: 10, steps: 3 }),
    ...triggerParts(),
    // The engine: a copper coil on an iron core, between two brass plates.
    turned('core', 'gunmetal', 'z', [0, MAGNET_Y], [[-5.6, 1], [-5.2, 1.2], [-1.4, 1.2], [-0.6, 0.8]], { sides: 18 }),
    ...[-4.9, -4.35, -3.8, -3.25, -2.7, -2.15].map((z) => band('coil', 'copper', 'z', [0, MAGNET_Y], z, 0.24, 1.62, 1.62, { sides: 18 })),
    ...[-4.62, -3.52, -2.42].map((z) => band('glow_coil', 'gauntletGlow', 'z', [0, MAGNET_Y], z, 0.08, 1.56, 1.56, { sides: 18 })),
    ...[-5.4, -1.6].map((z) => band('coil_plate', 'swordGold', 'z', [0, MAGNET_Y], z, 0.2, 2, 2, { sides: 20 })),
    ...circle(6, 1.8).flatMap(([x, y]) => [-5.7, -1.3].map((z) => blob('bolt', 'swordCopper', [x, MAGNET_Y + y, z], 0.16, undefined, 6))),
    // A wheel that turns while the magnet works.
    group('spinner', [0, 3.7, -3.5], [
      ...toothed('swordGold', 'swordCopper', 'x', [0, 3.7, -3.5], 1.05, 0.34, 10),
    ]),
    ...SIDES.map((side) => box('spinner_arm', 'gunmetal', [side * 0.45 - 0.12, 2.6, -3.75], [side * 0.45 + 0.12, 4, -3.25])),
    ...SIDES.flatMap(half),
    turned('matte_foregrip', 'walnut', 'z', [0, -0.95], [[-6.2, 0.5, 0.36], [-5.8, 0.86, 0.58], [-4.4, 0.94, 0.64], [-3.2, 0.8, 0.5]], { square: 2.8 }),
    drum('foregrip_foot', 'gunmetal', 'y', [0, -0.3, -4.7], 0.4, 1),
  ];
}

/** Where the hands are when nothing moves them. The game puts them where it needs them. */
const FIST_X = 5;
const FIST_SIZE = 0.8;

/** One fist: a bar for the hand, a frame around it, and a block of brass in front that a piston throws ahead. */
function pistonFist(side) {
  const name = side < 0 ? 'left' : 'right';
  const x = side * FIST_X;
  const at = (dx, y, z) => [x + dx, y, z];
  return group(`fist_${name}`, [x, 0, 0], [
    drum('matte_bar', 'leather', 'y', at(0, 0, 0), 0.52, 3),
    ...[-1.7, 1.7].map((y) => drum('bar_end', 'swordGold', 'y', at(0, y, 0), 0.8, 0.5)),
    // A cage of two hoops over the knuckles.
    ...[-1.75, 1.75].map((y) => strand('frame', 'gunmetal', [at(0, y, 0.2), at(0, y * 1.02, -1.2), at(0, y * 0.9, -2.5)], [[0.7, 0.24], [0.8, 0.26], [1, 0.3]], { sides: 8, steps: 3 })),
    turned('back_plate', 'gunmetal', 'z', [x, 0], [[-3.3, 1.7, 1.9], [-3, 1.95, 2.15], [-2.4, 1.95, 2.15], [-2.1, 1.6, 1.8]], { square: 3 }),
    band('plate_edge', 'swordGold', 'z', [x, 0], -2.7, 0.16, 2.04, 2.24, { square: 3 }),
    // The tank on the back of the hand, and the pipes from it.
    turned('tank', 'swordCopper', 'z', [x, 2.75], [[-2.6, 0.5], [-2.2, 0.86], [2, 0.86], [2.5, 0.5]], { sides: 16 }),
    ...[-1.6, 1.3].map((z) => band('tank_band', 'swordGold', 'z', [x, 2.75], z, 0.14, 0.94, 0.94, { sides: 16 })),
    drum('glow_tank', 'furnace', 'y', at(0, 3.55, -0.2), 0.44, 0.24),
    ...SIDES.map((way) => strand('pipe', 'copper', [at(way * 0.6, 2.7, -2.2), at(way * 1.3, 2.5, -3), at(way * 1.35, 1.7, -3.1)], 0.2, { sides: 7, steps: 3 })),
    ...SIDES.map((way) => turned('vent', 'swordGold', 'z', [x + way * 0.45, 2.75], [[2.4, 0.2], [3, 0.28], [3.2, 0.4], [3.1, 0.24]], { sides: 10 })),
    group(`ram_${name}`, at(0, 0, -3), [
      ...circle(4, 1.35, Math.PI / 4).map(([a, b]) => drum('piston', 'steel', 'z', at(a, b, -3.7), 0.28, 2.6)),
      turned('block', 'swordGold', 'z', [x, 0], [[-6.6, 1.7, 1.95], [-6.2, 2, 2.25], [-4.7, 2, 2.25], [-4.4, 1.8, 2.05]], { square: 3.4 }),
      band('glow_block', 'fireOuter', 'z', [x, 0], -5.4, 0.12, 2.06, 2.31, { square: 3.4 }),
      // Four knuckles.
      ...[-1.5, -0.5, 0.5, 1.5].map((y) => blob('knuckle', 'swordEdge', at(0, y, -6.6), [1.3, 0.42, 0.62], undefined, 10)),
    ]),
  ]);
}

/** One for each hand. */
export const pistonFistsParts = () => SIDES.map((side) => resize(pistonFist(side), [side * FIST_X, 0, 0], FIST_SIZE));

/** Where the horn begins, on the arm of the record player. */
const THROAT = [0, 4.6, 1.6];

/** A record player with a crank and a big horn. You carry it like a gun. */
export function gramophoneParts() {
  const petals = 9;
  /** The horn at a share of its way: how wide it is there. */
  const flare = [[1.4, 0.42], [0, 0.55], [-2, 0.86], [-4, 1.35], [-5.8, 1.95], [-7, 2.7], [-7.7, 3.5]];
  const HORN_Y = 5.1;
  return [
    // A wooden box, with the record on top.
    box('matte_box', 'walnut', [-2.3, 0.9, -4.8], [2.3, 2.9, 1.8]),
    ...[0.95, 2.85].map((y) => box('box_edge', 'swordGold', [-2.42, y - 0.12, -4.92], [2.42, y + 0.12, 1.92])),
    ...SIDES.flatMap((side) => [-4.8, 1.8].map((z) => blob('corner', 'swordCopper', [side * 2.3, 1.9, z], [0.26, 1, 0.26], undefined, 8))),
    ...SIDES.map((side) => box('glow_window', 'monocle', [side * 2.36 - 0.05, 1.5, -2.8], [side * 2.36 + 0.05, 2.3, -0.4])),
    group('record', [0, 3, -1.8], [
      drum('plate', 'swordGold', 'y', [0, 3.08, -1.8], 2.05, 0.18),
      drum('disc', 'hose', 'y', [0, 3.24, -1.8], 1.95, 0.14),
      drum('matte_label', 'crownRed', 'y', [0, 3.33, -1.8], 0.7, 0.06),
      box('label_mark', 'swordGold', [-0.1, 3.34, -2.35], [0.1, 3.4, -1.95]),
      drum('pin', 'swordGold', 'y', [0, 3.45, -1.8], 0.12, 0.3),
    ]),
    // The arm holds the needle and carries the sound to the horn.
    strand('arm', 'swordGold', [[0.9, 3.5, -2.4], [1.4, 3.9, -0.8], [0.8, 4.2, 0.8], THROAT], [0.16, 0.2, 0.26, 0.4], { sides: 8, steps: 4 }),
    drum('needle', 'steel', 'y', [0.9, 3.4, -2.4], 0.26, 0.4),
    strand('horn_foot', 'gunmetal', [[0, 2.7, 1.5], [0, 3.8, 1.9], [0, 4.6, 1.7]], [0.5, 0.36, 0.5], { sides: 10, steps: 3 }),
    group('horn', THROAT, [
      turned('horn', 'swordCopper', 'z', [0, HORN_Y], flare.map(([z, radius]) => [z, radius, radius, 0, z > 0 ? -0.4 : 0]), { sides: petals * 2 }),
      turned('matte_inside', 'crownRed', 'z', [0, HORN_Y], flare.slice(1).map(([z, radius]) => [z - 0.14, Math.max(0.05, radius - 0.16)]), { sides: petals * 2 }),
      hoop('horn_rim', 'swordGold', 'z', [0, HORN_Y], -7.72, 3.5, 0.17, petals * 2),
      ...circle(petals, 1).map(([a, b]) => strand('horn_line', 'swordGold', flare.slice(2).map(([z, radius]) => [a * (radius + 0.05), HORN_Y + b * (radius + 0.05), z]), 0.09, { sides: 5, steps: 2 })),
      drum('glow_throat', 'monocle', 'z', [0, HORN_Y, -1.6], 0.5, 0.1),
    ]),
    group('crank', [2.5, 1.9, 0.6], [
      drum('crank_axle', 'steel', 'x', [2.8, 1.9, 0.6], 0.2, 0.9),
      box('crank_arm', 'swordGold', [3.1, 0.6, 0.45], [3.3, 2.05, 0.75]),
      drum('matte_knob', 'rosewood', 'x', [3.75, 0.7, 0.6], 0.32, 0.9),
    ]),
    // Grips below the box, for both hands.
    strand('matte_grip', 'walnut', [[0, 0.9, -0.5], [0, -0.6, 0], [0, -2.2, 0.6], [0, -2.9, 0.85]], [[0.6, 0.8], [0.6, 0.78], [0.66, 0.84], [0.5, 0.6]], { sides: 12, steps: 4 }),
    ...triggerParts(),
    strand('matte_foregrip', 'walnut', [[0, 0.9, -4], [0, -0.4, -4.1], [0, -2.2, -4.1]], [[0.6, 0.6], [0.62, 0.62], [0.5, 0.5]], { sides: 12, steps: 3 }),
    ...SIDES.map((side) => blob('foot', 'swordGold', [side * 1.9, 0.75, 1.4], 0.3, undefined, 8)),
  ];
}
