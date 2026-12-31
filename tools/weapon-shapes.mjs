// The weapons that you carry on foot: laser sword, steam rifle, steam hammer, scatter cannon, saw launcher and chain blade. The gauntlet is in shop-shapes.mjs.
// Measurements are in Blockbench units: 16 units are 1 metre.
// Weapons point towards -Z, with the grip at the centre. x is right, y is up.
// The game moves the groups, so their names and pivots have to stay.
import { chainKnife } from './knife-shapes.mjs';
import { blob, drum, solid, strand as strandAround } from './round-shapes.mjs';
import { box, group, rod } from './shapes.mjs';

const SIDES = [-1, 1];

/**
 * A strand that bends up, down, forwards or back, such as a stock or a trigger. `sizes` are half of its width, or
 * [half width, half thickness]. For a strand that goes sideways, say what it goes `around`.
 */
export function strand(name, color, points, sizes, { around, ...options } = {}) {
  if (around) return strandAround(name, color, points, sizes, { around, ...options });
  const swapped = Array.isArray(sizes) ? sizes.map((size) => (Array.isArray(size) ? size.toReversed() : size)) : sizes;
  // Seen from far away at the side, so it never twists.
  return strandAround(name, color, points, swapped, { around: [999, 0], ...options });
}
export const circle = (count, radius, start = 0) =>
  Array.from({ length: count }, (_, i) => {
    const angle = start + (i / count) * Math.PI * 2;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });

/** Puts a place along an axis and two places across it in the order x, y, z. */
const PLACES = { x: (along, a, b) => [along, a, b], y: (along, a, b) => [a, along, b], z: (along, a, b) => [a, b, along] };

/**
 * A shape as if made on a lathe. `profile` goes along the axis: [where, half width, half height, move sideways, move up].
 * `middle` is where the axis goes through. With `square` above 2 it has rounded corners.
 */
export function turned(name, color, axis, middle, profile, { sides = 14, square = 2 } = {}) {
  const bend = (value) => Math.sign(value) * Math.abs(value) ** (2 / square);
  return solid(
    name,
    color,
    profile.map(([along, wide, high = wide, moveA = 0, moveB = 0]) =>
      circle(sides, 1, Math.PI / sides).map(([a, b]) => PLACES[axis](along, middle[0] + moveA + bend(a) * wide, middle[1] + moveB + bend(b) * high)),
    ),
  );
}

/** A band with soft edges around something. */
export const band = (name, color, axis, middle, at, half, radius, high = radius, options) => {
  const soft = Math.min(half * 0.6, 0.12);
  return turned(name, color, axis, middle, [[at - half, radius - soft, high - soft], [at - half + soft, radius, high], [at + half - soft, radius, high], [at + half, radius - soft, high - soft]], options);
};

/** A ring that you can look through. */
export function hoop(name, color, axis, middle, at, radius, thick, count = 18) {
  const points = [...circle(count, radius), [radius, 0]].map(([a, b]) => PLACES[axis](at, middle[0] + a, middle[1] + b));
  return strand(name, color, points, thick, { sides: 6, steps: 1, around: axis === 'z' ? [0, 999] : middle });
}

/** A cog in one piece, with a hub. `centre` is [x, y, z]. */
export function toothed(color, hub, axis, centre, radius, thickness, teeth = 10) {
  const [along, a, b] = { x: centre, y: [centre[1], centre[0], centre[2]], z: [centre[2], centre[0], centre[1]] }[axis];
  const step = (Math.PI * 2) / teeth;
  const outline = Array.from({ length: teeth }, (_, i) =>
    [[0.02, 0.78], [0.24, 0.78], [0.34, 1], [0.66, 1], [0.76, 0.78]].map(([share, reach]) => [Math.cos((i + share) * step) * reach * radius, Math.sin((i + share) * step) * reach * radius]),
  ).flat();
  const half = thickness / 2;
  return [
    solid('gear', color, [-half, half].map((move) => outline.map(([da, db]) => PLACES[axis](along + move, a + da, b + db)))),
    turned('gear_hub', hub, axis, [a, b], [[along - half * 1.8, radius * 0.24], [along - half * 1.4, radius * 0.36], [along + half * 1.4, radius * 0.36], [along + half * 1.8, radius * 0.24]], { sides: 10 }),
  ];
}

/** A cord or a wire that is wound around a handle along -Z. */
export function winding(name, color, [from, to], turns, [wide, high], thick) {
  const count = turns * 8;
  const points = Array.from({ length: count + 1 }, (_, i) => {
    const angle = (i / 8) * Math.PI * 2;
    return [Math.cos(angle) * wide, Math.sin(angle) * high, from + ((to - from) * i) / count];
  });
  return strand(name, color, points, thick, { sides: 5, steps: 1, around: [0, 999] });
}

/** A blade that lies flat. `levels` go to the tip: [z, back, ridge, edge, half of the thickness]. The edge is on the right. */
const flatBlade = (name, color, levels) =>
  solid(name, color, levels.map(([z, back, ridge, edge, thick]) => [[back, -thick * 0.7], [back, thick * 0.7], [ridge, thick], [edge, 0.03], [edge, -0.03], [ridge, -thick]].map(([x, y]) => [x, y, z])));

/** One feather of the sword's guard: a golden quill with a steel blade. It folds around `start`. */
function feather(number, start, angle, length) {
  const turn = (angle * Math.PI) / 180;
  const [ahead, aside] = [[Math.sin(turn), Math.cos(turn)], [Math.cos(turn), -Math.sin(turn)]];
  const at = (reach, side, y) => [start[0] + ahead[0] * reach + aside[0] * side, start[1] + y, start[2] + ahead[1] * reach + aside[1] * side];
  const leaf = (name, color, levels) =>
    solid(name, color, levels.map(([reach, wide, thick, bow = 0]) => [[wide, 0], [0, thick], [-wide, 0], [0, -thick]].map(([side, y]) => at(reach * length, side + bow, y))));
  return group(`feather_${number}`, start, [
    leaf('feather', 'swordGold', [[-0.06, 0.24, 0.22], [0.12, 0.42, 0.3], [0.4, 0.46, 0.26, 0.05], [0.64, 0.26, 0.2, 0.1], [0.74, 0.05, 0.05, 0.12]]),
    leaf('feather_blade', 'steel', [[0.2, 0.2, 0.12, 0.05], [0.5, 0.34, 0.17, 0.08], [0.78, 0.26, 0.13, 0.13], [1, 0.02, 0.02, 0.2]]),
  ]);
}

/** A window of light across a blade, in a golden frame. `side` is up or down. */
const lightWindow = (x, z, y, side, [wide, long] = [0.42, 0.17]) => [
  box('window', 'swordGold', [x - wide - 0.1, Math.min(side * (y - 0.1), side * (y + 0.05)), z - long - 0.09], [x + wide + 0.1, Math.max(side * (y - 0.1), side * (y + 0.05)), z + long + 0.09]),
  box('glow_window', 'swordLaser', [x - wide, Math.min(side * y, side * (y + 0.09)), z - long], [x + wide, Math.max(side * y, side * (y + 0.09)), z + long]),
];

/** A broad blade of gold with a copper spine and an edge of light. */
export function swordParts() {
  const o = [0, 0];
  return [
    // A handle of leather with golden wire, that is thicker in the middle.
    turned('matte_grip', 'leather', 'z', o, [[-3.4, 0.56, 0.5], [-2, 0.6, 0.54], [0.6, 0.66, 0.58], [3, 0.58, 0.52], [5, 0.54, 0.5]]),
    winding('wire', 'swordGold', [-2.5, 4], 7, [0.64, 0.57], 0.075),
    band('band', 'swordGold', 'z', o, -2.95, 0.26, 0.82, 0.76),
    band('band', 'swordGold', 'z', o, 4.4, 0.24, 0.76, 0.7),

    // The pommel: a cog on both sides of a copper ball, with a light in it.
    turned('pommel', 'swordCopper', 'z', o, [[4.5, 0.6], [5, 0.86], [5.6, 0.95], [6.3, 0.86], [6.8, 0.6]]),
    turned('pommel_cap', 'swordGold', 'z', o, [[6.6, 0.76], [6.9, 0.8], [7.2, 0.5], [7.36, 0.16]]),
    ...SIDES.flatMap((side) => [
      ...toothed('swordGold', 'swordCopper', 'y', [0, side * 0.92, 5.6], 1.24, 0.24, 10),
      drum('glow_hub', 'swordLaser', 'y', [0, side * 1.1, 5.6], 0.25, 0.26),
    ]),

    // The guard: a copper shell with golden edges, a cog on both sides, and feathers that fold.
    turned('guard', 'swordCopper', 'z', o, [[-3.1, 1, 0.7, 0.1], [-3.5, 1.9, 0.86, 0.2], [-4.6, 2.2, 0.95, 0.1], [-5.6, 1.6, 0.86]], { sides: 18, square: 2.8 }),
    band('guard_band', 'swordGold', 'z', [0.2, 0], -3.45, 0.16, 2.02, 0.94, { sides: 18, square: 2.8 }),
    drum('dome', 'swordGold', 'y', [-1.5, 0, -4.7], 1.06, 1.96),
    drum('dome_top', 'swordCopper', 'y', [-1.5, 0, -4.7], 0.76, 2.12),
    ...SIDES.flatMap((side) => [
      ...toothed('swordGold', 'iron', 'y', [0.65, side * 1, -4.5], 1, 0.2, 9),
      drum('glow_hub', 'swordLaser', 'y', [0.65, side * 1.16, -4.5], 0.24, 0.16),
      drum('glow_hub', 'swordLaser', 'y', [-1.5, side * 1.04, -4.7], 0.34, 0.16),
    ]),
    feather(1, [-2.4, 0, -4.2], -52, 4),
    feather(2, [1.7, 0.1, -3.8], 62, 3.7),
    feather(3, [1.4, -0.1, -3.5], 32, 3.7),

    // The collar where the blade comes out, with three windows of light.
    turned('collar', 'swordCopper', 'z', o, [[-5.4, 1.45, 0.76], [-6.2, 1.42, 0.7], [-7.8, 1.3, 0.62]], { sides: 18, square: 4 }),
    band('collar_band', 'swordGold', 'z', o, -5.6, 0.2, 1.62, 0.92, { sides: 18, square: 4 }),
    band('collar_band', 'swordGold', 'z', o, -7.8, 0.22, 1.46, 0.76, { sides: 18, square: 4 }),
    ...SIDES.flatMap((side) => [-6.2, -6.75, -7.3].flatMap((z) => lightWindow(0, z, 0.66, side, [0.6, 0.13]))),

    // The blade slides out of the collar, and its front part out of the back part.
    group('blade', [0, 0, -8], [
      flatBlade('blade', 'swordEdge', [[-7.8, -0.3, 0.5, 1.3, 0.34], [-12, -0.3, 0.55, 1.42, 0.32], [-15.4, -0.3, 0.6, 1.5, 0.3]]),
      flatBlade('glow_edge', 'swordLaser', [[-8.1, 1.12, 1.24, 1.44, 0.1], [-12, 1.24, 1.36, 1.56, 0.1], [-14.4, 1.31, 1.43, 1.63, 0.1]]),
      turned('spine', 'swordCopper', 'z', [-0.62, 0], [[-7.8, 0.56, 0.52], [-14.8, 0.5, 0.46], [-15.8, 0.3, 0.34]], { sides: 12, square: 3 }),
      ...[-9.2, -11.6, -14].map((z) => band('spine_band', 'swordGold', 'z', [-0.62, 0], z, 0.16, 0.64, 0.6, { sides: 12, square: 3 })),
      // Light flows through two tubes along the spine.
      ...SIDES.map((side) => strand('glow_line', 'swordLaser', [[0.05, side * 0.4, -7.8], [0.08, side * 0.38, -11], [0.1, side * 0.36, -15.2]], 0.09, { sides: 6, steps: 1 })),
      strand('glow_cable', 'swordLaser', [[-1.1, 0, -8], [-1.75, 0, -9.2], [-1.8, 0, -11.6], [-1.1, 0, -13.4]], 0.13, { sides: 6, steps: 3 }),
      ...toothed('swordGold', 'iron', 'y', [-0.95, 0, -10.4], 0.86, 1.3, 9),

      group('blade_front', [0, 0, -14], [
        flatBlade('blade', 'swordEdge', [
          [-14, -0.5, 0.5, 1.3, 0.3], [-14.6, -0.5, 0.7, 2.25, 0.36], [-16.6, -0.5, 0.75, 2.36, 0.36], [-18.6, -0.5, 0.7, 2.3, 0.34],
          [-20, -0.42, 0.62, 1.96, 0.3], [-21, -0.2, 0.52, 1.4, 0.22], [-21.9, 0.2, 0.36, 0.6, 0.05],
        ]),
        flatBlade('glow_edge', 'swordLaser', [
          [-14.75, 2.06, 2.18, 2.4, 0.1], [-16.6, 2.18, 2.3, 2.52, 0.11], [-18.6, 2.12, 2.24, 2.46, 0.11], [-20, 1.78, 1.9, 2.1, 0.1], [-21, 1.24, 1.34, 1.52, 0.08], [-21.95, 0.5, 0.56, 0.66, 0.03],
        ]),
        turned('spine', 'swordCopper', 'z', [-0.62, 0], [[-14.1, 0.36, 0.42], [-14.6, 0.52, 0.52], [-19.2, 0.46, 0.46], [-20.6, 0.14, 0.16]], { sides: 12, square: 3 }),
        ...[-15.2, -18.9].map((z) => band('spine_band', 'swordGold', 'z', [-0.62, 0], z, 0.16, 0.62, 0.6, { sides: 12, square: 3 })),
        ...SIDES.flatMap((side) => [
          ...[-16.6, -17.15, -17.7].flatMap((z) => lightWindow(0.72, z, 0.34, side, [0.46, 0.13])),
          strand('glow_line', 'swordLaser', [[0.05, side * 0.38, -14.4], [0.06, side * 0.36, -18], [0.1, side * 0.28, -20.6]], 0.08, { sides: 6, steps: 1 }),
        ]),
        ...toothed('swordGold', 'swordCopper', 'y', [-0.72, 0, -17.15], 0.9, 1.24, 9),
      ]),
    ]),
  ];
}

/** The battery rack of the rifle leans outwards, around the drum that it sits on. */
const RACK_TILT = 50;
const RACK_PIVOT = [-1.4, 2, 0];

/** Where a point of the upright rack ends up when the rack leans. */
function leanWithRack([x, y, z]) {
  const angle = (RACK_TILT * Math.PI) / 180;
  const [dx, dy] = [x - RACK_PIVOT[0], y - RACK_PIVOT[1]];
  return [RACK_PIVOT[0] + dx * Math.cos(angle) - dy * Math.sin(angle), RACK_PIVOT[1] + dx * Math.sin(angle) + dy * Math.cos(angle), z];
}

/** A shape on the rack, as if the rack was upright. */
const leaning = (shape) => {
  const points = shape.points.map(leanWithRack);
  return { ...shape, points, origin: leanWithRack(shape.origin) };
};

/** A glass tube of liquid between two golden caps. The game makes the liquid shorter from its left end. */
function battery(name, z) {
  const along = (part, color, profile) => leaning(turned(part, color, 'x', [2.35, z], profile, { sides: 10 }));
  const [from, to, pivot] = [[-2, 2.12, z - 0.23], [-0.8, 2.58, z + 0.23], [-2, 2.35, z]];
  const origin = leanWithRack(pivot);
  const move = (corner) => corner.map((value, i) => value + origin[i] - pivot[i]);
  return group(name, leanWithRack([-1.4, 2.35, z]), [
    along('battery_cap', 'gold', [[-2.42, 0.18], [-2.34, 0.34], [-2.06, 0.36], [-1.98, 0.3]]),
    along('battery_cap', 'gold', [[-0.82, 0.3], [-0.74, 0.36], [-0.5, 0.34], [-0.34, 0.12]]),
    along('matte_glass', 'glass', [[-2, 0.18], [-0.8, 0.18]]),
    // This one stays a box, because it only gets shorter along its own x.
    box('glow_liquid', 'rifleLaser', move(from), move(to), { origin, rotation: [0, 0, RACK_TILT] }),
  ]);
}

/** Where the barrel and the drum of the rifle are. */
const BORE = [0, 1.2];
/** The scope, seen from the grip. */
const SCOPE = [0, 4.1];

/** A long rifle with a boiler, four batteries, a gauge and a scope. */
export function rifleParts() {
  const wood = (points, sizes) => strand('matte_stock', 'walnut', points, sizes, { sides: 10, steps: 3 });
  return [
    // The stock is an open frame of wood that bends down to the shoulder.
    wood([[0, 0.8, 0.2], [0, 0.35, 1.8], [0, 0.3, 3.4], [0, 0.55, 6], [0, 0.45, 9.2]], [[0.62, 0.95], [0.6, 0.85], [0.6, 0.6], [0.58, 0.56], [0.62, 0.8]]),
    wood([[0, -0.1, 1.4], [0, -1.2, 2.6], [0, -2.2, 4.2], [0, -3.5, 6.8], [0, -4.3, 9.2]], [[0.5, 0.7], [0.58, 0.66], [0.56, 0.5], [0.56, 0.5], [0.62, 0.7]]),
    strand('matte_butt', 'walnut', [[0, 1.2, 9], [0, -0.6, 9.25], [0, -3, 9.2], [0, -4.9, 9]], [[0.66, 0.6], [0.66, 0.7], [0.66, 0.7], [0.66, 0.6]], { sides: 10, steps: 2 }),
    strand('butt_plate', 'agedBrass', [[0, 1.6, 9.6], [0, -0.6, 9.95], [0, -3, 9.9], [0, -5.3, 9.6]], [[0.5, 0.2], [0.76, 0.32], [0.76, 0.32], [0.5, 0.2]], { sides: 10, steps: 3 }),
    ...[2.5, 2.95].map((z) => band('stock_band', 'gold', 'z', [0, 0.3], z, 0.13, 0.76, 0.8)),

    // The steam bottle in the stock, with its valve and two pipes.
    turned('bottle', 'gunmetal', 'z', [0, -1.3], [[4.9, 0.4], [5.2, 0.96], [5.8, 1.2], [7.4, 1.2], [8.2, 0.8], [8.5, 0.3]]),
    ...[5.7, 7.5].map((z) => band('bottle_band', 'agedBrass', 'z', [0, -1.3], z, 0.18, 1.3)),
    turned('valve', 'agedBrass', 'z', [0, -0.9], [[3.7, 0.36], [3.9, 0.5], [4.6, 0.5], [5, 0.4]]),
    ...toothed('copper', 'gold', 'x', [0, -0.9, 4.2], 0.74, 1.5, 8),
    ...SIDES.map((side) => strand('valve_pipe', 'agedCopper', [[side * 0.5, -0.9, 4.1], [side * 0.95, -0.2, 3], [side * 0.98, 0.7, 1.6], [side * 0.9, 1, 0.2]], 0.16, { sides: 6, steps: 3 })),

    // The trigger and its guard, which goes back into a ring for three fingers.
    strand('lever', 'bronze', [[0, -0.5, -2.3], [0, -1.7, -2.3], [0, -2.15, -1.3], [0, -1.7, 0.1], [0, -2.2, 0.9], [0, -3.1, 2], [0, -3, 3.3], [0, -2, 3.7]], [[0.26, 0.14], [0.26, 0.14], [0.28, 0.14], [0.26, 0.15], [0.26, 0.15], [0.28, 0.15], [0.26, 0.15], [0.16, 0.1]], { sides: 8, steps: 4 }),
    strand('trigger', 'darkIron', [[0, -0.4, -1], [0, -1, -1.08], [0, -1.5, -0.8]], [[0.16, 0.14], [0.14, 0.12], [0.12, 0.08]], { sides: 6 }),

    // The boiler drum in the middle, on its frame.
    turned('frame', 'gunmetal', 'z', [0, 0], [[-4.9, 0.7, 0.7], [-4.6, 0.86, 0.8], [0.6, 0.86, 0.85], [1.2, 0.6, 0.7]], { square: 3.4 }),
    turned('drum', 'agedCopper', 'z', BORE, [[-4.5, 1.5], [-4.1, 1.62], [-2.4, 1.68], [-0.8, 1.62], [-0.4, 1.5]], { sides: 18 }),
    ...[-4.4, -0.55].map((z) => band('drum_ring', 'gold', 'z', BORE, z, 0.24, 1.82, 1.82, { sides: 18 })),
    ...[-4.4, -0.55].flatMap((z) => circle(8, 1.82, 0.4).map(([x, y]) => blob('rivet', 'agedBrass', [x, 1.2 + y, z], 0.13, undefined, 6))),
    turned('drum_cap', 'agedBrass', 'z', BORE, [[-0.6, 1.5], [0, 1.34], [0.5, 0.9], [0.7, 0.6]], { sides: 18 }),
    group('bolt', [0, 1.7, 2.4], [
      turned('bolt', 'steel', 'z', [0, 1.7], [[0, 0.26], [2.6, 0.26], [2.7, 0.38], [3.2, 0.38], [3.4, 0.2]], { sides: 10 }),
      strand('bolt_handle', 'steel', [[0, 1.7, 2.5], [-0.8, 1.5, 2.5], [-1.45, 1.08, 2.62]], [0.17, 0.15, 0.13], { sides: 6 }),
      blob('bolt_knob', 'gold', [-1.5, 1.05, 2.62], 0.36),
    ]),

    // Left side: a rack with four batteries of glowing liquid, which show the charge.
    leaning(turned('rack', 'gunmetal', 'z', [-1.4, 1.86], [[-4.5, 0.6, 0.14], [-4.3, 0.76, 0.24], [-0.7, 0.76, 0.24], [-0.5, 0.6, 0.14]], { square: 4 })),
    ...[-0.7, -1.6, -2.5, -3.4, -4.3].map((z) => leaning(turned('rack_divider', 'gunmetal', 'z', [-1.4, 2.2], [[z - 0.08, 0.6, 0.42], [z + 0.08, 0.6, 0.42]], { square: 3 }))),
    ...[-1.15, -2.05, -2.95, -3.85].map((z, i) => battery(`battery_${i + 1}`, z)),
    turned('name_plate', 'gold', 'x', [0.86, -2.6], [[-1.72, 0.26, 0.9], [-1.5, 0.34, 1]], { square: 4 }),

    // Right side: a pressure gauge.
    turned('gauge', 'agedBrass', 'x', [1.2, -2.7], [[1.2, 1.2], [1.6, 1.42], [2, 1.42], [2.1, 1.3]], { sides: 18 }),
    turned('gauge_ring', 'gold', 'x', [1.2, -2.7], [[2, 1.24], [2.08, 1.34], [2.24, 1.3], [2.28, 1.12], [2.12, 1.04]], { sides: 18 }),
    turned('matte_dial', 'white', 'x', [1.2, -2.7], [[2.05, 1.08], [2.17, 1.08]], { sides: 18 }),
    ...[-0.75, -0.25, 0.25, 0.75].map((turn) => {
      const angle = turn * Math.PI * 0.8;
      return rod('matte_mark', 'darkIron', [2.17, 1.2 + Math.cos(angle) * 0.74, -2.7 + Math.sin(angle) * 0.74], [2.17, 1.2 + Math.cos(angle) * 0.96, -2.7 + Math.sin(angle) * 0.96], 0.07);
    }),
    group('needle', [2.3, 1.2, -2.7], [
      box('matte_needle', 'red', [2.21, 1.05, -2.76], [2.29, 1.98, -2.64]),
      drum('needle_hub', 'gold', 'x', [2.26, 1.2, -2.7], 0.17, 0.16),
    ]),
    strand('crank', 'gunmetal', [[1.5, 0.3, -1.4], [1.95, -0.3, -1.2], [2, -1.2, -0.9]], 0.17, { sides: 6 }),
    blob('crank_knob', 'gold', [2, -1.35, -0.85], 0.32),

    turned('barrel_drum', 'agedBrass', 'z', BORE, [[-6.3, 1.06], [-6.1, 1.24], [-5.2, 1.36], [-4.5, 1.5]], { sides: 18 }),
    // The barrel slides out of the drum, and its front part out of the back part.
    group('barrel_back', [0, 1.2, -6], [
      turned('barrel_core', 'darkIron', 'z', BORE, [[-10.2, 0.6], [-6, 0.6]]),
      ...circle(6, 0.96, Math.PI / 6).map(([x, y]) => strand('cage', 'agedBrass', [[x, 1.2 + y, -6], [x * 1.08, 1.2 + y * 1.08, -8], [x, 1.2 + y, -9.9]], 0.13, { sides: 6 })),
      band('cage_ring', 'gold', 'z', BORE, -8, 0.13, 1.16),
      band('barrel_ring', 'gold', 'z', BORE, -9.95, 0.26, 1.3),
      turned('barrel_jacket', 'agedCopper', 'z', BORE, [[-13, 0.98], [-12.6, 1.1], [-10.6, 1.16], [-10, 1.08]], { sides: 18 }),
      band('barrel_ring', 'gold', 'z', BORE, -13, 0.24, 1.22),
      strand('steam_pipe', 'agedCopper', [[-0.5, 2.6, -8.2], [-0.5, 2.62, -10.6], [-0.5, 2.55, -13], [-0.35, 1.8, -14.3]], 0.16, { sides: 6, steps: 3 }),
      strand('tube_elbow', 'steel', [[0, -0.75, -9.6], [0, -0.7, -10.6], [0, 0.4, -11.5]], [0.4, 0.38, 0.3], { sides: 8, steps: 3 }),
      group('barrel_front', [0, 1.2, -13], [
        turned('barrel_neck', 'agedBrass', 'z', BORE, [[-14.8, 0.62], [-14.4, 0.84], [-13.2, 0.94]]),
        turned('barrel', 'gunmetal', 'z', BORE, [[-19.4, 0.5], [-14.6, 0.58]]),
        ...[-15.6, -16.4, -17.2].map((z) => band('barrel_ring', 'agedCopper', 'z', BORE, z, 0.16, 0.72)),
        turned('muzzle_ring', 'gold', 'z', BORE, [[-19.6, 0.7], [-19.4, 0.86], [-19, 0.86], [-18.6, 0.56]]),
        // The front is a cage around the light.
        ...circle(5, 0.66).map(([x, y]) => strand('muzzle_bar', 'agedBrass', [[x, 1.2 + y, -19.3], [x * 1.16, 1.2 + y * 1.16, -20.2], [x, 1.2 + y, -21.2]], 0.13, { sides: 6 })),
        turned('glow_muzzle', 'rifleLaser', 'z', BORE, [[-21.2, 0.2], [-20.6, 0.4], [-19.8, 0.44], [-19.3, 0.3]], { sides: 10 }),
        hoop('muzzle_rim', 'gold', 'z', BORE, -21.25, 0.68, 0.15, 14),
      ]),
    ]),

    // A hose and a pressure tube along the barrel.
    strand('matte_hose', 'hose', [[-0.5, 2.5, -4], [-0.5, 2.8, -5.4], [-0.5, 2.62, -8.4]], 0.24, { sides: 8, steps: 3 }),
    ...[-5, -5.7, -6.4, -7.1, -7.8].map((z) => band('hose_rib', 'gunmetal', 'z', [-0.5, 2.7], z, 0.12, 0.33, 0.33, { sides: 10 })),
    turned('tube', 'steel', 'z', [0, -0.75], [[-10, 0.42], [-9.7, 0.6], [-5.6, 0.6], [-5.2, 0.4]]),
    ...[-5.9, -6.7, -9].map((z) => band('tube_rib', 'gold', 'z', [0, -0.75], z, 0.15, 0.7)),

    // The scope on two golden feet. It swings up from the right side.
    group('sight', [0.9, 2.4, -2.6], [
      turned('scope', 'agedCopper', 'z', SCOPE, [[-5.6, 0.52], [-4, 0.46], [-1.2, 0.46], [0.4, 0.5]]),
      turned('scope_end', 'agedBrass', 'z', SCOPE, [[-6.75, 0.66], [-6.7, 0.86], [-6.4, 0.86], [-5.4, 0.54]]),
      turned('scope_end', 'agedBrass', 'z', SCOPE, [[0.2, 0.52], [0.7, 0.72], [1.4, 0.76], [1.45, 0.6]]),
      drum('matte_lens', 'glass', 'z', [...SCOPE, -6.74], 0.62, 0.12),
      drum('matte_lens', 'glass', 'z', [...SCOPE, 1.44], 0.56, 0.12),
      ...[-4.2, -1].flatMap((z) => [
        band('scope_ring', 'gold', 'z', SCOPE, z, 0.22, 0.64),
        ...SIDES.map((side) => strand('scope_foot', 'gold', [[side * 0.4, 3.75, z], [side * 0.86, 3.3, z], [side * 0.5, 2.8, z], [side * 0.95, 2.35, z]], 0.13, { sides: 6, steps: 3, around: [0, 999] })),
      ]),
      turned('scope_rail', 'gunmetal', 'z', [0, 2.72], [[-5, 0.3, 0.12], [-4.8, 0.4, 0.18], [-0.4, 0.4, 0.18], [-0.2, 0.3, 0.12]], { square: 4 }),
      turned('scope_knob', 'gold', 'y', [0, -2.6], [[4.4, 0.4], [4.8, 0.42], [4.9, 0.34], [5.1, 0.36], [5.16, 0.2]], { sides: 10 }),
      turned('scope_knob', 'gold', 'x', [4.1, -2.6], [[0.4, 0.36], [0.8, 0.38], [0.92, 0.2]], { sides: 10 }),
    ]),
  ];
}

/** The middle of the hammer's head, on its long handle. */
const HEAD = -14.5;

/**
 * The head lies across the handle: it strikes with its lower end (-y), and the rocket is at the
 * upper one. The boiler with the gauge is between them.
 */
export function hammerParts() {
  const o = [0, 0];
  const head = (name, color, profile, options) => turned(name, color, 'y', [0, HEAD], profile, { sides: 18, ...options });
  const ring = (name, color, y, half, radius, options) => band(name, color, 'y', [0, HEAD], y, half, radius, radius, { sides: 18, ...options });
  /** A fin of the rocket, that stands out in one direction. */
  const fin = ([a, b]) => {
    const beside = [-b * 0.13, a * 0.13];
    const outline = [[1.3, 2.6], [2.5, 3.2], [2.95, 4.7], [2.5, 4.9], [1.7, 4.2]];
    return solid('fin', 'swordGold', SIDES.map((side) => outline.map(([out, y]) => [a * out + beside[0] * side, y, HEAD + b * out + beside[1] * side])));
  };
  return [
    // The handle: wood that is a bit thicker at its end, with leather for both hands.
    turned('matte_handle', 'walnut', 'z', o, [[-11.6, 0.5], [-6, 0.46], [-2, 0.5], [4, 0.56], [6, 0.58]]),
    turned('matte_wrap', 'leather', 'z', o, [[-1.9, 0.58], [-1.6, 0.66], [1.7, 0.68], [2, 0.6]]),
    turned('matte_wrap', 'leather', 'z', o, [[2.9, 0.6], [3.2, 0.68], [5.1, 0.7], [5.4, 0.62]]),
    winding('matte_cord', 'swordGold', [-1.6, 1.7], 5, [0.68, 0.68], 0.07),
    winding('matte_cord', 'swordGold', [3.2, 5.1], 3, [0.7, 0.7], 0.07),
    ...[-6.4, -2.1, 2.45].map((z) => band('band', 'swordGold', 'z', o, z, 0.22, 0.8)),
    // Two iron straps hold the wood in the head.
    ...SIDES.map((side) => solid('strap', 'darkIron', [[-11.4, 0.5, 0.66], [-7.4, 0.34, 0.56], [-6.7, 0.1, 0.52]].map(([z, high, x]) => [[x - 0.12, high], [x + 0.1, high], [x + 0.1, -high], [x - 0.12, -high]].map(([dx, y]) => [side * dx, y, z])))),
    ...SIDES.flatMap((side) => [-10.2, -8.4].map((z) => blob('rivet', 'swordGold', [side * 0.74, 0, z], 0.17, undefined, 6))),
    turned('butt', 'swordCopper', 'z', o, [[5.4, 0.68], [5.7, 0.96], [6.2, 0.96], [6.6, 0.7], [6.95, 0.2]]),
    ...toothed('swordGold', 'swordCopper', 'z', [0, 0, 5.95], 1.2, 0.26, 10),

    // The neck, and two pipes that bring steam to the boiler.
    turned('neck', 'gunmetal', 'z', o, [[-12.8, 1.24], [-11.6, 0.96], [-10.6, 0.86], [-10, 0.98]]),
    band('neck_ring', 'swordGold', 'z', o, -10, 0.26, 1.2),
    band('neck_ring', 'swordGold', 'z', o, -11.3, 0.16, 1.1),
    ...SIDES.map((side) => strand('steam_pipe', 'copper', [[side * 0.7, 0.2, -8.4], [side * 1.4, 0.5, -9.6], [side * 1.75, 1.5, -11.2], [side * 1.45, 2.5, -12.9]], 0.21, { sides: 7, steps: 4 })),
    ...SIDES.map((side) => blob('pipe_joint', 'swordGold', [side * 1.72, 1.4, -11.1], 0.33)),

    // The iron block that strikes: eight sides, with studs below.
    head('face', 'darkIron', [[-5.2, 2.3], [-4.95, 2.8], [-4.1, 2.86], [-3.8, 2.6], [-2.6, 2.44]], { sides: 8 }),
    ...[[0, 0], ...circle(6, 1.45)].map(([x, z]) => blob('stud', 'steel', [x, -5.12, HEAD + z], [0.36, 0.26, 0.36], undefined, 6)),
    ring('face_ring', 'swordGold', -2.45, 0.32, 2.72),
    ...circle(8, 2.72, Math.PI / 8).map(([x, z]) => blob('rivet', 'swordCopper', [x * 0.99, -2.45, HEAD + z * 0.99], 0.22, undefined, 6)),

    // The boiler, with golden straps and a round window on the fire inside.
    head('boiler', 'swordCopper', [[-2.3, 2.16], [-1.2, 2.44], [0, 2.52], [1.2, 2.44], [2.2, 2.1]]),
    ...circle(4, 1, Math.PI / 4).map(([a, b]) =>
      strand('strap', 'swordGold', [-2.2, -1.1, 0, 1.1, 2].map((y) => [a * (2.62 - (y / 3.4) ** 2), y, HEAD + b * (2.62 - (y / 3.4) ** 2)]), [0.32, 0.1], { sides: 6, steps: 1, flat: true, around: [0, HEAD] }),
    ),
    ring('boiler_ring', 'swordGold', 2.15, 0.26, 2.4),
    turned('window', 'swordGold', 'z', [0, 0], [[HEAD - 2.9, 1], [HEAD - 2.8, 1.18], [HEAD - 2.2, 1.24]], { sides: 16 }),
    drum('glow_window', 'furnace', 'z', [0, 0, HEAD - 2.88], 0.9, 0.12),
    ...[-0.36, 0.36].map((x) => box('grate', 'darkIron', [x - 0.08, -0.86, HEAD - 3.02], [x + 0.08, 0.86, HEAD - 2.9])),
    ...circle(4, 2.4, Math.PI / 4 + 0.42).map(([x, z]) => blob('glow_slot', 'monocle', [x, 0, HEAD + z], [0.2, 0.7, 0.2])),

    // The gauge looks back at whoever holds the hammer.
    turned('gauge', 'swordGold', 'z', [0, 1.75], [[HEAD + 1.9, 0.9], [HEAD + 2.4, 1.06], [HEAD + 2.95, 1.1], [HEAD + 3.06, 0.98], [HEAD + 2.92, 0.88]], { sides: 16 }),
    drum('matte_dial', 'white', 'z', [0, 1.75, HEAD + 2.95], 0.9, 0.12),
    group('needle', [0, 1.75, HEAD + 3.05], [
      box('matte_needle', 'red', [-0.06, 1.62, HEAD + 3.01], [0.06, 2.47, HEAD + 3.09]),
      drum('needle_hub', 'swordCopper', 'z', [0, 1.75, HEAD + 3.08], 0.15, 0.12),
    ]),

    // A large cog and a small one on each side.
    ...SIDES.flatMap((side) => [
      ...toothed('swordGold', 'iron', 'x', [side * 2.62, 0.1, HEAD], 1.36, 0.4, 12),
      ...toothed('iron', 'swordGold', 'x', [side * 2.5, -1.35, HEAD + 1.1], 0.62, 0.34, 8),
    ]),

    // The rocket is a bell with four fins.
    head('rocket_neck', 'gunmetal', [[2.2, 1.9], [2.6, 1.36], [3, 1.24], [3.3, 1.4]]),
    ring('rocket_ring', 'swordGold', 3, 0.16, 1.5),
    head('rocket', 'swordCopper', [[3.1, 1.3], [3.7, 1.62], [4.3, 1.98], [4.86, 2.2], [4.94, 2.06], [4.3, 1.5]]),
    hoop('rocket_rim', 'swordGold', 'y', [0, HEAD], 4.84, 2.18, 0.17),
    head('glow_nozzle', 'furnace', [[4.2, 1.4], [4.52, 1.66]]),
    ...circle(4, 1, Math.PI / 4).map(fin),
  ];
}

/** Where the two barrels are, to each side of the middle. */
const BARREL_X = 1.02;
const BARREL_Y = 1.2;
/** The hinge on which the barrels fold down. */
const HINGE = [0, 0.1, -3.6];

/** Short and fat. The barrels fold down around the hinge, and show the two shells. */
export function cannonParts() {
  const barrels = (make) => SIDES.flatMap((side) => make([side * BARREL_X, BARREL_Y], side));
  return [
    // A curved wooden stock with a cheek, bands and a brass plate.
    strand('matte_stock', 'walnut', [[0, 0.75, -0.6], [0, 0.2, 1.2], [0, -0.35, 2.8], [0, -0.95, 4.6], [0, -1.5, 6.9]], [[0.86, 0.98], [0.66, 0.8], [0.7, 0.98], [0.84, 1.5], [0.86, 1.95]], { sides: 12, steps: 4 }),
    strand('butt_plate', 'agedBrass', [[0, 0.5, 7.3], [0, -0.6, 7.1], [0, -2.4, 6.7], [0, -3.45, 6.4]], [[0.6, 0.24], [0.92, 0.32], [0.92, 0.32], [0.6, 0.24]], { sides: 10, steps: 3 }),
    ...[0.95, 1.35].map((z) => band('stock_band', 'gold', 'z', [0, 0.28 - (z - 0.95) * 0.3], z, 0.13, 0.82, 0.96)),
    ...SIDES.map((side) => drum('stock_medal', 'gold', 'x', [side * 0.82, -0.95, 4.6], 0.52, 0.2)),

    // The lock, with a round plate and a cog on each side.
    turned('lock', 'gunmetal', 'z', [0, 0.58], [[-3.5, 1.22, 0.82], [-3.3, 1.36, 0.96], [-0.7, 1.36, 0.96], [0.1, 0.9, 0.86]], { sides: 16, square: 5 }),
    turned('lock_top', 'agedBrass', 'z', [0, 1.55], [[-2.9, 0.8, 0.2], [-2.6, 1.14, 0.34], [-0.9, 1.1, 0.34], [-0.1, 0.5, 0.2]], { sides: 12, square: 3 }),
    ...SIDES.flatMap((side) => [
      drum('lock_plate', 'agedBrass', 'x', [side * 1.36, 0.6, -1.75], 1.06, 0.14),
      ...toothed('gold', 'swordCopper', 'x', [side * 1.5, 0.6, -1.75], 0.86, 0.22, 10),
      ...[-3, -0.55].map((z) => blob('screw', 'gold', [side * 1.36, 0.6, z], 0.16, undefined, 6)),
      // A hammer for each barrel, bent back like a tail.
      strand('cock', 'gold', [[side * 0.62, 1.5, -1], [side * 0.62, 2.2, -0.95], [side * 0.62, 2.6, -0.45], [side * 0.62, 2.95, 0.1]], [[0.2, 0.32], [0.17, 0.24], [0.17, 0.18], [0.2, 0.12]], { sides: 8, steps: 3 }),
      blob('cock_head', 'darkIron', [side * 0.62, 2.3, -1.25], [0.2, 0.2, 0.34], undefined, 6),
    ]),
    strand('guard', 'bronze', [[0, -0.3, -2.8], [0, -1.35, -2.6], [0, -1.85, -1.6], [0, -1.5, -0.5], [0, -0.5, 0.2]], [[0.26, 0.13], [0.26, 0.13], [0.3, 0.13], [0.26, 0.13], [0.24, 0.13]], { sides: 8, steps: 4 }),
    ...[-1.75, -1.3].map((z) => strand('trigger', 'darkIron', [[0, -0.3, z], [0, -0.85, z - 0.08], [0, -1.3, z + 0.18]], 0.12, { sides: 6 })),
    turned('hinge', 'gold', 'x', [HINGE[1], HINGE[2]], [[-1.6, 0.4], [-1.5, 0.6], [1.5, 0.6], [1.6, 0.4]], { sides: 12 }),

    group('barrels', HINGE, [
      ...barrels((at) => [
        turned('breech', 'agedBrass', 'z', at, [[-5.2, 0.94], [-5, 1.02], [-3.7, 1.02], [-3.56, 0.92]], { sides: 16 }),
        // It gets wider at the end like a trumpet, and is hollow there.
        turned('barrel', 'swordCopper', 'z', at, [[-11.9, 0.86], [-12.5, 1.24], [-12.64, 1.4], [-12.1, 1.16], [-11.3, 0.98], [-10, 0.9], [-5, 0.94]], { sides: 16 }),
        hoop('muzzle_rim', 'gold', 'z', at, -12.66, 1.36, 0.17),
        drum('matte_bore', 'eye', 'z', [...at, -11.95], 0.92, 0.16),
        ...[-5.6, -7.2, -8.8].map((z) => band('barrel_ring', 'gold', 'z', at, z, 0.17, 1.05, 1.05, { sides: 16 })),
        ...[-9.6, -10.05, -10.5].map((z) => band('glow_coil', 'fireMiddle', 'z', at, z, 0.1, 1.02, 1.02, { sides: 16 })),
      ]),
      turned('rib', 'gunmetal', 'z', [0, 1.86], [[-12, 0.16, 0.2], [-11.7, 0.24, 0.3], [-4.2, 0.24, 0.3], [-4, 0.16, 0.2]], { square: 4, sides: 8 }),
      ...[-6.2, -7.8].map((z) => box('rib_mark', 'gold', [-0.14, 2.12, z - 0.3], [0.14, 2.2, z + 0.3])),
      blob('bead', 'gold', [0, 2.3, -11.7], 0.22, undefined, 8),
      turned('matte_foregrip', 'walnut', 'z', [0, -0.02], [[-9, 0.7, 0.4], [-8.4, 1.04, 0.62], [-6.6, 1.1, 0.7], [-4.8, 1.02, 0.6], [-4.4, 0.8, 0.42]], { square: 2.8 }),
      ...[-5.6, -6.2, -6.8, -7.4].map((z) => band('grip_line', 'darkIron', 'z', [0, -0.02], z, 0.06, 1.13, 0.72, { square: 2.8 })),
      band('foregrip_cap', 'agedBrass', 'z', [0, 0], -8.9, 0.2, 0.98, 0.6, { square: 2.8 }),
      // A pressure tube below the muzzle.
      turned('tube', 'steel', 'z', [0, 0.1], [[-11.6, 0.3], [-11.4, 0.48], [-9.2, 0.5], [-8.9, 0.4]], { sides: 12 }),
      ...[-9.6, -11.1].map((z) => band('tube_cap', 'gold', 'z', [0, 0.1], z, 0.14, 0.6, 0.6, { sides: 12 })),
      ...barrels((at, side) => [
        group(side < 0 ? 'shell_1' : 'shell_2', [...at, -3.4], [
          turned('shell', 'red', 'z', at, [[-5.1, 0.6], [-5, 0.72], [-3.3, 0.74]], { sides: 14 }),
          turned('shell_cap', 'gold', 'z', at, [[-3.5, 0.78], [-3, 0.78], [-2.94, 0.86], [-2.84, 0.8]], { sides: 14 }),
          drum('shell_cap', 'swordCopper', 'z', [...at, -2.84], 0.26, 0.1),
        ]),
      ]),
    ]),
  ];
}

/** A round saw that lies flat, with hooked teeth. The game takes `saw_1` out of the launcher to let it fly. */
function sawDisc(number, [x, y, z], radius) {
  const teeth = 14;
  const step = (Math.PI * 2) / teeth;
  const outline = Array.from({ length: teeth }, (_, i) =>
    [[0, 0.8], [0.35, 0.9], [0.8, 1], [0.97, 0.98]].map(([share, reach]) => [Math.cos((i + share) * step) * reach * radius, Math.sin((i + share) * step) * reach * radius]),
  ).flat();
  return group(`saw_${number}`, [x, y, z], [
    solid('saw', 'steel', [-0.1, 0.1].map((move) => outline.map(([a, b]) => [x + a, y + move, z + b]))),
    drum('saw_disc', 'gunmetal', 'y', [x, y, z], radius * 0.62, 0.26),
    hoop('glow_ring', 'fireMiddle', 'y', [x, z], y, radius * 0.66, 0.13),
    ...circle(5, radius * 0.42).map(([a, b]) => drum('saw_hole', 'eye', 'y', [x + a, y, z + b], radius * 0.12, 0.3)),
    drum('saw_hub', 'swordGold', 'y', [x, y, z], radius * 0.2, 0.42),
  ]);
}

/** Where the saws are: one between the arms, ready to fly, and the others on a pin behind it. */
const SAW_Y = 1.5;
const LOADED_Z = -9.2;
const PIN_Z = -3.4;

/** A launcher like a crossbow. Two wheels between its arms throw the saw that lies there. */
export function sawLauncherParts() {
  return [
    // The stock, like the one of the cannon but with a hole in it.
    strand('matte_stock', 'walnut', [[0, 0.6, -0.8], [0, 0.15, 1.2], [0, -0.4, 2.8], [0, -0.9, 4.4]], [[0.84, 0.94], [0.66, 0.8], [0.7, 0.92], [0.76, 1.1]], { sides: 12, steps: 4 }),
    ...SIDES.map((side) => strand('stock_arm', 'swordGold', [[0, -0.9 + side * 0.7, 4], [0, -0.9 + side * 0.95, 5.4], [0, -1 + side * 1.2, 6.8]], [0.36, 0.3, 0.26], { sides: 8, steps: 3 })),
    strand('butt_plate', 'swordCopper', [[0, 0.7, 7.1], [0, -0.6, 7], [0, -2, 6.8], [0, -2.9, 6.5]], [[0.5, 0.24], [0.84, 0.34], [0.84, 0.34], [0.5, 0.24]], { sides: 10, steps: 3 }),
    band('stock_band', 'swordGold', 'z', [0, 0.26], 1, 0.16, 0.82, 0.96),
    band('stock_band', 'swordGold', 'z', [0, -0.85], 4.2, 0.18, 0.9, 1.26),
    strand('guard', 'bronze', [[0, -0.2, -2.8], [0, -1.35, -2.6], [0, -1.8, -1.6], [0, -1.45, -0.5], [0, -0.45, 0.2]], [[0.26, 0.13], [0.26, 0.13], [0.3, 0.13], [0.26, 0.13], [0.24, 0.13]], { sides: 8, steps: 4 }),
    strand('trigger', 'darkIron', [[0, -0.2, -1.5], [0, -0.8, -1.6], [0, -1.25, -1.35]], 0.14, { sides: 6 }),

    // The body, with a fire inside that drives the wheels.
    turned('body', 'gunmetal', 'z', [0, 0.45], [[-6.2, 1.3, 0.6], [-5.9, 1.6, 0.76], [-1.4, 1.6, 0.8], [0, 0.9, 0.8]], { sides: 16, square: 5 }),
    turned('body_top', 'swordCopper', 'z', [0, 1.2], [[-6, 1.2, 0.16], [-5.6, 1.75, 0.24], [-1.4, 1.75, 0.24], [-0.6, 0.9, 0.14]], { sides: 16, square: 4 }),
    band('body_band', 'swordGold', 'z', [0, 0.45], -5.6, 0.2, 1.74, 0.9, { sides: 16, square: 5 }),
    band('body_band', 'swordGold', 'z', [0, 0.45], -1.2, 0.2, 1.7, 0.92, { sides: 16, square: 5 }),
    ...SIDES.flatMap((side) => [
      drum('window', 'swordGold', 'x', [side * 1.62, 0.4, -3.4], 0.78, 0.2),
      drum('glow_window', 'furnace', 'x', [side * 1.7, 0.4, -3.4], 0.56, 0.16),
      ...[-0.2, 0.2].map((z) => box('grate', 'darkIron', [Math.min(side * 1.72, side * 1.84), -0.12, -3.4 + z - 0.05], [Math.max(side * 1.72, side * 1.84), 0.92, -3.4 + z + 0.05])),
      ...[-5.1, -1.8].map((z) => blob('rivet', 'swordGold', [side * 1.6, 0.4, z], 0.17, undefined, 6)),
      // A pipe from the fire to each wheel.
      strand('pipe', 'copper', [[side * 1.4, 0.2, -5], [side * 2.3, 0.1, -5.8], [side * 2.9, 0.4, -7], [side * 3.1, 0.7, -7.8]], 0.2, { sides: 7, steps: 4 }),
    ]),

    // The arms, with a golden claw at the end of each.
    ...SIDES.flatMap((side) => [
      strand('arm', 'swordCopper', [[side * 1.2, 0.7, -5.4], [side * 2.7, 0.72, -6.4], [side * 3.55, 0.75, -8.2], [side * 3.6, 0.8, -10.2], [side * 3, 0.85, -12]], [[0.5, 0.36], [0.48, 0.34], [0.44, 0.32], [0.38, 0.28], [0.2, 0.2]], { around: [0, 999], sides: 10, steps: 4 }),
      strand('claw', 'swordGold', [[side * 3.5, 1, -10.6], [side * 3, 1.05, -12], [side * 2.2, 1.05, -12.9]], [0.3, 0.2, 0.05], { around: [0, 999], sides: 8, steps: 3 }),
      band('arm_ring', 'swordGold', 'z', [side * 3.62, 0.78], -9.4, 0.18, 0.56, 0.44),
      group(side < 0 ? 'wheel_left' : 'wheel_right', [side * 3.3, SAW_Y, -7.7], [
        ...toothed('swordGold', 'iron', 'y', [side * 3.3, SAW_Y - 0.45, -7.7], 1, 0.34, 9),
        drum('wheel_axle', 'gunmetal', 'y', [side * 3.3, SAW_Y - 0.1, -7.7], 0.3, 1.5),
        drum('wheel_cap', 'swordCopper', 'y', [side * 3.3, SAW_Y + 0.6, -7.7], 0.42, 0.2),
      ]),
    ]),
    // The rail that the saw slides on.
    turned('rail', 'gunmetal', 'z', [0, 0.72], [[-11.8, 0.2, 0.2], [-11.4, 0.46, 0.3], [-5.6, 0.56, 0.36]], { sides: 10, square: 4 }),
    ...[-7, -8.6, -10.2].map((z) => band('rail_ring', 'swordGold', 'z', [0, 0.72], z, 0.12, 0.62, 0.42, { square: 4 })),
    turned('matte_foregrip', 'walnut', 'z', [0, -0.1], [[-9.6, 0.5, 0.36], [-9, 0.84, 0.58], [-7.4, 0.92, 0.66], [-6.2, 0.8, 0.52]], { square: 2.8 }),

    // The pin with the other saws.
    drum('pin', 'gunmetal', 'y', [0, 2.2, PIN_Z], 0.32, 2.6),
    drum('pin_foot', 'swordGold', 'y', [0, 1.5, PIN_Z], 0.7, 0.24),
    blob('pin_top', 'swordGold', [0, 3.5, PIN_Z], [0.42, 0.3, 0.42]),

    sawDisc(1, [0, SAW_Y, LOADED_Z], 3),
    ...[2, 3, 4].map((number) => sawDisc(number, [0, 1.95 + (4 - number) * 0.5, PIN_Z], 2.5)),
  ];
}

/** A knife at the end of a chain. The chain itself is drawn by the game. */
export function chainBladeParts() {
  const o = [0, 0];
  return [
    turned('matte_grip', 'leather', 'z', o, [[-2.2, 0.56, 0.52], [-1, 0.64, 0.58], [1, 0.66, 0.6], [3.2, 0.56, 0.52]]),
    winding('matte_cord', 'swordGold', [-1.8, 2.8], 6, [0.66, 0.6], 0.075),
    band('band', 'swordGold', 'z', o, 3.1, 0.24, 0.78, 0.74),
    turned('pommel', 'swordCopper', 'z', o, [[3.3, 0.6], [3.8, 0.84], [4.4, 0.84], [4.8, 0.4]]),
    hoop('pommel_ring', 'swordGold', 'x', [0, 5.6], 0, 0.9, 0.18),

    // The drum with the chain, between two plates of brass. It turns when the chain runs out.
    band('band', 'swordGold', 'z', o, -2.3, 0.26, 0.86, 0.8),
    ...SIDES.flatMap((side) => [
      drum('reel_plate', 'swordCopper', 'x', [side * 1.05, 0, -4], 1.75, 0.26),
      hoop('reel_rim', 'swordGold', 'x', [0, -4], side * 1.1, 1.72, 0.17),
      drum('glow_hub', 'furnace', 'x', [side * 1.22, 0, -4], 0.36, 0.16),
      ...circle(6, 1.22).map(([y, z]) => blob('rivet', 'swordGold', [side * 1.2, y, -4 + z], 0.16, undefined, 6)),
    ]),
    group('reel', [0, 0, -4], [
      drum('reel_core', 'gunmetal', 'x', [0, 0, -4], 1.1, 1.9),
      ...[-0.66, -0.22, 0.22, 0.66].flatMap((x) =>
        circle(10, 1.32, x * 3).map(([y, z], i) => blob('link', i % 2 ? 'steel' : 'gunmetal', [x, y, -4 + z], [0.2, 0.26, 0.26], undefined, 6)),
      ),
    ]),
    turned('mouth', 'swordGold', 'z', o, [[-6.5, 0.62], [-6.3, 0.8], [-5.7, 0.9], [-5.2, 0.76]]),

    // The knife. The game sends it out.
    chainKnife(),
  ];
}
