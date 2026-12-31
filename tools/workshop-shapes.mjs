// The weapons from the workshop: furnace thrower, bomb launcher with its bombs, and the big wrench with its turret.
// Measurements are in Blockbench units: 16 units are 1 metre.
// Weapons point towards -Z, with the grip at the centre. x is right, y is up. The turret stands on the floor.
// The game moves the groups, so their names and pivots have to stay.
import { blob, drum, solid } from './round-shapes.mjs';
import { box, group } from './shapes.mjs';
import { band, circle, hoop, strand, toothed, turned, winding } from './weapon-shapes.mjs';

const SIDES = [-1, 1];
const nameOf = (side) => (side < 0 ? 'left' : 'right');

/** A trigger with its guard, for a gun that is held at the centre. */
export const triggerParts = () => [
  strand('guard', 'bronze', [[0, -0.3, -2.8], [0, -1.35, -2.6], [0, -1.8, -1.6], [0, -1.45, -0.5], [0, -0.45, 0.2]], [[0.26, 0.13], [0.26, 0.13], [0.3, 0.13], [0.26, 0.13], [0.24, 0.13]], { sides: 8, steps: 4 }),
  strand('trigger', 'darkIron', [[0, -0.2, -1.5], [0, -0.8, -1.6], [0, -1.25, -1.35]], 0.14, { sides: 6 }),
];

/** A round gauge that looks back at you. Its needle turns around the z axis. */
export const gauge = ([x, y, z], radius) => [
  turned('gauge', 'swordGold', 'z', [x, y], [[z - 0.6, radius * 0.86], [z - 0.3, radius * 1.04], [z + 0.1, radius * 1.08], [z + 0.2, radius * 0.94], [z + 0.08, radius * 0.86]], { sides: 16 }),
  drum('matte_dial', 'white', 'z', [x, y, z + 0.08], radius * 0.88, 0.12),
  ...[-50, 0, 50].map((degrees) => {
    const angle = ((degrees + 90) * Math.PI) / 180;
    return blob('matte_mark', 'eye', [x + Math.cos(angle) * radius * 0.68, y + Math.sin(angle) * radius * 0.68, z + 0.14], [radius * 0.08, radius * 0.08, 0.03], undefined, 6);
  }),
  group('needle', [x, y, z + 0.18], [
    box('matte_needle', 'red', [x - radius * 0.06, y - radius * 0.14, z + 0.15], [x + radius * 0.06, y + radius * 0.76, z + 0.21]),
    drum('needle_hub', 'swordCopper', 'z', [x, y, z + 0.2], radius * 0.15, 0.12),
  ]),
];

/** Where the axis of the long barrel of the thrower is. */
const PIPE = [0, 1.44];

/** A small furnace with a tank behind it, and a nozzle like the mouth of a dragon. */
export function furnaceThrowerParts() {
  const tank = [0, 0.9];
  return [
    // The tank lies behind your hand, like a stock.
    turned('tank', 'swordCopper', 'z', tank, [[0.9, 0.5], [1.2, 1.3], [1.8, 1.66], [2.6, 1.78], [5.6, 1.78], [6.5, 1.6], [7, 1.1], [7.15, 0.4]], { sides: 20 }),
    ...[2.2, 6].map((z) => band('tank_band', 'swordGold', 'z', tank, z, 0.2, 1.86, 1.86, { sides: 20 })),
    ...circle(8, 1.86).flatMap(([x, y]) => [2.2, 6].map((z) => blob('rivet', 'swordCopper', [tank[0] + x, tank[1] + y, z], 0.14, undefined, 6))),
    ...SIDES.map((side) => box('glow_level', 'fireMiddle', [Math.min(side * 1.7, side * 1.82), 0.72, 2.9], [Math.max(side * 1.7, side * 1.82), 1.08, 5.3])),
    ...SIDES.flatMap((side) => [2.8, 5.4].map((z) => drum('level_end', 'swordGold', 'z', [side * 1.76, 0.9, z], 0.3, 0.28))),
    strand('butt_plate', 'gunmetal', [[0, 2.3, 7.05], [0, 0.9, 7.35], [0, -0.7, 7.05]], [[0.5, 0.2], [0.9, 0.26], [0.5, 0.2]], { sides: 10, steps: 3 }),
    strand('matte_grip', 'walnut', [[0, 0.5, -0.5], [0, -0.7, 0], [0, -2.2, 0.75], [0, -3, 1.05]], [[0.55, 0.75], [0.6, 0.78], [0.66, 0.84], [0.5, 0.6]], { sides: 12, steps: 4 }),
    strand('grip_cap', 'swordGold', [[0, -2.9, 1.02], [0, -3.2, 1.14]], [[0.72, 0.9], [0.6, 0.76]], { sides: 12, steps: 1 }),
    ...triggerParts(),

    // The furnace: a round belly with a barred door on each side.
    turned('body', 'gunmetal', 'z', [0, 1.1], [[-6.1, 0.9], [-5.8, 1.5], [-4.8, 1.96], [-3, 2.08], [-1.4, 1.8], [-0.2, 1.1], [1, 0.8]], { sides: 20 }),
    ...[-5.2, -1.2].map((z) => band('body_band', 'swordGold', 'z', [0, 1.1], z, 0.18, z < -3 ? 1.96 : 1.86, z < -3 ? 1.96 : 1.86, { sides: 20 })),
    ...SIDES.flatMap((side) => [
      drum('door', 'swordGold', 'x', [side * 2.02, 1.1, -3.2], 1.2, 0.3),
      drum('glow_door', 'furnace', 'x', [side * 2.14, 1.1, -3.2], 0.92, 0.2),
      ...[-0.5, 0, 0.5].map((dz) => box('grate', 'darkIron', [Math.min(side * 2.18, side * 2.32), 1.1 - Math.sqrt(0.92 ** 2 - dz ** 2), -3.2 + dz - 0.09], [Math.max(side * 2.18, side * 2.32), 1.1 + Math.sqrt(0.92 ** 2 - dz ** 2), -3.2 + dz + 0.09])),
      ...circle(6, 1.06, 0.3).map(([y, z]) => blob('rivet', 'swordCopper', [side * 2.18, 1.1 + y, -3.2 + z], 0.12, undefined, 6)),
      // A pipe from the tank, and one for the steam that ends beside the nozzle.
      strand('fuel_pipe', 'copper', [[side * 1.2, 0, 2.4], [side * 1.7, -0.5, 0.8], [side * 1.7, -0.6, -1], [side * 1.3, -0.3, -2.4]], 0.22, { sides: 7, steps: 4 }),
      strand('steam_pipe', 'steel', [[side * 1.1, 2.7, -3.4], [side * 1.5, 2.6, -5.4], [side * 1.5, 2.1, -7], [side * 1.5, 1.9, -9.6]], 0.24, { sides: 8, steps: 4 }),
      turned('vent', 'swordGold', 'z', [side * 1.5, 1.9], [[-9.4, 0.3], [-9.8, 0.42], [-10.6, 0.5], [-11, 0.66], [-10.8, 0.4]], { sides: 12 }),
      drum('matte_vent', 'eye', 'z', [side * 1.5, 1.9, -10.7], 0.42, 0.12),
    ]),
    // A chimney with a small hat, and a gauge that shows what is left in the tank.
    turned('chimney', 'darkIron', 'y', [0, -4], [[2.8, 0.7], [3.2, 0.5], [4.1, 0.5], [4.2, 0.72], [4.4, 0.72]], { sides: 14 }),
    turned('chimney_hat', 'swordCopper', 'y', [0, -4], [[4.7, 0.9], [4.86, 0.86], [5.2, 0.3], [5.28, 0.08]], { sides: 14 }),
    ...circle(4, 0.5, Math.PI / 4).map(([x, z]) => box('hat_leg', 'darkIron', [x - 0.06, 4.3, -4 + z - 0.06], [x + 0.06, 4.8, -4 + z + 0.06])),
    drum('gauge_foot', 'gunmetal', 'y', [0, 2.9, -1.2], 0.4, 0.8),
    ...gauge([0, 3.9, -0.9], 1),

    // The barrel, with a shield around it that lets the glow out.
    turned('barrel', 'darkIron', 'z', PIPE, [[-12, 0.7], [-6, 0.76], [-5.6, 0.9]], { sides: 16 }),
    ...[-6.8, -7.7, -8.6, -9.5, -10.4, -11.3].map((z) => band('glow_heat', 'fireOuter', 'z', PIPE, z, 0.14, 0.78, 0.78, { sides: 16 })),
    ...circle(6, 0.98, Math.PI / 6).map(([x, y]) => strand('shield', 'swordCopper', [[PIPE[0] + x, PIPE[1] + y, -5.8], [PIPE[0] + x, PIPE[1] + y, -11.8]], 0.2, { sides: 6, steps: 1 })),
    ...[-6.2, -9, -11.8].map((z) => band('shield_ring', 'swordGold', 'z', PIPE, z, 0.2, 1.2, 1.2, { sides: 16 })),
    turned('matte_foregrip', 'walnut', 'z', [0, -0.02], [[-9.9, 0.5, 0.36], [-9.4, 0.86, 0.56], [-7.8, 0.94, 0.62], [-6.4, 0.8, 0.5]], { square: 2.8 }),

    // The nozzle opens like a mouth, with teeth of brass.
    turned('nozzle', 'swordCopper', 'z', PIPE, [[-11.8, 0.9], [-12.3, 1.1], [-13.2, 1.5], [-13.8, 1.62], [-13.7, 1.36], [-12.6, 0.8]], { sides: 18 }),
    hoop('nozzle_rim', 'swordGold', 'z', PIPE, -13.78, 1.54, 0.16),
    drum('glow_mouth', 'fireInner', 'z', [...PIPE, -12.7], 0.8, 0.2),
    ...circle(6, 1.5, Math.PI / 6).map(([x, y]) => solid('tooth', 'swordEdge', [[-13.7, 0.2], [-14.6, 0.03]].map(([z, half], i) => circle(4, half).map(([a, b]) => [PIPE[0] + x * (1 - 0.16 * i) + a, PIPE[1] + y * (1 - 0.16 * i) + b, z])))),
    // The pilot light below it never goes out.
    strand('pilot_pipe', 'copper', [[0, 0.3, -10.2], [0, -0.3, -11.4], [0, -0.35, -13], [0, 0, -13.9]], 0.14, { sides: 6, steps: 4 }),
    blob('glow_pilot', 'fireInner', [0, 0.16, -14.2], [0.13, 0.22, 0.2], undefined, 8),
  ];
}

/** The drum of the launcher turns around this line, and the bombs sit this far from it. */
const DRUM = [0, 1.55, -4.6];
const BOMB_REACH = 1.42;
const BORE = [0, DRUM[1] + BOMB_REACH * 0 - 0.1];

/** An iron ball with three claws below it, and a light on top. The game takes the first one out to let it fly. */
function bomb(number, [x, y, z]) {
  return group(`bomb_${number}`, [x, y, z], [
    blob('ball', 'gunmetal', [x, y, z], 0.86, undefined, 14),
    band('ball_band', 'swordGold', 'y', [x, z], y, 0.13, 0.92, 0.92, { sides: 16 }),
    ...circle(6, 0.9).map(([a, b]) => blob('rivet', 'swordCopper', [x + a, y, z + b], 0.11, undefined, 6)),
    turned('cap', 'swordCopper', 'y', [x, z], [[y + 0.66, 0.5], [y + 0.86, 0.46], [y + 1, 0.3]], { sides: 12 }),
    blob('glow_light', 'enemyLaser', [x, y + 1.02, z], [0.24, 0.2, 0.24], undefined, 8),
    ...circle(3, 1, Math.PI / 6).map(([a, b]) => strand('claw', 'steel', [[x + a * 0.7, y - 0.4, z + b * 0.7], [x + a * 1.02, y - 0.72, z + b * 1.02], [x + a * 0.86, y - 1.08, z + b * 0.86]], [0.16, 0.13, 0.05], { sides: 6, steps: 3, around: [x, z] })),
  ]);
}

/** A short, fat launcher with a drum of four bombs, and a plunger on top that blows them up. */
export function bombLauncherParts() {
  const [dx, dy, dz] = DRUM;
  const places = circle(4, BOMB_REACH, Math.PI / 2);
  return [
    strand('matte_stock', 'walnut', [[0, 0.7, -0.6], [0, 0.2, 1.2], [0, -0.35, 2.8], [0, -0.9, 4.6], [0, -1.35, 6.4]], [[0.84, 0.96], [0.66, 0.8], [0.7, 0.96], [0.82, 1.4], [0.84, 1.75]], { sides: 12, steps: 4 }),
    strand('butt_plate', 'swordCopper', [[0, 0.4, 6.8], [0, -0.6, 6.65], [0, -2.1, 6.3], [0, -3, 6]], [[0.56, 0.24], [0.9, 0.32], [0.9, 0.32], [0.56, 0.24]], { sides: 10, steps: 3 }),
    ...[1, 1.45].map((z) => band('stock_band', 'swordGold', 'z', [0, 0.26 - (z - 1) * 0.3], z, 0.14, 0.82, 0.96)),
    ...triggerParts(),

    // The frame around the drum: a plate behind it, a ring in front, and bars that join them.
    turned('back_plate', 'gunmetal', 'z', [dx, dy], [[-2.7, 2.3], [-2.4, 2.46], [-1.9, 2.46], [-1.3, 1.5], [-0.4, 0.9]], { sides: 20 }),
    band('plate_edge', 'swordGold', 'z', [dx, dy], -2.2, 0.2, 2.56, 2.56, { sides: 20 }),
    ...circle(8, 1.95, Math.PI / 8).map(([x, y]) => blob('rivet', 'swordGold', [dx + x, dy + y, -1.8], 0.17, undefined, 6)),
    ...circle(4, 2.6, Math.PI / 4).map(([x, y]) => strand('bar', 'swordCopper', [[dx + x, dy + y, -2.2], [dx + x * 1.03, dy + y * 1.03, dz], [dx + x, dy + y, -7]], 0.24, { sides: 8, steps: 2 })),
    turned('front_ring', 'gunmetal', 'z', [dx, dy], [[-7.3, 1.7], [-7.1, 2.4], [-6.8, 2.46], [-6.5, 2.3]], { sides: 20 }),
    band('ring_edge', 'swordGold', 'z', [dx, dy], -6.95, 0.18, 2.56, 2.56, { sides: 20 }),

    group('drum', DRUM, [
      drum('axle', 'steel', 'z', DRUM, 0.42, 4.2),
      ...toothed('swordGold', 'swordCopper', 'z', [dx, dy, dz + 1.45], 1.5, 0.3, 12),
      ...toothed('swordGold', 'swordCopper', 'z', [dx, dy, dz - 1.45], 1.5, 0.3, 12),
      ...places.map(([x, y], i) => bomb(i + 1, [dx + x, dy + y, dz])),
    ]),

    // The barrel is as wide as a bomb. It opens like a bell.
    turned('barrel', 'swordCopper', 'z', BORE, [[-11.6, 1.24], [-12.1, 1.66], [-12.5, 1.86], [-12.4, 1.6], [-11.4, 1.26], [-10.4, 1.3], [-7, 1.5]], { sides: 18 }),
    hoop('muzzle_rim', 'swordGold', 'z', BORE, -12.46, 1.78, 0.18),
    drum('matte_bore', 'eye', 'z', [...BORE, -11.5], 1.2, 0.16),
    ...[-7.6, -9.4, -11].map((z) => band('barrel_ring', 'swordGold', 'z', BORE, z, 0.2, 1.5, 1.5, { sides: 18 })),
    ...[-8.2, -8.5, -8.8].map((z) => band('glow_coil', 'enemyLaser', 'z', BORE, z, 0.1, 1.48, 1.48, { sides: 18 })),
    turned('matte_foregrip', 'walnut', 'z', [0, -0.4], [[-10.6, 0.5, 0.36], [-10, 0.9, 0.6], [-8.4, 0.98, 0.68], [-7.2, 0.84, 0.54]], { square: 2.8 }),

    // The plunger: a red box with a handle that you push down.
    box('plunger_box', 'red', [-0.75, 3.5, -2.6], [0.75, 4.5, -0.7]),
    ...[-2.6, -0.7].map((z) => box('box_edge', 'swordGold', [-0.84, 3.42, z - 0.1], [0.84, 4.58, z + 0.1])),
    strand('box_foot', 'gunmetal', [[0, 2.9, -1.65], [0, 3.6, -1.65]], [[0.5, 0.6], [0.5, 0.6]], { sides: 8, steps: 1 }),
    group('plunger', [0, 4.5, -1.65], [
      drum('plunger_rod', 'steel', 'y', [0, 5.05, -1.65], 0.16, 1.5),
      drum('plunger_bar', 'swordGold', 'x', [0, 5.8, -1.65], 0.24, 2.2),
      ...SIDES.map((side) => blob('plunger_end', 'swordCopper', [side * 1.15, 5.8, -1.65], 0.34)),
    ]),
    strand('wire', 'copper', [[0.6, 3.7, -2.6], [0.9, 3.7, -3.8], [1, 3.9, -5.6], [0.8, 3.4, -7.2]], 0.09, { sides: 5, steps: 4 }),
    blob('glow_ready', 'monocle', [0, 4.56, -0.6], [0.24, 0.24, 0.16], undefined, 8),
  ];
}

/** Where the middle of the head of the wrench is, along the handle. */
const HEAD_Z = -13;

/** A flat plate of the wrench, seen from the side. `outline` goes around it: [y, z]. It has to bulge everywhere. */
export function plate(name, color, outline, half, soft = 0.16) {
  const middle = [0, 1].map((i) => outline.reduce((sum, point) => sum + point[i], 0) / outline.length);
  const ring = (x, inset) =>
    outline.map(([y, z]) => {
      const [dy, dz] = [middle[0] - y, middle[1] - z];
      const length = Math.hypot(dy, dz) || 1;
      return [x, y + (dy / length) * inset, z + (dz / length) * inset];
    });
  return solid(name, color, [ring(-half, soft), ring(-half + soft, 0), ring(half - soft, 0), ring(half, soft)]);
}

/** As long as your arm. Its lower jaw slides on a screw, and it strikes with that. */
export function bigWrenchParts() {
  const o = [0, 0];
  return [
    // A handle of iron with leather for both hands, and a ring at its end.
    turned('handle', 'gunmetal', 'z', o, [[-10.6, 0.5, 0.9], [-7, 0.46, 0.74], [-2, 0.44, 0.62], [5.4, 0.46, 0.66]], { sides: 14, square: 3.4 }),
    ...SIDES.map((side) => strand('handle_rib', 'swordGold', [[side * 0.5, 0, -10], [side * 0.47, 0, -6], [side * 0.45, 0, -3]], [[0.08, 0.34], [0.08, 0.26], [0.06, 0.12]], { sides: 6, steps: 2 })),
    turned('matte_wrap', 'leather', 'z', o, [[-1.9, 0.56, 0.7], [-1.6, 0.66, 0.8], [1.6, 0.68, 0.82], [1.9, 0.58, 0.72]], { square: 2.6 }),
    turned('matte_wrap', 'leather', 'z', o, [[2.5, 0.58, 0.72], [2.8, 0.68, 0.82], [4.9, 0.68, 0.82], [5.2, 0.6, 0.74]], { square: 2.6 }),
    winding('matte_cord', 'swordCopper', [-1.5, 1.5], 5, [0.7, 0.84], 0.07),
    winding('matte_cord', 'swordCopper', [2.9, 4.8], 3, [0.7, 0.84], 0.07),
    ...[-2.2, 2.2, 5.5].map((z) => band('band', 'swordGold', 'z', o, z, 0.2, 0.76, 0.9)),
    hoop('end_ring', 'swordGold', 'x', [0, 6.7], 0, 0.96, 0.3),

    // The head, and its upper jaw, which is one piece with the handle.
    plate('head', 'steel', [[-1.5, -9.8], [1.1, -9.8], [2.5, -10.8], [2.9, -12.4], [2.2, -13.4], [-1.2, -13.2], [-2, -11.6]], 0.74, 0.22),
    plate('jaw_top', 'steel', [[1.5, -12.4], [2.9, -12], [3.5, -14.2], [3.1, -16.6], [2.2, -17.4], [1.5, -17]], 0.7, 0.2),
    ...[-13.6, -14.4, -15.2, -16].map((z) => box('jaw_tooth', 'gunmetal', [-0.6, 1.36, z - 0.28], [0.6, 1.62, z + 0.12])),
    ...SIDES.flatMap((side) => [
      drum('head_plate', 'swordCopper', 'x', [side * 0.76, 1.1, -11.5], 1.12, 0.16),
      ...toothed('swordGold', 'gunmetal', 'x', [side * 0.92, 1.1, -11.5], 0.94, 0.24, 10),
      drum('glow_hub', 'furnace', 'x', [side * 1.06, 1.1, -11.5], 0.24, 0.24),
      blob('bolt', 'swordGold', [side * 0.72, 2.7, -14.4], 0.24, undefined, 6),
    ]),

    // The lower jaw, and the screw that it slides on.
    group('jaw', [0, -1.2, HEAD_Z], [
      plate('jaw_low', 'swordCopper', [[-0.6, -12.2], [-0.5, -16.4], [-1.2, -17], [-2.2, -16.4], [-3, -14.4], [-2.9, -12.4], [-2, -11.8]], 0.78, 0.2),
      plate('jaw_edge', 'swordGold', [[-2.2, -16.7], [-3.1, -14.6], [-3.1, -12.6], [-2.7, -12.6], [-2.6, -14.6], [-1.9, -16.4]], 0.86, 0.1),
      ...[-13.2, -14, -14.8, -15.6].map((z) => box('jaw_tooth', 'gunmetal', [-0.6, -0.62, z - 0.12], [0.6, -0.36, z + 0.28])),
    ]),
    group('screw', [0, -2.1, -10.7], [
      drum('screw', 'swordGold', 'z', [0, -2.1, -10.7], 0.62, 1.7),
      ...[-0.6, -0.2, 0.2, 0.6].map((dz) => band('thread', 'swordCopper', 'z', [0, -2.1], -10.7 + dz, 0.1, 0.8, 0.8, { sides: 12 })),
      ...circle(6, 0.78).map(([x, y]) => box('knurl', 'swordEdge', [x - 0.08, -2.1 + y - 0.08, -11.5], [x + 0.08, -2.1 + y + 0.08, -9.9])),
    ]),
    // A small pressure tube on its back, because everything needs one.
    turned('tube', 'copper', 'z', [0, 1.2], [[-9.4, 0.16], [-9.2, 0.34], [-5.4, 0.34], [-5.2, 0.16]], { sides: 12 }),
    ...[-9, -5.6].map((z) => band('tube_clamp', 'swordGold', 'z', [0, 1.1], z, 0.16, 0.44, 0.5, { sides: 12 })),
    band('glow_tube', 'fireMiddle', 'z', [0, 1.2], -7.3, 0.9, 0.36, 0.36, { sides: 12 }),
  ];
}

/** Where the head of the turret turns, as in `Turret.ts`. */
const TURRET_HEAD = 9.9;

/** Three legs, a drum with a spring in it, and a head with two barrels. The key on its back turns while it runs. */
export function turretParts() {
  const TOP = TURRET_HEAD;
  const leg = (number) => {
    const angle = Math.PI / 2 + (number * Math.PI * 2) / 3;
    const [ax, az] = [Math.cos(angle), Math.sin(angle)];
    const at = (reach, y) => [ax * reach, y, az * reach];
    return group(`leg_${number + 1}`, at(1.3, 4.6), [
      strand('leg', 'swordCopper', [at(1.3, 4.6), at(2.8, 4.9), at(3.8, 3), at(4.4, 0.5)], [[0.42, 0.3], [0.42, 0.3], [0.34, 0.26], [0.26, 0.2]], { sides: 8, steps: 4, around: [0, 0] }),
      blob('knee', 'swordGold', at(2.9, 4.8), 0.5),
      drum('foot', 'gunmetal', 'y', at(4.4, 0.22), 0.72, 0.44),
      strand('leg_rod', 'steel', [at(1.2, 3.4), at(3.7, 2.6)], 0.14, { sides: 6, steps: 1, around: [0, 0] }),
    ]);
  };
  return [
    ...[0, 1, 2].map(leg),
    // The drum with the spring. You can see it through the window.
    turned('case', 'gunmetal', 'y', [0, 0], [[2.6, 0.9], [3, 1.5], [3.4, 1.74], [5.4, 1.74], [5.8, 1.5], [6.4, 0.9]], { sides: 18 }),
    ...[3.4, 5.4].map((y) => band('case_band', 'swordGold', 'y', [0, 0], y, 0.18, 1.86, 1.86, { sides: 18 })),
    drum('window', 'swordGold', 'z', [0, 4.4, -1.7], 0.86, 0.3),
    drum('glow_window', 'fireMiddle', 'z', [0, 4.4, -1.8], 0.62, 0.2),
    turned('neck', 'steel', 'y', [0, 0], [[6, 0.5], [TOP - 1.4, 0.46]], { sides: 12 }),
    ...toothed('swordGold', 'swordCopper', 'y', [0, 7, 0], 1.7, 0.4, 14),
    group('key', [0, 4.4, 1.8], [
      drum('key_rod', 'steel', 'z', [0, 4.4, 2.4], 0.2, 1.6),
      ...SIDES.map((side) => hoop('key_wing', 'swordGold', 'z', [side * 0.86, 4.4], 3.3, 0.66, 0.2, 14)),
      drum('key_hub', 'swordCopper', 'z', [0, 4.4, 3.2], 0.32, 0.5),
    ]),
    group('head', [0, TOP, 0], [
      turned('head', 'swordCopper', 'z', [0, TOP], [[-2, 1], [-1.6, 1.5], [0, 1.74], [1.4, 1.5], [2, 0.7]], { sides: 18 }),
      band('head_band', 'swordGold', 'z', [0, TOP], -1.3, 0.2, 1.66, 1.66, { sides: 18 }),
      band('head_band', 'swordGold', 'z', [0, TOP], 1, 0.18, 1.7, 1.7, { sides: 18 }),
      turned('eye', 'swordGold', 'z', [0, TOP + 0.4], [[-1.8, 0.9], [-2.5, 0.84], [-2.66, 0.7]], { sides: 16 }),
      drum('glow_eye', 'monocle', 'z', [0, TOP + 0.4, -2.6], 0.6, 0.2),
      ...SIDES.map((side) => strand('brow', 'darkIron', [[side * 0.1, TOP + 1.2, -2.3], [side * 0.9, TOP + 1.5, -2.1], [side * 1.4, TOP + 1.9, -1.4]], [0.16, 0.2, 0.08], { sides: 6, steps: 3 })),
      drum('hinge', 'gunmetal', 'x', [0, TOP - 0.6, 0], 0.5, 4.6),
      ...SIDES.map((side) =>
        group(`barrel_${nameOf(side)}`, [side * 2.1, TOP - 0.5, 0], [
          turned('gun', 'gunmetal', 'z', [side * 2.1, TOP - 0.5], [[-1.4, 0.62], [-1.1, 0.8], [1.4, 0.8], [1.8, 0.5]], { sides: 14 }),
          turned('barrel', 'steel', 'z', [side * 2.1, TOP - 0.5], [[-4.9, 0.42], [-4.6, 0.36], [-1.2, 0.36]], { sides: 12 }),
          ...[-2, -2.7, -3.4].map((z) => band('barrel_ring', 'swordGold', 'z', [side * 2.1, TOP - 0.5], z, 0.13, 0.5, 0.5, { sides: 12 })),
          drum('glow_muzzle', 'fireInner', 'z', [side * 2.1, TOP - 0.5, -4.85], 0.26, 0.16),
        ]),
      ),
      turned('hat', 'darkIron', 'y', [0, 0], [[TOP + 1.5, 1.3], [TOP + 1.6, 1.36], [TOP + 1.8, 0.8], [TOP + 2.9, 0.74], [TOP + 3, 0.6]], { sides: 16 }),
      band('hat_band', 'swordGold', 'y', [0, 0], TOP + 1.95, 0.14, 0.86, 0.86, { sides: 16 }),
    ]),
  ];
}
