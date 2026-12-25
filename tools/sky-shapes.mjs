// The balloon mine of the sky fleet. The harpooner is in captain-shapes.mjs.
// Measurements are in Blockbench units: 16 units are 1 metre.
// Models look towards -Z. x is right, y is up.
import { blob, loft, strand } from './round-shapes.mjs';
import { box, group, rod, wheel } from './shapes.mjs';

const turns = (count, start = 0) => Array.from({ length: count }, (_, i) => start + (i / count) * Math.PI * 2);
/** Cloth and leather do not shine. */
const softLoft = (name, ...rest) => loft(`matte_${name}`, ...rest);

/** Height and half width of the balloon, from its neck to its top. */
const BAG = [[-3.4, 1.6], [-2, 3.6], [0.4, 6.6], [3.4, 8.8], [6.6, 9.4], [9.8, 8.4], [12.4, 6], [14.2, 3], [14.8, 0.8]];

/** A line up the outside of the balloon. */
const seam = (turn, out) => BAG.map(([y, radius]) => [Math.cos(turn) * (radius + out), y, Math.sin(turn) * (radius + out)]);

const BOMB = [0, -10.2, 0];
const onBomb = (turn, height, reach) => [
  BOMB[0] + Math.cos(turn) * Math.cos(height) * reach,
  BOMB[1] + Math.sin(height) * reach,
  BOMB[2] + Math.sin(turn) * Math.cos(height) * reach,
];

/** A balloon of red cloth that carries an iron bomb with spikes. Its centre is the middle of both. */
export const balloonMineParts = [
  // The game makes this bigger while the mine ticks.
  group('bag', [0, -3.4, 0], [
    softLoft('bag', 'mineCloth', BAG, { sides: 16 }),
    // Every second strip of cloth is lighter.
    ...turns(4, 0.4).map((turn) => strand('matte_strip', 'white', seam(turn, 0.02), [1.7, 0.16], { flat: true, steps: 1 })),
    ...turns(4, 0.4 + Math.PI / 4).map((turn) => strand('rib', 'copper', seam(turn, 0.15), [0.32, 0.28], { flat: true, steps: 1, sides: 6 })),
    ...wheel('cap', 'brass', 'y', [0, 14.9, 0], 1.7, 0.7),
    ...wheel('neck', 'brass', 'y', [0, -3.3, 0], 2.1, 1.1),
  ]),
  ...turns(4, 0.4 + Math.PI / 4).map((turn) =>
    rod('rope', 'agedBrass', [Math.cos(turn) * 2, -3.6, Math.sin(turn) * 2], [Math.cos(turn) * 3, -7.4, Math.sin(turn) * 3], 0.4),
  ),
  blob('bomb', 'darkIron', BOMB, 4.4, {}, 14),
  ...wheel('bomb_band', 'copper', 'y', BOMB, 4.6, 1),
  ...wheel('bomb_top', 'brass', 'y', [0, -6, 0], 2.2, 0.9),
  ...[
    ...turns(6).map((turn) => [turn, 0]),
    ...turns(4, 0.5).map((turn) => [turn, 0.8]),
    ...turns(4, 0.5).map((turn) => [turn, -0.8]),
    [0, -Math.PI / 2],
  ].flatMap(([turn, height]) => [
    rod('spike_foot', 'copper', onBomb(turn, height, 4), onBomb(turn, height, 4.9), 1.5),
    rod('spike', 'steel', onBomb(turn, height, 4.8), onBomb(turn, height, 6.2), 0.7),
  ]),
  // The game lets these blink.
  group('lamps', [0, -8, 0], turns(4, Math.PI / 6).map((turn) => {
    const [x, y, z] = onBomb(turn, 0.42, 4.5);
    return blob('glow_lamp', 'enemyLaser', [x, y, z], 0.95, {}, 8);
  })),
  group('rotor_top', [0, -5, 0], turns(3).map((turn) =>
    box('blade', 'agedBrass', [1, -5.1, -0.7], [5.2, -4.9, 0.7], { origin: [0, -5, 0], rotation: [24, (turn * 180) / Math.PI, 0] }),
  )),
];
