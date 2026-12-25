// The healing potion. Measurements are in Blockbench units: 16 units are 1 metre.
import { drum, gear, loft, shift, strand } from './round-shapes.mjs';
import { box, group } from './shapes.mjs';

/** The inside of the bottle, from the bottom up: [height, half width]. */
const INSIDE = [[-1.5, 0.5], [-1.3, 0.66], [0.5, 0.66], [1, 0.46], [1.3, 0.3]];
const wider = (levels, by) => levels.map(([y, radius]) => [y, radius + by]);

/** The hand holds it near its foot, so that you see the drink above the fingers. */
const GRIP = [0, 0.75, 0];

/**
 * Its origin is where the hand holds it, and it stands upright. The drink is a shell around dark
 * glass, so the bottle looks empty where the drink is gone.
 */
export function potionParts() {
  return [
    loft('matte_glass', 'glass', INSIDE, { sides: 12 }),
    drum('foot', 'gold', 'y', [0, -1.6, 0], 0.82, 0.34),
    drum('shoulder_ring', 'brass', 'y', [0, 0.95, 0], 0.62, 0.2),
    loft('matte_neck', 'glass', [[1.2, 0.31], [2.2, 0.28]], { sides: 10 }),
    drum('neck_ring', 'gold', 'y', [0, 2.15, 0], 0.42, 0.26),
    // Bands of brass hold the glass.
    ...[45, 135, 225, 315].map((degrees) => {
      const turn = (degrees * Math.PI) / 180;
      const at = (y, radius) => [Math.cos(turn) * radius, y, Math.sin(turn) * radius];
      return strand('band', 'brass', [at(-1.5, 0.76), at(-0.4, 0.79), at(0.5, 0.77), at(0.95, 0.6)], 0.09, { sides: 6 });
    }),
    // A cog with a cross on the front.
    ...gear('gold', [0, -0.4, -0.8], 0.52, 0.16, 10, 'z'),
    box('matte_cross', 'white', [-0.1, -0.68, -0.99], [0.1, -0.12, -0.87]),
    box('matte_cross', 'white', [-0.28, -0.5, -0.99], [0.28, -0.3, -0.87]),

    // It shrinks towards its pivot point while you drink. That is the neck, because the bottle is upside down then.
    group('drink', [0, 1.35, 0], [loft('glow_drink', 'potion', wider(INSIDE, 0.07), { sides: 12 })]),
    // It pops off.
    group('cork', [0, 2.2, 0], [
      loft('matte_cork', 'strap', [[2.1, 0.24], [2.6, 0.32]], { sides: 10 }),
      drum('cork_cap', 'copper', 'y', [0, 2.66, 0], 0.36, 0.16),
    ]),
  ].map((part) => shift(part, GRIP));
}
