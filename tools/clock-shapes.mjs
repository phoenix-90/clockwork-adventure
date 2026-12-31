// The tall clock of the clocktower: a grandfather clock of dark wood that hides two legs in its base, a pendulum that
// it swings like a flail, and glowing clockwork behind the door with the dial.
// Measurements are in Blockbench units: 16 units are 1 metre.
// Models look towards -Z. x is right, y is up. It stands on its legs here. The game sinks it to the floor while it sleeps.
import { blob, drum, gear, loft, strand } from './round-shapes.mjs';
import { box, group, pipe, rod } from './shapes.mjs';

const SIDES = [-1, 1];
/** How far its legs lift it. Also in `TallClockView.ts`. */
const LIFT = 7;
const PLINTH = [LIFT, LIFT + 6.5];
const TRUNK = [PLINTH[1], PLINTH[1] + 13.5];
const HOOD = [TRUNK[1], TRUNK[1] + 11];
/** The middle of the dial. */
const DIAL = [0, (HOOD[0] + HOOD[1]) / 2, -5.2];
const wood = (name, color, from, to, turn) => box(`matte_${name}`, color, from, to, turn);

/** Boards around the whole case, wider than what is below and above. */
const moulding = (color, y, high, x, z) => wood('moulding', color, [-x, y, -z], [x, y + high, z]);

function plinth() {
  const [low, high] = PLINTH;
  return [
    wood('plinth', 'clockWood', [-6.4, low, -4.6], [6.4, high, 4.6]),
    moulding('clockWoodDark', low, 1.2, 7, 5.2),
    moulding('clockWoodLight', high - 0.9, 0.9, 6.8, 5),
    wood('plinth_panel', 'clockWoodDark', [-4.8, low + 1.8, -4.8], [4.8, high - 1.4, -4.5]),
    ...gear('clockBrass', [0, low + 3.5, -5], 1.7, 0.4, 10, 'z'),
    ...SIDES.flatMap((side) => [
      ...gear('oldCopper', [side * 3, low + 3.1, -4.95], 1.1, 0.35, 8, 'z'),
      ...[low + 1.9, high - 1.6].map((y) => blob('stud', 'gold', [side * 5.6, y, -4.7], 0.35, {}, 6)),
    ]),
  ];
}

/** The trunk is open in front, so that you see the pendulum and the weights behind it. */
function trunk() {
  const [low, high] = TRUNK;
  return [
    wood('trunk_back', 'clockDark', [-5, low, 2.6], [5, high, 3.8]),
    ...SIDES.flatMap((side) => [
      wood('trunk_side', 'clockWood', [side > 0 ? 3.9 : -5.1, low, -3.7], [side > 0 ? 5.1 : -3.9, high, 3.8]),
      wood('trunk_frame', 'clockWoodLight', [side > 0 ? 3.5 : -5.2, low, -4], [side > 0 ? 5.2 : -3.5, high, -3.5]),
      // Half columns of brass at the corners.
      loft('column', 'clockBrass', [[low, 0.75], [low + 0.6, 0.75], [low + 0.8, 0.45], [high - 0.8, 0.45], [high - 0.6, 0.75], [high, 0.75]], { x: side * 4.9, z: -4, sides: 8 }),
      rod('chain', 'oldCopper', [side * 2.1, high, 1.6], [side * 2.1, low + 6, 1.6], 0.25),
      drum('weight', 'clockBrass', 'y', [side * 2.1, low + 4, 1.6], 0.95, 4.4),
      drum('weight_cap', 'oldCopper', 'y', [side * 2.1, low + 6.3, 1.6], 0.7, 0.5),
    ]),
    wood('trunk_floor', 'clockDark', [-4, low, -3.4], [4, low + 0.3, 2.8]),
    wood('trunk_top', 'clockWoodLight', [-5.2, high - 1.2, -4], [5.2, high, -3.3]),
  ];
}

/** The hood is a hollow box. The heart is in it, and the door in front of that. */
function hood() {
  const [low, high] = HOOD;
  return [
    moulding('clockWoodLight', low - 0.5, 1, 6.7, 5),
    wood('hood_back', 'clockWoodDark', [-6, low, 3.2], [6, high, 4.4]),
    wood('hood_top', 'clockWood', [-6, high - 1, -4.4], [6, high, 4.4]),
    wood('hood_floor', 'clockDark', [-6, low + 0.4, -4.4], [6, low + 0.9, 4.4]),
    ...SIDES.flatMap((side) => [
      wood('hood_side', 'clockWood', [side > 0 ? 5.1 : -6, low, -4.4], [side > 0 ? 6 : -5.1, high, 4.4]),
      loft('hood_column', 'clockBrass', [[low + 0.5, 0.7], [low + 1.2, 0.7], [low + 1.4, 0.4], [high - 1.4, 0.4], [high - 1.2, 0.7], [high - 0.4, 0.7]], { x: side * 5.9, z: -4.9, sides: 8 }),
      // Vents of brass that puff when it works.
      ...[0, 1, 2].map((i) => box('vent', 'oldCopper', [side > 0 ? 5.9 : -6.3, low + 3 + i * 1.8, -1.6], [side > 0 ? 6.3 : -5.9, low + 3.8 + i * 1.8, 1.8])),
    ]),
    moulding('clockWoodLight', high - 0.3, 1.1, 7, 5.3),
    ...crown(high + 0.8),
  ];
}

/** An arch, a bell on each side of it, and a knob on top. */
function crown(y) {
  return [
    { ...loft('matte_arch', 'clockWood', [[y - 4, 5.2], [y + 3.8, 5.2]], { z: 0, sides: 20 }), origin: [0, y, 0], rotation: [90, 0, 0] },
    ...[-4.2, 4].map((z) => ({ ...loft('matte_arch_rim', 'clockWoodLight', [[y - 0.4, 5.6], [y + 0.4, 5.6]], { sides: 20 }), origin: [0, y, 0], rotation: [90, 0, 0], shiftZ: z })).map(({ shiftZ, ...part }) => ({ ...part, points: part.points.map(([px, py, pz]) => [px, py + shiftZ, pz]) })),
    ...gear('clockBrass', [0, y + 2.4, -4.8], 1.7, 0.4, 12, 'z'),
    drum('knob_foot', 'clockBrass', 'y', [0, y + 5.7, 0], 1.1, 0.9),
    blob('knob', 'gold', [0, y + 7.1, 0], [1.1, 1.3, 1.1]),
    rod('knob_tip', 'gold', [0, y + 8, 0], [0, y + 9.6, 0], 0.4),
    ...SIDES.flatMap((side) => [
      drum('bell_foot', 'oldCopper', 'y', [side * 5.5, y + 0.4, 0], 0.5, 1.4),
      loft('bell', 'gold', [[y + 1, 1.75], [y + 1.4, 1.5], [y + 2.6, 1.25], [y + 3.3, 0.7], [y + 3.5, 0.2]], { x: side * 5.5, sides: 12 }),
      blob('bell_knob', 'oldCopper', [side * 5.5, y + 3.8, 0], 0.4, {}, 6),
    ]),
  ];
}

/** What you should hit: cogs around a glowing core. */
function heart() {
  const [x, y] = DIAL;
  return group('heart', [x, y, -1.6], [
    blob('glow_core', 'clockHeart', [x, y, -1.6], [2, 2, 1.6], {}, 14),
    ...[-0.9, 0, 0.9].map((up) => drum('core_ring', 'oldCopper', 'y', [x, y + up * 1.6, -1.6], up === 0 ? 2.3 : 1.75, 0.35)),
    ...gear('gold', [x + 2.9, y + 1.9, -2.2], 1.7, 0.45, 10, 'z'),
    ...gear('oldCopper', [x - 2.9, y + 1.6, -1.8], 1.5, 0.45, 9, 'z'),
    ...gear('clockBrass', [x - 2.4, y - 2.3, -2.3], 1.9, 0.45, 11, 'z'),
    ...gear('oldCopper', [x + 2.6, y - 2.2, -1.9], 1.5, 0.45, 9, 'z'),
    ...pipe('core_pipe', 'darkCopper', [[x, y + 1.8, -1], [x, y + 4, -0.4], [x + 3.6, y + 4.1, 0.6]], 0.6),
  ]);
}

/** The door with the dial. It opens to the side. */
function door() {
  const [x, y, z] = DIAL;
  const mark = (hour) => {
    const angle = (hour / 12) * Math.PI * 2;
    const [side, up] = [Math.sin(angle), Math.cos(angle)];
    const [from, to] = hour % 3 === 0 ? [2.75, 3.75] : [3.1, 3.7];
    return rod('matte_mark', 'clockDark', [x + side * from, y + up * from, z - 0.62], [x + side * to, y + up * to, z - 0.62], hour % 3 === 0 ? 0.42 : 0.24, 0.12);
  };
  const hand = (name, long, wide, out) => group(name, [x, y, z - out], [
    rod('matte_hand', 'clockDark', [x, y - 0.7, z - out], [x, y + long, z - out], 0.12, wide),
    blob('matte_hand_tip', 'clockDark', [x, y + long * 0.72, z - out], [wide * 1.3, wide * 1.7, 0.08], {}, 8),
  ]);
  return group('door', [-5, y, -4.4], [
    wood('door', 'clockWoodDark', [-5, HOOD[0] + 1, -5], [5, HOOD[1] - 1, -4.4]),
    ...SIDES.flatMap((side) => SIDES.map((up) => blob('door_stud', 'gold', [side * 4.3, y + up * 3.8, -5.1], 0.4, {}, 6))),
    drum('dial_ring', 'gold', 'z', [x, y, z], 4.5, 0.7),
    // The game lights it up when the clock wakes.
    group('dial', DIAL, [drum('glow_dial', 'clockCream', 'z', [x, y, z - 0.3], 3.95, 0.5)]),
    ...Array.from({ length: 12 }, (_, hour) => mark(hour)),
    // Two holes for a key, like on every old clock. They are its eyes.
    ...SIDES.map((side) => drum('eye_ring', 'oldCopper', 'z', [x + side * 1.6, y + 0.9, z - 0.62], 0.85, 0.2)),
    group('eyes', DIAL, SIDES.map((side) => drum('glow_eye', 'clockEye', 'z', [x + side * 1.6, y + 0.9, z - 0.72], 0.6, 0.2))),
    hand('hour_hand', 2.1, 0.42, 0.9),
    hand('minute_hand', 3.2, 0.32, 1.1),
    drum('hand_knob', 'gold', 'z', [x, y, z - 1.1], 0.45, 0.5),
  ]);
}

/** It hangs from the top of the trunk. The game stretches it, and swings it at you. */
function pendulum() {
  const top = TRUNK[1] - 1.4;
  const low = TRUNK[0] + 3.4;
  return group('pendulum', [0, top, -1.4], [
    rod('pendulum_rod', 'clockBrass', [0, top, -1.4], [0, low, -1.4], 0.5),
    ...[0.3, 0.6].map((share) => drum('pendulum_joint', 'oldCopper', 'y', [0, top + (low - top) * share, -1.4], 0.5, 0.5)),
    group('bob', [0, low, -1.4], [
      drum('bob', 'gold', 'z', [0, low, -1.4], 2.5, 1),
      drum('bob_middle', 'oldCopper', 'z', [0, low, -1.4], 1.5, 1.3),
      drum('bob_knob', 'gold', 'z', [0, low, -1.4], 0.6, 1.7),
    ]),
  ]);
}

/** Bent legs of brass with claws, like those of an old armchair. */
function leg(side) {
  const x = side * 3.6;
  const hip = LIFT + 1;
  return group(side > 0 ? 'right_leg' : 'left_leg', [x, hip, 0], [
    blob('hip', 'oldCopper', [x, hip - 0.4, 0], [1.6, 1.5, 1.6]),
    strand('leg', 'clockBrass', [[x, hip, 0], [x + side * 1.5, 5.6, -0.9], [x + side * 1.3, 3.4, 0.7], [x + side * 0.7, 1.2, 0.2]], [1.4, 1.15, 0.8, 0.9], { steps: 3 }),
    drum('knee', 'oldCopper', 'x', [x + side * 1.5, 5.4, -0.8], 1.1, 1.9),
    blob('foot', 'clockBrass', [x + side * 0.7, 0.9, -0.3], [1.6, 0.9, 2]),
    ...[-1, 0, 1].map((toe) => strand('toe', 'oldCopper', [[x + side * 0.7 + toe * 0.9, 1, -1.6], [x + side * 0.7 + toe * 1.2, 0.9, -2.8], [x + side * 0.7 + toe * 1.3, 0.1, -3.5]], [0.5, 0.45, 0.15], { sides: 6 })),
  ]);
}

export const tallClockParts = [
  group('body', [0, LIFT, 0], [...plinth(), ...trunk(), ...hood(), heart(), door(), pendulum()]),
  ...SIDES.map(leg),
];
