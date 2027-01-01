/** Five more cars that a round of the night train can have. Each begins at the coupling behind it, at z = 0. */
import { clockFace } from './clockParts.mjs';
import { piece } from './pieces.mjs';
import { chair, coil, gauge, glassDome, railing, spokedCog, stairs, table, wallPipe } from './towerParts.mjs';
import { wagon } from './trainCars.mjs';
import {
  balcony, BALCONY, carpet, CEILING, ceilingLamp, chassis, coupling, endWall, ENTRY, GAP, HALF, INSIDE, luggage, ROOF, sides, trunk, wallLamps,
} from './trainParts.mjs';

const BOTH_SIDES = [-1, 1];
const SHOW_ONLY = { solid: false };

/** Two rows of stoves and counters. Steam blows out of the ovens over the ways between them. */
export const kitchenCar = () => wagon('kitchen car', 36, { inside: 'plaster', floor: 'stone' }, (room, back, front) => {
  const name = 'kitchen car';
  ceilingLamp(room, [0, -8], 1.2, 16);
  ceilingLamp(room, [0, -19], 1.2, 16, '#ffb878');
  ceilingLamp(room, [0, -30], 1.2, 16);
  // Counters make you go from one side to the other.
  const counter = (x, z, [wide, deep], more = {}) => {
    room.box([x, 0, z], [wide, 1.1, deep], 'dark wood', more);
    room.box([x, 1.1, z], [wide + 0.16, 0.12, deep + 0.16], 'gold');
  };
  counter(-1.7, -10, [5.8, 1.4], { note: `${name}: counters` });
  counter(1.7, -17, [5.8, 1.4]);
  counter(-1.7, -24, [5.8, 1.4]);
  // Above each of them pans hang from a rail.
  for (const [x, z] of [[-1.7, -10], [1.7, -17], [-1.7, -24]]) {
    room.pipe([x, 4, z], 5, 'x', 0.05, 'dark bronze', SHOW_ONLY);
    for (const end of BOTH_SIDES) room.post([x + end * 2.3, 4, z], 0.04, CEILING - 4, 'dark bronze', SHOW_ONLY);
    for (const [i, along] of [-1.9, -0.9, 0.2, 1.2, 2].entries()) {
      room.pipe([x + along, 3.3, z], 0.1, 'z', 0.24 + (i % 3) * 0.07, i % 2 ? 'copper' : 'iron', SHOW_ONLY);
      room.box([x + along, 3.5, z], [0.06, 0.5, 0.05], 'dark wood', SHOW_ONLY);
    }
  }
  // What is being cooked.
  for (const [i, [x, z]] of [[-3.4, -10], [-2, -10], [0, -10], [1, -17], [2.4, -17], [3.8, -17], [-3, -24], [-0.6, -24]].entries()) {
    room.post([x, 1.22, z], 0.3 + (i % 2) * 0.08, 0.34, i % 3 ? 'copper' : 'iron', SHOW_ONLY);
    if (i % 2) room.ball([x, 1.56, z], [0.5, 0.2, 0.5], ['moss', 'red paint', 'yellow paint'][i % 3], SHOW_ONLY);
  }
  // Ovens, with steam on the side where you have to pass.
  [[1, -10], [-1, -17], [1, -24]].forEach(([side, z], i) => {
    room.box([side * 4.3, 0, z], [0.6, 2, 2], 'iron', i === 0 ? { note: `${name}: ovens that blow steam` } : {});
    room.box([side * 3.98, 0.5, z], [0.06, 0.8, 1.2], 'molten', SHOW_ONLY);
    room.post([side * 4.3, 2, z], 0.24, CEILING - 2, 'copper', SHOW_ONLY);
    room.add('jets', { kind: 'steam', at: [side * 2.7, 0.2, z], size: [2.6, 2.6, 1.3], push: [-side * 5, 1, 0], damage: 10, on: 1.1, off: 2.2, delay: i * 0.9 });
  });
  for (const side of BOTH_SIDES) room.box([side * (INSIDE - 0.25), 4.3, (back + front) / 2], [0.5, 0.1, back - front - 2], 'planks', SHOW_ONLY);
  for (let i = 0; i < 12; i++) room.post([(i % 2 ? 1 : -1) * (INSIDE - 0.25), 4.4, back - 2 - i * 2.4], 0.18, 0.4, ['clock cream', 'copper', 'rose copper'][i % 3], SHOW_ONLY);
  // The larder.
  for (const [x, z, size, material] of [[3.6, -31.6, 1.4, 'planks'], [3.8, -30, 1, 'planks'], [-3.8, -6, 1.2, 'planks']]) room.box([x, 0, z], [size, size, size], material);
  for (const [x, z] of [[-3.8, -32.2], [-3.2, -31]]) room.ball([x, 0.45, z], [1.1, 1.2, 1.1], 'canvas');
  luggage(room, [3.6, 0, -13.4], 40);
  luggage(room, [-3.7, 0, -20.6], -15, 'red leather');
  room.add('cogPiles', { note: `${name}: in the larder`, at: [3.6, 2.2, -31.6], cogs: 4 });
  room.add('enemies', { note: name, kind: 'inspector', at: [0, 1, -29], turn: 0 });
  room.add('enemies', { kind: 'mouse', at: [0.6, 1, -13.6], turn: 0 });
  room.add('enemies', { kind: 'suitcase', at: [3.4, 1, -21], turn: -60 });
});

/** An open car full of coal. You climb over the heaps while cranes swing their buckets across. */
export const coalCar = () => {
  const name = 'coal car';
  const [back, front] = [-GAP, -38];
  return piece({ to: [0, 0, front] }, (room) => {
    coupling(room, name);
    room.add('checkpoints', { at: [0, 0, back - 1], radius: 2.2 });
    // It has a floor and walls, but no roof.
    chassis(room, name, back, front, { floor: 'iron', holes: [[-HALF, HALF, back - 2.3, front + 2.3]], eaves: [0.7, 0.7] });
    endWall(room, `${name}: back wall`, back - BALCONY - 0.25, { material: 'bronze plates' });
    endWall(room, `${name}: front wall`, front + BALCONY + 0.25, { material: 'bronze plates' });
    balcony(room, back, back - BALCONY);
    balcony(room, front, front + BALCONY);
    const [from, to] = [back - BALCONY, front + BALCONY];
    const [middle, length] = [(from + to) / 2, from - to];
    for (const side of BOTH_SIDES) {
      room.box([side * 4.8, 0, middle], [0.4, 4.6, length], 'bronze plates', side < 0 ? { note: `${name}: walls` } : {});
      room.box([side * 4.8, 4.6, middle], [0.6, 0.2, length], 'gold');
      for (let z = from - 1.5; z > to; z -= 4.2) room.box([side * 5.05, 0, z], [0.2, 4.6, 0.4], 'dark bronze', SHOW_ONLY);
    }
    // Steps of coal: three heaps with gaps between them.
    const heap = (x, z, [wide, high, deep], more = {}) => {
      room.box([x, 0, z], [wide, high, deep], 'ash rock', more);
      // Lumps along its edge.
      for (let i = 0; i < 5; i++) room.ball([x - wide / 2 + 0.5 + (i * (wide - 1)) / 4, high - 0.1, z + (i % 2 ? 1 : -1) * (deep / 2 - 0.3)], [0.9, 0.6, 0.8], 'ash rock', SHOW_ONLY);
    };
    heap(0, -9, [9.2, 1.1, 2.6], { note: `${name}: heaps of coal` });
    heap(0, -11.8, [9.2, 2.2, 3]);
    heap(0, -19, [9.2, 2.2, 7.6]);
    heap(0, -26, [9.2, 2.2, 3]);
    heap(0, -28.7, [9.2, 1.1, 2.4]);
    // Buckets that swing across.
    [-17.3, -20.7].forEach((z, i) => {
      room.add('pendulums', { ...(i === 0 ? { note: `${name}: buckets that swing across` } : {}), at: [0, 9.6, z], length: 6, radius: 1.1, thickness: 1, along: 'x', swing: 40, every: 3.2, damage: 20, material: 'dark bronze', delay: i * 0.9 });
      for (const side of BOTH_SIDES) room.box([side * 4.8, 4.8, z], [0.3, 4.8, 0.3], 'dark bronze', SHOW_ONLY);
      room.box([0, 9.6, z], [10, 0.4, 0.4], 'gold', SHOW_ONLY);
      room.box([0, 2.21, z], [8.8, 0.03, 1.2], 'hazard', SHOW_ONLY);
    });
    // Shovels, and a way out of the pits between the heaps.
    for (const [x, z] of [[-4, -14.25], [-4, -23.65]]) {
      room.box([x, 0, z], [1.1, 0.9, 1.1], 'planks');
      room.post([x + 1.2, 0.1, z], 0.06, 2, 'dark wood', { ...SHOW_ONLY, turn: [0, 0, 20] });
    }
    for (const z of [-7, -14.8, -22, -31]) for (const side of BOTH_SIDES) room.ball([side * 4.4, 3.6, z], [0.4, 0.5, 0.4], 'lantern', SHOW_ONLY);
    room.lamp([0, 4.4, -8], '#ffb060', 1.1, 15);
    room.lamp([0, 5, -19], '#ffb060', 1.3, 18);
    room.lamp([0, 4.4, -31], '#ffb060', 1.1, 15);
    room.add('checkpoints', { note: 'behind the heaps', at: [0, 0, -31], radius: 2.4 });
    room.add('cogPiles', { note: `${name}: between the heaps`, at: [3.6, 0.8, -14.25], cogs: 4 });
    room.add('enemies', { note: name, kind: 'inspector', at: [0, 1, -32.4], turn: 0 });
    room.add('enemies', { kind: 'mouse', at: [-2.4, 1, -31.4], turn: 0 });
    room.add('enemies', { kind: 'mouse', at: [2.4, 1, -31.4], turn: 0 });
  });
};

/** Stalls with straw, but without any animals. Their gates make you go around them. */
export const cattleCar = () => wagon('cattle car', 36, { outside: 'rose copper', inside: 'planks', floor: 'planks', windows: false }, (room, back, front) => {
  const name = 'cattle car';
  for (const z of [-9, -19, -29]) ceilingLamp(room, [0, z], 1.1, 16, '#ffb060');
  // Fences across the car, each with its gap on the other side. They are too high to jump over.
  const fence = (x, z, wide, more = {}) => {
    for (const up of [0.3, 1, 1.7, 2.4]) room.box([x, up, z], [wide, 0.3, 0.16], 'drift wood', up < 0.5 ? more : {});
    for (let at = x - wide / 2 + 0.1; at <= x + wide / 2; at += (wide - 0.2) / 3) room.box([at, 0, z], [0.24, 2.9, 0.3], 'dark wood');
  };
  fence(-1.5, -9.4, 6.2, { note: `${name}: fences` });
  fence(1.5, -15, 6.2);
  fence(-1.5, -20.6, 6.2);
  fence(1.5, -26.2, 6.2);
  // Straw and troughs.
  for (const [i, [x, z]] of [[-3.4, -12.2], [3.4, -17.8], [-3.4, -23.4], [3.4, -29]].entries()) {
    room.box([x, 0, z], [2, 1, 1.5], 'yellow paint', i === 0 ? { note: `${name}: bales of straw` } : {});
    for (const side of BOTH_SIDES) room.box([x + side * 0.6, 0, z], [0.08, 1.03, 1.54], 'dark wood', SHOW_ONLY);
    room.ball([-x * 0.4, 0, z + 1], [2.6, 0.12, 1.8], 'bamboo', SHOW_ONLY);
  }
  for (const [x, z] of [[3.9, -7], [-3.9, -32]]) {
    room.box([x, 0, z], [1, 0.7, 2.4], 'iron');
    room.box([x, 0.66, z], [0.8, 0.06, 2.2], 'blue canvas', SHOW_ONLY);
  }
  for (const [i, z] of [-11, -17, -23, -28.6].entries()) {
    // Cow bells and lanterns along the walls.
    room.taper([(i % 2 ? 1 : -1) * (INSIDE - 0.3), 3, z], [0.5, 0.5, 0.5], [0.26, 0.26], 'gold', SHOW_ONLY);
  }
  wallLamps(room, [back - 1, front + 1]);
  luggage(room, [1, 0, -11.6], 30);
  luggage(room, [-1.4, 0, -28.8], -20, 'red leather');
  room.add('cogPiles', { note: `${name}: on the straw`, at: [-3.4, 1.8, -23.4], cogs: 4 });
  room.add('enemies', { note: name, kind: 'suitcase', at: [-1, 1, -12.4], turn: 20 });
  room.add('enemies', { kind: 'mouse', at: [1.4, 1, -18], turn: 0 });
  room.add('enemies', { kind: 'suitcase', at: [0.6, 1, -23.4], turn: -20 });
  room.add('enemies', { kind: 'mouse', at: [0, 1, -31], turn: 0 });
});

/** The money of the railway. Light beams guard the key to the vault, which is the only way through. */
export const vaultCar = () => wagon('vault car', 38, { outside: 'bronze plates', inside: 'bronze plates', floor: 'iron', windows: false, trim: 'dark bronze' }, (room, back, front) => {
  const name = 'vault car';
  const KEY = 'vault key';
  ceilingLamp(room, [0, -7], 1.2, 16);
  ceilingLamp(room, [0, -18], 1.2, 16);
  ceilingLamp(room, [0, -31], 1.4, 18);
  // The office, with a counter that is open on the right.
  room.box([-1.5, 0, -8.6], [6.2, 1.2, 0.8], 'dark wood', { note: `${name}: counter` });
  room.box([-1.5, 1.2, -8.6], [6.3, 0.12, 1], 'gold');
  for (let x = -4.4; x <= 1.4; x += 0.7) room.post([x, 1.32, -8.6], 0.04, 1.8, 'brass');
  room.box([-1.5, 3.1, -8.6], [6.3, 0.14, 0.2], 'gold');
  // Beams that turn around a post, low enough to jump over. The key is behind them.
  room.box([0, 0, -15.6], [0.7, 0.3, 0.7], 'dark bronze', { note: `${name}: post of the beams` });
  room.add('sweepers', { note: `${name}: beams to jump over`, at: [0, 0.55, -15.6], length: 4.1, beams: 2, spin: 70, damage: 15 });
  room.post([-3.4, 0, -21.6], 0.5, 1, 'dark bronze', { note: `${name}: the key stands here` });
  room.post([-3.4, 1, -21.6], 0.6, 0.1, 'gold', SHOW_ONLY);
  room.add('keys', { note: `${name}: opens the vault`, name: KEY, at: [-3.4, 1.9, -21.6], color: '#ffc24a' });
  // The door of the vault, round as they are, with a doorway in it.
  const wall = -24.6;
  const doorway = { width: 2.4, height: 2.7 };
  for (const side of BOTH_SIDES) room.box([side * (doorway.width / 2 + (INSIDE - doorway.width / 2) / 2), 0, wall], [INSIDE - doorway.width / 2, CEILING, 0.7], 'iron', side < 0 ? { note: `${name}: wall of the vault` } : {});
  room.box([0, doorway.height, wall], [doorway.width, CEILING - doorway.height, 0.7], 'iron');
  for (const [radius, thickness, material] of [[2.5, 0.24, 'gold'], [2.2, 0.1, 'copper']]) room.add('rings', { at: [0, 2.2, wall + 0.38], radius, thickness, material });
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    if (Math.sin(angle) > -0.7) room.ball([Math.cos(angle) * 2.35, 2.2 + Math.sin(angle) * 2.35, wall + 0.42], [0.24, 0.24, 0.2], 'brass', SHOW_ONLY);
  }
  room.add('doors', { note: `${name}: opens with the key`, at: [0, 0, wall], size: [doorway.width, doorway.height, 0.4], material: 'gold', key: KEY });
  // Safes along the walls.
  for (const side of BOTH_SIDES) for (const z of [-27.2, -29.4, -31.6]) {
    room.box([side * 3.9, 0, z], [1.4, 2.8, 2], 'dark bronze', side < 0 && z === -27.2 ? { note: `${name}: safes` } : {});
    for (const up of [0.2, 1.5]) {
      room.box([side * 3.18, up, z], [0.08, 1.1, 1.7], 'iron', SHOW_ONLY);
      room.pipe([side * 3.1, up + 0.55, z], 0.12, 'x', 0.24, 'gold', SHOW_ONLY);
    }
  }
  // Bars of gold.
  for (const [x, z] of [[-2.2, -34], [2.4, -34]]) for (let i = 0; i < 6; i++) room.box([x + (i % 3) * 0.5 - 0.5, i < 3 ? 0 : 0.26, z], [0.42, 0.25, 0.9], 'gold', SHOW_ONLY);
  gauge(room, [-1.9, 4.4, back - 0.02], 0.44, 'z-', -30);
  luggage(room, [3.8, 0, -20.6], 70);
  room.add('checkpoints', { at: [0, 0, -22], radius: 2 });
  room.add('cogPiles', { note: `${name}: in the vault`, at: [0, 0.8, -33], cogs: 7 });
  room.add('enemies', { note: `${name}: guards the key`, kind: 'suitcase', at: [1.6, 1, -21.6], turn: -60 });
  room.add('enemies', { note: `${name}: in the vault`, kind: 'inspector', at: [0, 1, -31], turn: 0 });
});

/** Sofas, a bar and telescopes under a glass dome. Nothing waits here, you can just enjoy the view. */
export const observationCar = () => {
  const name = 'observation car';
  const [back, front] = [-GAP, -38];
  const deck = 2.8;
  return piece({ to: [0, 0, front] }, (room) => {
    coupling(room, name);
    room.add('checkpoints', { at: [0, 0, back - 1], radius: 2.2 });
    // The roof is open below the dome.
    const dome = { z: -20, radius: 6.2 };
    const hole = [-4.4, 4.4, dome.z + 5, dome.z - 5];
    chassis(room, name, back, front, { holes: [hole] });
    sides(room, back - BALCONY, front + BALCONY, { inside: 'teal wallpaper' });
    endWall(room, `${name}: back wall`, back - BALCONY - 0.25);
    endWall(room, `${name}: front wall`, front + BALCONY + 0.25);
    balcony(room, back, back - BALCONY);
    balcony(room, front, front + BALCONY);
    glassDome(room, [0, ROOF, dome.z], [[dome.radius, 0], [5.4, 1.8], [3.4, 3.2], [0.2, 3.9]], undefined, { more: { note: `${name}: glass dome` } });
    room.add('rings', { at: [0, ROOF + 0.05, dome.z], radius: dome.radius, thickness: 0.24, material: 'gold', turn: [90, 0, 0] });

    // You go up to a deck below the dome, and down again on the other side.
    const from = dome.z + 4.6;
    stairs(room, [0, 0, from + 4], 'z-', { rise: deck, note: `${name}: stairs to the deck` });
    stairs(room, [0, 0, dome.z - 8.6], 'z+', { rise: deck });
    room.box([0, 0, dome.z], [2 * INSIDE, deck, 9.2], 'dark wood', { note: `${name}: deck below the dome` });
    room.box([0, deck, dome.z], [7, 0.03, 7], 'blue canvas', SHOW_ONLY);
    for (const end of BOTH_SIDES) {
      const z = dome.z + end * 4.5;
      for (const side of BOTH_SIDES) {
        railing(room, deck, [Math.min(side * 1.4, side * 4.5), z], [Math.max(side * 1.4, side * 4.5), z]);
        room.box([side * 3, 0.4, dome.z + end * 4.62], [2.4, 1.9, 0.06], 'teal wallpaper', SHOW_ONLY);
      }
    }
    // A model of the sky hangs in the middle.
    room.ball([0, deck + 4.6, dome.z], [1.1, 1.1, 1.1], 'lantern', SHOW_ONLY);
    for (const [radius, tilt] of [[1.2, 18], [1.8, -14], [2.4, 8]]) room.add('rings', { at: [0, deck + 4.6, dome.z], radius, thickness: 0.05, material: 'gold', turn: [90 + tilt, 0, tilt] });
    for (const [x, y, z, size, material] of [[1.2, 0.3, 0.2, 0.3, 'copper'], [-1.3, 0.3, 1.2, 0.4, 'teal paint'], [0.5, -0.2, -2.3, 0.5, 'rose copper']]) room.ball([x, deck + 4.6 + y, dome.z + z], [size, size, size], material, SHOW_ONLY);
    for (const side of BOTH_SIDES) {
      // Telescopes that look out.
      room.post([side * 3.4, deck, dome.z + 1.6], 0.12, 1.3, 'brass', side < 0 ? { note: `${name}: telescopes` } : {});
      room.pipe([side * 3.5, deck + 1.45, dome.z + 1.6], 1.6, 'x', 0.16, 'copper', SHOW_ONLY);
      room.pipe([side * 4.3, deck + 1.45, dome.z + 1.6], 0.3, 'x', 0.22, 'gold', SHOW_ONLY);
      chair(room, [side * 3.2, deck, dome.z - 1.6], side * -90, 'carpet');
      // Sofas at the back.
      room.box([side * 3.9, 0, -7.6], [1.2, 0.55, 3.2], 'carpet');
      room.box([side * 4.4, 0.55, -7.6], [0.3, 0.7, 3.2], 'carpet');
    }
    // The bar at the front.
    room.box([-3.2, 0, -32], [1, 1.15, 4], 'dark wood', { note: `${name}: bar` });
    room.box([-3.2, 1.15, -32], [1.2, 0.12, 4.2], 'gold');
    for (const [i, z] of [-30.8, -31.6, -32.4, -33.2].entries()) {
      room.post([-3.2, 1.27, z], 0.1, 0.44, ['copper', 'teal paint', 'rose copper', 'brass'][i], SHOW_ONLY);
      room.post([-2, 0, z], 0.28, 0.7, 'red canvas', SHOW_ONLY);
    }
    table(room, [3.4, 0, -32.4], [1.6, 1.6], 'dark wood');
    clockFace(room, [-3, 4.6, front + ENTRY + 0.02], 0, 0.6);
    carpet(room, back - ENTRY, -11.4);
    carpet(room, -28.8, front + ENTRY);
    ceilingLamp(room, [0, -7.6], 1.2, 16);
    ceilingLamp(room, [0, -31.6], 1.2, 16);
    room.lamp([0, deck + 4, dome.z], '#ffd8a0', 1.5, 18);
    room.add('checkpoints', { at: [0, deck, dome.z], radius: 2.2 });
    room.add('cogPiles', { note: `${name}: behind the bar`, at: [-4.1, 0.8, -32], cogs: 4 });
  });
};
