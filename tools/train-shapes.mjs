// The big brake of the night train.
// Measurements are in Blockbench units: 16 units are 1 metre.
// It looks towards -Z, where you stand when you pull it. The origin is on the floor.
import { blob, drum, gear, loft, strand } from './round-shapes.mjs';
import { box, group, rod } from './shapes.mjs';

const SIDES = [-1, 1];
/** What the lever turns around. */
const AXLE = [0, 7, 0];
/** It leans away from you until it is pulled. */
const LEAN = 7;
const TOP = 31;

export const brakeParts = [
  box('foot', 'inspectorDark', [-8, 0, -9], [8, 1.4, 9]),
  box('foot_rim', 'inspectorBrass', [-8.4, 1.2, -9.4], [8.4, 2, 9.4]),
  ...SIDES.flatMap((x) => SIDES.map((z) => drum('bolt', 'inspectorGold', 'y', [x * 6.8, 2.2, z * 7.8], 0.7, 0.7))),
  // Two cheeks with the axle between them, and an arc with teeth that the lever runs along.
  ...SIDES.map((side) => loft('cheek', 'inspectorCopper', [[1.6, 1.1, 5.6], [6, 1, 4], [10.4, 0.8, 2]], { x: side * 3.4, square: 3, sides: 12 })),
  drum('axle', 'inspectorGold', 'x', AXLE, 1.5, 11),
  ...gear('inspectorBrass', [5.6, 7, 0], 3.4, 1.1, 12, 'x'),
  ...gear('inspectorBrass', [-5.6, 7, 0], 3.4, 1.1, 12, 'x'),
  strand('arc', 'inspectorDark', [[0, 9, -9], [0, 14, -6.6], [0, 16.4, 0], [0, 14, 6.6], [0, 9, 9]], 0.8, { steps: 4 }),
  group('lamp', [0, 3, -9], [drum('glow_lamp', 'plain', 'z', [0, 5.4, -8.4], 2, 1.4), ...SIDES.map((side) => blob('glow_lamp_side', 'plain', [side * 5.6, 3.2, -8.2], 1.1, {}, 8))]),
  drum('lamp_ring', 'inspectorBrass', 'z', [0, 5.4, -7.9], 2.6, 1.4),
  box('lamp_foot', 'inspectorDark', [-1.4, 1.6, -8.2], [1.4, 4, -6.6]),
  group('lever', AXLE, [
    rod('bar', 'inspectorSteel', AXLE, [0, TOP - 5, LEAN - 1.4], 2.2, 1.5),
    drum('hub', 'inspectorBrass', 'x', AXLE, 2.6, 3.4),
    rod('rod', 'inspectorCopper', [0, 10, -0.6], [0, TOP - 6, LEAN - 3.6], 0.6),
    drum('collar', 'inspectorGold', 'y', [0, TOP - 5.6, LEAN - 1.6], 1.7, 1.2),
    // A red grip that is easy to see from afar.
    strand('matte_grip', 'caseTongue', [[0, TOP - 5, LEAN - 1.5], [0, TOP - 1, LEAN - 0.4], [0, TOP + 3.4, LEAN + 0.8]], [[1.3, 1.3], [1.9, 1.9], [1.4, 1.4]], { steps: 3 }),
    blob('grip_ball', 'inspectorGold', [0, TOP + 4.4, LEAN + 1.1], 1.7, {}, 10),
  ]),
];
