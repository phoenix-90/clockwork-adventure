// Six more pieces of armor for the player: slow watch, mirror plates, pressure engine, clockwork owl, steam skates and
// anvil boots. The others are in armor-shapes.mjs and new-armor-shapes.mjs. Measurements are in Blockbench units: 16
// units are 1 metre. Each group goes on the part of the player with the same name, and its pivot is the same joint.
import { onVest } from './body-basics.mjs';
import { blob, drum, loft, soft, strand } from './round-shapes.mjs';
import { box, group } from './shapes.mjs';
import { band, circle, hoop, toothed, turned } from './weapon-shapes.mjs';

const SIDES = [-1, 1];
const nameOf = (side) => (side < 0 ? 'left' : 'right');
/** Where the upper arms turn, as in player-shapes.mjs. */
const SHOULDER = { x: 5.4, y: 22 };

/** The game shows the group that fits the body. */
const forBoth = (name, make) => ['male', 'female'].map((gender) => group(`${gender}_${name}`, [0, 13, 0], make(gender, (x, y, side, out = 0.2) => [x, y, onVest(gender, x, y, side) + side * out])));

/** The middle of the slow watch, in front of the belly. */
const WATCH = [1.9, 16.6, -3.35];

/** A pocket watch as big as a fist, on a heavy chain over the chest. Its rim glows while it can be used. */
export function slowWatchParts() {
  const [x, y, z] = WATCH;
  const middle = [x, y];
  const mark = (angle, i) => {
    const [dx, dy] = [Math.sin(angle), Math.cos(angle)];
    const [from, to] = [i % 3 ? 1.12 : 0.98, 1.3];
    return strand('mark', 'gunmetal', [[x + dx * from, y + dy * from, z - 0.3], [x + dx * to, y + dy * to, z - 0.3]], i % 3 ? 0.05 : 0.1, { sides: 4, steps: 1 });
  };
  const hand = (name, length, wide) => group(name, [x, y, z - 0.42], [
    strand('hand', 'gunmetal', [[x, y - length * 0.25, z - 0.42], [x, y + length * 0.6, z - 0.42], [x, y + length, z - 0.42]], [[wide, 0.05], [wide * 1.3, 0.05], [0.03, 0.04]], { sides: 6, steps: 2 }),
  ]);
  const rim = (state, name, color) => group(state, WATCH, [hoop(name, color, 'z', middle, z - 0.22, 1.62, 0.12, 26)]);
  return [group('armor_body', [0, 13, 0], [
    turned('case', 'gold', 'z', middle, [[z + 1.1, 0.9], [z + 0.9, 1.5], [z + 0.2, 1.9], [z - 0.1, 1.92], [z - 0.2, 1.8]], { sides: 26 }),
    ...circle(24, 1.92).map(([dx, dy]) => blob('ridge', 'brass', [x + dx, y + dy, z + 0.06], [0.1, 0.1, 0.24], undefined, 5)),
    turned('dial', 'hourDial', 'z', middle, [[z, 1.5], [z - 0.24, 1.5], [z - 0.26, 1.2]], { sides: 26 }),
    ...Array.from({ length: 12 }, (_, i) => mark((i / 12) * 2 * Math.PI, i)),
    rim('watch_lit', 'glow_rim', 'monocle'),
    rim('watch_dark', 'rim', 'copper'),
    // A little window shows the works.
    ...toothed('brass', 'oldCopper', 'z', [x - 0.55, y - 0.5, z - 0.3], 0.34, 0.08, 8),
    ...toothed('copper', 'gold', 'z', [x - 0.08, y - 0.72, z - 0.3], 0.24, 0.08, 7),
    hand('watch_short', 0.8, 0.12),
    hand('watch_long', 1.2, 0.08),
    drum('hand_pin', 'gold', 'z', [x, y, z - 0.46], 0.14, 0.16),
    // The crown and the ring at the top.
    drum('stem', 'gold', 'y', [x, y + 2.05, z + 0.3], 0.3, 0.5),
    drum('crown', 'brass', 'y', [x, y + 2.42, z + 0.3], 0.48, 0.4),
    hoop('ring', 'gold', 'z', [x, y + 2.85], z + 0.3, 0.52, 0.11, 14),
    ...forBoth('chain', (gender, on) => {
      // Up to the left shoulder, and one loop to the side.
      const top = gender === 'male' ? -2.9 : -2.3;
      const points = [[x, y + 3.2, z + 0.4], on(0.9, 20, -1, 0.35), on(-0.6, 20.7, -1, 0.35), on(-1.8, 21.3, -1, 0.3), on(top, 21.9, -1, 0.1)];
      const loop = [[x + 0.4, y + 3, z + 0.4], on(2.6, 18.6, -1, 0.4), on(3.1, 17.4, -1, 0.35), on(3.5, 16.2, -1, 0.2)];
      const links = (way) => way.slice(1).flatMap((to, i) => [0.17, 0.5, 0.83].map((share) => blob('link', 'gold', way[i].map((value, axis) => value + (to[axis] - value) * share), [0.24, 0.24, 0.2], undefined, 6)));
      return [
        strand('chain', 'brass', points, 0.12, { sides: 6, steps: 3 }),
        strand('chain', 'brass', loop, 0.1, { sides: 6, steps: 3 }),
        ...links(points),
        ...links(loop),
        blob('chain_end', 'copper', points.at(-1), [0.42, 0.42, 0.24], undefined, 8),
        blob('chain_end', 'copper', loop.at(-1), [0.34, 0.34, 0.24], undefined, 8),
      ];
    }),
  ])];
}

/** A round mirror in a frame, which looks along -Z. `corners` is how many sides it has. */
const mirror = ([x, y, z], radius, corners = 6) => [
  turned('mirror_back', 'gunmetal', 'z', [x, y], [[z + 0.6, radius * 0.86], [z + 0.1, radius * 1.04]], { sides: corners }),
  turned('mirror_frame', 'gold', 'z', [x, y], [[z + 0.24, radius * 1.02], [z + 0.12, radius * 1.13], [z - 0.12, radius * 1.13], [z - 0.24, radius]], { sides: corners }),
  turned('mirror', 'crownLight', 'z', [x, y], [[z, radius], [z - 0.2, radius * 0.97], [z - 0.42, radius * 0.62], [z - 0.46, radius * 0.2]], { sides: corners }),
];

/** Polished plates on the breast and the shoulders. Thin lines between them glow while they can send a shot back. */
export function mirrorPlatesParts() {
  const Z = -3.05;
  const around = circle(6, 1, Math.PI / 6);
  const lines = (state, name, color) => group(state, [0, 19, Z], [
    ...around.map(([dx, dy]) => strand(name, color, [[dx * 2.25, 19 + dy * 2.25, Z + 0.05], [dx * 3, 19 + dy * 2.95, Z + 0.3]], 0.13, { sides: 6, steps: 1 })),
    hoop(name, color, 'z', [0, 19], Z - 0.24, 1.02, 0.09, 6),
  ]);
  const shoulder = (side) => {
    const x = side * (SHOULDER.x + 0.1);
    /** Turns a mirror to the side, a bit up. */
    const aside = (parts) => parts.map((part) => ({ ...part, points: part.points.map(([px, py, pz]) => [x + side * (2.35 - pz + py * 0.2), 21 + py - pz * 0.25, px]), origin: [x, 21, 0], faces: side > 0 ? part.faces : part.faces.map((face) => face.toReversed()) }));
    return group(`armor_${nameOf(side)}_shoulder`, [side * SHOULDER.x, SHOULDER.y, 0], [
      loft('shoulder_cap', 'gunmetal', [[20.2, 2.3, 2.36], [20.5, 2.5, 2.56], [21.8, 2.46, 2.52], [22.6, 2.06, 2.14], [23.2, 1.4, 1.46], [23.5, 0.4, 0.4]], { x, sides: 18 }),
      loft('shoulder_rim', 'gold', [[20.05, 2.46, 2.52], [20.15, 2.62, 2.68], [20.45, 2.62, 2.68], [20.55, 2.46, 2.52]], { x, sides: 18 }),
      ...aside(mirror([0, 0, 0], 1.45)),
    ]);
  };
  return [
    group('armor_body', [0, 13, 0], [
      ...mirror([0, 19, Z], 1.75),
      ...around.flatMap(([dx, dy], i) => (i === 1 || i === 4 ? [] : mirror([dx * 3.05, 19 + dy * 2.7, Z + 0.75 + Math.abs(dx) * 0.35], 0.95))),
      ...mirror([0, 15.9, Z + 0.45], 0.95),
      lines('mirrors_lit', 'glow_line', 'evaRift'),
      lines('mirrors_dark', 'line', 'gunmetal'),
      ...forBoth('strap', (gender, on) => SIDES.flatMap((side) => {
        const out = gender === 'male' ? 2.9 : 2.3;
        const line = (end) => [22.2, 21, 19.6, 18.2, 16.8].map((height, i) => on(side * (out + i * 0.1), height, end, 0.12));
        return [
          soft(strand)('strap', 'leather', [...line(1).reverse(), [side * out, 22.9, 0], ...line(-1)], [0.42, 0.13], { flat: true, around: [side * out, 0] }),
          soft(strand)('strap', 'leather', [on(side * (out + 0.4), 16.8, 1, 0.12), [side * (gender === 'male' ? 4.2 : 3.6), 16.8, 0], on(side * (out + 0.4), 16.8, -1, 0.12)], [0.42, 0.13], { flat: true }),
        ];
      })),
    ]),
    ...SIDES.map(shoulder),
  ];
}

/** A small steam engine on the back: a boiler with its fire door, two pistons, two chimneys and a gauge. */
export function pressureEngineParts() {
  const Z = 4.35;
  const GAUGE = [0, 20.55, Z + 1.75];
  return [group('armor_body', [0, 13, 0], [
    loft('back_plate', 'gunmetal', [[15, 1.7, 0.4], [15.3, 2.3, 0.5], [21.2, 2.6, 0.5], [21.7, 2.1, 0.4]], { z: 2.85, sides: 16, square: 4 }),
    turned('boiler', 'copper', 'y', [0, Z], [[15.1, 0.7], [15.4, 1.5], [16, 1.8], [20.9, 1.8], [21.5, 1.45], [21.85, 0.6]], { sides: 22 }),
    ...[15.9, 18.6, 21].map((y) => band('boiler_band', 'gold', 'y', [0, Z], y, 0.2, 1.92, 1.92, { sides: 22 })),
    ...circle(10, 1.86, 0.3).map(([dx, dz]) => blob('rivet', 'brass', [dx, 18.6, Z + dz], 0.15, undefined, 6)),
    // The fire behind its door.
    turned('door', 'gunmetal', 'z', [0, 17.2], [[Z + 1.5, 0.95], [Z + 1.95, 0.95], [Z + 2.05, 0.8]], { sides: 16 }),
    hoop('door_rim', 'gold', 'z', [0, 17.2], Z + 2, 0.88, 0.13, 16),
    ...[-0.42, 0, 0.42].map((dx) => box('glow_fire', 'furnace', [dx - 0.11, 16.72, Z + 1.95], [dx + 0.11, 17.68, Z + 2.12])),
    // The gauge looks at whoever is behind you.
    turned('gauge', 'gunmetal', 'z', [GAUGE[0], GAUGE[1]], [[GAUGE[2] - 0.5, 0.8], [GAUGE[2] + 0.05, 1]], { sides: 18 }),
    turned('glow_dial', 'monocle', 'z', [GAUGE[0], GAUGE[1]], [[GAUGE[2], 0.84], [GAUGE[2] + 0.12, 0.84]], { sides: 18 }),
    hoop('gauge_rim', 'gold', 'z', [GAUGE[0], GAUGE[1]], GAUGE[2] + 0.1, 0.94, 0.14, 18),
    group('engine_needle', GAUGE, [
      strand('needle', 'gunmetal', [[0, GAUGE[1] - 0.18, GAUGE[2] + 0.2], [0, GAUGE[1] + 0.68, GAUGE[2] + 0.2]], [[0.11, 0.04], [0.04, 0.04]], { sides: 5, steps: 1 }),
      drum('needle_pin', 'gold', 'z', [0, GAUGE[1], GAUGE[2] + 0.22], 0.14, 0.12),
    ]),
    ...SIDES.flatMap((side) => [
      // Each piston has a cylinder below, and a rod that goes up and down.
      drum('cylinder', 'brass', 'y', [side * 2.75, 16.7, Z - 0.2], 0.68, 2.8),
      ...[15.4, 18].map((y) => drum('cylinder_cap', 'gold', 'y', [side * 2.75, y, Z - 0.2], 0.8, 0.3)),
      group(`engine_piston_${nameOf(side)}`, [side * 2.75, 18.8, Z - 0.2], [
        drum('rod', 'steel', 'y', [side * 2.75, 18.8, Z - 0.2], 0.26, 2),
        drum('rod_head', 'gold', 'y', [side * 2.75, 19.85, Z - 0.2], 0.52, 0.5),
      ]),
      turned('chimney', 'gunmetal', 'y', [side * 1.25, Z - 0.35], [[21, 0.4], [23.6, 0.36], [23.9, 0.5], [24.4, 0.56], [24.4, 0.36], [23.8, 0.2]], { sides: 12 }),
      band('chimney_band', 'gold', 'y', [side * 1.25, Z - 0.35], 22.6, 0.14, 0.46, 0.46, { sides: 12 }),
      strand('pipe', 'copper', [[side * 2.75, 15.3, Z - 0.1], [side * 2.5, 14.6, Z + 0.2], [side * 1.3, 14.6, Z + 0.4], [side * 0.6, 15.3, Z + 0.3]], 0.2, { sides: 7, steps: 3 }),
    ]),
    ...forBoth('strap', (gender, on) => SIDES.flatMap((side) => {
      const out = gender === 'male' ? 2.6 : 2.1;
      const line = (end) => [22.2, 21, 19.6, 18.2, 16.8, 15.4].map((height) => on(side * out, height, end, 0.12));
      return [
        soft(strand)('strap', 'leather', [...line(1).reverse(), [side * out, 22.9, 0], ...line(-1), [side * (gender === 'male' ? 4.05 : 3.3), 15.1, 0], on(side * out, 15.2, 1, 0.12)], [0.46, 0.14], { flat: true }),
        box('buckle', 'gold', on(side * out, 19.6, -1, 0.42).map((value, axis) => value - [0.55, 0.45, 0][axis]), on(side * out, 19.6, -1, 0.2).map((value, axis) => value + [0.55, 0.45, 0][axis])),
      ];
    })),
  ])];
}

/** The feet of the owl, on the left shoulder. */
const PERCH = [-5.05, 23.75, 0.25];

/** One wing of the owl, folded: three rows of feathers that hang down beside its body. */
function owlWing(side, [x, y, z]) {
  const hinge = [x + side * 1.25, y + 3.1, z + 0.1];
  const [hx, hy, hz] = hinge;
  const feathers = [[0, 3.1, -0.45], [1, 3.5, 0.1], [2, 3.2, 0.65], [3, 2.6, 1.1]];
  return group(`owl_wing_${nameOf(side)}`, hinge, [
    drum('wing_hub', 'gold', 'x', [hx + side * 0.1, hy, hz], 0.42, 0.4),
    ...feathers.map(([i, length, back]) => loft('feather', i % 2 ? 'copper' : 'brass', [
      [hy - length, 0.06, 0.12, back * 1.1], [hy - length * 0.75, 0.1, 0.42, back], [hy - length * 0.3, 0.12, 0.42, back * 0.7], [hy + 0.1, 0.1, 0.22, back * 0.2],
    ], { x: hx + side * (0.12 + 0.05 * i), z: hz, sides: 8 })),
    strand('wing_rib', 'gold', [[hx + side * 0.3, hy + 0.1, hz - 0.3], [hx + side * 0.36, hy - 1.4, hz - 0.75], [hx + side * 0.3, hy - 2.8, hz - 0.6]], [0.17, 0.15, 0.06], { sides: 6, steps: 3 }),
  ]);
}

/** A little owl of brass with lamps for eyes, on a leather pad with a perch. */
export function clockworkOwlParts() {
  const [x, y, z] = PERCH;
  const HEAD = [x, y + 3.5, z - 0.1];
  const eye = (side) => {
    const at = [x + side * 0.62, HEAD[1] + 0.75];
    return [
      turned('eye_cup', 'gunmetal', 'z', at, [[z - 0.9, 0.5], [z - 1.35, 0.62]], { sides: 14 }),
      hoop('eye_rim', 'gold', 'z', at, z - 1.36, 0.58, 0.13, 14),
      turned('glow_eye', 'monocle', 'z', at, [[z - 1.3, 0.46], [z - 1.48, 0.4], [z - 1.55, 0.15]], { sides: 12 }),
      drum('pupil', 'gunmetal', 'z', [at[0], at[1], z - 1.54], 0.17, 0.08),
    ];
  };
  return [group('armor_body', [0, 13, 0], [
    // What it sits on.
    loft('pad', 'leather', [[22.7, 1.7, 1.9], [23, 1.95, 2.1], [23.35, 1.7, 1.85], [23.5, 1.1, 1.2]], { x, z, sides: 16 }),
    ...[-1, 1].map((end) => blob('pad_rivet', 'gold', [x + end * 1.5, 23.25, z], 0.18, undefined, 6)),
    drum('perch', 'darkIron', 'x', [x, 23.68, z - 0.35], 0.2, 2.6),
    ...forBoth('strap', (gender, on) => {
      const line = (end) => [21.6, 20.2, 18.8, 17.4].map((height, i) => on(-3.1 + i * 0.75, height, end, 0.12));
      return [soft(strand)('strap', 'leather', [...line(1).reverse(), [-4, 22.9, 0.2], ...line(-1), [-0.1, 16.4, onVest(gender, 0, 16.4, -1) - 0.12]], [0.4, 0.13], { flat: true })];
    }),
    group('owl_bird', [x, y + 2, z], [
      loft('body', 'brass', [[y + 0.1, 0.5, 0.5, 0.2], [y + 0.5, 1.05, 1, 0.15], [y + 1.6, 1.32, 1.22, 0.05], [y + 2.8, 1.22, 1.1, 0], [y + 3.5, 0.85, 0.8, -0.05]], { x, z, sides: 18 }),
      // Rows of small scales on its belly, and a window with a gear.
      ...[0.9, 1.6, 2.3, 2.95].flatMap((height, row) => (row % 2 ? [-0.55, 0, 0.55] : [-0.28, 0.28]).map((dx) => blob('scale', row % 2 ? 'copper' : 'gold', [x + dx, y + height, z - 1.08 + Math.abs(dx) * 0.22 + (row === 0 ? 0.1 : 0)], [0.27, 0.32, 0.12], undefined, 7))),
      // The key in its back.
      drum('key_stem', 'steel', 'z', [x, y + 2.1, z + 1.45], 0.12, 0.7),
      ...[-1, 1].map((end) => hoop('key', 'gold', 'z', [x + end * 0.36, y + 2.1], z + 1.8, 0.32, 0.1, 10)),
      ...[-0.45, 0, 0.45].map((dx) => loft('tail', dx ? 'copper' : 'brass', [[y - 1.5, 0.1, 0.05], [y - 1.1, 0.3, 0.09], [y + 0.6, 0.2, 0.12, -0.35]], { x: x + dx, z: z + 1.05, sides: 8 })),
      ...SIDES.flatMap((side) => [
        drum('leg', 'gunmetal', 'y', [x + side * 0.5, y + 0.15, z - 0.2], 0.16, 0.6),
        ...[-0.2, 0, 0.2].map((dx) => strand('claw', 'gold', [[x + side * 0.5, y + 0.1, z - 0.25], [x + side * 0.5 + dx, y + 0.12, z - 0.62], [x + side * 0.5 + dx * 1.2, y - 0.2, z - 0.72]], [0.1, 0.1, 0.04], { sides: 5, steps: 2 })),
        owlWing(side, PERCH),
      ]),
      group('owl_head', HEAD, [
        loft('skull', 'copper', [[HEAD[1] - 0.1, 0.85, 0.8], [HEAD[1] + 0.2, 1.2, 1.05], [HEAD[1] + 0.95, 1.25, 1.08], [HEAD[1] + 1.5, 0.95, 0.85], [HEAD[1] + 1.8, 0.35, 0.3]], { x, z, sides: 18 }),
        band('collar', 'gold', 'y', [x, z], HEAD[1] - 0.02, 0.14, 0.98, 0.9, { sides: 18 }),
        ...SIDES.flatMap(eye),
        // A brow from each eye out to the ear, which makes it look stern.
        ...SIDES.map((side) => strand('brow', 'gold', [[x + side * 0.1, HEAD[1] + 1, z - 1.35], [x + side * 0.7, HEAD[1] + 1.5, z - 1.15], [x + side * 1.35, HEAD[1] + 2.35, z - 0.35]], [0.16, 0.2, 0.05], { sides: 6, steps: 3 })),
        turned('beak', 'gold', 'z', [x, HEAD[1] + 0.42], [[z - 1, 0.3], [z - 1.45, 0.24, 0.26, 0, -0.05], [z - 1.8, 0.05, 0.08, 0, -0.32]], { sides: 8 }),
      ]),
    ]),
  ])];
}

const LEG = { x: 2, joint: 2.1, knee: 7.2, ankle: 1.6 };

/** Skates with four wheels, a small boiler at the heel, and a nozzle that blows hot steam behind you. */
export function steamSkatesParts() {
  return SIDES.flatMap((side) => {
    const x = side * LEG.x;
    const axle = (name, z) => group(name, [x, 0.72, z], [
      drum('axle', 'steel', 'x', [x, 0.72, z], 0.2, 3.5),
      ...[-1, 1].flatMap((end) => {
        const wx = x + end * 1.62;
        return [
          drum('wheel', 'hose', 'x', [wx, 0.72, z], 0.72, 0.62),
          drum('wheel_hub', 'gold', 'x', [wx + end * 0.06, 0.72, z], 0.44, 0.62),
          ...circle(5, 0.27).map(([dy, dz]) => blob('wheel_bolt', 'copper', [wx + end * 0.38, 0.72 + dy, z + dz], 0.09, undefined, 5)),
        ];
      }),
    ]);
    return [
      group(`armor_${nameOf(side)}_shin`, [side * LEG.joint, LEG.knee, 0], [
        loft('cuff', 'copper', [[2.1, 1.38, 1.5, 0.1], [2.5, 1.5, 1.62, 0.1], [4, 1.62, 1.76, 0.16], [4.4, 1.55, 1.68, 0.18]], { x, sides: 16 }),
        ...[2.45, 4.15].map((y) => loft('cuff_rim', 'gold', [[y - 0.18, 1.55, 1.68, 0.14], [y - 0.1, 1.68, 1.82, 0.14], [y + 0.1, 1.72, 1.86, 0.15], [y + 0.18, 1.58, 1.72, 0.15]], { x, sides: 16 })),
        // A gauge in front, and the pipe from the boiler.
        turned('gauge', 'gunmetal', 'z', [x, 3.3], [[-1.45, 0.5], [-1.85, 0.62]], { sides: 14 }),
        turned('glow_dial', 'monocle', 'z', [x, 3.3], [[-1.8, 0.5], [-1.92, 0.5]], { sides: 14 }),
        hoop('gauge_rim', 'gold', 'z', [x, 3.3], -1.88, 0.58, 0.11, 14),
        strand('needle', 'gunmetal', [[x + 0.1, 3.15, -1.98], [x - 0.22, 3.6, -1.98]], [0.07, 0.03], { sides: 4, steps: 1 }),
      ]),
      group(`armor_${nameOf(side)}_foot`, [side * LEG.joint, LEG.ankle, 0], [
        loft('plate', 'brass', [[0.7, 1.3, 2.7, -0.75], [0.8, 1.42, 2.85, -0.75], [1.1, 1.42, 2.85, -0.75], [1.2, 1.28, 2.65, -0.75]], { x, square: 2.6, sides: 18 }),
        loft('toe', 'copper', [[1.1, 1.36, 1.25, -2.2], [1.6, 1.26, 1.05, -2.05], [2, 0.9, 0.65, -1.8], [2.12, 0.3, 0.2, -1.7]], { x, square: 2.4, sides: 14 }),
        soft(strand)('strap', 'leather', [[x - 1.35, 1.1, -0.5], [x - 1.2, 1.9, -0.65], [x, 2.35, -0.75], [x + 1.2, 1.9, -0.65], [x + 1.35, 1.1, -0.5]], [0.4, 0.14], { flat: true }),
        axle('skate_axle_front', -2.6),
        axle('skate_axle_back', 0.9),
        // The boiler lies across the heel. The steam comes out behind.
        drum('boiler', 'copper', 'x', [x, 2.05, 2.05], 0.78, 2),
        ...[-0.7, 0.7].map((dx) => drum('boiler_band', 'gold', 'x', [x + dx, 2.05, 2.05], 0.88, 0.22)),
        turned('nozzle', 'brass', 'z', [x, 1.5], [[2.4, 0.36], [2.9, 0.34], [3.5, 0.6], [3.55, 0.46]], { sides: 12 }),
        turned('glow_nozzle', 'furnace', 'z', [x, 1.5], [[3.3, 0.44], [3.48, 0.42]], { sides: 12 }),
        strand('pipe', 'copper', [[x + side * 0.9, 2.5, 2.1], [x + side * 1.5, 2.9, 1.5], [x + side * 1.5, 3.1, 0.4]], 0.17, { sides: 7, steps: 3 }),
      ]),
    ];
  });
}

/** Heavy iron boots. The soles are little anvils, with the horn at the toes. */
export function anvilBootsParts() {
  return SIDES.flatMap((side) => {
    const x = side * LEG.x;
    return [
      group(`armor_${nameOf(side)}_shin`, [side * LEG.joint, LEG.knee, 0], [
        loft('shaft', 'darkIron', [[1.9, 1.36, 1.48, 0.1], [2.2, 1.52, 1.64, 0.1], [4.2, 1.72, 1.86, 0.16], [5, 1.86, 2, 0.16], [5.15, 1.7, 1.84, 0.16]], { x, sides: 16 }),
        ...[2.6, 4.75].map((y) => loft('shaft_band', 'gold', [[y - 0.2, 1.66, 1.78, 0.13], [y - 0.1, 1.82, 1.96, 0.14], [y + 0.1, 1.86, 2, 0.15], [y + 0.2, 1.7, 1.84, 0.15]], { x, sides: 16 })),
        ...circle(8, 1).map(([dx, dz]) => blob('rivet', 'steel', [x + dx * 1.74, 3.65, 0.14 + dz * 1.88], 0.18, undefined, 6)),
        // A weight on each side, like that of a clock.
        ...[-1, 1].flatMap((end) => [
          drum('weight', 'gunmetal', 'x', [x + end * 1.95, 3.65, 0.15], 0.8, 0.6),
          hoop('weight_rim', 'copper', 'x', [3.65, 0.15], x + end * 2.24, 0.66, 0.1, 14),
          drum('weight_bolt', 'gold', 'x', [x + end * 2.3, 3.65, 0.15], 0.24, 0.2),
        ]),
      ]),
      group(`armor_${nameOf(side)}_foot`, [side * LEG.joint, LEG.ankle, 0], [
        // From below: the foot of the anvil, its waist, and the face on which your own foot stands.
        loft('anvil_foot', 'gunmetal', [[0.01, 1.7, 2.7, -0.5], [0.08, 1.8, 2.8, -0.5], [0.5, 1.8, 2.8, -0.5], [0.72, 1.45, 2.2, -0.5]], { x, square: 6, sides: 24 }),
        loft('anvil_waist', 'gunmetal', [[0.6, 1.4, 2.1, -0.5], [0.95, 1.22, 1.8, -0.5], [1.25, 1.42, 2.2, -0.55]], { x, square: 5, sides: 24 }),
        loft('anvil_face', 'steel', [[1.2, 1.5, 2.5, -0.5], [1.3, 1.62, 2.62, -0.5], [1.85, 1.62, 2.62, -0.5], [1.95, 1.5, 2.5, -0.5]], { x, square: 7, sides: 24 }),
        turned('horn', 'steel', 'z', [x, 1.55], [[-2.9, 1.25, 0.36], [-3.5, 1.05, 0.4, 0, 0.02], [-4.3, 0.62, 0.32, 0, 0.12], [-4.95, 0.14, 0.12, 0, 0.26]], { sides: 14 }),
        loft('instep', 'darkIron', [[1.85, 1.34, 1.7, -0.6], [2.2, 1.24, 1.4, -0.35], [2.6, 1.2, 1.28, 0]], { x, sides: 16 }),
        box('buckle', 'gold', [x - 0.55, 2.05, -2.05], [x + 0.55, 2.35, -1.55]),
        ...[-1, 1].flatMap((end) => [-2, 0.95].map((z) => drum('bolt', 'gold', 'x', [x + end * 1.64, 1.57, z], 0.2, 0.16))),
        // It glows a bit where it hits the floor.
        ...[-1, 1].map((end) => box('glow_seam', 'furnace', [Math.min(x + end * 1.24, x + end * 1.4), 0.86, -1.7], [Math.max(x + end * 1.24, x + end * 1.4), 1.02, 0.7])),
      ]),
    ];
  });
}
