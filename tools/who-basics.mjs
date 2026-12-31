// What the heads and hands of all characters are made with. See robot-shapes.mjs.
import { loft, torus } from './round-shapes.mjs';
import { group } from './shapes.mjs';

export const HEAD = [0, 23, 0];
export const SKULL = { square: 2.2, sides: 18 };

export const forWho = (names, pivot, parts) => group(`who_${names.join('_')}`, pivot, parts);
export const ROBOTS = ['detective', 'butler', 'knight', 'stoker', 'doll', 'owl', 'lantern', 'jester'];
export const HUMANS = ['adventurer', 'stranger', 'doctor', 'pirate'];
export const metal = (name, pivot, parts) => group(`metal_${name}`, pivot, parts);
export const eyes = (name, parts) => group(`eyes_${name}`, HEAD, parts);

/** A neck of rings around a pipe. */
export const neck = (wide) => [
  loft('neck', 'gunmetal', [[21.8, wide + 0.25, wide + 0.2, 0.2], [23, wide, wide, 0.1], [24.8, wide, wide, 0.1]], { sides: 12 }),
  ...[22.6, 23.05, 23.5].map((y) => torus('neck_ring', 'armBrass', 'y', [0, y, 0.12], wide + 0.05, 0.16, 0.13, { sides: 14 })),
];
