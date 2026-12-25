// The ninja: a hooded scout in dark cloth, leather and brass, with goggles and a gas mask.
// Measurements are in Blockbench units: 16 units are 1 metre.
// Models look towards -Z. x is right, y is up.
import { blob, drum, gear, loft, loftSurface, shell, shift, soft, strand } from './round-shapes.mjs';
import { box, group, rod } from './shapes.mjs';

const SIDES = [-1, 1];
const softLoft = soft(loft);
const softBlob = soft(blob);
const softShell = soft(shell);
const softStrand = soft(strand);

// If you change these, change `LEG` in src/enemies/NinjaView.ts too.
const HIP = 14;
const KNEE = 7.6;
const ANKLE = 1.6;

const SHOULDER = 21.4;
const ELBOW = 16.6;
const GRIP = 11.4;
/** Both arms hang this far from the middle. */
const ARM = 5.5;
/** How rectangular the body is. 2 is an ellipse. */
const BODY = 2.5;

/** The leather over the chest: [height, half width, half depth, forwards]. */
const CHEST = [
  [15.2, 3.3, 2.3, 0], [16.4, 3.4, 2.4, 0], [18, 3.95, 2.75, -0.1], [19.6, 4.35, 2.95, -0.15], [21, 4.25, 2.7, 0], [22, 3.4, 2.2, 0.1],
];
const THIGH = [[14.8, 1.9, 2], [13, 2.05, 2.15], [10.4, 1.8, 1.9], [8.4, 1.45, 1.55], [7, 1.35, 1.45]];
const SHIN = [[8, 1.4, 1.5, 0], [6, 1.5, 1.6, 0.15], [4, 1.25, 1.35, 0.1], [2, 1.05, 1.15, 0]];

/** A place on the front (-1) or the back (1) of the chest, `out` away from it. */
const onChest = (x, y, out = 0, side = -1) => [x, y, loftSurface(CHEST, BODY, y, x, side) + side * out];

const mirrored = (points, side) => points.map(([x, y, z]) => [side * x, y, z]);

/** The frame of a buckle that you see from the front, with its pin. */
function buckle([x, y, z], width, height, turn = 0) {
  const turned = { origin: [x, y, z], rotation: [0, 0, turn] };
  const bar = 0.2;
  return [
    ...SIDES.flatMap((side) => [
      box('buckle', 'ninjaBrass', [x + side * width - bar / 2, y - height, z - 0.22], [x + side * width + bar / 2, y + height, z + 0.12], turned),
      box('buckle', 'ninjaBrass', [x - width, y + side * height - bar / 2, z - 0.24], [x + width, y + side * height + bar / 2, z + 0.14], turned),
    ]),
    box('buckle_pin', 'ninjaGold', [x - width, y - 0.08, z - 0.32], [x + width * 0.7, y + 0.08, z - 0.1], turned),
  ];
}

/** A leather bag with a flap and a stud. It hangs from `y`, and `turn` says which way it looks: 0 is the front. */
function pouch(name, [x, y, z], [wide, high, deep], turn) {
  const levels = [[y - high, wide * 0.86, deep * 0.86], [y - high + 0.25, wide, deep], [y - 0.25, wide, deep], [y, wide * 0.9, deep * 0.9]];
  const flap = [[y - high * 0.5, wide + 0.06, deep + 0.1], [y - high * 0.44, wide + 0.12, deep + 0.16], [y + 0.05, wide + 0.1, deep + 0.12], [y + 0.18, wide * 0.9, deep * 0.9]];
  const face = -deep - 0.2;
  const parts = [
    softLoft(name, 'ninjaLeatherShade', levels, { square: 5 }),
    softLoft(`${name}_flap`, 'ninjaLeather', flap, { square: 5 }),
    softStrand(`${name}_strap`, 'ninjaStrap', [[0, y, face], [0, y - high * 0.45, face], [0, y - high * 0.72, face + 0.06]], [0.24, 0.08], { flat: true, steps: 1 }),
    blob(`${name}_stud`, 'ninjaBrass', [0, y - high * 0.62, face - 0.06], [0.26, 0.26, 0.16], {}, 8),
  ];
  // Turned around the middle of the body, so it is written as turned points.
  const angle = (-turn * Math.PI) / 180;
  const place = ([px, py, pz]) => [x + px * Math.cos(angle) + pz * Math.sin(angle), py, z - px * Math.sin(angle) + pz * Math.cos(angle)];
  return parts.map((part) => ({ ...part, origin: place(part.origin), points: part.points.map(place) }));
}

function leg(side) {
  const name = side === 1 ? 'right' : 'left';
  const x = side * 2.05;
  const band = (y, color, levels, out = 0.14, high = 0.7) => {
    const at = (height) => {
      const next = levels.findIndex(([value], i) => i > 0 && value <= height);
      const [a, b] = [levels[next - 1], levels[next]];
      const share = (height - a[0]) / (b[0] - a[0]);
      return [height, a[1] + (b[1] - a[1]) * share + out, a[2] + (b[2] - a[2]) * share + out, (a[3] ?? 0) + ((b[3] ?? 0) - (a[3] ?? 0)) * share];
    };
    return softLoft('band', color, [at(y), at(y - high)], { x });
  };
  return group(`${name}_leg`, [x, HIP, 0], [
    softLoft('thigh', 'ninjaCloth', THIGH, { x }),
    band(11.2, 'ninjaStrap', THIGH),
    band(9.4, 'ninjaStrap', THIGH, 0.12, 0.5),
    ...buckle([x + side * 0.3, 10.85, -2.12], 0.55, 0.48),
    // A long pouch on the left thigh, and a small one on the right.
    ...(side < 0
      ? pouch('thigh_pouch', [x - 2.1, 12.4, -0.3], [1.15, 3.3, 0.7], -78)
      : pouch('thigh_pouch', [x + 2, 12, 0], [0.95, 2, 0.6], 82)),
    group(`${name}_shin`, [x, KNEE, 0], [
      softLoft('shin', 'ninjaCloth', SHIN, { x }),
      // The knee: a brass bowl on a leather pad.
      softBlob('knee_pad', 'ninjaLeatherShade', [x, 7.9, -0.7], [1.65, 1.9, 1.25]),
      blob('knee', 'ninjaGold', [x, 8.15, -1.15], [1.3, 1.45, 1.05], {}, 12),
      drum('knee_ring', 'ninjaBrass', 'z', [x, 8.25, -2.1], 0.75, 0.34),
      blob('knee_stud', 'ninjaBronze', [x, 8.25, -2.25], [0.4, 0.4, 0.26], {}, 8),
      // Leather around the shin, with straps.
      softLoft('greave', 'ninjaLeatherShade', [[6.3, 1.65, 1.78, 0.12], [6, 1.72, 1.85, 0.14], [3.4, 1.38, 1.5, 0.08], [3.1, 1.3, 1.4, 0.06]], { x }),
      ...[5.7, 4.3].flatMap((y) => [
        softLoft('greave_strap', 'ninjaStrap', [[y, 1.79 - (5.7 - y) * 0.13, 1.92 - (5.7 - y) * 0.13, 0.13], [y - 0.55, 1.71 - (5.7 - y) * 0.13, 1.84 - (5.7 - y) * 0.13, 0.12]], { x }),
        blob('greave_stud', 'ninjaBrass', [x + side * 0.5, y - 0.28, -1.66 + (5.7 - y) * 0.13], [0.28, 0.28, 0.18], {}, 8),
      ]),
      group(`${name}_foot`, [x, ANKLE, 0], [
        softLoft('boot', 'ninjaGlove', [[3.2, 1.28, 1.4, 0], [2, 1.2, 1.4, -0.05], [1.3, 1.25, 1.7, -0.3]], { x }),
        softLoft('foot', 'ninjaGlove', [[0.35, 1.3, 2.5, -0.85], [1, 1.3, 2.45, -0.85], [1.6, 1.15, 1.95, -0.5], [2.1, 1, 1.3, 0]], { x, square: 2.4 }),
        softLoft('sole', 'ninjaStrap', [[0, 1.35, 2.6, -0.85], [0.42, 1.38, 2.62, -0.85]], { x, square: 2.4 }),
        blob('toe_cap', 'ninjaBronze', [x, 0.9, -2.7], [1.1, 0.72, 0.8]),
      ]),
    ]),
  ]);
}

/** Straps that cross over the chest, and the ones on the back that hold the launcher. */
function straps() {
  const steps = [0, 0.2, 0.4, 0.6, 0.8, 1];
  const line = (from, to, side, out) => steps.map((t) => onChest(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, out, side));
  const cross = (side, out) => [
    ...line([side * -3, 15.6], [side * 3.1, 21.3], 1, out),
    [side * 3.2, 22.2, 0.3],
    ...line([side * 3.1, 21.3], [side * -3, 15.6], -1, out),
  ];
  return [
    softStrand('strap', 'ninjaStrap', cross(1, 0.16), [0.52, 0.14], { flat: true }),
    softStrand('strap', 'ninjaStrap', cross(-1, 0.3), [0.52, 0.14], { flat: true }),
    ...buckle(onChest(1.75, 20.05, 0.42), 0.72, 0.6, -46),
    ...buckle(onChest(-1.75, 20.05, 0.56), 0.72, 0.6, 46),
    drum('strap_ring', 'ninjaGold', 'z', onChest(0, 18.45, 0.45), 0.78, 0.3),
    drum('strap_ring', 'ninjaBronze', 'z', onChest(0, 18.45, 0.6), 0.5, 0.3),
    ...[[-2.7, 16.3], [2.7, 16.3]].map(([x, y]) => blob('strap_stud', 'ninjaBrass', onChest(x, y, 0.42), [0.26, 0.26, 0.18], {}, 8)),
  ];
}

/** A clock as a belt buckle. */
function clock([x, y, z]) {
  const at = (degrees, reach, out) => [x + Math.sin((degrees * Math.PI) / 180) * reach, y + Math.cos((degrees * Math.PI) / 180) * reach, z - out];
  return [
    ...gear('ninjaGold', [x, y, z], 1.95, 0.5, 16, 'z'),
    drum('clock_rim', 'ninjaBrass', 'z', [x, y, z - 0.2], 1.62, 0.6),
    drum('matte_clock_face', 'ninjaDial', 'z', [x, y, z - 0.36], 1.28, 0.42),
    ...Array.from({ length: 12 }, (_, i) => rod('matte_clock_hour', 'ninjaDark', at(i * 30, 0.88, 0.6), at(i * 30, 1.12, 0.6), i % 3 ? 0.08 : 0.16, 0.06)),
    rod('matte_clock_hand', 'ninjaDark', at(-52, -0.15, 0.64), at(-52, 0.62, 0.64), 0.16, 0.06),
    rod('matte_clock_hand', 'ninjaDark', at(48, -0.15, 0.68), at(48, 0.92, 0.68), 0.11, 0.06),
    blob('clock_pin', 'ninjaBrass', [x, y, z - 0.68], [0.17, 0.17, 0.1], {}, 6),
    drum('clock_crown', 'ninjaBrass', 'y', [x, y + 1.95, z - 0.15], 0.3, 0.4),
  ];
}

function torso() {
  const belt = (y, wide, deep, color, high, turn) => ({
    ...softLoft('belt', color, [[y - high, wide - 0.06, deep - 0.06], [y - high + 0.12, wide, deep], [y + high - 0.12, wide, deep], [y + high, wide - 0.06, deep - 0.06]], { square: BODY, sides: 20 }),
    ...(turn && { origin: [0, y, 0], rotation: [0, 0, turn] }),
  });
  return [
    softLoft('body', 'ninjaCloth', [[12.4, 2.6, 1.9], [13.2, 3.4, 2.3], [15, 3.25, 2.2], [17.4, 3.75, 2.45, -0.1], [19.6, 4.2, 2.75, -0.15], [21.2, 4.1, 2.45], [22.4, 2.8, 1.9, 0.1]], { square: BODY, sides: 16 }),
    softLoft('cuirass', 'ninjaLeather', CHEST, { square: BODY, sides: 20 }),
    // The leather is made of plates: seams, and a darker edge below.
    softLoft('cuirass_edge', 'ninjaLeatherShade', [[15.1, 3.4, 2.4], [15.3, 3.5, 2.5], [15.9, 3.52, 2.52], [16.1, 3.42, 2.42]], { square: BODY, sides: 20 }),
    ...SIDES.map((side) => softStrand('seam', 'ninjaLeatherShade', [[0.15, 17.6], [1.6, 17.35], [2.9, 18], [3.5, 19.2]].map(([x, y]) => onChest(side * x, y, 0.03)), [0.14, 0.09], { flat: true })),
    softStrand('seam', 'ninjaLeatherShade', [21.6, 19.8, 17.6, 16].map((y) => onChest(0, y, 0.03)), [0.12, 0.09], { flat: true }),
    ...SIDES.flatMap((side) => [[3.3, 20.6], [3.45, 17.6]].map(([x, y]) => blob('rivet', 'ninjaBrass', onChest(side * x, y, 0.05), [0.2, 0.2, 0.14], {}, 6))),
    ...straps(),
    // Two belts, with the clock in front.
    belt(14.35, 3.62, 2.56, 'ninjaLeatherShade', 0.72),
    ...[-2.55, 2.55].flatMap((x) => buckle([x, 14.35, -2.24], 0.5, 0.62)),
    belt(12.95, 3.75, 2.62, 'ninjaStrap', 0.42, -5),
    ...buckle([1.5, 12.82, -2.75], 0.6, 0.5, -5),
    ...buckle([-1.7, 13.1, -2.7], 0.5, 0.5, -5),
    ...clock([0, 14.3, -2.85]),
    ...pouch('belt_pouch', [-3.45, 14.6, -1.15], [1.15, 2.1, 0.75], -52),
    ...pouch('belt_pouch', [3.45, 14.6, -1.05], [1, 1.9, 0.7], 55),
    ...pouch('belt_pouch', [1.7, 14.6, 2.75], [1.1, 1.8, 0.65], 180),
    ...launcher(),
    ...cane(),
    ...cowl(),
  ];
}

/** The cloth that hangs from the belt. The game lifts it, so that the legs do not poke through. */
function cloths() {
  const panel = (name, z, side, [top, middle, low]) => group(name, [0, 13.2, z], [
    softLoft('cloth', 'ninjaHood', [[13.4, top, 0.16], [10, middle, 0.2], [6.6, low, 0.18]], { z, square: 6, sides: 16 }),
    softLoft('cloth_hem', 'ninjaShade', [[7, low + 0.12, 0.24], [6.4, low + 0.12, 0.24]], { z, square: 6, sides: 16 }),
    ...[-0.62, 0.55].map((x) => softStrand('cloth_fold', 'ninjaCloth', [[x, 13, z + side * 0.2], [x * 1.25, 10, z + side * 0.24], [x * 1.5, 7, z + side * 0.24]], [0.12, 0.08], { flat: true })),
  ]);
  return [panel('front_cloth', -2.55, -1, [1.7, 2, 1.6]), panel('back_cloth', 2.45, 1, [2.2, 2.6, 2.4])];
}

/** The brass launcher on the back. Its mouth sticks up behind the left shoulder. */
function launcher() {
  const [low, high] = [[2.2, 14.4, 3.7], [-4.5, 28.6, 3.5]];
  const at = (share) => low.map((value, i) => value + (high[i] - value) * share);
  const tilt = (Math.atan2(low[0] - high[0], high[1] - low[1]) * 180) / Math.PI;
  const ring = (name, color, share, radius, length) => ({ ...drum(name, color, 'y', at(share), radius, length), rotation: [0, 0, tilt] });
  const long = Math.hypot(...low.map((value, i) => high[i] - value));
  return [
    ring('barrel', 'ninjaDark', 0.52, 0.72, long * 0.94),
    ...[0.04, 0.3, 0.62, 0.8].map((share) => ring('barrel_ring', 'ninjaBrass', share, 0.95, 0.5)),
    ring('barrel_sleeve', 'ninjaGold', 0.71, 0.86, 1.9),
    ring('barrel_head', 'ninjaGold', 0.93, 1, 1.5),
    ring('barrel_head', 'ninjaBrass', 0.99, 1.2, 0.45),
    ring('barrel_mouth', 'ninjaDark', 1.01, 0.72, 0.3),
    // Hoses, and a little tank beside it.
    softStrand('hose', 'hose', [at(0.9), [-5.9, 26.4, 3.6], [-5.6, 23.6, 3.9], at(0.55)].map(([x, y, z], i) => [x, y, z + (i === 0 || i === 3 ? 0.5 : 0)]), 0.24),
    softStrand('hose', 'hose', [at(0.8), [-1.8, 26, 4.2], [0.2, 23.4, 4.2], [1.9, 21.4, 3.7]], 0.22),
    loft('tank', 'ninjaBronze', [[16.6, 0.5], [16.9, 0.92], [20.6, 0.92], [21, 0.5]], { x: 2.4, z: 3.5 }),
    ...[17.4, 20.1].map((y) => drum('tank_ring', 'ninjaBrass', 'y', [2.4, y, 3.5], 1.04, 0.36)),
    drum('tank_valve', 'ninjaBrass', 'y', [2.4, 21.3, 3.5], 0.4, 0.6),
    drum('gauge', 'ninjaBrass', 'z', [2.4, 18.8, 4.4], 0.62, 0.36),
    drum('matte_gauge_face', 'ninjaDial', 'z', [2.4, 18.8, 4.54], 0.44, 0.24),
    softStrand('launcher_strap', 'ninjaStrap', [[-3.6, 19.4, 2.4], [-2, 19.2, 4.4], [0.2, 19, 4.4], [1.6, 18.8, 2.9]], [0.42, 0.13], { flat: true }),
  ];
}

/** A cane with a brass head and tip, that hangs behind the left hip. */
function cane() {
  const [top, tip] = [[-3.3, 14.6, 1.7], [-6.6, 3.6, 3.5]];
  const at = (share) => top.map((value, i) => value + (tip[i] - value) * share);
  const bar = (color, from, to, width) => strand('cane', color, [at(from), at(to)], width, { steps: 1 });
  return [
    softStrand('cane', 'ninjaDark', [at(0), at(0.9)], 0.42, { steps: 1 }),
    bar('ninjaBrass', -0.12, 0.05, [[0.72, 0.72], [0.5, 0.5]]),
    blob('cane_head', 'ninjaBrass', at(-0.15), [0.75, 0.7, 0.75], {}, 10),
    ...[0.3, 0.62].map((share) => bar('ninjaGold', share, share + 0.05, 0.56)),
    bar('ninjaBrass', 0.84, 0.9, 0.6),
    bar('ninjaGold', 0.9, 1.03, [[0.44, 0.44], [0.08, 0.08]]),
  ];
}

/** The scarf that lies in folds around the neck. */
function cowl() {
  const fold = (y, wide, deep, move, sag, size, color) => softStrand('cowl_fold', color, Array.from({ length: 13 }, (_, i) => {
    const turn = (i / 12) * Math.PI * 2;
    return [Math.sin(turn) * wide, y - (Math.cos(turn) * sag), move + Math.cos(turn) * -deep];
  }).map(([x, height, z]) => [x, z < move ? height : height + sag * 0.4, z]), size, { steps: 2, sides: 8 });
  return [
    softLoft('cowl', 'ninjaHood', [[20.6, 1.9, 0.9, -2], [21.4, 3.5, 2.6, -0.4], [22.4, 3.6, 2.9, -0.05], [23.4, 3, 2.7, 0.1], [24, 2.4, 2.3, 0.2]], { sides: 16 }),
    fold(22.1, 3.35, 2.95, -0.1, 0.75, 0.52, 'ninjaFold'),
    fold(22.9, 2.95, 2.75, 0, 0.45, 0.5, 'ninjaHood'),
    fold(23.6, 2.6, 2.5, 0.1, 0.25, 0.42, 'ninjaFold'),
    softStrand('cowl_end', 'ninjaFold', [[-1.2, 21.4, -2.8], [-0.2, 20.6, -3.3], [1.3, 20.9, -3.1], [2.6, 21.9, -2.4]], [[0.3, 0.2], [0.62, 0.24], [0.6, 0.24], [0.3, 0.2]]),
  ];
}

function head() {
  const eye = 27.2;
  return [
    softLoft('neck', 'ninjaShade', [[22, 1.4, 1.35, 0.2], [25, 1.35, 1.4, 0.1]]),
    softLoft('face', 'ninjaDark', [[23.7, 0.9, 0.8, -1], [24.4, 1.5, 1.5, -0.5], [25.6, 1.8, 1.95, -0.15], [27, 1.9, 2.15, 0], [28.6, 1.8, 2.1, 0.1], [29.6, 1.2, 1.5, 0.15]], { square: 2.2, sides: 16 }),
    ...goggles(eye),
    ...mask(),
    ...hood(),
  ];
}

function goggles(eye) {
  return [
    softStrand('goggle_strap', 'ninjaStrap', [[-2.35, eye, -0.6], [-1.6, eye + 0.05, -2.05], [0, eye + 0.1, -2.4], [1.6, eye + 0.05, -2.05], [2.35, eye, -0.6]], [0.62, 0.18], { flat: true }),
    box('goggle_bridge', 'ninjaGold', [-0.5, eye - 0.22, -3.15], [0.5, eye + 0.26, -2.5]),
    ...SIDES.flatMap((side) => {
      const x = side * 1.14;
      // They look a little to the side.
      const turned = (part) => ({ ...part, origin: [x, eye, -2.6], points: part.points.map((point) => around(point, [x, eye, -2.6], side * -9)), rotation: part.rotation });
      const ring = (name, color, z, radius, length) => turned(upright(drum(name, color, 'z', [x, eye, z], radius, length)));
      return [
        ring('goggle', 'ninjaBronze', -2.6, 1.02, 0.9),
        ring('goggle_rim', 'ninjaBrass', -3.05, 1.16, 0.44),
        ring('goggle_inside', 'ninjaDark', -3.25, 0.86, 0.24),
        ring('glow_goggle', 'ninjaGoggle', -3.32, 0.7, 0.2),
        ...[45, 135, 225, 315].map((degrees) => {
          const angle = (degrees * Math.PI) / 180;
          return turned(blob('goggle_screw', 'ninjaGold', [x + Math.cos(angle) * 1, eye + Math.sin(angle) * 1, -3.28], 0.14, {}, 6));
        }),
      ];
    }),
  ];
}

/** Turns a point around an upright line through `centre`, in degrees. */
function around([x, y, z], [cx, , cz], degrees) {
  const angle = (degrees * Math.PI) / 180;
  const [dx, dz] = [x - cx, z - cz];
  return [cx + dx * Math.cos(angle) + dz * Math.sin(angle), y, cz - dx * Math.sin(angle) + dz * Math.cos(angle)];
}

/** Writes the turn of a drum along z into its points, so that it can be turned once more. */
function upright({ rotation: _, ...part }) {
  const [, oy, oz] = part.origin;
  return { ...part, points: part.points.map(([x, y, z]) => [x, oy - (z - oz), oz + (y - oy)]) };
}

/** The gas mask: a leather snout with a brass filter in front and one on each side. */
function mask() {
  const mouth = [0, 24.95, -3.35];
  return [
    softLoft('mask', 'ninjaLeatherShade', [[23.6, 0.8, 0.7, -1.5], [24.2, 1.4, 1.3, -1.35], [25.2, 1.6, 1.6, -1.2], [26, 1.35, 1.35, -1.25], [26.5, 0.8, 0.9, -1.6]], { square: 2.2, sides: 16 }),
    softStrand('mask_edge', 'ninjaStrap', [[-1.75, 26.2, -1.2], [-1.1, 26.15, -2.35], [0, 26.35, -2.75], [1.1, 26.15, -2.35], [1.75, 26.2, -1.2]], 0.15),
    drum('filter', 'ninjaBronze', 'z', [mouth[0], mouth[1], -2.85], 1.02, 0.8),
    drum('filter_ring', 'ninjaBrass', 'z', mouth, 1.12, 0.4),
    drum('filter_inside', 'ninjaDark', 'z', [mouth[0], mouth[1], mouth[2] - 0.14], 0.8, 0.24),
    ...[-0.42, 0, 0.42].map((dy) => box('filter_bar', 'ninjaGold', [-0.74 + Math.abs(dy) * 0.4, mouth[1] + dy - 0.08, mouth[2] - 0.36], [0.74 - Math.abs(dy) * 0.4, mouth[1] + dy + 0.08, mouth[2] - 0.18])),
    ...SIDES.flatMap((side) => {
      const [from, to] = [[side * 1, 24.6, -2.1], [side * 2, 24.05, -3.05]];
      return [
        strand('canister', 'ninjaGold', [from, to], 0.66, { steps: 1, sides: 10 }),
        strand('canister_cap', 'ninjaBrass', [0.72, 0.96].map((t) => from.map((v, i) => v + (to[i] - v) * t)), 0.78, { steps: 1, sides: 10 }),
        softStrand('mask_hose', 'hose', mirrored([[1.75, 24.2, -2.5], [2.5, 23.4, -2.2], [2.9, 22.9, -0.8], [2.6, 22.9, 1.2]], side), 0.28),
      ];
    }),
  ];
}

/** The hood, open in front, with a thick hem. */
function hood() {
  const levels = [[22.6, 3.1, 2.8, 0.3, 50], [24.2, 2.75, 2.85, 0.35, 47], [26, 2.72, 3, 0.35, 43], [27.6, 2.7, 3.1, 0.25, 38], [28.6, 2.45, 2.95, 0.15, 32]];
  const edge = (side) => levels.map(([y, wide, deep, move, open]) => {
    const angle = ((side * open - 90) * Math.PI) / 180;
    return [Math.cos(angle) * wide, y, move + Math.sin(angle) * deep];
  });
  return [
    softShell('hood', 'ninjaHood', levels.map(([y, wide, deep, move, open]) => [y, wide, deep, move, open, 360 - open]), { sides: 22, thickness: 0.3 }),
    // Its top, which reaches over the forehead and ends in a soft point behind.
    softLoft('hood_top', 'ninjaHood', [[28, 2.55, 3.1, 0.05], [28.7, 2.48, 3.1, 0.02], [29.5, 2.05, 2.7, 0.2], [30.1, 1.35, 2, 0.6], [30.45, 0.6, 1, 1.1], [30.5, 0.2, 0.4, 1.4]], { sides: 18 }),
    softStrand('hood_hem', 'ninjaFold', [...edge(1).slice(0, 4), [1.4, 28.35, -2.95], [0, 28.65, -3.3], [-1.4, 28.35, -2.95], ...edge(-1).slice(0, 4).reverse()], [0.36, 0.28], { flat: true }),
    ...[[0.7, 2.4], [-0.9, 2.2]].map(([x, z]) => softStrand('hood_fold', 'ninjaShade', [[x, 29.9, z * 0.8], [x * 1.4, 28.2, z + 0.75], [x * 1.3, 25.6, z + 0.85], [x, 23.4, z + 0.55]], [0.1, 0.07], { flat: true })),
  ];
}

/** Brass plates over a shoulder. The left one is bigger and has a lens. */
function shoulderPlates(side) {
  const big = side < 0;
  const x = side * (ARM - 0.25);
  const row = (name, color, levels, from, to, thickness = 0.26) =>
    shift(shell(name, color, levels.map(([y, wide, deep]) => [y, wide, deep, 0, side * from, side * to]), { square: 2.2, sides: 12, thickness }), [x, 0, 0]);
  const plates = big
    ? [
        blob('shoulder', 'ninjaBrass', [x, 22, 0], [2.1, 1.15, 2.35], {}, 14),
        row('shoulder_plate', 'ninjaBrass', [[22.3, 2.1, 2.35], [20.9, 2.55, 2.75], [19.9, 2.65, 2.85]], -40, 200),
        row('shoulder_edge', 'ninjaGold', [[20.15, 2.76, 2.96], [19.7, 2.8, 3]], -41, 201, 0.4),
        shift(softShell('shoulder_leather', 'ninjaLeatherShade', [[20.2, 2.3, 2.5, 0, 0, side * 175], [18, 2.55, 2.7, 0, side * 14, side * 164]], { square: 2.2, sides: 12 }), [x, 0, 0]),
        drum('lens_rim', 'ninjaGold', 'z', [x - 0.5, 21.15, -2.75], 1.02, 0.5),
        drum('lens_rim', 'ninjaBrass', 'z', [x - 0.5, 21.15, -2.95], 0.84, 0.4),
        blob('lens', 'ninjaLens', [x - 0.5, 21.15, -3.05], [0.58, 0.58, 0.26], {}, 12),
        ...[[1.05, 21.2, -2.6], [-2.15, 20.5, -1.9], [-2.5, 20.6, 0.2]].map(([dx, y, z]) => blob('rivet', 'ninjaGold', [x + dx, y, z], 0.2, {}, 6)),
      ]
    : [
        blob('shoulder', 'ninjaLeather', [x, 21.9, 0], [1.85, 1.05, 2.1], {}, 14),
        row('shoulder_plate', 'ninjaBrass', [[22.4, 1.75, 2], [21.2, 2.2, 2.4], [20.3, 2.3, 2.5]], 0, 180),
        row('shoulder_edge', 'ninjaGold', [[20.5, 2.4, 2.6], [20.1, 2.44, 2.64]], -1, 181, 0.4),
        ...[[1, 21.1, -2.15], [2.05, 21, -0.9]].map(([dx, y, z]) => blob('rivet', 'ninjaGold', [x + dx, y, z], 0.2, {}, 6)),
      ];
  return group(big ? 'left_plates' : 'right_plates', [x, SHOULDER, 0], plates);
}

/** A gloved hand around something that points ahead. */
const fist = (x, side) => [
  softBlob('hand', 'ninjaGlove', [x, 11.8, 0], [0.8, 1.1, 0.95]),
  ...[-0.66, -0.22, 0.22, 0.66].map((z) =>
    softStrand('finger', 'ninjaGlove', [[0.6, 12], [0.78, 11.2], [0.15, 10.7], [-0.55, 11], [-0.6, 11.6]].map(([dx, y]) => [x + side * dx, y, z]), [0.27, 0.28, 0.27, 0.26, 0.2], { around: [x, 9], sides: 6 }),
  ),
  softStrand('thumb', 'ninjaGlove', [[x - side * 0.55, 12.3, -0.55], [x - side * 0.75, 11.6, -0.95], [x - side * 0.2, 11.1, -1.05]], [0.28, 0.27, 0.2], { sides: 6 }),
];

function arm(side) {
  const name = side === 1 ? 'right' : 'left';
  const x = side * ARM;
  return group(`${name}_arm`, [x, SHOULDER, 0], [
    softLoft('sleeve', 'ninjaCloth', [[21.9, 1.35, 1.5], [20, 1.42, 1.5], [18, 1.2, 1.25], [16.2, 1.02, 1.08]], { x }),
    ...[18.9, 17.9].map((y) => softLoft('sleeve_strap', 'ninjaStrap', [[y, 1.43 - (18.9 - y) * 0.1, 1.5 - (18.9 - y) * 0.1], [y - 0.5, 1.39 - (18.9 - y) * 0.1, 1.46 - (18.9 - y) * 0.1]], { x })),
    group(`${name}_forearm`, [x, ELBOW, 0], [
      softLoft('forearm', 'ninjaCloth', [[17, 1.02, 1.08], [15, 1.1, 1.15], [13, 0.85, 0.92], [12.3, 0.75, 0.82]], { x }),
      softLoft('bracer', 'ninjaLeather', [[16, 1.18, 1.24], [15.7, 1.32, 1.38], [13.3, 1.08, 1.15], [13, 1, 1.06]], { x }),
      ...[15.6, 14.4, 13.5].map((y) => softLoft('bracer_strap', 'ninjaStrap', [[y, 1.38 - (15.6 - y) * 0.1, 1.44 - (15.6 - y) * 0.1], [y - 0.36, 1.34 - (15.6 - y) * 0.1, 1.4 - (15.6 - y) * 0.1]], { x })),
      ...(side < 0 ? gauntlet(x) : [15.4, 14.2].map((y) => blob('bracer_stud', 'ninjaBrass', [x + side * 1.32, y, -0.2], [0.18, 0.26, 0.26], {}, 8))),
      ...fist(x, side),
      side < 0 ? fan(x) : dagger(x),
    ]),
  ]);
}

/** The brass machine on the left forearm, with a lens and small pipes. */
function gauntlet(x) {
  const at = (levels) => shift(shell('gauntlet', 'ninjaBrass', levels.map(([y, size]) => [y, size, size + 0.06, 0, -10, -200]), { sides: 12, thickness: 0.24 }), [x, 0, 0]);
  return [
    at([[16.9, 1.75], [16.2, 1.72], [13.6, 1.4], [12.8, 1.5]]),
    ...[[16.8, 1.84], [15, 1.66], [12.95, 1.56]].map(([y, size]) =>
      shift(shell('gauntlet_band', 'ninjaGold', [[y, size, size + 0.06, 0, -8, -202], [y - 0.4, size, size + 0.06, 0, -8, -202]], { sides: 12, thickness: 0.4 }), [x, 0, 0])),
    drum('gauntlet_lens', 'ninjaGold', 'x', [x - 1.75, 15.7, -0.1], 0.98, 0.7),
    drum('gauntlet_lens', 'ninjaBrass', 'x', [x - 2.05, 15.7, -0.1], 0.8, 0.4),
    blob('gauntlet_glass', 'ninjaLens', [x - 2.2, 15.7, -0.1], [0.24, 0.55, 0.55], {}, 12),
    drum('gauntlet_dial', 'ninjaBronze', 'x', [x - 1.62, 13.9, -0.1], 0.6, 0.5),
    blob('gauntlet_stud', 'ninjaBrass', [x - 1.88, 13.9, -0.1], [0.16, 0.3, 0.3], {}, 8),
    strand('gauntlet_pipe', 'ninjaBronze', [[x - 1.5, 16.6, 0.75], [x - 1.95, 17.4, 0.9], [x - 1.9, 17.9, 0.3], [x - 1.6, 17.2, -0.5]], 0.2, { sides: 6 }),
    blob('gauntlet_top', 'ninjaBrass', [x - 1.2, 17.2, 0], [0.75, 0.9, 1.2], {}, 10),
  ];
}

/** A short blade with a heavy brass grip full of rings and valves. Points ahead. */
function dagger(x) {
  const y = GRIP;
  const flat = { around: [x - 1000, 0], steps: 2, sides: 6 };
  return group('dagger', [x, y, 0], [
    drum('grip', 'ninjaBronze', 'z', [x, y, 0], 0.42, 3.4),
    drum('pommel', 'ninjaBrass', 'z', [x, y, 2], 0.72, 0.7),
    blob('pommel_stud', 'ninjaGold', [x, y, 2.4], 0.4, {}, 8),
    drum('hilt', 'ninjaBrass', 'z', [x, y, -1.8], 0.95, 0.5),
    drum('hilt', 'ninjaGold', 'z', [x, y, -2.4], 0.76, 0.9),
    drum('hilt', 'ninjaBrass', 'z', [x, y, -3], 0.9, 0.36),
    ...SIDES.map((side) => strand('hilt_valve', 'ninjaBrass', [[x, y + side * 0.6, -2.4], [x, y + side * 1.35, -2.5], [x, y + side * 1.6, -3.1]], [0.26, 0.24, 0.16], { sides: 6 })),
    drum('hilt', 'ninjaBronze', 'z', [x, y, -3.5], 0.6, 0.8),
    strand('blade', 'ninjaBrass', [[x, y, -3.6], [x, y, -5.4], [x, y + 0.05, -7.6], [x, y + 0.15, -9.6]], [[0.62, 0.22], [0.66, 0.2], [0.48, 0.16], [0.03, 0.03]], flat),
    strand('blade_ridge', 'ninjaGold', [[x, y, -3.6], [x, y, -5.4], [x, y + 0.05, -8]], [[0.2, 0.3], [0.2, 0.28], [0.05, 0.18]], flat),
  ]);
}

/** Three throwing stars between the fingers. The game only shows them before a throw. */
function fan(x) {
  const star = ([cx, cy, cz], lean) => {
    const turned = { origin: [cx, cy, cz] };
    return [
      ...[0, 60, 120].map((turn) => box('star', 'ninjaBrass', [cx - 0.12, cy - 1.5, cz - 0.24], [cx + 0.12, cy + 1.5, cz + 0.24], { ...turned, rotation: [turn + lean, 0, 0] })),
      drum('star_hub', 'ninjaGold', 'x', [cx, cy, cz], 0.6, 0.34),
      drum('glow_star', 'ninjaGoggle', 'x', [cx, cy, cz], 0.3, 0.42),
    ];
  };
  return group('fan', [x, 10.6, -0.6], [[-0.55, 10.2, -1.5], [0, 9.7, -1.1], [0.55, 9.6, -0.4]].flatMap(([dx, y, z], i) => star([x + dx, y, z], i * 22)));
}

export const ninjaParts = [
  ...SIDES.map(leg),
  group('body', [0, HIP, 0], [
    ...torso(),
    ...cloths(),
    ...SIDES.map(shoulderPlates),
    ...SIDES.map(arm),
    group('head', [0, 23.4, 0.2], head()),
  ]),
];
