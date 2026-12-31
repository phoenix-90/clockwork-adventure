// The windup mouse of the clocktower: a toy of brass with ears of copper, a large key in its back and a chain for a tail.
// Measurements are in Blockbench units: 16 units are 1 metre.
// Models look towards -Z. x is right, y is up. The origin is on the floor.
import { blob, drum, gear, loft, soft, strand } from './round-shapes.mjs';
import { group, rod } from './shapes.mjs';

const SIDES = [-1, 1];
const softBlob = soft(blob);
/** A shape around an upright line, laid down so that its top looks ahead. Its heights are how far it is ahead. */
const lying = (shape) => ({ ...shape, origin: [0, 0, 0], rotation: [-90, 0, 0] });
/** The middle of its body is this high. */
const UP = 4.2;
const KEY = [0, 7.6, 1.6];
const NECK = [0, 4.8, -4];

function body() {
  const ring = (ahead, radius) => drum('body_ring', 'mouseCopper', 'z', [0, UP + 0.1, -ahead], radius, 0.45);
  return [
    lying(loft('body', 'mouseBrass', [[-6.6, 0.7, 0.6, UP - 0.4], [-5.6, 2.3, 2.1, UP - 0.1], [-3, 3.6, 3.4, UP + 0.1], [0, 3.6, 3.5, UP + 0.2], [2.6, 2.8, 2.8, UP + 0.2], [4.6, 1.7, 1.8, UP + 0.5]], { sides: 16 })),
    ring(-2.9, 3.72),
    ring(0.6, 3.66),
    // Cogs that show on both sides.
    ...SIDES.flatMap((side) => [...gear('gold', [side * 3.35, UP + 0.4, 1], 1.5, 0.5, 10), ...gear('oldCopper', [side * 3.2, UP - 0.7, -1], 0.95, 0.5, 8)]),
    ...SIDES.flatMap((side) => [-1.8, -4.4].map((ahead) => blob('rivet', 'gold', [side * 2.4, UP + 2.3, -ahead], 0.28, {}, 6))),
    drum('key_socket', 'mouseCopper', 'y', [KEY[0], KEY[1] - 0.1, KEY[2]], 1, 0.9),
    key(),
  ];
}

/** The game turns it: slowly down while the mouse runs, and quickly back. */
function key() {
  const [x, y, z] = KEY;
  return group('rotor_key', KEY, [
    rod('key', 'gold', KEY, [x, y + 2.6, z], 0.65),
    ...SIDES.map((side) => strand('key_wing', 'gold', Array.from({ length: 11 }, (_, i) => {
      const turn = (i / 10) * Math.PI * 2;
      return [x + side * (1.9 - Math.cos(turn) * 1.8), y + 3.4 + Math.sin(turn) * 1.4, z];
    }), 0.42, { steps: 1, sides: 6 })),
    drum('key_middle', 'mouseCopper', 'z', [x, y + 3.3, z], 0.6, 0.9),
  ]);
}

function head() {
  const [, y, z] = NECK;
  return group('head', NECK, [
    lying(loft('head', 'mousePale', [[-z - 0.6, 1.9, 1.9, y + 0.1], [-z + 1, 2.4, 2.3, y + 0.2], [-z + 2.6, 2, 1.9, y - 0.1], [-z + 4.2, 1.1, 1, y - 0.6], [-z + 5, 0.55, 0.5, y - 0.75]], { sides: 14 })),
    softBlob('nose', 'mouseNose', [0, y - 0.7, z - 5.2], 0.62, {}, 8),
    // Large ears of copper, with cloth inside.
    ...SIDES.flatMap((side) => {
      const at = [side * 2.3, y + 2.9, z - 0.3];
      return [
        { ...drum('ear', 'mouseCopper', 'z', at, 1.9, 0.5), rotation: [90, side * -14, 0] },
        { ...drum('matte_ear_inside', 'mouseEar', 'z', [at[0], at[1], at[2] - 0.3], 1.35, 0.3), rotation: [90, side * -14, 0] },
      ];
    }),
    // They light up before it jumps.
    group('eyes', NECK, SIDES.map((side) => blob('glow_eye', 'mouseEye', [side * 1.5, y + 0.9, z - 2.4], 0.52, {}, 8))),
    ...SIDES.map((side) => drum('eye_ring', 'gold', 'x', [side * 1.5, y + 0.9, z - 2.35], 0.72, 0.35)),
    ...SIDES.flatMap((side) => [-0.4, 0, 0.4].map((up) => rod('matte_whisker', 'mouseDark', [side * 0.8, y - 0.6, z - 4.3], [side * 3.4, y - 0.5 + up * 2.4, z - 3.7], 0.1))),
    ...SIDES.map((side) => rod('matte_tooth', 'mouseTooth', [side * 0.25, y - 1.1, z - 4.6], [side * 0.25, y - 2, z - 4.7], 0.4, 0.24)),
  ]);
}

function leg(side, isFront) {
  const [x, z] = [side * (isFront ? 1.7 : 2.6), isFront ? -2.8 : 3];
  const name = `${isFront ? 'front' : 'back'}_${side > 0 ? 'right' : 'left'}_leg`;
  return group(name, [x, 2.6, z], [
    ...(isFront ? [] : [blob('thigh', 'mouseCopper', [x, 2.9, z], [1.1, 1.7, 1.8])]),
    rod('leg', 'mouseBrass', [x, 2.6, z], [x, 0.6, z - 0.2], 0.75),
    blob('paw', 'mousePale', [x, 0.45, z - 0.8], [0.7, 0.45, 1.3], {}, 8),
  ]);
}

/** Links of a chain. The second half bends by itself. */
function tail() {
  const links = (from, to, count, thick) => Array.from({ length: count }, (_, i) => {
    const place = (share) => from.map((value, axis) => value + (to[axis] - value) * share);
    return rod('tail_link', i % 2 ? 'mouseCopper' : 'gold', place(i / count), place((i + 1.25) / count), i % 2 ? thick * 0.55 : thick, i % 2 ? thick : thick * 0.55);
  });
  const [root, bend, tip] = [[0, 3.9, 6.2], [0, 3.6, 11], [0, 4.6, 16]];
  return group('tail', root, [
    drum('tail_ring', 'mouseCopper', 'z', [0, 3.9, 6.2], 0.9, 0.6),
    ...links(root, bend, 6, 0.8),
    group('tail_tip', bend, [...links(bend, tip, 6, 0.65), blob('tail_ball', 'gold', tip, 0.6, {}, 8)]),
  ]);
}

export const mouseParts = [
  group('body', [0, UP, 0], [...body(), head(), tail()]),
  ...SIDES.flatMap((side) => [leg(side, true), leg(side, false)]),
];
