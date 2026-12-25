// The steam hammer and the scatter cannon. The sword and the rifle are in model-shapes.mjs,
// and the gauntlet in shop-shapes.mjs.
// Measurements are in Blockbench units: 16 units are 1 metre.
// Weapons point towards -Z, with the grip at the centre. x is right, y is up.
import { blob, drum, gear, strand } from './round-shapes.mjs';
import { box, cloth, group, rod } from './shapes.mjs';

/** The middle of the hammer's head, on its long handle. */
const HEAD = -14.5;
const circle = (count, radius, start = 0) =>
  Array.from({ length: count }, (_, i) => {
    const angle = start + (i / count) * Math.PI * 2;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });

/**
 * The head lies across the handle: it strikes with its lower end (-y), and the rocket is at the
 * upper one. The boiler with the gauge is between them.
 */
export function hammerParts() {
  const across = (name, color, y, radius, length) => drum(name, color, 'y', [0, y, HEAD], radius, length);
  return [
    // Handle: wood with leather where the hands go, and bands of brass.
    drum('matte_handle', 'walnut', 'z', [0, 0, -3.4], 0.52, 16.6),
    drum('matte_wrap', 'leather', 'z', [0, 0, 0], 0.66, 3.6),
    drum('matte_wrap', 'leather', 'z', [0, 0, 4.2], 0.66, 2.6),
    ...[-9.6, -2.1, 2.2, 2.7].map((z) => drum('band', 'swordGold', 'z', [0, 0, z], 0.76, 0.42)),
    drum('butt', 'swordCopper', 'z', [0, 0, 5.8], 0.92, 0.9),
    blob('butt_knob', 'swordGold', [0, 0, 6.4], [0.62, 0.62, 0.5]),

    // The neck, and two pipes that bring steam to the boiler.
    drum('neck', 'gunmetal', 'z', [0, 0, -11.2], 0.95, 2.8),
    drum('neck_ring', 'swordGold', 'z', [0, 0, -10], 1.2, 0.5),
    ...[-1, 1].map((x) =>
      strand('steam_pipe', 'copper', [[x * 0.75, 0.1, -8.6], [x * 1.35, 0.5, -10], [x * 1.6, 1.6, -11.6], [x * 1.3, 2.4, -12.9]], 0.24, { sides: 6 }),
    ),

    // The iron block that strikes.
    across('face', 'darkIron', -4.75, 2.75, 0.9),
    across('face_block', 'gunmetal', -3.4, 2.45, 2),
    across('face_ring', 'swordGold', -2.35, 2.72, 0.5),
    ...circle(8, 2.42).map(([x, z]) => blob('rivet', 'swordGold', [x, -4.05, HEAD + z], 0.26, undefined, 6)),

    // The boiler, with windows on the fire inside.
    across('boiler', 'swordCopper', 0, 2.3, 4.4),
    across('boiler_ring', 'swordGold', 2.15, 2.6, 0.5),
    ...[-1.15, 1.15].map((y) => across('boiler_band', 'oldCopper', y, 2.4, 0.3)),
    ...[0.5, 1.5, 2.5, 3.5, 5.1].map((turn) => {
      const angle = (turn / 6) * Math.PI * 2;
      const [x, z] = [Math.cos(angle) * 2.2, Math.sin(angle) * 2.2];
      return blob('glow_window', 'monocle', [x, 0, HEAD + z], [0.42, 0.72, 0.42]);
    }),

    // The gauge looks back at whoever holds the hammer.
    drum('gauge', 'swordGold', 'z', [0, 1.75, HEAD + 2.6], 1.05, 0.7),
    drum('matte_dial', 'white', 'z', [0, 1.75, HEAD + 2.95], 0.84, 0.12),
    group('needle', [0, 1.75, HEAD + 3.05], [box('matte_needle', 'red', [-0.07, 1.65, HEAD + 3.01], [0.07, 2.45, HEAD + 3.09])]),

    // A cog on each side.
    ...[-2.55, 2.55].flatMap((x) => gear('brass', [x, 0, HEAD], 1.35, 0.42, 10)),

    // The rocket.
    across('rocket_neck', 'gunmetal', 2.95, 1.7, 1.2),
    across('rocket', 'swordCopper', 3.9, 1.95, 0.9),
    across('rocket_rim', 'swordGold', 4.5, 2.2, 0.45),
    across('glow_nozzle', 'furnace', 4.72, 1.6, 0.2),
    ...circle(4, 2.05, Math.PI / 4).map(([x, z]) => rod('fin', 'swordGold', [x, 2.5, HEAD + z], [x * 1.12, 4.6, HEAD + z * 1.12], 0.34)),
  ];
}

/** Where the two barrels are, to each side of the middle. */
const BARREL_X = 1.02;
const BARREL_Y = 1.2;
/** The hinge on which the barrels fold down. */
const HINGE = [0, 0.1, -3.6];

/** Short and fat. The barrels fold down around the hinge, and show the two shells. */
export function cannonParts() {
  const barrel = (name, color, z, radius, length) =>
    [-BARREL_X, BARREL_X].map((x) => drum(name, color, 'z', [x, BARREL_Y, z], radius, length));
  return [
    // A curved wooden stock with a brass plate.
    strand('matte_stock', 'walnut', [[0, 0.7, -0.4], [0, 0.1, 1.8], [0, -0.8, 4.2], [0, -1.5, 6.8]], [[0.72, 0.95], [0.68, 0.95], [0.78, 1.35], [0.85, 1.85]], { sides: 10 }),
    strand('butt_plate', 'agedBrass', [[0, -1.46, 6.6], [0, -1.6, 7.3]], [[0.95, 1.98], [0.9, 1.9]], { sides: 10, steps: 1 }),
    ...[1.1, 1.6].map((z) => drum('stock_band', 'gold', 'z', [0, 0.25 - z * 0.12, z], 1.05, 0.26)),

    // The lock, with a cog, a hammer for each barrel and the trigger.
    box('lock', 'gunmetal', [-1.35, -0.35, -3.4], [1.35, 1.5, -0.2]),
    box('lock_top', 'agedBrass', [-1.2, 1.45, -2.6], [1.2, 1.85, -0.5]),
    ...[-1.42, 1.42].flatMap((x) => gear('brass', [x, 0.65, -1.7], 0.95, 0.34, 9)),
    ...[-0.6, 0.6].flatMap((x) => [rod('cock', 'swordGold', [x, 1.6, -0.6], [x, 2.7, 0.1], 0.34), blob('cock_knob', 'swordGold', [x, 2.75, 0.15], 0.3, undefined, 6)]),
    ...[[[0, -0.4, -2.7], [0, -1.6, -2.4]], [[0, -1.6, -2.4], [0, -1.8, -1.2]], [[0, -1.8, -1.2], [0, -0.7, -0.1]]].map(([from, to]) => rod('guard', 'bronze', from, to, 0.34)),
    rod('trigger', 'darkIron', [0, -0.4, -1.5], [0, -1.3, -1.3], 0.26),
    drum('hinge', 'gold', 'x', HINGE, 0.62, 3.1),

    group('barrels', HINGE, [
      ...barrel('breech', 'agedBrass', -4.3, 1.02, 1.5),
      ...barrel('barrel', 'swordCopper', -8, 0.92, 6.4),
      ...[-5.4, -7.6].flatMap((z) => barrel('barrel_ring', 'gold', z, 1.06, 0.36)),
      // They get wider at the end, like a blunderbuss.
      ...barrel('muzzle', 'swordCopper', -11.4, 1.1, 1.2),
      ...barrel('muzzle_flare', 'agedBrass', -12.2, 1.3, 0.8),
      ...barrel('muzzle_rim', 'gold', -12.7, 1.46, 0.4),
      ...barrel('matte_bore', 'eye', -12.86, 1.08, 0.14),
      ...barrel('glow_coil', 'fireMiddle', -9.5, 1.02, 0.3),
      ...barrel('glow_coil', 'fireMiddle', -10.1, 1.02, 0.3),
      box('rib', 'gunmetal', [-0.25, 1.5, -12], [0.25, 2.1, -4]),
      blob('bead', 'gold', [0, 2.3, -11.9], 0.26, undefined, 6),
      cloth('foregrip', 'walnut', [-1.05, -0.55, -8.6], [1.05, 0.55, -4.6]),
      box('foregrip_cap', 'agedBrass', [-1.12, -0.62, -9], [1.12, 0.6, -8.6]),
      // Pressure tubes below the muzzle.
      drum('tube', 'steel', 'z', [0, 0.1, -10.2], 0.5, 2.4),
      drum('tube_cap', 'gold', 'z', [0, 0.1, -11.5], 0.62, 0.4),
      ...[-1, 1].map((side) =>
        group(side < 0 ? 'shell_1' : 'shell_2', [side * BARREL_X, BARREL_Y, -3.4], [
          drum('shell', 'red', 'z', [side * BARREL_X, BARREL_Y, -4], 0.74, 2.2),
          drum('shell_cap', 'gold', 'z', [side * BARREL_X, BARREL_Y, -3.1], 0.84, 0.5),
        ]),
      ),
    ]),
  ];
}
