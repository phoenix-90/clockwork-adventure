// The shop in the safe zones, and the weapons that it sells.
// Measurements are in Blockbench units: 16 units are 1 metre.
import { blob, drum, gear, loft, strand } from './round-shapes.mjs';
import { box, cloth, group, rod } from './shapes.mjs';
import { band, toothed, turned } from './weapon-shapes.mjs';

/** A ring around the arm. */
const cuffRing = (name, color, y, radius, half) =>
  loft(name, color, [[y - half, radius - 0.15, radius - 0.05], [y - half * 0.5, radius, radius + 0.1], [y + half * 0.5, radius, radius + 0.1], [y + half, radius - 0.15, radius - 0.05]], { sides: 16 });

/** Where the wrist is, seen from the elbow. The same as in the player model. */
const WRIST = -3.6;
const FINGERS = [-0.78, -0.27, 0.27, 0.78];

/**
 * It is worn over the right hand, so its origin is the elbow and the arm hangs down, like in the
 * player model. The back of the hand is on the right (+x), and the thumb at the front (-z).
 */
export function gauntletParts() {
  return [
    // Three plates that lie over each other, over a dark sleeve.
    loft('sleeve', 'gunmetal', [[-0.4, 1.5, 1.6], [-0.6, 1.86, 1.96], [-2.9, 1.52, 1.62], [-3.35, 1.3, 1.4]], { sides: 16 }),
    loft('cuff', 'swordCopper', [[-0.5, 1.9, 2], [-0.7, 2.14, 2.24], [-1.2, 2.06, 2.16], [-1.34, 1.86, 1.96]], { sides: 18 }),
    loft('cuff', 'swordCopper', [[-1.16, 1.84, 1.94], [-1.32, 2, 2.1], [-1.86, 1.92, 2.02], [-2, 1.7, 1.8]], { sides: 18 }),
    loft('cuff', 'swordCopper', [[-1.84, 1.7, 1.8], [-2, 1.86, 1.96], [-2.5, 1.76, 1.86], [-2.64, 1.56, 1.66]], { sides: 18 }),
    cuffRing('cuff_rim', 'swordGold', -0.56, 2.28, 0.17),
    cuffRing('cuff_rim', 'swordGold', -2.6, 1.84, 0.12),
    ...Array.from({ length: 10 }, (_, i) => {
      const angle = ((i + 0.5) / 10) * Math.PI * 2;
      return blob('rivet', 'swordCopper', [Math.cos(angle) * 2.24, -0.56, Math.sin(angle) * 2.34], 0.12, undefined, 6);
    }),

    // A small tesla coil stands on the back of the arm.
    turned('coil_foot', 'swordGold', 'x', [-1.5, 0], [[1.7, 1.06], [1.98, 1.06], [2.16, 0.84], [2.3, 0.6]], { sides: 16 }),
    ...[0.25, 0.75, 1.25, 1.75].map((turn) => blob('coil_bolt', 'gunmetal', [2.02, -1.5 + Math.sin(turn * Math.PI) * 0.86, Math.cos(turn * Math.PI) * 0.86], 0.14, undefined, 6)),
    turned('coil_core', 'gunmetal', 'x', [-1.5, 0], [[2.2, 0.46], [3.4, 0.36]], { sides: 12 }),
    ...[2.36, 2.56, 2.76, 2.96, 3.16].map((x, i) => band('coil_wire', 'copper', 'x', [-1.5, 0], x, 0.08, 0.7 - i * 0.04, undefined, { sides: 14 })),
    // The head is a golden ring around the light.
    turned('coil_head', 'swordGold', 'x', [-1.5, 0], [[3.42, 0.56], [3.3, 0.8], [3.36, 1], [3.54, 1.08], [3.72, 1], [3.78, 0.8], [3.66, 0.6]], { sides: 18 }),
    blob('glow_head', 'gauntletGlow', [3.72, -1.5, 0], [0.36, 0.54, 0.54]),

    // Two tubes of light along the arm, on the side of the thumb and on the other one.
    ...[-1, 1].flatMap((side) =>
      [-0.5, 0.5].flatMap((x) => [
        drum('glow_tube', 'gauntletGlow', 'y', [x, -1.5, side * 2.22], 0.27, 1.2),
        drum('tube_cap', 'swordGold', 'y', [x, -0.92, side * 2.22], 0.38, 0.26),
        drum('tube_cap', 'swordGold', 'y', [x, -2.08, side * 2.18], 0.38, 0.26),
      ]),
    ),
    ...toothed('swordGold', 'gunmetal', 'x', [-2.02, -1.5, 0], 0.95, 0.26, 10),
    blob('glow_hub', 'gauntletGlow', [-2.26, -1.5, 0], [0.12, 0.2, 0.2], undefined, 8),

    // This ring spins around the wrist.
    group('coil', [0, -2.95, 0], [
      cuffRing('coil_ring', 'gunmetal', -2.95, 2.02, 0.2),
      ...Array.from({ length: 6 }, (_, i) => {
        const angle = (i / 6) * Math.PI * 2;
        const place = [Math.cos(angle) * 2.12, -2.95, Math.sin(angle) * 2.2];
        return blob('glow_node', 'gauntletGlow', place, 0.3, undefined, 6);
      }),
    ]),

    // Moves with the hand.
    group('hand', [0, WRIST, 0], [
      blob('hand_plate', 'swordCopper', [0.62, -4.45, 0], [0.42, 1, 1.22]),
      blob('hand_dial', 'swordGold', [0.95, -4.2, 0], [0.2, 0.46, 0.46]),
      blob('glow_dial', 'gauntletGlow', [1.08, -4.2, 0], [0.14, 0.28, 0.28]),
      ...FINGERS.flatMap((z) => [
        blob('knuckle', 'swordGold', [0.42, -4.95, z * 1.05], [0.42, 0.42, 0.3]),
        blob('glow_knuckle', 'gauntletGlow', [0.8, -4.98, z * 1.05], 0.15, undefined, 6),
        blob('finger_plate', 'swordCopper', [0.38, -5.45, z], [0.26, 0.4, 0.28]),
      ]),
      ...[-0.7, 0.7].map((z) => strand('hand_wire', 'copper', [[1.5, -3.25, z * 1.2], [1.35, -3.8, z * 1.2], [0.95, -4.3, z]], 0.13, { sides: 6 })),
    ]),
  ];
}

const LETTERS = {
  S: ['###', '#..', '###', '..#', '###'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'],
  O: ['###', '#.#', '#.#', '#.#', '###'],
  P: ['###', '#.#', '###', '#..', '#..'],
};

/** Glowing letters on a sign that looks towards -Z, so they go from +x to -x. */
function letters(text, y, z, size) {
  const width = (text.length * 4 - 1) * size;
  return [...text].flatMap((letter, i) =>
    LETTERS[letter].flatMap((row, down) =>
      [...row].flatMap((dot, across) => {
        if (dot !== '#') return [];
        const right = width / 2 - (i * 4 + across) * size;
        const top = y - down * size;
        return [box('glow_letter', 'monocle', [right - size, top - size, z - 0.35], [right, top, z])];
      }),
    ),
  );
}

const STRIPES = 9;
const STRIPE = 44 / STRIPES;

/** A market stall that looks towards -Z. The game puts the weapons for sale on its counter. */
export function shopParts() {
  const stripe = (i) => (i % 2 ? 'white' : 'red');
  const left = (i) => -22 + i * STRIPE;
  const roof = { origin: [0, 38, 0], rotation: [-14, 0, 0] };
  return [
    // Counter, with panels between bands of brass.
    cloth('counter', 'walnut', [-19, 0, -9.5], [19, 15, -3]),
    cloth('counter_top', 'wood', [-20.5, 15, -11], [20.5, 16.6, -1.8]),
    box('counter_edge', 'brass', [-20.7, 14.7, -11.3], [20.7, 15.5, -10.8]),
    box('counter_foot', 'agedBrass', [-19.3, 0, -9.9], [19.3, 1.6, -9.3]),
    ...[-18.4, -6.2, 6.2, 18.4].map((x) => box('counter_band', 'brass', [x - 0.7, 1.4, -9.95], [x + 0.7, 14.8, -9.4])),
    ...[-12.3, 12.3].flatMap((x) => gear('gold', [x, 8, -9.8], 4, 0.9, 12, 'z')),
    ...gear('copper', [0, 8, -9.8], 5, 1.1, 14, 'z'),

    // Behind it: a wall with a shelf.
    cloth('wall', 'wood', [-19, 0, 8], [19, 40, 9.4]),
    ...[-12.7, 0, 12.7].map((x) => cloth('wall_beam', 'walnut', [x - 0.6, 0, 7.4], [x + 0.6, 40, 8.2])),
    cloth('shelf', 'walnut', [-18.5, 24, 3], [18.5, 25, 8]),
    ...[-15, -11.5, 9, 13, 16].flatMap((x, i) => [
      loft(i % 2 ? 'bottle' : 'glow_bottle', ['tankGreen', 'copper', 'gauntletGlow', 'oldCopper', 'monocle'][i], [[25, 1], [25.2, 1.2], [27.8, 1.2], [28.6, 0.5], [29.4, 0.45]], { x, z: 5.5 }),
      drum('bottle_cap', 'brass', 'y', [x, 29.6, 5.5], 0.6, 0.6),
    ]),
    ...gear('brass', [-5, 28.2, 5.5], 3, 0.9, 12, 'z'),
    ...gear('copper', [1.5, 27.4, 5.5], 2.3, 0.9, 10, 'z'),

    // Posts and the striped roof.
    ...[-19.5, 19.5].flatMap((x) => [
      drum('post', 'agedBrass', 'y', [x, 20.5, -10], 0.9, 41),
      drum('post_ring', 'gold', 'y', [x, 17.4, -10], 1.3, 1),
      drum('post_ring', 'gold', 'y', [x, 34, -10], 1.3, 1),
      rod('lamp_arm', 'agedBrass', [x, 33.5, -10], [x * 0.86, 33.5, -13], 0.5),
      loft('lamp_cap', 'brass', [[33, 0.4], [32.2, 1.5], [31.9, 1.5]], { x: x * 0.86, z: -13 }),
      blob('glow_lamp', 'monocle', [x * 0.86, 30.9, -13], [1.1, 1.3, 1.1]),
    ]),
    ...Array.from({ length: STRIPES }, (_, i) => cloth('roof', stripe(i), [left(i), 38, -15], [left(i) + STRIPE, 38.7, 11], roof)),
    // The edge of the roof hangs down in front.
    ...Array.from({ length: STRIPES }, (_, i) =>
      loft('matte_flap', stripe(i), [[34.6, STRIPE * 0.18, 0.2], [32.9 + 2.2, STRIPE * 0.4, 0.25], [36.2, STRIPE * 0.5, 0.25], [37.6, STRIPE * 0.5, 0.25]].slice(0, 4), { x: left(i) + STRIPE / 2, z: -14.6, sides: 8, square: 5 }),
    ),

    // The sign.
    ...[-8, 8].map((x) => box('sign_post', 'agedBrass', [x - 0.5, 36, -9], [x + 0.5, 42, -8])),
    cloth('sign', 'walnut', [-14, 40, -10], [14, 51, -8.6]),
    box('sign_frame', 'brass', [-14.8, 50.4, -10.5], [14.8, 51.6, -8.2]),
    box('sign_frame', 'brass', [-14.8, 39.4, -10.5], [14.8, 40.6, -8.2]),
    ...[-14.3, 14.3].map((x) => box('sign_frame', 'brass', [x - 0.6, 40, -10.4], [x + 0.6, 51, -8.3])),
    ...letters('SHOP', 49.2, -10, 1.45),
  ];
}
