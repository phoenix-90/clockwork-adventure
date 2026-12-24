// The first version of every model, as a list of boxes.
// Measurements are in Blockbench units: 16 units are 1 metre.
// Models look towards -Z. x is right, y is up.

const colors = {
  brass: [206, 156, 70],
  copper: [184, 102, 66],
  iron: [104, 106, 116],
  darkIron: [58, 58, 68],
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
  fire: [255, 150, 50],
};

/** A box from corner to corner. Names starting with "glow" are fully lit in the game. */
function box(name, color, from, to, turn) {
  return { name, color: colors[color], from, to, ...turn };
}

/** Boxes that move together around `pivot`. */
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

/**
 * One spider leg: up from the hip, out over a knee, and down to a pointed foot.
 * `side` is 1 for right and -1 for left. `fan` spreads the legs, in degrees.
 */
function spiderLeg(number, side, z, fan) {
  const hip = [side * 6, 9, z];
  const turned = { origin: hip, rotation: [0, side * fan, 0] };
  const part = (name, color, near, far, low, high, half) => {
    const xs = [side * near, side * far].sort((a, b) => a - b);
    return box(name, color, [xs[0], low, z - half], [xs[1], high, z + half], turned);
  };
  return group(`leg_${number}`, hip, [
    part('thigh', 'copper', 5, 14, 10, 11.8, 0.9),
    part('knee', 'brass', 13, 16.4, 9.2, 12.6, 1.5),
    part('shin', 'darkIron', 14, 15.6, 1.6, 9.4, 0.8),
    part('foot', 'brass', 14.3, 15.3, 0, 1.8, 0.5),
  ]);
}

export const models = {
  'laser-sword': [
    box('grip', 'leather', [-0.6, -0.6, -2.2], [0.6, 0.6, 3]),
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
    box('grip', 'wood', [-0.6, -2.8, 0], [0.6, 0.4, 1.6], { origin: [0, 0, 0.8], rotation: [-15, 0, 0] }),
    box('stock', 'wood', [-0.7, -1.4, 1.6], [0.7, 1.2, 8.6]),
    box('butt', 'brass', [-0.8, -2, 8.6], [0.8, 1.4, 9.4]),
    box('body', 'brass', [-1, -0.4, -6], [1, 1.8, 1.6]),
    box('trigger', 'darkIron', [-0.2, -1.3, -1.2], [0.2, -0.4, -0.8]),
    box('foregrip', 'wood', [-0.8, -0.7, -12], [0.8, 0.4, -6]),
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
    box('belly', 'darkIron', [-5.5, 5, -8], [5.5, 7, 7]),
    box('body', 'brass', [-6.5, 7, -8], [6.5, 13, 5]),
    box('band', 'copper', [-6.8, 6.8, -2], [6.8, 13.3, 0]),
    box('boiler', 'copper', [-5.5, 8, 5], [5.5, 17, 15]),
    box('boiler_band', 'brass', [-5.8, 7.8, 9], [5.8, 17.3, 10.6]),
    box('glow_furnace', 'fire', [-3, 10, 15], [3, 14, 15.2]),
    box('chimney_left', 'darkIron', [-4, 17, 11], [-2, 22, 13]),
    box('chimney_right', 'darkIron', [2, 17, 11], [4, 22, 13]),
    ...cog('iron', [6.9, 10.4, -5], 2.8, 0.6, 'x'),
    ...cog('iron', [-6.9, 10.4, -5], 2.8, 0.6, 'x'),
    group('back_cog', [0, 13.8, -3.5], [
      box('back_cog_tooth', 'copper', [-4.4, 13.3, -4.7], [4.4, 14.3, -2.3]),
      box('back_cog_tooth', 'copper', [-1.2, 13.3, -7.9], [1.2, 14.3, 0.9]),
      box('back_cog_hub', 'iron', [-1.8, 13.2, -5.3], [1.8, 14.8, -1.7]),
    ]),
    box('head', 'copper', [-4.5, 6.5, -13], [4.5, 11.5, -8]),
    box('brow', 'brass', [-4.8, 11, -13.4], [4.8, 12.2, -8]),
    box('glow_eye_left', 'enemyLaser', [-3.6, 8.8, -13.3], [-1.4, 10.6, -13]),
    box('glow_eye_right', 'enemyLaser', [1.4, 8.8, -13.3], [3.6, 10.6, -13]),
    box('glow_eye_small', 'enemyLaser', [-0.6, 9.6, -13.2], [0.6, 10.6, -13]),
    group('left_jaw', [-3, 7, -12.5], [
      box('left_jaw_arm', 'iron', [-4.2, 6, -17], [-2.4, 7.8, -12.5]),
      box('left_fang', 'white', [-3.6, 4.4, -18], [-2.2, 7.4, -16.6]),
    ]),
    group('right_jaw', [3, 7, -12.5], [
      box('right_jaw_arm', 'iron', [2.4, 6, -17], [4.2, 7.8, -12.5]),
      box('right_fang', 'white', [2.2, 4.4, -18], [3.6, 7.4, -16.6]),
    ]),
    spiderLeg(1, 1, -6, 42),
    spiderLeg(2, -1, -6, 42),
    spiderLeg(3, 1, -2.5, 14),
    spiderLeg(4, -1, -2.5, 14),
    spiderLeg(5, 1, 1, -14),
    spiderLeg(6, -1, 1, -14),
    spiderLeg(7, 1, 4.5, -42),
    spiderLeg(8, -1, 4.5, -42),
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
};
