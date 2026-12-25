// The workbench in the safe zones, where you build upgrades that stay forever.
// Measurements are in Blockbench units: 16 units are 1 metre.
import { blob, drum, gear, loft, strand } from './round-shapes.mjs';
import { box, cloth, rod } from './shapes.mjs';

const TOP = 15.6;
/** The front of the board with the tools. */
const BOARD = 6.6;

/** A wrench that hangs on the board, with its open end up. */
function wrench(x, y, length, color) {
  const z = BOARD - 0.5;
  return [
    box('wrench', color, [x - 0.45, y, z - 0.3], [x + 0.45, y + length, z + 0.3]),
    drum('wrench_eye', color, 'z', [x, y, z], 1, 0.7),
    ...[-1, 1].map((side) => rod('wrench_jaw', color, [x + side * 0.3, y + length - 0.3, z], [x + side * 1.15, y + length + 1.1, z], 0.75, 0.7)),
    ...[-1, 1].map((side) => box('wrench_tip', color, [x + side * 1.15 - 0.36, y + length + 0.9, z - 0.35], [x + side * 1.15 + 0.36, y + length + 2.2, z + 0.35])),
  ];
}

function hammer(x, y) {
  const z = BOARD - 0.7;
  return [
    loft('matte_handle', 'walnut', [[y, 0.5], [y + 3, 0.42], [y + 7.4, 0.36]], { x, z, sides: 8 }),
    drum('hammer_head', 'steel', 'x', [x, y + 7.6, z], 0.95, 3.4),
    drum('hammer_ring', 'brass', 'x', [x, y + 7.6, z], 1.1, 0.8),
  ];
}

function saw(x, y) {
  const z = BOARD - 0.4;
  return [
    cloth('saw_grip', 'walnut', [x - 0.8, y, z - 0.4], [x + 0.8, y + 2.6, z + 0.4]),
    box('saw_blade', 'steel', [x - 0.9, y + 2.4, z - 0.12], [x + 0.7, y + 10, z + 0.12]),
    ...Array.from({ length: 9 }, (_, i) => box('saw_tooth', 'steel', [x - 1.15, y + 2.9 + i * 0.8, z - 0.1], [x - 0.85, y + 3.3 + i * 0.8, z + 0.1])),
  ];
}

/** Lines of light on a dark blue sheet: a cog between two measuring lines. */
function plan() {
  const y = TOP + 0.12;
  const line = (from, to) => box('glow_plan', 'gauntletGlow', [from[0], y, from[1]], [to[0], y + 0.06, to[1]]);
  const middle = [-1.5, -4.2];
  const ring = Array.from({ length: 12 }, (_, i) => {
    const turn = (i / 12) * Math.PI * 2;
    const at = (radius) => [middle[0] + Math.cos(turn) * radius, y + 0.03, middle[1] + Math.sin(turn) * radius];
    return rod('glow_plan', 'gauntletGlow', at(1.5), at(2.1), 0.32, 0.06);
  });
  return [
    cloth('sheet', 'navy', [-6, TOP, -7.4], [3, TOP + 0.12, -1]),
    line([-5.4, -6.9], [2.4, -6.75]),
    line([-5.4, -1.65], [2.4, -1.5]),
    line([-5.4, -6.9], [-5.25, -1.5]),
    line([2.25, -6.9], [2.4, -1.5]),
    ...ring,
    drum('glow_plan', 'gauntletGlow', 'y', [middle[0], y + 0.03, middle[1]], 0.6, 0.06),
  ];
}

/** A table that looks towards -Z, with tools on a board behind it, and a big cog above. */
export function workbenchParts() {
  return [
    // The table, on legs of cast metal.
    cloth('top', 'wood', [-17.4, 13.6, -8.6], [17.4, TOP, 8]),
    box('top_edge', 'brass', [-17.6, 13.4, -8.8], [17.6, 14.4, -8.4]),
    ...[-17.5, 17.5].map((x) => box('top_edge', 'brass', [x - 0.2, 13.4, -8.7], [x + 0.2, 14.4, 8])),
    ...[-15.4, 15.4].flatMap((x) =>
      [-6.8, 6.6].flatMap((z) => [
        loft('leg', 'gunmetal', [[0, 1.5], [0.8, 1.5], [1.4, 0.8], [6.5, 0.95], [11.6, 0.8], [13.6, 1.5]], { x, z, sides: 10 }),
        drum('leg_ring', 'gold', 'y', [x, 6.5, z], 1.25, 0.7),
      ]),
    ),
    cloth('shelf', 'walnut', [-15.4, 3, -6.6], [15.4, 3.9, 6.4]),
    // On the shelf: spare cogs, a crate and a gas bottle.
    ...gear('copper', [-9.6, 7.5, -3], 3.5, 1, 12, 'z'),
    ...gear('brass', [-4.4, 6.6, -1], 2.6, 0.9, 10, 'z'),
    cloth('crate', 'wood', [4, 3.9, -5], [12, 9, 3]),
    ...[4.9, 11.1].map((x) => box('crate_band', 'agedBrass', [x - 0.4, 3.8, -5.2], [x + 0.4, 9.2, 3.2])),

    // Drawers under the top.
    cloth('drawers', 'walnut', [2.4, 9.8, -8], [13.4, 13.5, 5]),
    ...[5.2, 10.6].flatMap((x) => [
      box('drawer_frame', 'agedBrass', [x - 2.4, 10.2, -8.25], [x + 2.4, 13.1, -7.95]),
      cloth('drawer', 'wood', [x - 2, 10.6, -8.45], [x + 2, 12.7, -8.2]),
      blob('drawer_knob', 'gold', [x, 11.6, -8.8], 0.45, undefined, 8),
    ]),

    // A vise at the front corner, holding a small cog.
    box('vise_foot', 'gunmetal', [-15.6, TOP, -7.2], [-11.2, TOP + 0.9, -2.6]),
    box('vise_jaw', 'iron', [-15.4, TOP + 0.9, -4.7], [-11.4, TOP + 4, -3.3]),
    box('vise_jaw', 'iron', [-15.4, TOP + 0.9, -7.3], [-11.4, TOP + 4, -5.9]),
    drum('vise_screw', 'steel', 'z', [-13.4, TOP + 2, -8.2], 0.5, 3),
    rod('vise_bar', 'steel', [-15.2, TOP + 2, -9.4], [-11.6, TOP + 2, -9.4], 0.36),
    ...gear('gold', [-13.4, TOP + 5, -5.3], 2, 0.9, 10, 'z'),

    ...plan(),

    // What is being built: a small boiler with a glowing tube.
    drum('boiler', 'copper', 'x', [10, TOP + 2.7, -3.2], 2.2, 7),
    ...[7.4, 10, 12.6].map((x) => drum('boiler_band', 'gold', 'x', [x, TOP + 2.7, -3.2], 2.4, 0.6)),
    ...[7.6, 12.4].map((x) => box('boiler_foot', 'gunmetal', [x - 0.5, TOP, -4.6], [x + 0.5, TOP + 1, -1.8])),
    drum('glow_tube', 'tankGreen', 'y', [10, TOP + 6.4, -3.2], 0.8, 2.6),
    drum('tube_cap', 'brass', 'y', [10, TOP + 5, -3.2], 1.1, 0.7),
    drum('tube_cap', 'brass', 'y', [10, TOP + 7.9, -3.2], 1.1, 0.7),
    strand('boiler_pipe', 'brass', [[13.4, TOP + 2.7, -3.2], [15, TOP + 3.4, -3.2], [14.6, TOP + 6.4, -3], [11.2, TOP + 7.9, -3.2]], 0.36, { sides: 8 }),

    // The board, in a frame of brass.
    cloth('board', 'walnut', [-16.6, TOP, BOARD], [16.6, 32, 8]),
    box('board_frame', 'brass', [-17.2, 31.4, 6.1], [17.2, 32.6, 8.2]),
    ...[-16.8, 16.8].map((x) => box('board_frame', 'brass', [x - 0.6, TOP, 6.1], [x + 0.6, 32, 8.2])),
    ...wrench(-14, 19.6, 6.4, 'steel'),
    ...wrench(-10.8, 20.6, 4.8, 'brass'),
    ...hammer(-6.6, 20),
    ...saw(7.4, 19.6),
    ...wrench(11, 20, 5.6, 'copper'),
    ...wrench(14, 21, 4.4, 'steel'),

    // A big cog in the middle, half above the board, that you see from afar.
    ...gear('gold', [0, 29.4, 5.6], 7.2, 1.3, 14, 'z'),
    drum('emblem_ring', 'copper', 'z', [0, 29.4, 4.9], 4.6, 0.7),
    drum('emblem_back', 'gunmetal', 'z', [0, 29.4, 4.65], 3.9, 0.7),
    // An arrow up made of light: this is where you get better.
    box('glow_arrow', 'monocle', [-0.7, 26.7, 4], [0.7, 31, 4.5]),
    ...[-1, 1].map((side) => rod('glow_arrow', 'monocle', [side * 2.1, 29.4, 4.25], [side * -0.25, 31.7, 4.25], 1.1, 0.5)),

    // A lamp on a bent arm.
    strand('lamp_arm', 'agedBrass', [[16.6, 30, 7], [16.8, 34.4, 4], [14.8, 34.8, -1.5], [13.6, 32.4, -3.4]], 0.4, { sides: 8 }),
    loft('lamp_cap', 'brass', [[32.6, 0.6], [31.2, 2], [30.8, 2]], { x: 13.6, z: -3.4 }),
    blob('glow_lamp', 'monocle', [13.6, 30.5, -3.4], [1.1, 0.9, 1.1]),
  ];
}
