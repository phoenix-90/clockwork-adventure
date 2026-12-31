// The Crown Engine, the giant of Baron Ferrum and the last boss: a knight of old gold with huge round shoulders, silver
// curls, trumpets at its waist and cyan lights in its joints. Its armor flies off in the second stage, two arms with saws
// come out of its back, and in the third stage the hatch over its core is gone.
// Measurements are in Blockbench units: 16 units are 1 metre. It is about 32 metres high with its spire.
// Models look towards -Z. x is right, y is up. All limbs hang straight down.
import { hats } from './hat-shapes.mjs';
import { blob, drum, loft, loftSurface, panel, shell, slab, solid, strand, torus } from './round-shapes.mjs';
import { box, colors, group, rod } from './shapes.mjs';

const SIDES = [-1, 1];
const nameOf = (side) => (side === 1 ? 'right' : 'left');

/** The joints, for the right side. The game measures the limbs between them. */
const HIP = [44, 232, 0];
const KNEE = [48, 132, -4];
const ANKLE = [50, 36, 4];
const WAIST = [0, 256, 0];
const NECK = [0, 418, -10];
const SHOULDER = [98, 384, 4];
const ELBOW = [112, 288, 4];
const WRIST = [114, 196, -4];
/** The arms with the saws come out of its back. */
const SAW_SHOULDER = [40, 392, 48];
const SAW_ELBOW = [40, 300, 48];
const SAW_WRIST = [40, 190, 48];

const mirror = ([x, y, z], side) => [x * side, y, z];
const between = (a, b, share) => a.map((value, i) => value + (b[i] - value) * share);
const sided = (side, points) => points.map(([x, y, z]) => [x * side, y, z]);
const rivet = (at, size = 2, color = 'crownPale') => blob('rivet', color, at, size, {}, 6);

/** A round light in a silver ring. */
const lamp = (axis, at, size, out = 1) => {
  const move = { x: [out, 0, 0], y: [0, out, 0], z: [0, 0, out] }[axis];
  const lit = at.map((value, i) => value + move[i] * size * 0.24);
  return [drum('lamp_ring', 'crownSilver', axis, at, size * 1.42, size * 0.7), drum('lamp_hole', 'crownDark', axis, at, size * 1.16, size * 0.84), drum('glow_lamp', 'crownLight', axis, lit, size, size * 0.62)];
};

/** A curl of silver. `at` gives the point for two numbers on a surface, and the curl winds inwards there. */
function curl(at, [a, b], radius, start, turns, wide = 2.4) {
  const steps = Math.max(6, Math.round(Math.abs(turns) * 9));
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const share = i / steps;
    const angle = ((start + share * turns * 360) * Math.PI) / 180;
    const reach = radius * (1 - 0.82 * share);
    return at(a + Math.cos(angle) * reach, b + Math.sin(angle) * reach);
  });
  const sizes = points.map((_, i) => wide * (0.45 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.12 + i / steps))));
  return strand('curl', 'crownSilver', points, sizes, { sides: 6, steps: 1 });
}
/** Silver along a line on a surface. */
const vine = (at, points, sizes) => strand('vine', 'crownSilver', points.map(([a, b]) => at(a, b)), sizes, { sides: 6 });

/** Height, half width, half depth, forwards or back. */
const CHEST = [[258, 33, 30, 0], [282, 45, 39, -2], [316, 70, 53, -5], [352, 86, 60, -6], [382, 80, 54, -3], [404, 58, 42, 1], [416, 34, 28, 3]];
const CORE_BODY = [[250, 28, 25, 4], [280, 35, 30, 6], [316, 56, 37, 12], [352, 68, 40, 14], [386, 62, 38, 12], [410, 34, 26, 6]];
const onChest = (x, y) => [x, y, loftSurface(CHEST, 2.5, y, x, -1) - 1.6];
/** The niche behind the hatch, with the pilot above and the core below. */
const NICHE = { half: 30, bottom: 270, top: 394, back: -26, front: -42 };
/** The round window in the hatch, in front of the pilot. */
const WINDOW = [0, 368, -64];

function pelvis() {
  return [
    slab('pelvis', 'crownDark', [[196, 18, 18, 2], [214, 40, 28, 2], [238, 42, 30, 2], [256, 30, 26, 2]]),
    drum('waist', 'crownIron', 'y', [0, 252, 0], 34, 16),
    ...[246, 253, 260].map((y) => drum('waist_ring', 'crownSteel', 'y', [0, y, 0], 36, 2.4)),
    // Between its legs hangs a long plate with silver leaves.
    panel('loin_plate', 'crownBronze', [[-22, 244, -31], [22, 244, -31], [25, 220, -36], [14, 178, -36], [0, 160, -33], [-14, 178, -36], [-25, 220, -36]], { thick: 6, rise: 5, inset: 0.3 }),
    ...lamp('z', [0, 226, -43], 6.4, -1),
    ...SIDES.flatMap((side) => [
      strand('leaf', 'crownSilver', [[side * 3, 212, -43], [side * 11, 200, -42.4], [side * 12, 186, -41], [side * 4, 172, -39.6]], [1.2, 3.4, 2.6, 0.6], { sides: 6 }),
      strand('leaf', 'crownSilver', [[side * 3, 236, -41], [side * 13, 240, -39], [side * 19, 232, -38.4], [side * 13, 224, -40.6]], [1.2, 2.8, 2.2, 0.8], { sides: 6 }),
      drum('hip_joint', 'crownIron', 'x', [side * 36, 232, 0], 23, 20),
      strand('hip_pipe', 'crownPipe', [[side * 16, 258, 26], [side * 34, 246, 32], [side * 38, 222, 28], [side * 24, 204, 20]], 4),
    ]),
    panel('tail_plate', 'crownBronze', [[-26, 244, 32], [26, 244, 32], [24, 200, 37], [0, 178, 34], [-24, 200, 37]], { out: [0, 0, 1], thick: 6, rise: 4 }),
  ];
}

/** The round skirt over a hip, with a light and silver along its edge. */
function hipArmor(side) {
  const middle = [side * 62, 226, -2];
  const levels = [[192, 34, 46], [198, 39, 51], [214, 39, 50], [234, 31, 41], [248, 20, 28], [255, 8, 11]];
  const at = (angle, y) => {
    const [low, high] = [levels.findLast(([h]) => h <= y) ?? levels[0], levels.find(([h]) => h > y) ?? levels.at(-1)];
    const share = high === low ? 0 : (y - low[0]) / (high[0] - low[0]);
    const [rx, rz] = [1, 2].map((i) => low[i] + (high[i] - low[i]) * share + 1);
    const turn = (angle * Math.PI) / 180;
    return [middle[0] + side * Math.sin(turn) * rx, y, middle[2] - Math.cos(turn) * rz];
  };
  return group(`armor_hip_${nameOf(side)}`, middle, [
    loft('skirt', 'crownGold', levels, { x: middle[0], z: middle[2], sides: 24 }),
    torus('skirt_rim', 'crownSilver', 'y', [middle[0], 196, middle[2]], 37, 4, 5, { sides: 28 }),
    ...[52, 100].flatMap((angle) => {
      const [x, y, z] = at(angle, 211);
      return lamp(angle < 70 ? 'z' : 'x', [x, y, z], 6.6, angle < 70 ? -1 : side);
    }),
    vine(at, [[-20, 206], [0, 220], [24, 232], [48, 236]], [1, 3, 3, 1]),
    curl(at, [22, 215], 9, 60, 1.3),
    curl(at, [76, 224], 11, 200, -1.4),
    curl(at, [126, 214], 11, 100, 1.4),
    vine(at, [[60, 226], [84, 236], [112, 232], [140, 214]], [1, 2.8, 2.6, 0.8]),
  ]);
}

/** The gold around its body. It leaves the front open for the hatch. */
function chestArmor(side) {
  const name = nameOf(side);
  const [start, end] = side === 1 ? [25, 178] : [182, 335];
  const levels = CHEST.map(([y, w, d, z]) => [y, w, d, z, start, end]);
  return group(`armor_chest_${name}`, [side * 50, 340, 0], [
    shell('breast', 'crownGold', levels, { square: 2.5, sides: 18, thickness: 5 }),
    // Silver leaves, up from the waist and over the breast.
    vine(onChest, sided(side, [[42, 290], [52, 312], [56, 338], [44, 362]].map(([x, y]) => [x, y, 0])).map(([x, y]) => [x, y]), [1, 3.6, 3.6, 1.4]),
    curl(onChest, [side * 58, 346], 14, side === 1 ? 180 : 0, side * -1.5, 3),
    curl(onChest, [side * 48, 306], 9, side === 1 ? 150 : 30, side * 1.3, 2.4),
    curl(onChest, [side * 50, 380], 9, side === 1 ? 230 : -50, side * -1.2, 2.4),
    ...[300, 330, 360].map((y) => rivet([side * (34 + (y - 300) * 0.02), y, onChest(side * 34, y)[2]], 2)),
  ]);
}

/** The breastplate in front of the pilot, with a round window. */
function hatch() {
  const plate = (y0, y1, start, end) => {
    const inner = CHEST.filter(([y]) => y > y0 && y < y1);
    const edge = (y) => {
      const i = CHEST.findIndex(([h]) => h >= y);
      const [a, b] = [CHEST[Math.max(0, i - 1)], CHEST[Math.max(1, i)]];
      const share = (y - a[0]) / (b[0] - a[0]);
      return a.map((value, axis) => value + (b[axis] - value) * share);
    };
    const rows = [edge(y0), ...inner, edge(y1)].map(([y, w, d, z]) => [y, w + 1.4, d + 1.4, z, start, end]);
    return shell('hatch_plate', 'crownGold', rows, { square: 2.5, sides: 12, thickness: 5 });
  };
  const [, wy] = WINDOW;
  return group('hatch', [0, 340, -56], [
    plate(262, wy - 22, -26, 26),
    plate(wy + 22, 410, -26, 26),
    plate(wy - 22, wy + 22, -26, -13.5),
    plate(wy - 22, wy + 22, 13.5, 26),
    torus('window_frame', 'crownBronze', 'z', [0, wy, -62], 27, 7.4, 6, { sides: 32 }),
    torus('window_rim', 'crownSilver', 'z', [0, wy, -66], 21.6, 2.6, 3.4, { sides: 32 }),
    ...Array.from({ length: 10 }, (_, i) => {
      const angle = ((i + 0.5) / 10) * Math.PI * 2;
      return rivet([Math.cos(angle) * 28, wy + Math.sin(angle) * 28, -67.4], 2, 'crownSilver');
    }),
    // A crest of silver below the window, with the small gauge.
    drum('gauge_ring', 'crownSilver', 'z', [0, 326, -67], 12.6, 7),
    drum('gauge', 'crownDial', 'z', [0, 326, -69], 10, 5),
    ...Array.from({ length: 8 }, (_, i) => {
      const angle = (i / 8) * Math.PI * 2;
      const point = (out) => [Math.cos(angle) * out, 326 + Math.sin(angle) * out, -71.8];
      return rod('gauge_mark', 'crownDark', point(6.8), point(8.8), 1, 0.8);
    }),
    group('gauge_hand', [0, 326, -72.4], [rod('hand', 'crownRed', [0, 325, -72.4], [0, 334, -72.4], 1.6, 0.8), drum('hand_hub', 'crownDark', 'z', [0, 326, -72.6], 1.8, 1.6)]),
    ...SIDES.flatMap((side) => [
      vine(onChest, [[side * 14, 326], [side * 24, 338], [side * 31, 332], [side * 30, 318]], [1.4, 3.4, 3, 1.2]),
      curl(onChest, [side * 20, 304], 10, side === 1 ? 90 : 90, side * -1.4, 2.8),
      vine(onChest, [[side * 3, 312], [side * 7, 294], [side * 16, 282], [side * 25, 282]], [1.4, 3.2, 2.6, 0.8]),
    ]),
    vine(onChest, [[0, 312], [0, 292], [0, 274]], [2.6, 3.2, 0.8]),
  ]);
}

/** Room for the pilot, with two levers, and below it the core of the engine. */
function niche() {
  const { half, bottom, top, back, front } = NICHE;
  // It gets narrower at the bottom, like the breast around it.
  const floor = 340;
  return [
    box('niche_back', 'crownDark', [-half, bottom, back], [half, top, back + 6]),
    ...SIDES.map((side) => box('niche_wall', 'crownIron', [side * half - 3, bottom + 22, front], [side * half + 3, top, back])),
    box('niche_roof', 'crownIron', [-half, top - 3, front], [half, top + 3, back]),
    box('niche_floor', 'crownIron', [-half, floor - 5, front], [half, floor, back]),
    box('niche_sill', 'crownBronze', [-24, bottom - 4, front + 8], [24, bottom + 3, back]),
    box('matte_seat', 'crownRed', [-10, floor, back - 3], [10, floor + 34, back]),
    ...SIDES.flatMap((side) => [
      box('glow_cabin', 'crownLight', [side * 24 - 1.4, floor + 8, back - 1.4], [side * 24 + 1.4, top - 8, back]),
      rod('lever', 'crownSteel', [side * 9, floor, back - 15], [side * 7, floor + 15, back - 18], 1.4),
      blob('lever_knob', 'crownRed', [side * 7, floor + 16, back - 18.2], 1.8, {}, 8),
      strand('niche_pipe', 'crownPipe', [[side * 24, bottom + 4, back - 4], [side * 25, 300, back - 8], [side * 20, floor - 8, back - 6]], 3),
    ]),
    group('core', [0, 304, -34], [
      torus('core_cage', 'crownSteel', 'z', [0, 304, -42], 22, 3, 3, { sides: 24 }),
      torus('core_cage', 'crownBronze', 'x', [0, 304, -36], 21, 2, 2, { sides: 24 }),
      blob('glow_core', 'crownLight', [0, 304, -36], [16, 16, 14], {}, 18),
      group('rotor_core', [0, 304, -36], [...[0, 60, 120].map((degrees) => {
        const angle = (degrees * Math.PI) / 180;
        const [x, y] = [Math.cos(angle) * 20, Math.sin(angle) * 20];
        return rod('core_rib', 'crownDark', [-x, 304 - y, -52], [x, 304 + y, -52], 2.6, 2.6);
      })]),
    ]),
  ];
}

/** A silver trumpet, as at an old gramophone. */
function horn(side) {
  const start = [side * 24, 292, -32];
  const levels = [[0, 4], [10, 4.4], [18, 6], [25, 9.6], [30, 15], [32.4, 19], [31.4, 18.4], [28, 13], [20, 6]];
  const turnY = side * -26;
  const place = (part) => ({ ...part, points: part.points.map(([x, y, z]) => {
    // Lies down ahead, and then turns outwards.
    const [ahead, up] = [y, -z];
    const angle = (turnY * Math.PI) / 180;
    return [start[0] + x * Math.cos(angle) - ahead * Math.sin(angle), start[1] + up + ahead * 0.12, start[2] - x * Math.sin(angle) - ahead * Math.cos(angle)];
  }) });
  const centred = (part) => ({ ...part, origin: start });
  return [
    centred(place(loft('horn', 'crownSilver', levels, { sides: 20 }))),
    centred(place(loft('glow_horn', 'crownLight', [[21, 5], [22.4, 6.4]], { sides: 14 }))),
    strand('horn_pipe', 'crownSilver', [start, [side * 26, 288, -24], [side * 40, 280, -14], [side * 48, 296, -8]], 4.2),
  ];
}

function boiler() {
  const at = [0, 330, 66];
  const chimney = (i) => {
    const [x, z, top] = [[-27, 74, 452], [-10, 88, 470], [10, 88, 470], [27, 74, 452]][i];
    return group(`chimney_${i + 1}`, [x, 396, z], [
      loft('chimney', 'crownIron', [[386, 9, 9], [top - 14, 7.4, 7.4], [top - 10, 10, 10], [top, 11, 11], [top, 8, 8], [top - 12, 7, 7]], { x, z, sides: 14 }),
      torus('chimney_ring', 'crownPale', 'y', [x, top - 24, z], 8, 1.8, 2),
      drum('glow_chimney', 'crownEmber', 'y', [x, top - 7, z], 7, 2),
    ]);
  };
  return group('boiler', at, [
    loft('boiler', 'crownBronze', [[262, 12, 10, 66], [270, 34, 24, 66], [300, 41, 31, 66], [360, 41, 31, 66], [390, 32, 24, 66], [398, 14, 12, 66]], { sides: 22 }),
    ...[284, 330, 376].map((y) => loft('boiler_band', 'crownIron', [[y - 3.4, 41, 31, 66], [y - 2.4, 43, 33, 66], [y + 2.4, 43, 33, 66], [y + 3.4, 41, 31, 66]], { sides: 22 })),
    // The door of the fire, with a grille.
    drum('fire_door', 'crownIron', 'z', [0, 316, 98], 21, 6),
    ...[-12, -4, 4, 12].map((x) => box('glow_fire', 'crownEmber', [x - 2.4, 306, 100.4], [x + 2.4, 327, 102.4])),
    torus('fire_ring', 'crownPale', 'z', [0, 316, 101], 20, 2.6),
    ...SIDES.flatMap((side) => [
      drum('valve', 'crownRed', 'z', [side * 24, 352, 96], 8, 2.6),
      drum('valve_hub', 'crownPale', 'z', [side * 24, 352, 98], 2.4, 3),
      strand('boiler_pipe', 'crownPipe', [[side * 36, 292, 70], [side * 56, 304, 50], [side * 56, 350, 34], [side * 50, 384, 26]], 5),
      strand('boiler_pipe', 'crownPipe', [[side * 30, 272, 58], [side * 44, 264, 36], [side * 34, 262, 14]], 4.4),
    ]),
    ...[0, 1, 2, 3].map(chimney),
  ]);
}

function torso() {
  return [
    loft('body', 'crownIron', CORE_BODY, { square: 2.4, sides: 20 }),
    // Ribs, which you see when the armor is gone.
    ...[292, 316, 340, 364, 388].flatMap((y, i) => {
      const [w, d] = [[48, 38], [61, 41], [67, 43], [68, 43], [62, 40]][i];
      return SIDES.map((side) => strand('rib', i % 2 ? 'crownSteel' : 'crownBronze', [[side * 32, y - 4, -26], [side * (w - 6), y - 2, 13 - d * 0.55], [side * w, y, 13], [side * (w - 12), y + 2, 13 + d * 0.72], [side * 18, y + 3, 13 + d]], 3.4, { sides: 6 }));
    }),
    ...niche(),
    hatch(),
    ...SIDES.flatMap((side) => [
      chestArmor(side),
      ...horn(side),
      // The joint of its shoulder, and pipes with light in them.
      drum('shoulder_joint', 'crownIron', 'x', [side * 74, 384, 4], 25, 26),
      drum('shoulder_ring', 'crownSteel', 'x', [side * 80, 384, 4], 28, 6),
      strand('glow_line', 'crownLight', [[side * 35, 276, -24], [side * 45, 296, -26], [side * 47, 322, -24]], 1.8, { sides: 6 }),
      strand('side_pipe', 'crownPipe', [[side * 38, 266, 8], [side * 54, 288, 14], [side * 64, 320, 18], [side * 60, 352, 24]], 4.4),
      drum('saw_socket', 'crownIron', 'x', mirror(SAW_SHOULDER, side), 15, 18),
    ]),
    boiler(),
    // The collar, and its neck with rings of light.
    torus('collar', 'crownSilver', 'y', [0, 408, -2], 36, 6, 6, { sides: 28 }),
    loft('neck', 'crownDark', [[400, 26, 22, 0], [424, 18, 17, -8]], { sides: 16 }),
    ...[412, 419].map((y) => torus('glow_neck', 'crownLight', 'y', [0, y, -5], y < 415 ? 22 : 19.6, 1.8, 1.4)),
  ];
}

/** A small, closed knight's helmet with a slit, and a high ornament of silver. */
function head() {
  const skull = [[420, 13, 14, -10], [427, 18, 20, -11], [440, 21, 24, -11], [454, 20.6, 23, -10], [466, 15, 17, -9], [472, 7, 8, -8]];
  const at = (x, y) => [x, y, loftSurface(skull, 2.2, y, x, -1) - 1];
  return group('head', NECK, [
    loft('skull', 'crownGold', skull, { square: 2.2, sides: 20 }),
    // The mask has an edge down the middle, like the bow of a ship.
    solid('mask', 'crownPale', [
      [[-19.6, 440, -20], [19.6, 440, -20], [16, 430, -26], [0, 440, -40]],
      [[-16, 428, -20], [16, 428, -20], [13, 422, -26], [0, 424, -38]],
      [[-8, 416, -16], [8, 416, -16], [6, 414, -22], [0, 412, -31]],
    ].map(([a, b, c, d]) => [a, [-c[0], c[1], c[2]], d, c, b])),
    ...SIDES.flatMap((side) => [
      // The slit for its eyes: two lines of light in the dark.
      strand('slit', 'crownDark', [at(side * 0.5, 445), at(side * 9, 446), at(side * 18, 449)], [4.2, 4.2, 3.4], { sides: 6 }),
      strand('glow_eye', 'crownLight', [at(side * 3, 445).map((v, i) => (i === 2 ? v - 3.4 : v)), at(side * 9, 446).map((v, i) => (i === 2 ? v - 3.4 : v)), at(side * 16, 448.4).map((v, i) => (i === 2 ? v - 2.6 : v))], [1.4, 1.9, 0.7], { sides: 6 }),
      strand('brow', 'crownGold', [at(0, 451), at(side * 9, 453), at(side * 19, 458)], [3.6, 3.4, 1.4], { sides: 6 }),
      drum('ear', 'crownSilver', 'x', [side * 21, 442, -8], 8.4, 5),
      drum('glow_ear', 'crownLight', 'x', [side * 23.4, 442, -8], 4.4, 2.4),
      ...[0, 1, 2].map((i) => rod('breath', 'crownDark', [side * (4 + i * 3.4), 430 - i * 0.6, -35 + i * 3.4], [side * (3.4 + i * 3), 421, -33.4 + i * 3.2], 1.2, 1.4)),
      // Silver wings around the spire.
      strand('crest', 'crownSilver', [[side * 2, 462, -26], [side * 9, 470, -24], [side * 13, 482, -18], [side * 7, 490, -16]], [3.4, 3.2, 2.2, 0.6], { sides: 6 }),
      strand('crest', 'crownSilver', [[side * 12, 464, -16], [side * 20, 472, -10], [side * 20, 482, -6], [side * 14, 484, -6]], [2.8, 2.6, 1.8, 0.8], { sides: 6 }),
    ]),
    blob('crest_heart', 'crownSilver', [0, 464, -27], [6.4, 7, 4], {}, 10),
    drum('glow_crest', 'crownLight', 'z', [0, 464, -31], 3, 2),
    // The spire.
    loft('spire', 'crownSilver', [[466, 4.6, 4.6, -16], [480, 3.4, 3.4, -16], [484, 5.4, 5.4, -16], [488, 3, 3, -16], [496, 2.2, 2.2, -16], [499, 3.6, 3.6, -16], [502, 1.8, 1.8, -16], [516, 0.3, 0.3, -16]], { sides: 10 }),
  ]);
}

/** The huge, round shoulder with its silver edge. */
function pauldron(side) {
  const [sx, sy, sz] = mirror(SHOULDER, side);
  const middle = [sx + side * 6, sy + 6, sz];
  const levels = [[-34, 40, 45], [-30, 45, 51], [-12, 49, 56], [8, 47, 54], [26, 38, 45], [38, 24, 29], [44, 8, 10]].map(([dy, w, d]) => [middle[1] + dy, w, d]);
  const at = (angle, dy) => {
    const y = middle[1] + dy;
    const i = Math.max(1, levels.findIndex(([h]) => h >= y));
    const [a, b] = [levels[i - 1], levels[i]];
    const share = (y - a[0]) / (b[0] - a[0]);
    const [w, d] = [1, 2].map((axis) => a[axis] + (b[axis] - a[axis]) * share + 1.4);
    const turn = (angle * Math.PI) / 180;
    return [middle[0] + side * Math.sin(turn) * w, y, middle[2] - Math.cos(turn) * d];
  };
  return group(`armor_shoulder_${nameOf(side)}`, middle, [
    loft('pauldron', 'crownGold', levels, { x: middle[0], z: middle[2], square: 2.2, sides: 28 }),
    // The silver edge, thick and curled at the front and at the back.
    vine(at, Array.from({ length: 13 }, (_, i) => [-50 + i * 24, -31 + 3 * Math.sin(i * 0.9)]), 5),
    curl(at, [-44, -18], 15, -90, 1.5, 4.6),
    curl(at, [214, -14], 15, -90, -1.5, 4.6),
    // Layers over the outside, like the shell of a snail.
    torus('shoulder_disc', 'crownBronze', 'x', [middle[0] + side * 42, middle[1] - 2, middle[2]], 24, 7, 7, { sides: 28 }),
    drum('shoulder_dome', 'crownPale', 'x', [middle[0] + side * 43, middle[1] - 2, middle[2]], 18, 13),
    ...lamp('x', [middle[0] + side * 49, middle[1] - 2, middle[2]], 8, side),
    vine(at, [[-24, -6], [4, 14], [38, 26], [70, 28]], [1.4, 4.2, 4, 1.4]),
    curl(at, [6, -6], 13, 80, 1.5, 3.6),
    curl(at, [44, 12], 9, 120, -1.3, 3),
    vine(at, [[190, -4], [164, 16], [130, 27]], [1.4, 4, 1.4]),
    curl(at, [152, -4], 12, 60, -1.4, 3.4),
    ...[0, 1, 2, 3, 4, 5].map((i) => rivet(at(-26 + i * 46, -23), 2.4)),
  ]);
}

/** A big hand with four fingers and a thumb: a fist around a handle, or open with claws. */
function hand(side, fist) {
  const name = nameOf(side);
  const [x, y, z] = mirror(WRIST, side);
  const at = (dx, dy, dz) => [x + side * dx, y + dy, z + dz];
  const fingers = [-17, -5.8, 5.8, 17].flatMap((dz, i) => {
    const long = [0.88, 1, 0.98, 0.84][i];
    const points = fist
      ? [at(9, -18, dz), at(11, -40, dz), at(-4, -50, dz), at(-18, -43, dz), at(-19, -30, dz)]
      : [at(6, -26, dz), at(13, -46 * long, dz * 1.16), at(8, -66 * long, dz * 1.3), at(-6, -82 * long, dz * 1.4)];
    const sizes = fist ? [7, 7.4, 7, 6.4, 5] : [6.4, 6, 5, 1.6];
    return [
      strand('finger', 'crownGold', points, sizes, { sides: 8, steps: 1 }),
      ...points.slice(1, -1).map((point) => blob('knuckle', 'crownIron', point, sizes[1] * 1.08, {}, 8)),
      // Light between the joints, and on the knuckles of the fist.
      ...(fist ? [drum('glow_knuckle', 'crownLight', 'x', at(18.6, -37, dz), 4.4, 3), drum('knuckle_ring', 'crownSilver', 'x', at(17, -37, dz), 5.6, 4)] : [drum('glow_finger', 'crownLight', 'x', points[1].map((v, axis) => (axis === 0 ? v + side * 6 : v)), 3, 2)]),
    ];
  });
  const thumb = fist
    ? strand('thumb', 'crownGold', [at(2, -14, -24), at(-10, -24, -28), at(-20, -36, -24), at(-18, -50, -18)], [7.4, 7, 6.4, 4.6], { sides: 8, steps: 1 })
    : strand('thumb', 'crownGold', [at(-4, -16, -20), at(-13, -34, -32), at(-15, -54, -34)], [7, 6, 1.8], { sides: 8, steps: 1 });
  return group(`${name}_hand`, [x, y, z], [
    drum('wrist', 'crownIron', 'y', at(0, -2, 0), 18, 16),
    torus('glow_wrist', 'crownLight', 'y', at(0, -3, 0), 18, 1.8, 1.6),
    slab('palm', 'crownGold', [[y - 8, 13, 18], [y - 20, 14.4, 24], [y - 32, 10, 24.6]], { x: x + side * 3, z, cut: 0.34 }),
    panel('hand_plate', 'crownBronze', sided(side, [[Math.abs(x) + 17, y - 6, z - 15], [Math.abs(x) + 17, y - 6, z + 15], [Math.abs(x) + 18, y - 28, z + 21], [Math.abs(x) + 18, y - 28, z - 21]]), { out: [side, 0, 0], thick: 5, rise: 3 }),
    ...fingers,
    thumb,
    ...(fist ? [hammer(at(-8, -34, 0))] : []),
  ]);
}

/** The steam hammer, held in the fist: its handle goes from the back to the front, and up when the arm points ahead. */
function hammer([x, y, z]) {
  const head = z - 142;
  return group('hammer', [x, y, z], [
    drum('handle', 'crownIron', 'z', [x, y, z - 46], 5.6, 200),
    ...[-14, 14, 40].map((dz) => torus('handle_ring', 'crownPale', 'z', [x, y, z + dz], 6, 1.6)),
    blob('handle_end', 'crownSilver', [x, y, z + 58], [8, 8, 9], {}, 12),
    // The head: a steam drum between two broad faces, with a fire inside.
    drum('hammer_drum', 'crownBronze', 'y', [x, y, head], 25, 64),
    ...SIDES.flatMap((way) => [
      drum('hammer_band', 'crownSilver', 'y', [x, y + way * 24, head], 28, 7),
      loft('hammer_face', 'crownIron', [[y + way * 30, 27, 27], [y + way * 48, 33, 33], [y + way * 56, 33, 33], [y + way * 59, 29, 29]], { x, z: head, square: 3, sides: 20 }),
    ]),
    ...[0, 1, 2, 3, 4, 5].map((i) => {
      const angle = (i / 6) * Math.PI * 2;
      const [dx, dz] = [Math.cos(angle) * 24.4, Math.sin(angle) * 24.4];
      return rod('glow_hammer', 'crownLight', [x + dx, y - 13, head + dz], [x + dx, y + 13, head + dz], 4.4);
    }),
    strand('hammer_curl', 'crownSilver', [[x, y + 12, head + 26], [x, y + 20, head + 42], [x, y + 8, head + 52], [x, y, head + 40]], [3.4, 3.4, 2.4, 1], { around: [x + 40, head], sides: 6 }),
    strand('hammer_curl', 'crownSilver', [[x, y - 12, head + 26], [x, y - 20, head + 42], [x, y - 8, head + 52], [x, y, head + 40]], [3.4, 3.4, 2.4, 1], { around: [x + 40, head], sides: 6 }),
  ]);
}

/** The big clock on the right forearm, with flames of silver around it, and two pistons. */
function clock([x, y, z]) {
  const face = x + 27;
  const at = (dy, dz, out = 0) => [face + out, y + dy, z + dz];
  return group('clock', [x, y, z], [
    drum('clock_case', 'crownIron', 'x', at(0, 0, -4), 23, 14),
    torus('clock_rim', 'crownSilver', 'x', at(0, 0, 4), 21.6, 3.4, 3.6, { sides: 28 }),
    drum('clock_face', 'crownDial', 'x', at(0, 0, 2), 20, 5),
    ...Array.from({ length: 12 }, (_, i) => {
      const angle = (i / 12) * Math.PI * 2;
      const point = (out) => at(Math.cos(angle) * out, Math.sin(angle) * out, 5);
      return rod('clock_mark', 'crownDark', point(14), point(i % 3 ? 16.6 : 18), i % 3 ? 1.2 : 2, 1);
    }),
    group('clock_hour', at(0, 0, 5.8), [rod('clock_hand', 'crownDark', at(-2, 0, 5.8), at(10, 0, 5.8), 2.4, 0.9)]),
    group('clock_minute', at(0, 0, 6.6), [rod('clock_hand', 'crownDark', at(-3, 0, 6.6), at(15.6, 0, 6.6), 1.6, 0.9)]),
    drum('clock_hub', 'crownSilver', 'x', at(0, 0, 6.6), 2.6, 2.4),
    // Flames that rise from it.
    ...[[-13, 14, 34, -8], [0, 18, 48, 4], [13, 14, 34, 10]].map(([dz, from, to, tip]) => strand('flame', 'crownSilver', [at(from, dz, -3), at(from + 10, dz * 1.5, -1), at((from + to) / 2 + 6, dz * 0.9, -2), at(to, dz + tip * 0.5, -5)], [4.4, 5, 3.4, 0.4], { sides: 6 })),
    ...SIDES.flatMap((way) => [
      drum('piston', 'crownSilver', 'y', at(-20, way * 26, -13), 7, 34),
      drum('piston_rod', 'crownSteel', 'y', at(-44, way * 26, -13), 3.6, 24),
      drum('glow_piston', 'crownLight', 'y', at(-34, way * 26, -13), 7.6, 3),
      torus('piston_ring', 'crownRed', 'y', at(-6, way * 26, -13), 7, 1.6, 2),
    ]),
  ]);
}

/** The curved blades along the left forearm. In the third stage they shoot out far beyond the hand. */
function blades([x, y, z]) {
  const blade = (dx, dz, from, long, thick) => {
    const rows = [[0, 9, 0], [0.2, 13, -1], [0.55, 11, -4], [0.85, 6, -10], [1, 0.4, -16]];
    return solid('blade', 'crownSilver', rows.map(([share, wide, bow]) => {
      const [cx, cy, cz] = [x + dx, y + from - share * long, z + dz + bow];
      return [[cx - thick, cy, cz + wide * 0.4], [cx, cy, cz + wide], [cx + thick, cy, cz + wide * 0.4], [cx + 0.3, cy, cz - wide], [cx - 0.3, cy, cz - wide]];
    }));
  };
  const edge = (dx, dz, from, long) => strand('glow_edge', 'crownLight', [[0.1, 11.4, -0.5], [0.4, 12.6, -2.6], [0.7, 9.6, -7], [0.94, 3.4, -14]].map(([share, wide, bow]) => [x + dx, y + from - share * long, z + dz + bow - wide]), 1.3, { sides: 6 });
  return group('blades_left', [x, y, z], [blade(-27, -6, 20, 190, 3), edge(-27, -6, 20, 190), blade(-23, 14, 14, 150, 2.6), edge(-23, 14, 14, 150)]);
}

function arm(side) {
  const name = nameOf(side);
  const right = side === 1;
  const [shoulder, elbow, wrist] = [SHOULDER, ELBOW, WRIST].map((joint) => mirror(joint, side));
  const [sx, sy, sz] = shoulder;
  const [ex, ey, ez] = elbow;
  const middle = between(shoulder, elbow, 0.55);
  return group(`${name}_arm`, shoulder, [
    blob('shoulder_ball', 'crownIron', shoulder, [27, 27, 29], {}, 14),
    loft('upper_arm', 'crownIron', [[sy - 16, 18, 20, 0, 0], [middle[1], 21, 23, 0, middle[0] - sx], [ey + 10, 16, 18, 0, ex - sx]], { x: sx, z: sz, sides: 14 }),
    ...[0.4, 0.62].map((share) => {
      const [x, y, z] = between(shoulder, elbow, share);
      return torus('glow_arm', 'crownLight', 'y', [x, y, z], 21.6, 1.8, 1.8);
    }),
    strand('arm_pipe', 'crownPipe', [[sx + side * 6, sy - 22, sz + 20], [middle[0] + side * 8, middle[1], sz + 27], [ex + side * 4, ey + 4, ez + 20]], 4.6),
    group(`armor_arm_${name}`, middle, [
      panel('arm_plate', 'crownGold', sided(side, [[Math.abs(middle[0]) - 14, middle[1] + 16, sz - 22], [Math.abs(middle[0]) + 14, middle[1] + 16, sz - 22], [Math.abs(middle[0]) + 16, middle[1] - 12, sz - 22], [Math.abs(middle[0]) + 2, middle[1] - 30, sz - 20], [Math.abs(middle[0]) - 13, middle[1] - 12, sz - 22]]), { rise: 5, thick: 6 }),
      panel('arm_plate', 'crownBronze', sided(side, [[Math.abs(middle[0]) + 21, middle[1] + 14, sz - 14], [Math.abs(middle[0]) + 21, middle[1] + 14, sz + 14], [Math.abs(middle[0]) + 21, middle[1] - 24, sz + 12], [Math.abs(middle[0]) + 21, middle[1] - 24, sz - 12]]), { out: [side, 0, 0], rise: 5, thick: 6 }),
    ]),
    pauldron(side),
    group(`${name}_forearm`, elbow, [
      drum('elbow', 'crownIron', 'x', elbow, 20, 40),
      torus('glow_elbow', 'crownLight', 'x', [ex + side * 19, ey, ez], 13, 2, 2),
      drum('elbow_cap', 'crownSilver', 'x', [ex + side * 20, ey, ez], 9, 5),
      // A bulky forearm, wider towards the hand.
      loft('forearm', right ? 'crownGold' : 'crownBronze', [[ey - 10, 17, 19, 0, 0], [ey - 26, 26, 29, -1, side], [ey - 54, 29, 32, -3, side * 2], [ey - 74, 26, 29, -5, side * 2], [wrist[1] + 6, 20, 22, -7, side * 2]], { x: ex, z: ez, square: 2.6, sides: 20 }),
      ...[ey - 24, ey - 72].map((y) => loft('forearm_band', 'crownSilver', [[y - 2.6, y === ey - 24 ? 26 : 26.6, 29.6, -2, side * 1.4], [y, 28.6, 31.6, -2, side * 1.4], [y + 2.6, y === ey - 24 ? 26.6 : 27, 30, -2, side * 1.4]], { x: ex, z: ez, square: 2.6, sides: 20 })),
      strand('forearm_pipe', 'crownPipe', [[ex - side * 12, ey - 8, ez + 20], [ex - side * 18, ey - 40, ez + 32], [ex - side * 10, ey - 78, ez + 24]], 4.4),
      ...(right ? [clock([ex + 2, ey - 44, ez - 2])] : [
        ...[-38, -60].flatMap((dy, i) => lamp('z', [ex - 6 + i * 5, ey + dy, ez - 34 + i], 6.4, -1)),
        // Horns of silver at the elbow.
        ...[[8, 26, 44], [-10, 18, 34]].map(([dz, up, long]) => strand('horn_spike', 'crownSilver', [[ex + side * 20, ey - 26, ez + dz], [ex + side * 34, ey - 8 + up * 0.3, ez + dz + 4], [ex + side * 38, ey + up, ez + dz + 10], [ex + side * 32, ey + long, ez + dz + 14]], [7, 6, 4, 0.5], { sides: 7 })),
        blades([ex, ey - 44, ez - 2]),
      ]),
      hand(side, right),
    ]),
  ]);
}

/** An arm with a saw. The game folds them away until the second stage. */
function sawArm(side) {
  const name = nameOf(side);
  const [shoulder, elbow, wrist] = [SAW_SHOULDER, SAW_ELBOW, SAW_WRIST].map((joint) => mirror(joint, side));
  const [x, , z] = shoulder;
  const teeth = 18;
  const outline = (radius) => Array.from({ length: teeth * 2 }, (_, i) => {
    const angle = (i / (teeth * 2)) * Math.PI * 2;
    const out = i % 2 ? radius : radius * 0.86;
    return [Math.cos(angle) * out, Math.sin(angle) * out];
  });
  const disc = (y) => solid('saw', 'crownSilver', [-1.6, 1.6].map((dx) => outline(44).map(([a, b]) => [x + dx, y + a, z + b])));
  return group(`saw_arm_${name}`, shoulder, [
    blob('saw_shoulder', 'crownIron', shoulder, 13, {}, 12),
    loft('saw_upper', 'crownSteel', [[SAW_SHOULDER[1] - 6, 8, 9], [SAW_SHOULDER[1] - 40, 10, 11], [SAW_ELBOW[1] + 6, 7, 8]], { x, z, sides: 10 }),
    strand('saw_pipe', 'crownPipe', [[x, SAW_SHOULDER[1] - 8, z + 12], [x + side * 5, 346, z + 17], [x, SAW_ELBOW[1], z + 12]], 3.4),
    ...[374, 322].map((y) => torus('glow_saw', 'crownLight', 'y', [x, y, z], 10, 1.6)),
    group(`saw_fore_${name}`, elbow, [
      drum('saw_elbow', 'crownIron', 'x', elbow, 12, 24),
      drum('saw_elbow_cap', 'crownPale', 'x', elbow, 7, 28),
      loft('saw_lower', 'crownBronze', [[SAW_ELBOW[1] - 8, 8, 9], [SAW_ELBOW[1] - 50, 11, 13], [SAW_WRIST[1] + 14, 7, 9]], { x, z, sides: 10 }),
      box('saw_fork', 'crownIron', [x - 9, SAW_WRIST[1] - 6, z - 8], [x - 5, SAW_WRIST[1] + 34, z + 8]),
      box('saw_fork', 'crownIron', [x + 5, SAW_WRIST[1] - 6, z - 8], [x + 9, SAW_WRIST[1] + 34, z + 8]),
      group(`rotor_saw_${name}`, wrist, [
        disc(SAW_WRIST[1]),
        drum('saw_plate', 'crownBronze', 'x', wrist, 17, 7),
        torus('glow_disc', 'crownLight', 'x', wrist, 26, 1.8, 2.4),
        drum('saw_hub', 'crownSilver', 'x', wrist, 6, 22),
      ]),
    ]),
  ]);
}

function leg(side) {
  const name = nameOf(side);
  const [hip, knee, ankle] = [HIP, KNEE, ANKLE].map((joint) => mirror(joint, side));
  const [hx, hy] = hip;
  const [kx, ky, kz] = knee;
  const [ax, ay, az] = ankle;
  const thigh = [[hy - 4, 24, 26, 0, 0], [hy - 24, 29, 31, -1, side * 1.4], [hy - 54, 26, 28, -2, side * 2.6], [ky + 22, 19, 21, -4, side * 3.6]];
  const greave = [[ky - 14, 23, 25, 2, 0], [ky - 30, 30, 34, 4, 0], [ky - 52, 28, 32, 6, side], [ky - 74, 24, 27, 7, side], [ay + 12, 27, 31, 6, side * 2], [ay + 4, 30, 35, 5, side * 2]];
  const onGreave = (dx, y) => [kx + dx, y, kz + loftSurface(greave, 2.5, y, dx, -1) - 1.4];
  return group(`${name}_leg`, hip, [
    blob('hip_ball', 'crownIron', hip, [24, 24, 25], {}, 14),
    loft('thigh', 'crownIron', thigh, { x: hx, z: 0, square: 2.4, sides: 16 }),
    strand('glow_thigh', 'crownLight', [[hx + side * 28, hy - 18, 10], [hx + side * 30, hy - 40, 12], [hx + side * 25, ky + 34, 10]], 1.8, { sides: 6 }),
    strand('thigh_pipe', 'crownPipe', [[hx + side * 10, hy - 6, 26], [hx + side * 14, hy - 46, 34], [kx, ky + 12, 22]], 4.6),
    group(`armor_thigh_${name}`, [hx, hy - 44, -26], [
      panel('thigh_plate', 'crownGold', [[hx - 21, hy - 12, -28], [hx + 21, hy - 12, -28], [hx + 26, hy - 40, -29], [hx + 16 + side * 2, ky + 26, -26], [hx - 16 + side * 2, ky + 26, -26], [hx - 26, hy - 40, -29]], { rise: 7, thick: 8, inset: 0.32 }),
      panel('thigh_plate', 'crownBronze', sided(side, [[Math.abs(hx) + 30, hy - 12, -18], [Math.abs(hx) + 30, hy - 12, 18], [Math.abs(hx) + 32, hy - 44, 20], [Math.abs(hx) + 27, ky + 26, 8], [Math.abs(hx) + 32, hy - 44, -20]]), { out: [side, 0, 0], rise: 5, thick: 7 }),
      ...lamp('z', [hx + side * 6, hy - 62, -35], 5.4, -1),
      strand('leaf', 'crownSilver', [[hx - side * 10, hy - 20, -36], [hx - side * 2, hy - 34, -38], [hx - side * 10, hy - 50, -37], [hx - side * 2, hy - 60, -35.6]], [1, 3, 2.8, 0.8], { sides: 6 }),
    ]),
    group(`${name}_shin`, knee, [
      drum('knee', 'crownIron', 'x', knee, 23, 48),
      torus('glow_knee', 'crownLight', 'x', [kx + side * 23, ky, kz], 15, 2.4, 2.4),
      torus('glow_knee', 'crownLight', 'x', [kx - side * 23, ky, kz], 15, 2.4, 2.4),
      drum('knee_cap', 'crownSilver', 'x', [kx + side * 24, ky, kz], 9.6, 6),
      panel('knee_plate', 'crownGold', [[kx - 14, ky + 16, kz - 22], [kx + 14, ky + 16, kz - 22], [kx + 18, ky - 2, kz - 25], [kx, ky - 22, kz - 27], [kx - 18, ky - 2, kz - 25]], { rise: 6, thick: 6 }),
      loft('greave', 'crownGold', greave, { x: kx, z: kz, square: 2.5, sides: 20 }),
      // Silver over the shin: two curls and a leaf.
      ...SIDES.map((way) => curl(onGreave, [way * 11, ky - 44], 9, way === 1 ? 180 : 0, way * -1.3, 2.8)),
      vine(onGreave, [[0, ky - 26], [0, ky - 50], [0, ky - 78]], [1.6, 4, 1]),
      strand('calf_pipe', 'crownPipe', [[kx, ky - 14, kz + 24], [kx + side * 6, ky - 44, kz + 42], [kx, ay + 14, kz + 34]], 4.8),
      group(`${name}_foot`, ankle, [
        drum('ankle', 'crownIron', 'x', ankle, 17, 40),
        loft('boot', 'crownIron', [[4, 27, 44, -14], [16, 27, 42, -13], [28, 23, 30, -6], [ay + 2, 20, 22, 0]], { x: ax, z: az, square: 2.8, sides: 20 }),
        slab('sole', 'crownDark', [[0, 30, 48, -14], [6, 30, 48, -14]], { x: ax, z: az, cut: 0.3 }),
        // The toe cap of silver, with a curl on each side.
        panel('toe', 'crownSilver', [[ax - 23, 24, az - 34], [ax + 23, 24, az - 34], [ax + 26, 8, az - 58], [ax, 6, az - 68], [ax - 26, 8, az - 58]], { out: [0, 0.8, -0.6], thick: 9, rise: 4 }),
        ...SIDES.map((way) => torus('boot_wheel', 'crownSilver', 'x', [ax + way * 27, 20, az + 4], 9, 2.8, 2.4)),
        ...SIDES.map((way) => strand('boot_vine', 'crownSilver', [[ax + way * 27, 14, az - 10], [ax + way * 27, 22, az - 24], [ax + way * 24, 16, az - 40]], [3.4, 3, 1], { sides: 6 })),
        strand('spur', 'crownSilver', [[ax, 18, az + 26], [ax, 22, az + 44], [ax, 34, az + 54]], [6, 4, 0.5], { sides: 6, around: [ax + 40, 0] }),
      ]),
    ]),
  ]);
}

/** These have flat faces and hard edges. Everything else is round. */
const HARD = /plate|pelvis|sole|toe|palm|blade|saw$|mask/;
const harden = (part) => {
  if (part.boxes) return { ...part, boxes: part.boxes.map(harden) };
  return part.faces && HARD.test(part.name) ? { ...part, hard: true } : part;
};

export const crownParts = [
  group('hips', [0, HIP[1], 0], [
    ...pelvis(),
    ...SIDES.map(hipArmor),
    ...SIDES.map(leg),
    group('torso', WAIST, [...torso(), head(), ...SIDES.map(arm), ...SIDES.map(sawArm)]),
  ]),
].map(harden);

/** The hat of Baron Ferrum. Its middle is at the bottom, where the head is. */
function baronHat() {
  const recolor = (part) => (part.boxes ? { ...part, boxes: part.boxes.map(recolor) } : { ...part, color: part.color === colors.plain ? colors.crownHat : part.color });
  return hats().filter(({ name }) => name === 'hat_tophat').map(recolor).map((part) => ({ ...part, name: 'hat' }));
}
export const baronHatParts = baronHat();

/** A shell from its shoulder cannons, and one of the pistons in the sand. */
export const crownShellParts = [
  blob('shell', 'crownIron', [0, 0, 0], 14, {}, 14),
  torus('shell_band', 'crownPale', 'y', [0, 0, 0], 13.4, 2.4, 2.8),
  blob('glow_fuse', 'crownEmber', [0, 14, 0], 4.4, {}, 8),
];
export const crownPistonParts = [
  loft('piston', 'crownSteel', [[-160, 26, 26], [70, 26, 26]], { sides: 18 }),
  ...[-20, 20, 56].map((y) => torus('piston_ring', 'crownBronze', 'y', [0, y, 0], 26, 3.4, 4)),
  loft('piston_head', 'crownBronze', [[68, 30, 30], [74, 42, 42], [92, 44, 44], [98, 38, 38]], { sides: 20 }),
  torus('piston_rim', 'crownSilver', 'y', [0, 84, 0], 44, 3.4, 4, { sides: 28 }),
  drum('glow_piston', 'crownEmber', 'y', [0, 97.4, 0], 25, 3),
];
