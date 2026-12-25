// The armor for the legs of the player. Measurements are in Blockbench units: 16 units are 1 metre.
// Each group goes on the part of the player with the same name, and its pivot is the same joint. So
// everything is where it would be on a player who stands straight.
import { blob, drum, gear, loft, shell, shift, strand } from './round-shapes.mjs';
import { box, group } from './shapes.mjs';

const SIDES = [-1, 1];
const nameOf = (side) => (side < 0 ? 'left' : 'right');
/** The middle of a leg, and its joints. As in player-shapes.mjs. */
const LEG_X = 2;
const JOINT_X = 2.1;
const HIP = 12.8;
const KNEE = 7.2;
const ANKLE = 1.6;

/** A ring of metal with softened edges around a leg. */
const ring = (name, color, x, y, half, radius, depth = radius, z = 0) =>
  loft(name, color, [
    [y - half, radius - 0.1, depth - 0.1, z], [y - half * 0.6, radius, depth, z], [y + half * 0.6, radius, depth, z], [y + half, radius - 0.1, depth - 0.1, z],
  ], { x, sides: 14 });

/** A plate that covers the front of a leg. */
const plate = (name, color, x, levels) => shift(shell(name, color, levels, { sides: 12, thickness: 0.28 }), [x, 0, 0]);

/** A coiled spring that stands upright. */
function spring(name, color, [x, y, z], radius, height, turns) {
  const steps = turns * 8;
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (i / 8) * Math.PI * 2;
    return [x + Math.cos(angle) * radius, y + (height * i) / steps, z + Math.sin(angle) * radius];
  });
  return strand(name, color, points, 0.13, { around: [x, z], steps: 1, sides: 5 });
}

/** Brass boots with a spring at the heel, and a nozzle on the outside that blows steam at the floor. */
export function jumpBootsParts() {
  return SIDES.flatMap((side) => {
    const x = side * LEG_X;
    const nozzle = [x + side * 1.62, 0, 0.75];
    const at = (dy) => [nozzle[0], dy, nozzle[2]];
    return [
      group(`armor_${nameOf(side)}_shin`, [side * JOINT_X, KNEE, 0], [
        loft('shaft', 'brass', [
          [1.9, 1.3, 1.4, 0.1], [2.3, 1.42, 1.52, 0.1], [3.4, 1.5, 1.62, 0.15], [4.3, 1.66, 1.8, 0.18], [4.45, 1.55, 1.7, 0.18],
        ], { x, sides: 14 }),
        ring('shaft_rim', 'gold', x, 4.35, 0.24, 1.82, 1.96, 0.18),
        ring('shaft_ring', 'bronze', x, 2.75, 0.2, 1.6, 1.72, 0.12),
        ...[-0.75, 0, 0.75].map((dx) => blob('rivet', 'gold', [x + dx, 3.5, -1.42 + Math.abs(dx) * 0.22], [0.16, 0.16, 0.12], undefined, 6)),
        // The spring sits between two cups.
        drum('spring_cup', 'gunmetal', 'y', [x, 3.95, 2.3], 0.58, 0.3),
        drum('spring_cup', 'gunmetal', 'y', [x, 1.75, 2.3], 0.58, 0.3),
        drum('spring_rod', 'steel', 'y', [x, 2.85, 2.3], 0.16, 2),
        spring('spring', 'copper', [x, 1.9, 2.3], 0.42, 1.9, 4),
        // Steam comes down from here.
        drum('tank', 'copper', 'y', [nozzle[0], 3.1, nozzle[2] - 0.35], 0.5, 1.6),
        drum('tank_cap', 'gold', 'y', [nozzle[0], 3.98, nozzle[2] - 0.35], 0.4, 0.24),
      ]),
      group(`armor_${nameOf(side)}_foot`, [side * JOINT_X, ANKLE, 0], [
        // The cap covers the toes, and the plate behind it the rest.
        loft('foot_plate', 'bronze', [
          [0.45, 1.34, 2.5, -0.75], [1, 1.34, 2.45, -0.75], [1.5, 1.24, 2.05, -0.5], [2, 1.14, 1.45, -0.05], [2.3, 1, 1.2, 0.1],
        ], { x, square: 2.3, sides: 14 }),
        shift(loft('toe_cap', 'brass', [
          [0.4, 1.42, 1.25], [1, 1.42, 1.2], [1.5, 1.25, 0.95, 0.2], [1.85, 0.85, 0.6, 0.45], [1.95, 0.3, 0.25, 0.5],
        ], { square: 2.4, sides: 14 }), [x, 0, -2.2]),
        loft('sole', 'gunmetal', [[0.02, 1.36, 2.6, -0.8], [0.12, 1.48, 2.74, -0.8], [0.5, 1.48, 2.74, -0.8], [0.58, 1.38, 2.6, -0.8]], { x, square: 2.5, sides: 14 }),
        drum('nozzle_pipe', 'copper', 'y', at(1.5), 0.3, 1.2),
        // It is bolted to the side of the foot.
        box('nozzle_mount', 'gunmetal', [Math.min(x + side * 0.7, nozzle[0]), 1, 0.45], [Math.max(x + side * 0.7, nozzle[0]), 1.7, 1.05]),
        loft('nozzle', 'brass', [[0.25, 0.62], [0.35, 0.66], [0.95, 0.42], [1.15, 0.38]], { x: nozzle[0], z: nozzle[2], sides: 10 }),
        drum('glow_nozzle', 'gauntletGlow', 'y', at(0.27), 0.45, 0.14),
        ...gear('gold', [x + side * 1.4, 1.35, -0.55], 0.55, 0.3, 8),
      ]),
    ];
  });
}

/** Copper plates over the thighs, knees and shins, with a piston behind the thigh and a jet at the calf. */
export function dashLegsParts() {
  return SIDES.flatMap((side) => {
    const x = side * LEG_X;
    return [
      group(`armor_${nameOf(side)}_leg`, [side * JOINT_X, HIP, 0], [
        plate('thigh_plate', 'copper', x, [
          [8.1, 1.72, 1.85, -0.12, -78, 78], [8.4, 1.82, 1.98, -0.12, -82, 82], [10.4, 2.14, 2.3, -0.1, -84, 84], [11.2, 2.1, 2.26, -0.05, -70, 70], [11.5, 1.98, 2.12, -0.05, -56, 56],
        ]),
        plate('thigh_edge', 'gold', x, [[8.05, 1.86, 2.02, -0.12, -84, 84], [8.45, 1.94, 2.1, -0.12, -84, 84]]),
        strand('thigh_ridge', 'brass', [[x, 11.4, -2.15], [x, 10.4, -2.42], [x, 8.3, -2.12]], [0.24, 0.12], { around: [x, 0], flat: true }),
        ring('thigh_strap', 'gunmetal', x, 9.4, 0.22, 1.76, 1.92, -0.08),
        // The piston behind the thigh.
        drum('piston', 'gunmetal', 'y', [x, 10, 2.25], 0.56, 2.3),
        drum('piston_cap', 'brass', 'y', [x, 11.2, 2.25], 0.66, 0.36),
        drum('piston_cap', 'brass', 'y', [x, 8.8, 2.25], 0.66, 0.3),
        drum('piston_rod', 'steel', 'y', [x, 8.2, 2.2], 0.24, 1.2),
      ]),
      group(`armor_${nameOf(side)}_shin`, [side * JOINT_X, KNEE, 0], [
        blob('knee', 'copper', [x, KNEE + 0.05, -1.2], [1.25, 1.2, 0.85]),
        drum('knee_bolt', 'gold', 'z', [x, KNEE + 0.05, -2.05], 0.42, 0.24),
        plate('shin_plate', 'copper', x, [
          [4.6, 1.72, 1.9, 0.12, -62, 62], [4.85, 1.82, 2.02, 0.12, -80, 80], [6.3, 1.98, 2.14, 0.05, -84, 84], [6.75, 1.9, 2.05, 0.05, -70, 70],
        ]),
        plate('shin_edge', 'gold', x, [[4.55, 1.86, 2.04, 0.12, -72, 72], [4.9, 1.92, 2.12, 0.12, -80, 80]]),
        ring('shin_strap', 'gunmetal', x, 5.5, 0.22, 1.74, 1.9, 0.12),
        // The jet at the calf blows down and back.
        ...[
          loft('jet', 'brass', [[4.35, 0.62], [4.5, 0.7], [5.1, 0.5], [5.4, 0.62], [6.5, 0.62], [6.8, 0.35]], { x, z: 2.5, sides: 12 }),
          drum('glow_jet', 'furnace', 'y', [x, 4.42, 2.5], 0.5, 0.16),
          drum('jet_ring', 'gunmetal', 'y', [x, 5.95, 2.5], 0.72, 0.3),
        ],
        box('jet_mount', 'gunmetal', [x - 0.35, 5.2, 1.4], [x + 0.35, 6.2, 2.2]),
      ]),
    ];
  });
}
