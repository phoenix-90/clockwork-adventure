/** The first six cars of the night train that a round can have. Each begins at the coupling behind it, at z = 0. */
import { piece } from './pieces.mjs';
import { bookshelf, chair, chandelier, coil, gauge, stairs } from './towerParts.mjs';
import {
  balcony, car, carpet, CEILING, ceilingLamp, chassis, coupling, endWall, ENTRY, GAP, HALF, INSIDE, luggage, ROOF, sides, trunk, wallLamps,
} from './trainParts.mjs';

const BOTH_SIDES = [-1, 1];
const SHOW_ONLY = { solid: false };

/** A car of this length, with the coupling behind it. `fill` gets where its inside begins and ends. */
export function wagon(note, length, look, fill) {
  const [back, front] = [-GAP, -GAP - length];
  return piece({ to: [0, 0, front] }, (room) => {
    coupling(room, note);
    car(room, note, back, front, look);
    room.add('checkpoints', { at: [0, 0, back - 1], radius: 2.2 });
    fill(room, back - ENTRY, front + ENTRY);
  });
}

/** A table for two at the window, with a white cloth. */
export function diningTable(room, x, z) {
  room.box([x, 0, z], [0.5, 0.86, 0.5], 'dark wood');
  room.box([x, 0.86, z], [2, 0.12, 1.5], 'plaster');
  room.box([x, 0.5, z], [2.06, 0.4, 1.56], 'plaster', SHOW_ONLY);
  room.ball([x + 0.1, 1.24, z], [0.2, 0.3, 0.2], 'lantern', SHOW_ONLY);
  room.post([x + 0.1, 0.98, z], 0.14, 0.14, 'gold', SHOW_ONLY);
  for (const side of BOTH_SIDES) {
    room.post([x - 0.3, 0.98, z + side * 0.45], 0.2, 0.03, 'clock cream', SHOW_ONLY);
    chair(room, [x, 0, z + side * 1.35], side > 0 ? 180 : 0, 'carpet');
  }
}

/** A fight between tables, under chandeliers. */
export const diningCar = () => wagon('dining car', 34, { inside: 'wine wallpaper' }, (room, back, front) => {
  carpet(room, back, front + 6);
  for (const z of [-8, -13.4, -18.8, -24.2]) for (const side of BOTH_SIDES) diningTable(room, side * 3.3, z);
  chandelier(room, [0, 4.3, -10.7], CEILING, { radius: 1, brightness: 1.3, range: 18 });
  chandelier(room, [0, 4.3, -21.5], CEILING, { radius: 1, brightness: 1.3, range: 18 });
  wallLamps(room, [back - 0.6, -16, front + 1]);
  // The kitchen is behind a counter, and the way goes past it.
  room.box([-2, 0, -28.4], [5.2, 1.15, 0.9], 'dark wood', { note: 'dining car: counter' });
  room.box([-2, 1.15, -28.4], [5.4, 0.12, 1.1], 'gold');
  for (const x of [-4, -2.8, -1.4]) room.post([x, 1.27, -28.4], 0.16, 0.5, 'copper', SHOW_ONLY);
  room.box([-3.4, 0, -32.6], [2.2, 1.3, 1.2], 'iron');
  room.box([-3.4, 0.35, -31.98], [1.1, 0.6, 0.06], 'molten', SHOW_ONLY);
  for (const x of [-3.9, -2.9]) room.post([x, 1.3, -32.6], 0.34, 0.4, 'copper', SHOW_ONLY);
  luggage(room, [3.9, 0, -29.6], 70);
  luggage(room, [3.7, 0, -5.2], 10);
  room.add('cogPiles', { note: 'dining car: in the kitchen', at: [-1.2, 1, -31], cogs: 4 });
  room.add('enemies', { note: 'dining car', kind: 'inspector', at: [0, 1, -22.6], turn: 0 });
  room.add('enemies', { kind: 'mouse', at: [0.6, 1, -15], turn: 0 });
  room.add('enemies', { kind: 'suitcase', at: [3.4, 1, -30.8], turn: -40 });
});

/** You climb up the trunks to a key. Some of the suitcases bite. */
export const luggageCar = () => wagon('luggage car', 34, { inside: 'planks', floor: 'planks', windows: false, lock: { key: 'luggage key' } }, (room, back, front) => {
  ceilingLamp(room, [-1.6, -10], 1.2, 17);
  ceilingLamp(room, [0, -25], 1.3, 18);
  // Steps of trunks: 1.2, 2.4 and 3.4 metres high.
  trunk(room, [3.3, 0, -10], [2.6, 1.2, 2.4], 'leather', { note: 'luggage car: the way up to the key' });
  trunk(room, [3.3, 0, -13.4], [2.6, 1.2, 2.6], 'red leather');
  trunk(room, [3.4, 1.2, -13.4], [2.2, 1.2, 2.4], 'leather');
  trunk(room, [3.3, 0, -17], [2.6, 1.7, 2.8], 'leather');
  trunk(room, [3.3, 1.7, -17], [2.4, 1.7, 2.6], 'red leather');
  room.add('keys', { note: 'luggage car: on the highest stack', name: 'luggage key', at: [3.3, 4.2, -17], color: '#ffc24a' });
  // More of them, as walls to fight around.
  trunk(room, [-3.2, 0, -7.4], [2.6, 1.5, 2.2], 'red leather');
  trunk(room, [-3.3, 1.5, -7.4], [1.8, 1, 1.6], 'leather');
  trunk(room, [-3.4, 0, -15.6], [2.2, 2, 3], 'leather');
  trunk(room, [-3.4, 2, -15.6], [2, 1.3, 2.2], 'red leather');
  trunk(room, [1.6, 0, -23], [3, 1.3, 1.6], 'leather');
  trunk(room, [-3.2, 0, -26.8], [2.6, 1.6, 2], 'red leather');
  for (const [x, z, turn, material] of [[-1.6, -11.6, 25, 'leather'], [-3.9, -12, -30, 'red leather'], [3.9, -20.6, 80, 'leather'], [-2, -20, 5, 'red leather'], [3.8, -26.4, -15, 'leather'], [-1.4, -29.4, 60, 'leather'], [2.4, -30, 20, 'red leather']]) {
    luggage(room, [x, 0, z], turn, material);
  }
  luggage(room, [-3.9, 0.45, -12], -20);
  luggage(room, [1, 1.3, -23], 12, 'red leather');
  luggage(room, [-3.2, 1.6, -26.8], -8);
  for (const side of BOTH_SIDES) room.box([side * (INSIDE - 0.3), 4.5, (back + front) / 2], [0.6, 0.1, back - front - 1], 'grate', SHOW_ONLY);
  room.add('cogPiles', { note: 'luggage car: on a stack', at: [-3.4, 4, -15.6], cogs: 4 });
  room.add('enemies', { note: 'luggage car', kind: 'suitcase', at: [-1, 1, -14], turn: 10 });
  room.add('enemies', { kind: 'suitcase', at: [-0.8, 1, -21.6], turn: -25 });
  room.add('enemies', { kind: 'suitcase', at: [1.2, 1, -28], turn: 15 });
});

/** A belt that wants to take you back, under hammers that stamp letters. Then the room where they are sorted. */
export const mailCar = () => wagon('mail car', 40, { inside: 'teal wallpaper', floor: 'dark wood' }, (room, back, front) => {
  ceilingLamp(room, [0, -7], 1.1, 16);
  ceilingLamp(room, [0, -21], 1.1, 16);
  ceilingLamp(room, [0, -34], 1.2, 17);
  const [first, last] = [-7.6, -27.6];
  const middle = (first + last) / 2;
  room.add('belts', { note: 'mail car: against you', at: [0, 0, middle], size: [4, 0.14, first - last], speed: [0, 3.5], material: 'rubber' });
  // Shelves full of letters on both sides.
  for (const side of BOTH_SIDES) {
    room.box([side * 3.3, 0, middle], [2.6, 3, first - last], 'dark wood', side < 0 ? { note: 'mail car: shelves beside the belt' } : {});
    room.box([side * 3.3, 3, middle], [2.8, 0.14, first - last + 0.2], 'gold');
    for (let i = 0; i < 6; i++) room.box([side * 1.98, 0.5, first - 1.8 - i * 3.3], [0.08, 2.1, 2.5], 'books', SHOW_ONLY);
    room.box([side * 2.03, 0, middle], [0.1, 0.3, first - last], 'hazard', SHOW_ONLY);
  }
  [-12, -17.6, -23.2].forEach((z, i) => {
    room.add('hammers', { ...(i === 0 ? { note: 'mail car: they stamp the letters' } : {}), at: [0, 0.14, z], size: [3.9, 1.5, 2], material: 'iron', rise: 2.9, every: 3, delay: i * 0.8, damage: 30, hangsFrom: CEILING - 0.14 });
  });
  for (const [x, y, z, turn] of [[-0.7, 0.14, -9, 20], [0.8, 0.14, -14.6, -30], [0.2, 0.14, -20, 60], [-0.6, 0.14, -26, 10]]) room.box([x, y, z], [0.5, 0.03, 0.34], 'plaster', { ...SHOW_ONLY, turn: [0, turn, 0] });
  // Sacks and a desk.
  for (const [x, z, size] of [[-3.8, -29, 1.3], [-3.4, -30.2, 1], [3.9, -36.6, 1.2]]) room.ball([x, size * 0.4, z], [size, size, size], 'canvas');
  room.box([-3.6, 0, -34.4], [1.6, 1, 3], 'dark wood');
  room.box([-3.6, 1, -34.4], [1.8, 0.1, 3.2], 'planks');
  for (const [x, z] of [[-3.8, -33.6], [-3.4, -34.8]]) room.box([x, 1.1, z], [0.5, 0.26, 0.4], 'plaster', SHOW_ONLY);
  luggage(room, [3.8, 0, -29.6], 80);
  room.add('cogPiles', { note: 'mail car: on the shelves', at: [3.3, 3.7, -18], cogs: 4 });
  room.add('enemies', { note: 'mail car', kind: 'inspector', at: [0.6, 1, -35], turn: 0 });
  room.add('enemies', { kind: 'mouse', at: [-1.4, 1, -32], turn: 0 });
  room.add('enemies', { kind: 'suitcase', at: [3.4, 1, -31.6], turn: -30 });
});

/** Around a boiler, through jets of steam, to two valves that open the door together. */
export const boilerCar = () => wagon('boiler car', 38, { outside: 'rose copper', inside: 'bronze plates', floor: 'iron', windows: false, trim: 'dark bronze', lock: { switches: ['left valve', 'right valve'] }, }, (room, back, front) => {
  ceilingLamp(room, [0, -7], 1.2, 16, '#ffb060');
  ceilingLamp(room, [0, -31], 1.3, 18, '#ffb060');
  room.lamp([0, 4.8, -19], '#ff8a3c', 1.3, 17);
  const [first, last] = [-10.4, -27.6];
  const middle = (first + last) / 2;
  room.box([0, 0, middle], [2.6, 1, first - last], 'dark bronze', { note: 'boiler car: the boiler, with a way on both sides' });
  room.pipe([0, 2.4, middle], first - last, 'z', 1.7, 'copper');
  for (const z of [first - 0.5, -15, middle, -23, last + 0.5]) room.pipe([0, 2.4, z], 0.4, 'z', 1.8, 'brass', SHOW_ONLY);
  room.pipe([0, 2.4, first + 0.05], 0.3, 'z', 1.2, 'dark bronze', SHOW_ONLY);
  room.pipe([0, 2.4, first + 0.16], 0.3, 'z', 0.7, 'molten', SHOW_ONLY);
  for (const z of [-14, -24]) room.post([0, 4, z], 0.5, CEILING - 4, 'copper', SHOW_ONLY);
  gauge(room, [-1, 4.7, back - 0.02], 0.5, 'z-', 30);
  // Steam from pipes in the floor, one after the other on each side.
  const jets = [[-1, -13.4, 0], [-1, -23.6, 1.4], [1, -16.4, 0.7], [1, -25.6, 2.1]];
  jets.forEach(([side, z, delay], i) => {
    room.add('jets', { ...(i === 0 ? { note: 'boiler car: steam beside the boiler' } : {}), kind: 'steam', at: [side * 3.1, 0, z], size: [2.9, 3.4, 1], push: [0, 5, 0], damage: 10, on: 1.1, off: 2.2, delay });
    room.box([side * 3.1, 0, z], [2.8, 0.06, 0.9], 'grate', SHOW_ONLY);
  });
  room.add('switches', { note: 'boiler car: both open the door', name: 'left valve', kind: 'button', at: [-INSIDE, 1.6, -19], turn: 90 });
  room.add('switches', { name: 'right valve', kind: 'button', at: [INSIDE, 1.6, -21.4], turn: -90 });
  for (const side of BOTH_SIDES) {
    room.pipe([side * 4.2, 4.6, (back + front) / 2], back - front - 1, 'z', 0.22, 'copper', SHOW_ONLY);
    room.pipe([side * 4.3, 4.05, (back + front) / 2], back - front - 1, 'z', 0.13, 'brass', SHOW_ONLY);
    coil(room, [side * 3.8, 0, -6], 0.6, 2.4);
  }
  room.box([-3.7, 0, -34.6], [1.7, 1.2, 2.2], 'dark wood');
  room.ball([-3.7, 1.2, -34.6], [1.6, 0.8, 2], 'ash rock', SHOW_ONLY);
  room.add('cogPiles', { note: 'boiler car: on the boiler', at: [0, 4.7, -19], cogs: 4 });
  room.add('enemies', { note: 'boiler car', kind: 'inspector', at: [0, 1, -32], turn: 0 });
  room.add('enemies', { kind: 'mouse', at: [-2.8, 1, -30.4], turn: 0 });
  room.add('enemies', { kind: 'mouse', at: [2.8, 1, -30.4], turn: 0 });
});

/** Up some stairs, over the roofs of two cars below the signals, and down through a hatch. */
export const roofRun = () => {
  const note = 'roof run';
  const [first, second] = [[-GAP, -31], [-34, -59]];
  const front = second[1];
  const hatch = [-3.4, 3.4, -51, front + ENTRY];
  return piece({ to: [0, 0, front] }, (room) => {
    coupling(room, note);
    room.add('checkpoints', { at: [0, 0, -GAP - 1], radius: 2.2 });
    const look = { inside: 'wine wallpaper', windows: false };
    // The first car has stairs up to its roof, and the second one a hatch.
    const hole = stairs(room, [2.9, 0, -4.7], 'z-', { rise: ROOF, holeFrom: 3.6, note: `${note}: stairs up to the roof` });
    chassis(room, `${note}, first car`, first[0], first[1], { eaves: [0.7, 0], holes: [[hole[0], INSIDE, hole[3], hole[2]]] });
    sides(room, first[0] - 1.8, first[1], look);
    endWall(room, `${note}: back wall`, first[0] - 1.8 - 0.25);
    balcony(room, first[0], first[0] - 1.8);
    room.box([0, 0, -15.2], [2 * INSIDE, CEILING, 0.4], 'wine wallpaper', { note: `${note}: nobody gets further below` });
    // Both walls at the gap are flush with the floors, so that nobody can get stuck between the cars.
    room.box([0, 0, first[1] + 0.2], [2 * HALF, CEILING, 0.4], 'midnight plates');
    chassis(room, `${note}, second car`, second[0], second[1], { eaves: [0, 0.7], holes: [hatch] });
    sides(room, second[0], second[1] + 1.8, look);
    room.box([0, 0, second[0] - 0.2], [2 * HALF, CEILING, 0.4], 'midnight plates');
    room.box([0, 0, hatch[2] + 0.2], [2 * INSIDE, CEILING, 0.4], 'wine wallpaper', { note: `${note}: the small room below the hatch` });
    endWall(room, `${note}: front wall`, second[1] + 1.8 + 0.25);
    balcony(room, second[1], second[1] + 1.8);
    room.box([0, -1.2, -32.5], [1.4, 0.6, 4], 'iron', SHOW_ONLY);
    room.add('checkpoints', { note: 'at the top of the stairs', at: [2.9, ROOF, -15], radius: 2 });
    room.add('checkpoints', { note: 'behind the gap', at: [0, ROOF, -38], radius: 3 });
    ceilingLamp(room, [-2.4, -9], 1.1, 14);
    room.lamp([0, 4, -53], '#ffc878', 1.1, 13);
    wallLamps(room, [-7, -12]);
    luggage(room, [-3.6, 0, -13.6], 15);
    luggage(room, [-3.4, 0, -12], -35, 'red leather');
    // Vents and chimneys that you run around. The hatch has a golden rim.
    for (const [x, z] of [[-2.2, -19], [2.4, -23], [-2.8, -27.4], [2, -41], [-2.6, -44.6]]) {
      room.post([x, ROOF, z], 0.7, 1, 'dark bronze');
      room.taper([x, ROOF + 1, z], [1.7, 0.5, 1.7], [0.3, 0.3], 'copper');
      room.post([x, ROOF, z], 0.85, 0.16, 'gold', SHOW_ONLY);
    }
    for (const [back, end] of [[-14.6, first[1]], [second[0], -50.4]]) {
      for (const side of BOTH_SIDES) room.box([side * (HALF - 0.12), ROOF, (back + end) / 2], [0.24, 0.12, back - end], 'gold', SHOW_ONLY);
      room.box([0, ROOF, (back + end) / 2], [1.6, 0.05, back - end - 1], 'grate', SHOW_ONLY);
    }
    for (const z of [first[1] + 0.17, second[0] - 0.17]) room.box([0, ROOF, z], [2 * HALF, 0.06, 0.3], 'hazard', SHOW_ONLY);
    for (const side of BOTH_SIDES) room.box([side * 3.5, ROOF, (hatch[2] + hatch[3]) / 2], [0.2, 0.14, hatch[2] - hatch[3]], 'hazard', SHOW_ONLY);
    room.box([0, ROOF, hatch[2] + 0.1], [7.2, 0.14, 0.2], 'hazard', SHOW_ONLY);
    room.add('signals', { note: 'jump over the low beams, duck under the high ones', at: [0, ROOF, -32.4], length: 38, width: 12.6, every: 44, low: 0.55, high: 1.74, order: ['jump', 'duck', 'jump', 'jump', 'duck'], damage: 15 });
    room.add('cogPiles', { note: `${note}: beside the stairs`, at: [-3.6, 1, -9.6], cogs: 4 });
    room.add('enemies', { note, kind: 'mouse', at: [0, ROOF + 0.6, -24], turn: 0 });
    room.add('enemies', { kind: 'mouse', at: [-1, ROOF + 0.6, -42], turn: 0 });
    room.add('enemies', { kind: 'mouse', at: [1.4, ROOF + 0.6, -46], turn: 0 });
  });
};

/** Everybody sleeps here. No enemies. */
export const sleepingCar = () => wagon('sleeping car', 32, { inside: 'teal wallpaper' }, (room, back, front) => {
  const [x, inner] = [2.6, 1];
  carpet(room, back, front, x, 2.2);
  ceilingLamp(room, [x, -10], 0.8, 15, '#ffb878');
  ceilingLamp(room, [x, -25], 0.8, 15, '#ffb878');
  // Four small rooms with two beds each, open to the corridor behind curtains.
  const long = (back - front) / 4;
  for (let i = 0; i < 4; i++) {
    const from = back - i * long;
    if (i > 0) {
      room.box([(inner - INSIDE) / 2, 0, from], [INSIDE + inner, CEILING, 0.2], 'dark wood', i === 1 ? { note: 'sleeping car: walls between the beds' } : {});
      room.box([inner, 0, from], [0.2, CEILING, 0.5], 'gold', SHOW_ONLY);
    }
    const z = from - long / 2;
    for (const [y, cloth] of [[0.35, 'carpet'], [2.25, 'blue canvas']]) {
      room.box([-3.4, y, z], [2, 0.3, long - 1.2], 'dark wood');
      room.box([-3.4, y + 0.3, z], [1.9, 0.2, long - 1.3], 'plaster');
      room.box([-3.4, y + 0.42, z - 0.7], [1.94, 0.14, long - 2.9], cloth, SHOW_ONLY);
      room.ball([-3.4, y + 0.6, z + long / 2 - 1.1], [1.2, 0.36, 0.7], 'plaster', SHOW_ONLY);
    }
    for (const end of BOTH_SIDES) room.box([-2.36, 0, z + end * (long / 2 - 0.7)], [0.12, 3.2, 0.12], 'gold', SHOW_ONLY);
    room.box([inner, CEILING - 1, z], [0.12, 1, long], 'dark wood', SHOW_ONLY);
    for (const end of BOTH_SIDES) room.box([inner, 0.1, z + end * (long / 2 - 0.6)], [0.16, CEILING - 1.1, 0.9], 'red canvas', SHOW_ONLY);
    luggage(room, [-1, 0, from - 1.2], i * 40, i % 2 ? 'red leather' : 'leather');
  }
  bookshelf(room, [-1.6, 0, front + 0.36], 1.6, 2.6, 'z+');
  room.add('cogPiles', { note: 'sleeping car: on a bed', at: [-3.4, 3.2, -19], cogs: 5 });
});
