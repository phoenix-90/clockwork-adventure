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
  leather: [96, 58, 36],
  wood: [122, 76, 44],
  coat: [104, 64, 42],
  trousers: [62, 58, 72],
  skin: [222, 170, 130],
  hat: [50, 40, 46],
  white: [226, 214, 190],
  red: [190, 52, 40],
  canvas: [176, 146, 100],
  swordLaser: [150, 255, 200],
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
function round(name, color, centre, radius, length, { tilt = 0, bars = 4, barWidth = 0.414 } = {}) {
  const half = [radius * barWidth, radius, length / 2];
  const lift = (-tilt * Math.PI) / 180;
  return Array.from({ length: bars }, (_, i) => {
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

export const models = {
  'laser-sword': [
    box('matte_grip', 'leather', [-0.6, -0.6, -2.2], [0.6, 0.6, 3]),
    box('grip_ring', 'brass', [-0.75, -0.75, 0], [0.75, 0.75, 0.6]),
    box('pommel', 'brass', [-0.9, -0.9, 3], [0.9, 0.9, 4]),
    box('guard', 'brass', [-2.4, -0.7, -3], [2.4, 0.7, -2.2]),
    box('emitter', 'copper', [-1.1, -1, -4.4], [1.1, 1, -3]),
    box('prong_left', 'brass', [-1.6, -0.4, -6.2], [-1, 0.4, -3]),
    box('prong_right', 'brass', [1, -0.4, -6.2], [1.6, 0.4, -3]),
    ...cog('iron', [0, 1.1, -3.7], 0.9, 0.3, 'z'),
    box('glow_blade', 'swordLaser', [-0.65, -0.22, -20], [0.65, 0.22, -4.4]),
    box('glow_tip', 'swordLaser', [-0.35, -0.2, -21], [0.35, 0.2, -20]),
  ],

  'steam-rifle': [
    box('matte_grip', 'wood', [-0.6, -2.8, 0], [0.6, 0.4, 1.6], { origin: [0, 0, 0.8], rotation: [-15, 0, 0] }),
    box('matte_stock', 'wood', [-0.7, -1.4, 1.6], [0.7, 1.2, 8.6]),
    box('butt', 'brass', [-0.8, -2, 8.6], [0.8, 1.4, 9.4]),
    box('body', 'brass', [-1, -0.4, -6], [1, 1.8, 1.6]),
    box('trigger', 'darkIron', [-0.2, -1.3, -1.2], [0.2, -0.4, -0.8]),
    box('matte_foregrip', 'wood', [-0.8, -0.7, -12], [0.8, 0.4, -6]),
    box('barrel', 'darkIron', [-0.6, 0.4, -20], [0.6, 1.6, -6]),
    box('coil', 'copper', [-0.95, 0.05, -9.6], [0.95, 1.95, -8.8]),
    box('coil', 'copper', [-0.95, 0.05, -12.8], [0.95, 1.95, -12]),
    box('coil', 'copper', [-0.95, 0.05, -16], [0.95, 1.95, -15.2]),
    box('muzzle', 'brass', [-1, 0, -21.4], [1, 2, -20]),
    box('glow_muzzle', 'rifleLaser', [-0.5, 0.5, -21.5], [0.5, 1.5, -21.4]),
    box('boiler', 'copper', [1, -0.1, -5.4], [2.4, 1.3, 0.4]),
    box('boiler_band', 'brass', [0.9, -0.2, -3], [2.5, 1.4, -2.4]),
    box('glow_gauge', 'rifleLaser', [-1.15, 0.3, -4.8], [-1, 1.2, -1.4]),
    ...cog('iron', [-1.2, 0.7, 0.3], 0.9, 0.3, 'x'),
    box('scope_foot', 'darkIron', [-0.2, 1.8, -3], [0.2, 2.4, -2]),
    box('scope', 'iron', [-0.5, 2.3, -5], [0.5, 3.3, 0]),
    box('glow_lens', 'rifleLaser', [-0.35, 2.45, -5.1], [0.35, 3.15, -5]),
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
