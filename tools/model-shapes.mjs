// The first version of every model, as a list of boxes.
// Measurements are in Blockbench units: 16 units are 1 metre.
// Models look towards -Z. x is right, y is up.

const colors = {
  brass: [206, 156, 70],
  copper: [184, 102, 66],
  iron: [104, 106, 116],
  darkIron: [58, 58, 68],
  steel: [150, 154, 172],
  legSteel: [58, 60, 70],
  legBrass: [128, 92, 40],
  legCopper: [112, 58, 38],
  agedBrass: [104, 72, 38],
  agedCopper: [112, 54, 34],
  gold: [176, 134, 56],
  /** For the big plates of the sword. */
  swordCopper: [136, 60, 24],
  swordGold: [172, 126, 34],
  swordEdge: [224, 178, 62],
  gunmetal: [62, 62, 70],
  walnut: [118, 72, 42],
  hose: [40, 36, 36],
  glass: [30, 44, 60],
  leather: [96, 58, 36],
  wood: [122, 76, 44],
  coat: [104, 64, 42],
  trousers: [62, 58, 72],
  skin: [222, 170, 130],
  hat: [50, 40, 46],
  white: [226, 214, 190],
  red: [190, 52, 40],
  canvas: [176, 146, 100],
  swordLaser: [70, 215, 235],
  rifleLaser: [120, 200, 255],
  enemyLaser: [255, 60, 44],
  tankGreen: [96, 255, 88],
  /** The game gives these parts their real colour. */
  plain: [255, 255, 255],
};

/**
 * A box from corner to corner. Names starting with "glow" are fully lit in the game. Names
 * starting with "matte" do not shine on models that are made of metal.
 */
function box(name, color, from, to, turn) {
  return { name, color: colors[color], from, to, ...turn };
}

/** Boxes that move together around `pivot`. Can contain more groups, such as a shin. */
function group(name, pivot, boxes) {
  return { name, pivot, boxes };
}

/** A cog made of crossed bars, facing along X or Z. */
function cog(color, centre, radius, thickness, axis) {
  const [x, y, z] = centre;
  const t = thickness / 2;
  const w = radius * 0.42;
  const from = axis === 'x' ? [x - t, y - radius, z - w] : [x - w, y - radius, z - t];
  const to = axis === 'x' ? [x + t, y + radius, z + w] : [x + w, y + radius, z + t];
  return [0, 45, 90, 135].map((angle) =>
    box('cog', color, from, to, {
      origin: centre,
      rotation: axis === 'x' ? [angle, 0, 0] : [0, 0, angle],
    }),
  );
}

const degrees = (radians) => (radians * 180) / Math.PI;

/** A straight bar between two points. */
function rod(name, color, start, end, width, height = width) {
  const middle = start.map((value, i) => (value + end[i]) / 2);
  const [dx, dy, dz] = end.map((value, i) => value - start[i]);
  const length = Math.hypot(dx, dy, dz);
  const half = [width / 2, height / 2, length / 2];
  return box(name, color, middle.map((v, i) => v - half[i]), middle.map((v, i) => v + half[i]), {
    origin: middle,
    rotation: [degrees(-Math.asin(dy / length)), degrees(Math.atan2(dx, dz)), 0],
  });
}

/**
 * A round part made of `bars` crossed bars. It looks along Z, and `tilt` (in degrees) lifts
 * its back end. 4 bars make a smooth barrel. More and thinner bars make the teeth of a cog.
 */
function round(name, color, centre, radius, length, { tilt = 0, bars = 4, barWidth = 0.414, stagger = 0 } = {}) {
  const lift = (-tilt * Math.PI) / 180;
  return Array.from({ length: bars }, (_, i) => {
    const half = [radius * barWidth, radius, length / 2 - i * stagger];
    const turn = (i * Math.PI) / bars;
    // First turned around its own axis, then tilted. Written as turns around x, y and z.
    const rotation = [
      Math.atan2(Math.sin(lift) * Math.cos(turn), Math.cos(lift)),
      Math.asin(-Math.sin(lift) * Math.sin(turn)),
      Math.atan2(Math.cos(lift) * Math.sin(turn), Math.cos(turn)),
    ].map(degrees);
    const from = centre.map((value, axis) => value - half[axis]);
    const to = centre.map((value, axis) => value + half[axis]);
    return box(name, color, from, to, { origin: centre, rotation });
  });
}

/** Each bar of a round part is this much shorter, or their flat ends would flicker. */
const STAGGER = 0.025;

/** Like `round`, with ends that look clean from close by. */
const tube = (name, color, centre, radius, length) =>
  round(name, color, centre, radius, length, { stagger: STAGGER });

/** Like `tube`, for parts that look along X or Y. */
function wheel(name, color, axis, centre, radius, length) {
  return [0, 45, 90, 135].map((angle, i) => {
    const long = length / 2 - i * STAGGER;
    const half = axis === 'x' ? [long, radius, radius * 0.414] : [radius * 0.414, long, radius];
    const from = centre.map((value, side) => value - half[side]);
    const to = centre.map((value, side) => value + half[side]);
    const rotation = axis === 'x' ? [angle, 0, 0] : [0, angle, 0];
    return box(name, color, from, to, { origin: centre, rotation });
  });
}

/** A ball made of round slices. */
function ball(name, color, centre, radius) {
  return [15, 35, 55, 75].flatMap((angle) => {
    const turn = (angle * Math.PI) / 180;
    return tube(name, color, centre, radius * Math.cos(turn), 2 * radius * Math.sin(turn));
  });
}

/** Straight bars from point to point. */
function pipe(name, color, points, width) {
  return points.slice(1).map((point, i) => rod(name, color, points[i], point, width));
}

/** Evenly spaced points on a circle, as [x, y]. */
function around(count, radius) {
  return Array.from({ length: count }, (_, i) => {
    const angle = ((i + 0.5) / count) * Math.PI * 2;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
}

/**
 * A curl of metal in the plane that you see from the side. It starts at `startDegrees` (0 is
 * the back, 90 the top) and winds inwards. `direction` is 1 or -1.
 */
function scroll(name, color, [x, y, z], radius, startDegrees, direction) {
  const steps = 9;
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const angle = ((startDegrees + direction * i * 50) * Math.PI) / 180;
    const reach = radius * (1 - (0.75 * i) / steps);
    return [x, y + Math.sin(angle) * reach, z + Math.cos(angle) * reach];
  });
  return pipe(name, color, points, 0.24);
}

const TEETH = { bars: 7, barWidth: 0.11 };

/**
 * One spider leg: steeply up from the hip to a high knee, then out and down to a thin tip.
 * `side` is 1 for right and -1 for left. `fan` turns the leg forwards, in degrees.
 */
function spiderLeg(number, side, z, fan) {
  const angle = (fan * Math.PI) / 180;
  const at = (reach, height) => [
    side * (2.4 + reach * Math.cos(angle)),
    height,
    z - reach * Math.sin(angle),
  ];
  const hip = at(0, 7);
  const knee = at(6.5, 17);
  const elbow = at(12.6, 14.6);
  const ankle = at(15.6, 6.6);
  return group(`leg_${number}`, hip, [
    rod('hip', 'legSteel', at(-0.6, 6.4), at(0.9, 8.4), 1.5),
    rod('thigh_low', 'legCopper', at(0.6, 7.9), at(3.5, 12.4), 0.8),
    rod('thigh_ring', 'legSteel', at(3.1, 11.8), at(3.6, 12.5), 1.4),
    rod('thigh_high', 'legBrass', at(3.5, 12.4), at(6, 16.2), 1.1),
    group(`shin_${number}`, knee, [
      rod('knee', 'legSteel', at(6, 16.2), at(6.9, 17.6), 1.6),
      rod('link', 'legSteel', knee, elbow, 0.6, 1.4),
      rod('elbow', 'darkIron', at(12.2, 15.4), at(12.9, 13.8), 1.3),
      rod('plate', 'legSteel', elbow, ankle, 0.8, 1.9),
      rod('plate_slot', 'darkIron', at(13.3, 12.7), at(14.9, 8.5), 1, 0.7),
      rod('ankle', 'legCopper', ankle, at(16.2, 5), 1),
      rod('foot', 'legSteel', at(16.1, 5.2), at(17.6, 0), 0.6),
    ]),
  ]);
}

/** The glass tank on the spider's back. `along` is the distance from its front end. */
const TANK_TILT = 34;
function onTank(along, right = 0, above = 0) {
  const tilt = (TANK_TILT * Math.PI) / 180;
  return [
    right,
    9.2 + along * Math.sin(tilt) + above * Math.cos(tilt),
    3 + along * Math.cos(tilt) - above * Math.sin(tilt),
  ];
}
const tankPart = (name, color, start, end, radius, options) =>
  round(name, color, onTank((start + end) / 2), radius, end - start, { tilt: TANK_TILT, ...options });

/** Four bars that make a square, seen from above. They reach from `inner` to `outer`. */
function square(name, color, inner, outer, bottom, top, length = outer) {
  return [
    box(name, color, [-length, bottom, -outer], [length, top, -inner]),
    box(name, color, [-length, bottom, inner], [length, top, outer]),
    box(name, color, [-outer, bottom, -length], [-inner, top, length]),
    box(name, color, [inner, bottom, -length], [outer, top, length]),
  ];
}

/** The battery rack of the rifle leans outwards, around the drum that it sits on. */
const RACK_TILT = 50;
const RACK_PIVOT = [-1.4, 2, 0];

/** Where a point of the upright rack ends up when the rack leans. */
function leanWithRack([x, y, z]) {
  const angle = (RACK_TILT * Math.PI) / 180;
  const [dx, dy] = [x - RACK_PIVOT[0], y - RACK_PIVOT[1]];
  return [
    RACK_PIVOT[0] + dx * Math.cos(angle) - dy * Math.sin(angle),
    RACK_PIVOT[1] + dx * Math.sin(angle) + dy * Math.cos(angle),
    z,
  ];
}

/** A box on the rack, as if the rack was upright. `pivot` is the point that it can grow from. */
function onRack(name, color, from, to, pivot = RACK_PIVOT) {
  const origin = leanWithRack(pivot);
  const move = (corner) => corner.map((value, i) => value + origin[i] - pivot[i]);
  return box(name, color, move(from), move(to), { origin, rotation: [0, 0, RACK_TILT] });
}

/** A glass tube of liquid between two brass caps. */
function battery(name, z) {
  return group(name, leanWithRack([-1.4, 2.35, z]), [
    onRack('battery_cap', 'gold', [-2.35, 2.03, z - 0.32], [-2, 2.67, z + 0.32]),
    onRack('battery_cap', 'gold', [-0.8, 2.03, z - 0.32], [-0.45, 2.67, z + 0.32]),
    onRack('battery_pin', 'steel', [-0.45, 2.23, z - 0.12], [-0.3, 2.47, z + 0.12]),
    onRack('matte_glass', 'glass', [-2, 2.13, z - 0.22], [-0.8, 2.57, z + 0.22]),
    onRack('glow_liquid', 'rifleLaser', [-2, 2.08, z - 0.27], [-0.8, 2.62, z + 0.27], [-2, 2.35, z]),
  ]);
}

/** A flat cog with teeth and a hub, facing along X or Y. The hub sticks out a little. */
function gear(axis, color, hubColor, centre, radius, thickness) {
  const teeth = Array.from({ length: 5 }, (_, i) => {
    const long = thickness / 2 - i * 0.008;
    const half = axis === 'x' ? [long, radius, radius * 0.1] : [radius * 0.1, long, radius];
    const angle = i * 36;
    return box('gear_teeth', color, centre.map((v, k) => v - half[k]), centre.map((v, k) => v + half[k]), {
      origin: centre,
      rotation: axis === 'x' ? [angle, 0, 0] : [0, angle, 0],
    });
  });
  return [
    ...teeth,
    ...wheel('gear_rim', color, axis, centre, radius * 0.74, thickness * 0.8),
    ...wheel('gear_hub', hubColor, axis, centre, radius * 0.52, thickness + 0.24),
  ];
}

/**
 * The sword is the same on both of its flat sides. `make` gets 1 for the upper and -1 for the
 * lower side, and `plate`, a box between two heights on that side.
 */
const onBothSides = (make) =>
  [1, -1].flatMap((side) => {
    const plate = (name, color, [x1, z1], [x2, z2], low, high) =>
      box(name, color, [x1, Math.min(side * low, side * high), z1], [x2, Math.max(side * low, side * high), z2]);
    return make(side, plate);
  });

/** A small glass tube of light between two caps, across the blade of the sword. */
const vial = (plate, capColor, x, z, length, width, height) => [
  plate('glow_vial', 'swordLaser', [x, z - width / 2], [x + length, z + width / 2], height - 0.1, height + width * 0.6),
  plate('vial_cap', capColor, [x - 0.22, z - width * 0.62], [x, z + width * 0.62], height - 0.1, height + width * 0.75),
  plate('vial_cap', capColor, [x + length, z - width * 0.62], [x + length + 0.22, z + width * 0.62], height - 0.1, height + width * 0.75),
];

/** One feather of the sword's guard: gold with a longer steel blade in it. */
function feather(start, angle, length) {
  const turn = (angle * Math.PI) / 180;
  const at = (reach) => [start[0] + Math.sin(turn) * reach, start[1], start[2] + Math.cos(turn) * reach];
  return [
    rod('feather', 'swordGold', start, at(length * 0.68), 0.62, 0.34),
    rod('feather_blade', 'steel', at(length * 0.2), at(length), 0.36, 0.22),
  ];
}

export const models = {
  // The open back with the cables is on the left, the cutting edge on the right.
  'laser-sword': [
    // Handle, wrapped in crossed bands of gold.
    box('grip', 'gunmetal', [-0.52, -0.52, -3.4], [0.52, 0.52, 5.2]),
    ...onBothSides((side, plate) => [
      plate('glow_line', 'swordLaser', [-0.05, -3.2], [0.05, 4.4], 0.45, 0.62),
      ...[-2, -1.2, -0.4, 0.4, 1.2].flatMap((z) => [
        rod('band', 'swordGold', [-0.4, side * 0.59, z], [0.4, side * 0.59, z + 0.8], 0.18, 0.12),
        rod('band', 'swordGold', [0.4, side * 0.6, z], [-0.4, side * 0.6, z + 0.8], 0.18, 0.12),
        rod('band', 'swordGold', [side * 0.59, -0.4, z], [side * 0.59, 0.4, z + 0.8], 0.12, 0.18),
        rod('band', 'swordGold', [side * 0.6, 0.4, z], [side * 0.6, -0.4, z + 0.8], 0.12, 0.18),
      ]),
    ]),
    ...[-2.9, 2.5, 3.2].flatMap((z) => tube('band', 'swordGold', [0, 0, z], 0.7, 0.26)),

    // Pommel: a big cog on each side, and a copper cap with slots.
    ...onBothSides((side) => [
      ...gear('y', 'iron', 'swordGold', [0, side * 0.72, 5], 1.4, 0.26),
      ...wheel('glow_hub', 'swordLaser', 'y', [0, side * 0.9, 5], 0.26, 0.2),
    ]),
    ...tube('cap_ring', 'swordGold', [0, 0, 5.9], 0.82, 0.5),
    ...tube('cap', 'swordCopper', [0, 0, 6.7], 0.74, 1.3),
    ...onBothSides((side, plate) =>
      [6.35, 6.65, 6.95].map((z) => plate('cap_slot', 'darkIron', [-0.3, z - 0.06], [0.3, z + 0.06], 0.6, 0.78)),
    ),

    // Guard: a housing with a dome on the left, cogs on both sides, and feathers.
    box('housing', 'swordCopper', [-1.5, -0.8, -5.5], [2.1, 0.8, -3.5]),
    box('housing_end', 'swordCopper', [-0.9, -0.7, -3.6], [1.4, 0.7, -3.1]),
    box('housing_band', 'swordGold', [-1.58, -0.88, -3.75], [2.18, 0.88, -3.5]),
    ...wheel('dome', 'swordCopper', 'y', [-1.6, 0, -4.7], 1.5, 1.3),
    ...wheel('dome_fan', 'swordGold', 'y', [-1.6, 0, -4.7], 0.95, 1.56),
    ...wheel('dome_bolt', 'gunmetal', 'y', [-1.6, 0, -4.7], 0.35, 1.72),
    ...[-0.5, -0.17, 0.16, 0.49].map((y) =>
      box('dome_slot', 'darkIron', [-3.12, y - 0.07, -5.2], [-2.6, y + 0.07, -4.2]),
    ),
    ...onBothSides((side) => [
      ...gear('y', 'iron', 'swordGold', [0.25, side * 0.86, -4.5], 0.85, 0.2),
      ...wheel('glow_hub', 'swordLaser', 'y', [0.25, side * 1, -4.5], 0.24, 0.2),
      ...gear('y', 'iron', 'swordCopper', [1.75, side * 0.86, -4.4], 0.7, 0.2),
    ]),
    ...feather([-2.4, 0, -4.2], -52, 4),
    ...feather([1.7, 0.2, -3.8], 68, 3.7),
    ...feather([1.6, -0.1, -3.6], 45, 3.7),
    ...feather([1.4, 0.2, -3.5], 24, 3.5),

    // Collar where the blade begins, with three vials.
    box('collar', 'swordCopper', [-1.45, -0.72, -8], [1.35, 0.72, -5.4]),
    box('collar_band', 'swordGold', [-1.52, -0.78, -8.1], [1.42, 0.78, -7.85]),
    ...onBothSides((side, plate) => [
      ...[-5.95, -6.6, -7.25].flatMap((z) => vial(plate, 'gunmetal', -0.85, z, 0.7, 0.28, 0.72)),
      ...[-6, -6.35, -6.7].map((z) => plate('slot', 'darkIron', [0.55, z - 0.07], [1.05, z + 0.07], 0.6, 0.74)),
    ]),

    // The blade: a golden edge that gets wider towards the end, between two copper plates.
    box('works', 'darkIron', [-0.75, -0.28, -20.6], [0.4, 0.28, -8]),
    box('edge', 'swordEdge', [0.3, -0.34, -14.4], [1.2, 0.34, -8]),
    box('edge_sharp', 'swordEdge', [1.1, -0.15, -14.5], [1.5, 0.15, -8]),
    box('edge', 'swordEdge', [0.3, -0.33, -20.4], [2.05, 0.33, -14]),
    box('edge_sharp', 'swordEdge', [1.95, -0.14, -20.4], [2.4, 0.14, -14.6]),
    rod('edge_step', 'swordEdge', [1.25, 0, -13.4], [2.2, 0, -14.8], 0.34, 0.26),
    ...onBothSides((side, plate) => [
      plate('belly', 'swordEdge', [-0.5, -20.5], [1.85, -14.1], 0.3, 0.5),
      plate('belly_end', 'swordEdge', [-0.2, -21.3], [1.55, -20.4], 0.12, 0.48),
      plate('belly_tip', 'swordEdge', [0.1, -21.9], [1, -21.2], 0.12, 0.46),
      ...[0.3, 0.65, 1].map((x) => plate('tip_slot', 'darkIron', [x - 0.06, -21.6], [x + 0.06, -20.8], 0.3, 0.5)),

      plate('plate', 'swordCopper', [-0.95, -15.6], [0.85, -8], 0.3, 0.6),
      plate('plate_end', 'swordCopper', [-0.95, -16.1], [0.5, -15.5], 0.3, 0.585),
      plate('plate_low', 'swordCopper', [0.7, -10.4], [1.2, -8], 0.3, 0.57),
      plate('trim', 'swordGold', [-0.72, -15.9], [-0.6, -8], 0.5, 0.66),
      plate('glow_line', 'swordLaser', [-1.01, -15.9], [-0.88, -8], 0.5, 0.67),
      plate('glow_thread', 'swordLaser', [-0.42, -15.4], [-0.36, -10], 0.5, 0.63),
      ...[-14.9, -14.65, -14.4, -14.15].map((z) => plate('slot', 'darkIron', [0.05, z - 0.06], [0.5, z + 0.06], 0.5, 0.62)),
      ...[-9.4, -9.15, -8.9, -8.65].map((z) => plate('slot', 'darkIron', [0.2, z - 0.06], [0.65, z + 0.06], 0.5, 0.62)),
      ...[-13.2, -12.2, -11.2].map((z) => plate('rivet', 'swordGold', [0.45, z - 0.08], [0.61, z + 0.08], 0.5, 0.66)),

      // Near the tip: copper with a row of small vials and a cog.
      plate('front', 'swordCopper', [-1, -20], [-0.1, -16.6], 0.3, 0.6),
      rod('front_end', 'swordCopper', [-0.75, side * 0.44, -19.8], [-0.35, side * 0.44, -20.9], 0.5, 0.28),
      plate('glow_line', 'swordLaser', [-1.04, -19.8], [-0.92, -16.3], 0.5, 0.66),
      ...[0, 1, 2, 3, 4].flatMap((i) => vial(plate, 'swordCopper', -0.15, -18.3 - i * 0.42, 0.7, 0.18, 0.56)),
      ...gear('y', 'iron', 'swordCopper', [-0.55, side * 0.7, -17.1], 0.8, 0.18),
      ...[-16.4, -16.1, -15.8].map((z) => plate('rivet', 'swordCopper', [1.2, z - 0.08], [1.5, z + 0.08], 0.4, 0.58)),
    ]),

    // Cogs in the open back, at the tip, and along the edge.
    ...gear('y', 'swordCopper', 'swordGold', [-0.35, 0, -20.7], 1.2, 0.34),
    ...gear('y', 'iron', 'swordCopper', [-0.95, 0, -9.3], 0.85, 0.3),
    ...gear('y', 'iron', 'swordGold', [-0.95, 0, -11.6], 0.8, 0.3),
    ...[-14, -14.8, -15.6].flatMap((z) => gear('y', 'swordCopper', 'swordGold', [-0.85, 0, z], 0.5, 0.3)),
    ...gear('y', 'swordCopper', 'swordCopper', [1.15, 0, -10.9], 0.62, 0.2),
    ...gear('y', 'swordCopper', 'swordCopper', [1.15, 0, -12.6], 0.62, 0.2),
    ...gear('y', 'swordCopper', 'swordCopper', [1.95, 0, -15.4], 0.75, 0.2),
    ...gear('x', 'iron', 'swordCopper', [-1.1, 0, -19], 0.66, 0.2),
    ...wheel('glow_hub', 'swordLaser', 'x', [-1.24, 0, -19], 0.22, 0.2),
    ...tube('piston', 'steel', [-0.75, 0, -13], 0.32, 1.2),

    // Glowing cables that arch out of the back.
    ...pipe('glow_cable', 'swordLaser', [[-0.7, 0.2, -13.6], [-1.5, 0.22, -12.6], [-2.2, 0.24, -11.2], [-2.3, 0.22, -10], [-1.9, 0.2, -8.8], [-1.3, 0.2, -7.8]], 0.13),
    ...pipe('glow_cable', 'swordLaser', [[-0.7, -0.2, -14.4], [-1.4, -0.22, -13.2], [-1.9, -0.24, -11.8], [-1.95, -0.22, -10.4], [-1.65, -0.2, -9], [-1.3, -0.2, -7.8]], 0.13),
    ...pipe('glow_cable', 'swordLaser', [[-0.7, 0, -10.5], [-1.6, 0, -10.7], [-2.05, 0.02, -11.6], [-1.7, 0, -12.9], [-0.7, 0, -13.3]], 0.13),
  ],
  'steam-rifle': [
    // The stock is an open wooden frame.
    rod('matte_wrist', 'walnut', [0, 0.9, 0.4], [0, -0.7, 3.2], 1.2, 2.2),
    rod('matte_top_rail', 'walnut', [0, 0.8, 1.8], [0, 0.8, 9.2], 1.2, 1),
    rod('matte_low_rail', 'walnut', [0, -1.1, 2.4], [0, -4.4, 9.2], 1.2, 1),
    box('matte_butt', 'walnut', [-0.6, -5, 8.6], [0.6, 1.3, 9.8]),
    box('butt_plate', 'agedBrass', [-0.7, -5.2, 9.8], [0.7, 1.5, 10.3]),
    box('butt_corner', 'gold', [-0.68, 0.1, 8.3], [0.68, 1.4, 9.9]),
    box('butt_corner', 'gold', [-0.68, -5.1, 8.7], [0.68, -3.7, 9.9]),

    // The steam bottle in the stock, and its valve.
    ...ball('bottle', 'gunmetal', [0, -1.2, 6.6], 1.5),
    rod('bottle_neck', 'agedBrass', [0, -1.1, 5.4], [0, -0.5, 4], 0.7),
    ...wheel('valve', 'agedBrass', 'y', [0, -0.5, 4.2], 0.45, 1.7),
    ...wheel('valve', 'copper', 'x', [0, -0.5, 4.2], 0.38, 2),
    ...[-0.85, 0.85].flatMap((x) =>
      pipe('valve_pipe', 'agedCopper', [[x, -0.5, 4.2], [x, 0.4, 2.6], [x, 1, 0.8]], 0.3),
    ),

    // The lever and the trigger.
    ...pipe('lever', 'agedBrass', [[0, -0.6, -2.2], [0, -1.6, -2.3], [0, -2, -1.5], [0, -2, -0.4], [0, -1.6, 0.5]], 0.4),
    ...pipe('lever', 'agedBrass', [[0, -1.6, 0.5], [0, -2.4, 1.1], [0, -3, 2.1], [0, -3, 3.1], [0, -2.4, 3.8], [0, -1.8, 3.3]], 0.4),
    box('trigger', 'darkIron', [-0.15, -1.5, -1], [0.15, -0.4, -0.6]),

    // The boiler drum in the middle.
    box('frame', 'agedBrass', [-0.8, -0.7, -4.8], [0.8, 0.8, 1]),
    ...tube('drum', 'agedCopper', [0, 1.2, -2.45], 1.6, 3.9),
    ...tube('drum_ring', 'gold', [0, 1.2, -4.4], 1.75, 0.4),
    ...tube('drum_ring', 'gold', [0, 1.2, -0.5], 1.75, 0.4),
    ...tube('drum_cap', 'agedBrass', [0, 1.2, -0.2], 1.25, 1.6),
    group('bolt', [0, 1.7, 2.4], [
      ...tube('bolt', 'steel', [0, 1.7, 1.6], 0.3, 3.2),
      rod('bolt_handle', 'steel', [0, 1.7, 2.4], [-1.3, 1.15, 2.6], 0.3),
      ...ball('bolt_knob', 'gunmetal', [-1.5, 1.05, 2.62], 0.42),
    ]),

    // Left side: a rack with four batteries of glowing liquid, which show the charge.
    onRack('rack', 'gunmetal', [-2.1, 1.65, -4.3], [-0.7, 2.1, -0.6]),
    ...[-0.7, -1.6, -2.5, -3.4, -4.3].map((z) =>
      onRack('rack_divider', 'gunmetal', [-2.05, 1.8, z - 0.09], [-0.75, 2.8, z + 0.09]),
    ),
    ...[-1.15, -2.05, -2.95, -3.85].map((z, i) => battery(`battery_${i + 1}`, z)),
    box('name_plate', 'gold', [-1.7, 0.6, -3.6], [-1.5, 1.3, -1.8]),

    // Right side: a pressure gauge.
    ...wheel('gauge', 'agedBrass', 'x', [1.6, 1.2, -2.7], 1.45, 0.9),
    ...wheel('gauge_ring', 'gold', 'x', [2.05, 1.2, -2.7], 1.25, 0.3),
    ...wheel('matte_dial', 'white', 'x', [2.12, 1.2, -2.7], 0.95, 0.3),
    group('needle', [2.3, 1.2, -2.7], [box('matte_needle', 'darkIron', [2.23, 1.1, -2.77], [2.37, 2, -2.63])]),
    rod('crank', 'gunmetal', [1.7, 0.1, -1.6], [2.1, -1.5, -0.8], 0.4),

    // The barrel, from back to front.
    ...tube('barrel_drum', 'agedBrass', [0, 1.2, -5.4], 1.3, 1.6),
    ...tube('barrel_core', 'darkIron', [0, 1.2, -8], 0.6, 4),
    ...around(6, 1).map(([x, y]) => rod('cage', 'agedBrass', [x, 1.2 + y, -6], [x, 1.2 + y, -9.8], 0.26)),
    ...tube('barrel_ring', 'gold', [0, 1.2, -9.9], 1.3, 0.5),
    ...tube('barrel_jacket', 'agedCopper', [0, 1.2, -11.5], 1.15, 2.8),
    ...tube('barrel_ring', 'gold', [0, 1.2, -13], 1.3, 0.5),
    ...tube('barrel_neck', 'agedBrass', [0, 1.2, -13.9], 0.9, 1.4),
    ...tube('barrel', 'agedBrass', [0, 1.2, -16.9], 0.58, 4.8),
    ...tube('barrel_ring', 'agedCopper', [0, 1.2, -16.4], 0.74, 0.5),
    ...tube('muzzle_ring', 'gold', [0, 1.2, -19.3], 0.82, 0.5),
    ...around(6, 0.62).map(([x, y]) =>
      rod('muzzle_bar', 'agedBrass', [x, 1.2 + y, -19.3], [x, 1.2 + y, -21.2], 0.36),
    ),
    ...tube('glow_muzzle', 'rifleLaser', [0, 1.2, -20.2], 0.4, 1.9),
    ...tube('muzzle_ring', 'agedBrass', [0, 1.2, -21.3], 0.8, 0.3),

    // Pipes and a pressure tube along the barrel.
    ...pipe('matte_hose', 'hose', [[-0.5, 2.5, -4.2], [-0.5, 2.75, -5.6], [-0.5, 2.6, -8.4]], 0.5),
    ...[-5, -5.8, -6.6, -7.4, -8.2].map((z) =>
      box('hose_rib', 'gunmetal', [-0.82, 2.34, z - 0.14], [-0.18, 2.98, z + 0.14]),
    ),
    ...pipe('steam_pipe', 'agedCopper', [[-0.5, 2.6, -8.4], [-0.5, 2.6, -13.2], [-0.3, 1.9, -14.4]], 0.32),
    ...tube('tube', 'steel', [0, -0.75, -7.6], 0.6, 4.6),
    ...[-5.6, -6.4, -7.2].flatMap((z) => tube('tube_rib', 'gunmetal', [0, -0.75, z], 0.72, 0.35)),
    ...pipe('tube_elbow', 'steel', [[0, -0.75, -9.8], [0, -0.75, -10.8], [0, 0.4, -11.6]], 0.7),

    // The scope, carried by golden scrolls.
    ...tube('scope', 'agedCopper', [0, 4.1, -2.6], 0.58, 6.8),
    ...tube('scope_end', 'agedBrass', [0, 4.1, -6.1], 0.78, 1.2),
    ...tube('scope_end', 'agedBrass', [0, 4.1, 0.9], 0.74, 1),
    ...tube('scope_ring', 'gold', [0, 4.1, -4.2], 0.7, 0.4),
    ...tube('scope_ring', 'gold', [0, 4.1, -1], 0.7, 0.4),
    ...tube('matte_lens', 'glass', [0, 4.1, -6.6], 0.6, 0.5),
    ...tube('matte_lens', 'glass', [0, 4.1, 1.3], 0.55, 0.5),
    ...wheel('scope_knob', 'gold', 'y', [0, 4.9, -2.6], 0.4, 0.6),
    ...[-0.72, 0.72].flatMap((x) => [
      ...scroll('scroll', 'gold', [x, 3.6, -4.1], 1.15, -90, 1),
      ...scroll('scroll', 'gold', [x, 3.6, -1.1], 1.15, -90, -1),
      ...pipe('scroll_stem', 'gold', [[x, 2.4, -2.6], [x, 4.9, -2.6]], 0.26),
      ...pipe('scroll_leaf', 'gold', [[x, 4.4, -3.3], [x, 5.3, -2.6], [x, 4.4, -1.9]], 0.22),
      ...pipe('scroll_foot', 'gold', [[x, 3.1, -5.6], [x, 2.5, -4.1], [x, 2.6, -2.6], [x, 2.5, -1.1], [x, 3.1, 0.4]], 0.24),
    ]),
  ],

  player: [
    group('body', [0, 13, 0], [
      box('coat', 'coat', [-4, 12.4, -2.2], [4, 22.8, 2.2]),
      box('belt', 'brass', [-4.2, 12.8, -2.4], [4.2, 14, 2.4]),
      box('backpack', 'brass', [-2.2, 15, 2.2], [2.2, 21.8, 4.6]),
      box('chimney', 'copper', [1, 21.8, 2.8], [2, 25, 3.8]),
    ]),
    group('head', [0, 22.8, 0], [
      box('face', 'skin', [-2.2, 23, -2.2], [2.2, 27.4, 2.2]),
      box('goggles', 'brass', [-2.4, 25.2, -2.6], [2.4, 26.4, -1.8]),
      box('hat_brim', 'hat', [-3.2, 27.4, -3.2], [3.2, 28, 3.2]),
      box('hat', 'hat', [-2.2, 28, -2.2], [2.2, 31.2, 2.2]),
      box('hat_band', 'copper', [-2.3, 28, -2.3], [2.3, 28.7, 2.3]),
    ]),
    group('left_leg', [-2.1, 12.8, 0], [
      box('left_trouser', 'trousers', [-3.7, 2.4, -1.8], [-0.5, 12.8, 1.8]),
      box('left_boot', 'leather', [-3.8, 0, -2.6], [-0.4, 3, 1.9]),
    ]),
    group('right_leg', [2.1, 12.8, 0], [
      box('right_trouser', 'trousers', [0.5, 2.4, -1.8], [3.7, 12.8, 1.8]),
      box('right_boot', 'leather', [0.4, 0, -2.6], [3.8, 3, 1.9]),
    ]),
    group('left_arm', [-5.4, 22, 0], [
      box('left_sleeve', 'coat', [-6.6, 14, -1.4], [-4.2, 22.4, 1.4]),
      box('left_hand', 'skin', [-6.4, 12.1, -1.2], [-4.4, 14, 1.2]),
    ]),
    group('right_arm', [5.4, 22, 0], [
      box('right_sleeve', 'coat', [4.2, 14, -1.4], [6.6, 22.4, 1.4]),
      box('right_hand', 'skin', [4.4, 12.1, -1.2], [6.4, 14, 1.2]),
    ]),
  ],

  'steam-spider': [
    box('rail', 'steel', [-2.2, 6.2, -8.6], [2.2, 8.4, 4.6]),
    box('rail_bottom', 'iron', [-2.6, 5.4, -7.6], [2.6, 6.3, 3.8]),
    ...round('engine', 'steel', [0, 9.6, -5.4], 1.7, 5.4),
    ...round('engine_nut', 'iron', [0, 9.6, -5.6], 2, 1.2),
    ...round('engine_nut', 'steel', [0, 9.8, -1.4], 2.4, 2.8),
    ...[-1.7, 0, 1.7].flatMap((x) => [
      box('valve', 'brass', [x - 0.5, 11.4, -1.9], [x + 0.5, 13, -0.9]),
      box('valve_cap', 'copper', [x - 0.7, 13, -2.1], [x + 0.7, 14, -0.7]),
    ]),
    group('nose_cog', [0, 8.6, -9.4], [
      ...round('nose_cog_teeth', 'brass', [0, 8.6, -9.4], 3.8, 0.7, TEETH),
      ...round('nose_cog_disc', 'brass', [0, 8.6, -9.4], 2.8, 0.6),
      ...round('nose_cog_hub', 'steel', [0, 8.6, -10], 1.6, 1.2),
      ...round('nose_cog_shaft', 'copper', [0, 8.6, -11.3], 0.7, 1.8),
    ]),
    box('glow_eye_left', 'tankGreen', [-2.1, 10.8, -8.6], [-0.9, 12, -8]),
    box('glow_eye_right', 'tankGreen', [0.9, 10.8, -8.6], [2.1, 12, -8]),
    box('eye_holder', 'iron', [-2.4, 10.5, -8.2], [2.4, 12.3, -7.2]),
    group('left_jaw', [-1.8, 6, -8.4], [
      rod('left_jaw_arm', 'steel', [-1.8, 6, -8.2], [-2.6, 5.2, -12.4], 0.9),
      rod('left_fang', 'copper', [-2.6, 5.4, -12.2], [-1.5, 3, -13.6], 0.7),
    ]),
    group('right_jaw', [1.8, 6, -8.4], [
      rod('right_jaw_arm', 'steel', [1.8, 6, -8.2], [2.6, 5.2, -12.4], 0.9),
      rod('right_fang', 'copper', [2.6, 5.4, -12.2], [1.5, 3, -13.6], 0.7),
    ]),
    ...tankPart('tank_neck', 'iron', -1, 2, 1.8),
    ...tankPart('tank_cog', 'brass', 0.6, 1.2, 3.4, TEETH),
    ...tankPart('tank_front', 'steel', 1.8, 5, 3.7),
    ...tankPart('glow_tank', 'tankGreen', 5, 10.4, 2.7),
    ...tankPart('tank_band', 'steel', 7.5, 7.9, 2.9),
    ...[[3, 0], [-3, 0], [0, 3], [0, -3]].map(([right, above]) =>
      rod('tank_rod', 'brass', onTank(4.8, right, above), onTank(10.6, right, above), 0.6),
    ),
    ...tankPart('tank_back', 'steel', 10.4, 12, 3.8),
    ...tankPart('tank_end', 'iron', 12, 13.6, 2.6),
    spiderLeg(1, 1, -6.4, 48),
    spiderLeg(2, -1, -6.4, 48),
    spiderLeg(3, 1, -3.4, 17),
    spiderLeg(4, -1, -3.4, 17),
    spiderLeg(5, 1, -0.4, -13),
    spiderLeg(6, -1, -0.4, -13),
    spiderLeg(7, 1, 2.6, -42),
    spiderLeg(8, -1, 2.6, -42),
  ],

  // Its centre is the middle of the body, because it flies.
  'laser-drone': [
    box('body', 'brass', [-4, -3.4, -4], [4, 3.4, 4]),
    box('body_side', 'copper', [-5, -2.2, -2.4], [5, 2.2, 2.4]),
    box('cap', 'copper', [-2.8, 3.4, -2.8], [2.8, 4.6, 2.8]),
    box('tank', 'iron', [-2, -2, 4], [2, 2, 7]),
    box('mast', 'darkIron', [-0.6, 4.6, -0.6], [0.6, 7.6, 0.6]),
    box('gun', 'darkIron', [-0.9, -5.2, -6.4], [0.9, -3.4, 1]),
    box('gun_ring', 'brass', [-1.3, -5.6, -7], [1.3, -3, -6]),
    box('glow_muzzle', 'enemyLaser', [-0.6, -4.9, -7.2], [0.6, -3.7, -7]),
    box('fin_left', 'copper', [-8, -0.4, 1], [-5, 0.4, 5]),
    box('fin_right', 'copper', [5, -0.4, 1], [8, 0.4, 5]),
    group('eye', [0, 0.4, -4], [
      box('eye_ring', 'darkIron', [-2.4, -2, -4.8], [2.4, 2.8, -4]),
      box('glow_eye', 'enemyLaser', [-1.5, -1.1, -5.2], [1.5, 1.9, -4.8]),
    ]),
    group('rotor', [0, 7.6, 0], [
      box('rotor_blade', 'iron', [-10, 7.4, -0.9], [10, 7.9, 0.9]),
      box('rotor_blade', 'iron', [-0.9, 7.4, -10], [0.9, 7.9, 10]),
      box('rotor_hub', 'brass', [-1.2, 7, -1.2], [1.2, 8.6, 1.2]),
    ]),
  ],

  'target-dummy': [
    box('foot', 'iron', [-5, 0, -5], [5, 1.2, 5]),
    box('post', 'darkIron', [-0.9, 1.2, -0.9], [0.9, 12, 0.9]),
    box('body', 'canvas', [-4.5, 11, -2.4], [4.5, 22, 2.4]),
    box('strap', 'leather', [-4.7, 15.4, -2.6], [4.7, 16.8, 2.6]),
    box('arms', 'wood', [-8.5, 19, -0.8], [8.5, 20.6, 0.8]),
    box('neck', 'darkIron', [-0.8, 22, -0.8], [0.8, 23.4, 0.8]),
    box('head', 'copper', [-2.5, 23.4, -2.5], [2.5, 28.4, 2.5]),
    box('eye_left', 'darkIron', [-1.7, 25.6, -2.7], [-0.6, 26.8, -2.5]),
    box('eye_right', 'darkIron', [0.6, 25.6, -2.7], [1.7, 26.8, -2.5]),
    box('ring_red', 'red', [-3, 13.4, -2.8], [3, 19.4, -2.4]),
    box('ring_white', 'white', [-2, 14.4, -2.9], [2, 18.4, -2.8]),
    box('bullseye', 'red', [-1, 15.4, -3], [1, 17.4, -2.9]),
  ],

  'target-disc': [
    box('frame', 'brass', [-9, -9, -1], [9, 9, 1]),
    box('ring_red', 'red', [-8, -8, -1.3], [8, 8, 1.3]),
    box('ring_white', 'white', [-5.4, -5.4, -1.5], [5.4, 5.4, 1.5]),
    box('bullseye', 'red', [-2.8, -2.8, -1.7], [2.8, 2.8, 1.7]),
    box('mast', 'darkIron', [-0.6, 9, -0.6], [0.6, 12.4, 0.6]),
    group('rotor', [0, 12.4, 0], [
      box('rotor_blade', 'copper', [-9, 12, -0.9], [9, 12.5, 0.9]),
      box('rotor_blade', 'copper', [-0.9, 12, -9], [0.9, 12.5, 9]),
    ]),
  ],
  // Puzzles. The game presses the `top` and the `knob` in, and colours the lamps.

  // Lies on the floor and is walked over, so it has to stay flat.
  'floor-plate': [
    box('base', 'darkIron', [-14, 0, -14], [14, 0.4, 14]),
    ...square('rim', 'brass', 12.9, 15, 0, 0.9),
    ...[[-14, -14], [14, -14], [-14, 14], [14, 14]].map(([x, z]) =>
      box('bolt', 'copper', [x - 0.7, 0.9, z - 0.7], [x + 0.7, 1.3, z + 0.7]),
    ),
    group('lamp', [0, 0, 0], square('glow_lamp', 'plain', 13.5, 14.5, 0.9, 1.2, 12.6)),
    group('top', [0, 0, 0], [
      box('plate', 'copper', [-12.6, 0.4, -12.6], [12.6, 1.4, 12.6]),
      ...square('inlay', 'brass', 9.4, 10.6, 1.4, 1.6),
      ...[0, 45].map((angle) =>
        box('inlay', 'brass', [-4, 1.4, -4], [4, angle ? 1.6 : 1.65, 4], { origin: [0, 0, 0], rotation: [0, angle, 0] }),
      ),
    ]),
  ],

  // Its back is at z = 0, on the wall.
  'wall-button': [
    ...round('back', 'brass', [0, 0, -0.6], 6.4, 1.2),
    ...[[-4.4, -4.4], [4.4, -4.4], [-4.4, 4.4], [4.4, 4.4]].map(([x, y]) =>
      box('bolt', 'iron', [x - 0.6, y - 0.6, -1.7], [x + 0.6, y + 0.6, -1.2]),
    ),
    group('lamp', [0, 0, 0], round('glow_lamp', 'plain', [0, 0, -1.3], 5.4, 1)),
    ...round('ring', 'copper', [0, 0, -1.5], 4.4, 2),
    group('knob', [0, 0, -2], [
      ...round('knob', 'brass', [0, 0, -3], 3.6, 3),
      ...round('knob_cap', 'red', [0, 0, -4.7], 2.6, 0.6),
    ]),
  ],

  // Its centre is the middle of the key, because it floats.
  'door-key': [
    group('colored', [0, 0, 0], [
      ...Array.from({ length: 8 }, (_, i) =>
        box('bow', 'plain', [-1.35, 6, -0.5], [1.35, 7, 0.5], { origin: [0, 3.8, 0], rotation: [0, 0, i * 45] }),
      ),
      box('glow_gem', 'plain', [-0.9, 2.9, -0.7], [0.9, 4.7, 0.7], { origin: [0, 3.8, 0], rotation: [0, 0, 45] }),
    ]),
    box('collar', 'copper', [-1.1, -0.2, -0.8], [1.1, 0.8, 0.8]),
    box('shaft', 'brass', [-0.55, -7, -0.55], [0.55, 0, 0.55]),
    box('collar', 'copper', [-0.85, -2, -0.7], [0.85, -1.4, 0.7]),
    box('tooth', 'brass', [0.5, -6.8, -0.4], [3, -5.6, 0.4]),
    box('tooth', 'brass', [0.5, -4.8, -0.4], [2.2, -3.8, 0.4]),
  ],
};
