// The clockwork gull of the stilt village: a bird of brass with wings of canvas, a key in its back and a long beak.
// Measurements are in Blockbench units: 16 units are 1 metre.
// Models look towards -Z. x is right, y is up. The origin is the middle of its body.
import { blob, drum, gear, loft, soft, strand } from './round-shapes.mjs';
import { box, group, rod } from './shapes.mjs';

const SIDES = [-1, 1];
const softStrand = soft(strand);

/** A shape around an upright line, laid down so that its top looks ahead. */
const lying = (shape) => ({ ...shape, origin: [0, 0, 0], rotation: [-90, 0, 0] });

function body() {
  return [
    // From the tail to the neck. Its height is how far it is ahead.
    lying(loft('body', 'gullBrass', [[-7, 0.8, 0.7], [-5, 1.9, 1.7], [-1.5, 2.9, 2.6], [2, 2.8, 2.6], [4.6, 1.9, 1.9, 0.5], [6, 1.5, 1.5, 0.9]], { sides: 14 })),
    ...[[-3.4, 2.55], [0.2, 3], [3.2, 2.6]].map(([z, radius]) => drum('body_ring', 'oldCopper', 'z', [0, 0, -z], radius, 0.5)),
    // Plates like feathers on its belly.
    ...[-2.6, -0.4, 1.8].map((z) => blob('belly_plate', 'gullPale', [0, -1.5, z], [1.9, 1.4, 1.5])),
    // Cogs that show through an opening on each side.
    ...SIDES.flatMap((side) => gear('gold', [side * 2.75, -0.3, 1.6], 1.35, 0.4, 9)),
    ...head(),
    ...tail(),
    // The key that winds it up. The game turns it.
    drum('key_socket', 'oldCopper', 'y', [0, 2.8, 1.2], 0.9, 0.9),
    group('rotor_key', [0, 3, 1.2], [
      rod('key', 'gold', [0, 2.8, 1.2], [0, 5.2, 1.2], 0.6),
      ...SIDES.map((side) => strand('key_wing', 'gold', Array.from({ length: 9 }, (_, i) => {
        const turn = (i / 8) * Math.PI * 2;
        return [side * (1.5 - Math.cos(turn) * 1.4), 5.8 + Math.sin(turn) * 1.1, 1.2];
      }), 0.32, { steps: 1, sides: 5 })),
    ]),
    // Its feet are folded under its tail.
    ...SIDES.flatMap((side) => [
      rod('foot', 'oldCopper', [side * 1.1, -2.2, 2.4], [side * 1.2, -2.5, 5.6], 0.4),
      ...[-0.7, 0, 0.7].map((x) => rod('toe', 'oldCopper', [side * 1.2, -2.5, 5.6], [side * 1.2 + x, -2.4, 7], 0.28)),
    ]),
  ];
}

function head() {
  const middle = [0, 1.6, -7.4];
  return [
    blob('head', 'gullPale', middle, [2, 2, 2.3], {}, 14),
    drum('neck_ring', 'oldCopper', 'z', [0, 1.1, -5.7], 1.85, 0.6),
    blob('crown', 'gullBrass', [0, 2.9, -7], [1.2, 1, 1.9]),
    // The game makes the eyes brighter before it dives.
    group('eyes', middle, SIDES.map((side) => drum('glow_eye', 'monocle', 'x', [side * 1.95, 2, -7.9], 0.66, 0.4))),
    ...SIDES.map((side) => drum('eye_ring', 'gold', 'x', [side * 1.8, 2, -7.9], 1, 0.4)),
    // A long, sharp beak with a hooked tip, which ends 0.8 m ahead of the middle.
    lying(loft('beak', 'gullBeak', [[9, 1.05, 0.9, 1.4], [10.4, 0.7, 0.65, 1.15], [11.8, 0.4, 0.42, 0.7], [12.8, 0.08, 0.1, 0.1]].map(([y, wide, high, up]) => [y, wide, high, up]), { sides: 10 })),
    drum('beak_ring', 'oldCopper', 'z', [0, 1.5, -9.2], 1.25, 0.4),
  ];
}

const tail = () => [-24, -12, 0, 12, 24].map((turn) =>
  box('matte_tail', turn % 24 ? 'canvas' : 'gullCanvas', [-0.9, -0.12 + Math.abs(turn) * 0.006, 6], [0.9, 0.12 + Math.abs(turn) * 0.006, 12.4 - Math.abs(turn) * 0.05], { origin: [0, 0, 5.4], rotation: [0, turn, 0] }),
);

/** A wing of canvas on ribs of copper. The outer half bends at the wrist. */
function wing(side) {
  const name = side === 1 ? 'right' : 'left';
  const x = (value) => side * value;
  /** Feathers of canvas side by side, from the bar in front to the back. */
  const feathers = (from, to, count, front, long) => Array.from({ length: count }, (_, i) => {
    const at = from + ((to - from) * (i + 0.5)) / count;
    const half = ((to - from) / count) * 0.56;
    const turn = side * (i / count) * long.turn;
    return box('matte_feather', i % 2 ? 'canvas' : 'gullCanvas', [x(at) - half, 1 - (i % 2) * 0.12, front], [x(at) + half, 1.16 - (i % 2) * 0.12, front + long.start + (long.end - long.start) * (i / Math.max(1, count - 1))], { origin: [x(at), 1, front], rotation: [0, turn, 0] });
  });
  return group(`${name}_wing`, [x(2.4), 1, -1.6], [
    drum('wing_joint', 'gold', 'z', [x(2.6), 1, -1.6], 1.1, 2),
    rod('wing_bar', 'oldCopper', [x(2.6), 1.1, -2.2], [x(9.4), 1.3, -3.4], 0.8),
    rod('wing_rib', 'gullBrass', [x(2.8), 1.2, -1.2], [x(9.2), 1.4, -1.8], 0.45),
    ...feathers(3, 9.6, 4, -2.8, { start: 7.4, end: 6.8, turn: 6 }),
    group(`${name}_tip`, [x(9.4), 1.2, -3], [
      drum('wrist', 'gold', 'y', [x(9.4), 1.3, -3.2], 0.9, 0.9),
      rod('tip_bar', 'oldCopper', [x(9.4), 1.3, -3.4], [x(16), 1.2, -1.2], 0.6),
      ...feathers(9.6, 16.2, 5, -2.8, { start: 6.8, end: 4.2, turn: 26 }),
      rod('matte_tip', 'gullDark', [x(15.4), 1.1, -1.4], [x(17.6), 1.05, 2.6], 1.1, 0.2),
    ]),
  ]);
}

export const gullParts = [
  group('body', [0, 0, 0], [...body(), ...SIDES.map(wing)]),
];
