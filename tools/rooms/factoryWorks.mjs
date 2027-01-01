/** Five more halls of the foundry. You come in at z = 0 and walk towards -z. */
import { MathUtils } from 'three';
import { crate, hall, molten } from './factory.mjs';
import { lastWall, shores } from './factoryHalls.mjs';
import { piece } from './pieces.mjs';

const LAVA = -7;
const CEILING = 14;
const BOTH_SIDES = [-1, 1];
const SHOW_ONLY = { solid: false };

/** A boiler with a pipe up to the ceiling. */
function boiler(room, x, z, radius, height, more = {}) {
  room.post([x, 0, z], radius, height, 'copper', more);
  for (const share of [0.2, 0.8]) room.post([x, height * share, z], radius + 0.14, 0.26, 'brass', SHOW_ONLY);
  room.post([x, height, z], radius * 0.3, CEILING - height, 'iron');
}

/** A cog on a side wall, open between its spokes. */
function wallCog(room, side, [y, z], radius, spin, material, more = {}) {
  room.add('cogs', { ...more, at: [side * 13.6, y, z], radius, teeth: Math.round(radius * 5), thickness: 0.5, spokes: 6, turn: [0, 90, 0], spin, material });
}

/** Belts that run under presses. At the end you choose: fast and under the presses, or against the belt and through steam. */
export function buildRollingMill() {
  const name = 'rolling mill';
  return piece({ to: [0, 0, -47] }, molten(0, -47), (room) => {
    hall(room, `${name}: walls and ceiling`, 0, -46, [-5, -23, -41]);
    shores(room, name, [0, -8], [-38, -46]);
    const press = (x, z, width, more = {}) => {
      room.add('hammers', { ...more, at: [x, 0, z], size: [width, 2.4, 2], material: 'iron', rise: 5, every: 3.2, damage: 30, hangsFrom: 11 });
      for (const side of BOTH_SIDES) room.box([x + side * (width / 2 + 0.9), LAVA, z], [0.7, 18, 1.2], 'brass');
      room.box([x, 11, z], [width + 2.5, 1, 1.4], 'brass');
    };
    /** Rollers at both ends of a belt. */
    const rollers = (x, width, ends) => {
      for (const z of ends) room.pipe([x, -0.36, z], width + 0.9, 'x', 0.34, 'iron', SHOW_ONLY);
    };

    room.add('belts', { note: `${name}: the first belt, with you`, at: [0, -0.6, -14], size: [5, 0.6, 12], speed: [0, -4], material: 'rubber' });
    rollers(0, 5, [-8.1, -19.9]);
    press(0, -11.6, 4.8, { note: `${name}: presses over the first belt` });
    press(0, -16.6, 4.8);
    room.box([0, -6, -22.5], [18, 6, 5], 'grate', { note: `${name}: here you choose` });
    room.add('belts', { note: `${name}: with you, under presses`, at: [5.6, -0.6, -31.5], size: [4.6, 0.6, 13], speed: [0, -6], material: 'rubber' });
    rollers(5.6, 4.6, [-25.1, -37.9]);
    press(5.6, -29, 4.4);
    press(5.6, -34, 4.4);
    room.add('belts', { note: `${name}: against you, through steam`, at: [-5.6, -0.6, -31.5], size: [4.6, 0.6, 13], speed: [0, 5], material: 'rubber' });
    rollers(-5.6, 4.6, [-25.1, -37.9]);
    room.add('jets', { note: `${name}: across the slow belt`, kind: 'steam', at: [-5.6, 0, -31.5], size: [5, 2.2, 1.4], push: [6, 1.5, 0], damage: 12, on: 1.3, off: 2 });
    room.box([-9, LAVA, -31.5], [1, 9.4, 1.2], 'copper');

    // Hot plates that lie ready along the walls.
    for (const [i, [x, z]] of [[-11, -4], [11.4, -42], [-11.4, -41.4]].entries()) {
      room.box([x, 0, z], [3.4, 0.5, 3.4], 'iron', i === 0 ? { note: `${name}: stacks of plates` } : {});
      for (const up of [0.5, 0.86, 1.22]) room.box([x + up * 0.1, up, z], [2.8, 0.28, 2.8], up > 1 ? 'molten' : 'dark bronze');
    }
    boiler(room, 11.4, -4, 1.7, 5.4, { note: `${name}: boiler` });
    // Large rollers on the walls, as if the plates came from there.
    for (const side of BOTH_SIDES) for (const [i, y] of [2.2, 4.4].entries()) room.pipe([side * 12.6, y, -14], 9, 'z', 0.9, i ? 'brass' : 'iron', SHOW_ONLY);
    wallCog(room, -1, [7.4, -28], 3.4, 12, 'brass', { note: `${name}: on the walls` });
    wallCog(room, 1, [6.4, -26], 2.6, -15, 'copper');
    wallCog(room, 1, [9.6, -30], 2.4, 16, 'brass');
    lastWall(room, -46.5, name);

    room.add('lava', { note: name, at: [0, LAVA, -23], size: [24, 28], blobs: 5 });
    room.lamp([0, -5.5, -23], '#ff6a1e', 3, 26);
    room.lamp([0, 10, -5], '#ffb45e', 2.2, 24);
    room.lamp([0, 9.6, -23], '#ffb45e', 1.8, 22);
    room.lamp([0, 10, -42], '#ffb45e', 2.2, 24);
    room.add('checkpoints', { at: [0, 0, -4], radius: 4 });
    room.add('checkpoints', { at: [0, 0, -22.5], radius: 2.4 });
    room.add('checkpoints', { at: [0, 0, -42], radius: 4 });
    room.add('enemies', { note: name, kind: 'drone', at: [0, 6, -26] });
    room.add('enemies', { kind: 'drone', at: [-8, 7, -36] });
    room.add('enemies', { kind: 'spider', at: [13.6, 5, -42] });
  });
}

/** Three cranes that meet each other: each one takes you to the place where the next one waits. */
export function buildCraneYard() {
  const name = 'crane yard';
  return piece({ to: [0, 0, -46] }, molten(0, -46), (room) => {
    hall(room, `${name}: walls and ceiling`, 0, -45, [-4, -40]);
    shores(room, name, [0, -9], [-37, -45]);
    const load = { size: [4, 0.5, 4], time: 3.6, pause: 1.6 };
    room.add('lifts', { note: `${name}: cranes that meet each other`, ...load, material: 'planks', chain: 12.4, at: [-8, -0.5, -12.4], to: [0, -0.5, -12.4] });
    room.add('lifts', { ...load, material: 'planks', chain: 12.4, at: [8, -0.5, -18], to: [0, -0.5, -18] });
    room.add('lifts', { ...load, material: 'copper', chain: 7.5, at: [8, -0.5, -23.6], to: [8, 4.5, -23.6] });
    for (const [i, z] of [-12.4, -18].entries()) {
      room.box([0, 12.2, z], [27, 0.7, 0.8], 'hazard', i === 0 ? { note: `${name}: rails of the cranes` } : {});
      for (const side of BOTH_SIDES) room.box([side * 13.2, 11.6, z], [1.4, 1.4, 1.6], 'iron');
    }
    room.box([8, 12.2, -23.6], [3, 1.6, 3], 'iron', { note: `${name}: winch` });

    room.box([7, 4.5, -30.2], [8, 0.5, 8], 'grate', { note: `${name}: gallery with the lever` });
    for (const x of [3.4, 10.6]) for (const z of [-26.8, -33.6]) room.box([x, LAVA, z], [0.6, 11.5, 0.6], 'brass');
    room.add('switches', { note: `${name}: opens the door`, name: 'crane lever', kind: 'lever', at: [9.6, 5, -32], turn: 0 });
    // Whoever gets over there in another way can climb up from the floor.
    crate(room, 2.2, -39.6, 2.2, 1.4, 'planks', { note: `${name}: crates up to the gallery` });
    crate(room, 4.8, -39.8, 2.2, 2.8);
    crate(room, 7.6, -39, 2.4, 4.1);
    lastWall(room, -45.5, name, { switches: ['crane lever'] });

    // Goods that wait for the cranes.
    for (const [i, [x, z, size, height, material]] of [[-11.4, -3, 2.8, 2.8, 'planks'], [-11.6, -6.4, 2.2, 1.5, 'copper'], [11.2, -3.4, 3, 1.8, 'brass'], [-11, -41.6, 3, 3, 'planks'], [-8, -42.4, 2, 1.6, 'copper']].entries()) {
      crate(room, x, z, size, height, material, i === 0 ? { note: `${name}: goods` } : {});
      room.box([x, 0, z], [0.3, height + 0.05, size + 0.06], 'iron', SHOW_ONLY);
    }
    // A load that hangs still, over the lava.
    room.post([-9, 6, -30], 0.07, 8, 'iron', { ...SHOW_ONLY, note: `${name}: a load that nobody fetched` });
    room.pipe([-9, 5.4, -30], 6, 'z', 0.5, 'copper');
    room.pipe([-8, 5.4, -30], 6, 'z', 0.5, 'copper');
    room.pipe([-8.5, 4.55, -30], 6, 'z', 0.5, 'brass');
    wallCog(room, -1, [6, -20], 3.6, 11, 'brass', { note: `${name}: on the walls` });
    wallCog(room, -1, [9.6, -25.6], 2.6, -15.2, 'copper');
    wallCog(room, 1, [3.4, -12], 2.6, -14, 'copper');

    room.add('lava', { note: name, at: [0, LAVA, -23], size: [24, 26], blobs: 5 });
    room.lamp([0, -5.5, -23], '#ff6a1e', 3, 26);
    room.lamp([0, 10, -5], '#ffb45e', 2.2, 24);
    room.lamp([4, 10, -29], '#6fd8ff', 1.5, 22);
    room.lamp([0, 10, -41], '#ffb45e', 2.2, 24);
    room.add('checkpoints', { at: [0, 0, -5], radius: 4 });
    room.add('checkpoints', { at: [7, 5, -30], radius: 3 });
    room.add('checkpoints', { at: [0, 0, -42], radius: 3 });
    room.add('enemies', { note: name, kind: 'drone', at: [-4, 6, -24] });
    room.add('enemies', { kind: 'drone', at: [2, 8, -35] });
    room.add('enemies', { kind: 'spider', at: [13.6, 5, -41] });
  });
}

/** A wall without a door. Steps go up around a great chimney, and from the last one you jump over the wall. */
export function buildChimneyHall() {
  const name = 'chimney hall';
  const middle = -11.5;
  return piece({ to: [0, 0, -42] }, (room) => {
    hall(room, `${name}: walls and ceiling`, 0, -41, [-3, -30]);
    room.box([0, -8, -20.5], [28, 8, 41], 'planks', { note: `${name}: floor` });
    room.post([0, 0, middle], 3, CEILING, 'brick', { note: `${name}: the chimney, with a fire in it` });
    for (const y of [0, 4.6, 9.2, 13.4]) room.post([0, y, middle], 3.2, 0.5, 'iron', SHOW_ONLY);
    room.box([0, 0.7, middle + 2.95], [2.2, 1.7, 0.3], 'molten', SHOW_ONLY);
    for (const side of BOTH_SIDES) room.box([side * 1.3, 0.5, middle + 3.05], [0.4, 2.2, 0.4], 'iron', SHOW_ONLY);
    room.box([0, 2.5, middle + 3.05], [3, 0.4, 0.4], 'iron', SHOW_ONLY);

    const steps = [-95, -40, 15, 70, 125, 180];
    steps.forEach((degrees, i) => {
      const angle = MathUtils.degToRad(degrees);
      const [x, z, top] = [6 * Math.sin(angle), middle + 6 * Math.cos(angle), 1.4 * (i + 1)];
      room.box([x, top - 0.5, z], [2.8, 0.5, 2.8], 'grate', i === 0 ? { note: `${name}: steps around the chimney` } : {});
      // An arm that holds it.
      room.box([(x * 2) / 3.2, top - 0.95, middle + ((z - middle) * 2) / 3.2], [0.4, 0.4, 3.6], 'brass', { ...SHOW_ONLY, turn: [0, degrees, 0] });
    });
    room.add('jets', { note: `${name}: steam between two steps`, kind: 'steam', at: [3.7, 0, -6.2], size: [1.4, 8, 1.4], push: [0, 6, 0], damage: 10, on: 1.2, off: 2.3 });
    room.post([3.7, 0, -6.2], 0.5, 0.5, 'copper', SHOW_ONLY);

    room.box([0, 0, -23], [28, 9, 1.6], 'brick', { note: `${name}: the wall without a door` });
    room.box([0, 9, -23], [28, 0.3, 2], 'iron');
    for (const x of [-9, 9]) room.box([x, 0, -23], [1.2, 9, 2.2], 'dark bronze');
    crate(room, 0, -26.4, 3, 4.4, 'planks', { note: `${name}: a soft way down` });
    crate(room, 2.8, -27, 2.4, 2.2);
    crate(room, -11, -27, 2.6);
    crate(room, 10.6, -37.6, 2.4, 2.4, 'copper');
    boiler(room, -11.2, -37, 1.8, 5.6);
    boiler(room, 11.4, -4, 1.6, 5);
    crate(room, -11.2, -3.4, 2.4);
    wallCog(room, 1, [8, -17], 3, 13, 'brass', { note: `${name}: on the walls` });
    wallCog(room, -1, [5.4, -33], 3.2, -12, 'copper');
    lastWall(room, -41.5, name);

    room.lamp([0, 2.4, -5.8], '#ff8a3a', 1.6, 16);
    room.lamp([-7, 11, -10], '#ffb45e', 2, 24);
    room.lamp([7, 11.4, -18], '#ffb45e', 2, 24);
    room.lamp([0, 10, -33], '#ffb45e', 2.4, 26);
    room.add('checkpoints', { at: [0, 0, -3.4], radius: 3 });
    room.add('checkpoints', { at: [0, 0, -34], radius: 5 });
    room.add('enemies', { note: name, kind: 'drone', at: [-8, 9, -16] });
    room.add('enemies', { kind: 'spider', at: [-13.6, 5, -30] });
    room.add('enemies', { kind: 'spider', at: [13.6, 6, -35] });
  });
}

/** Four walls of pipes, whose gaps are on one side and then on the other: some low enough to slide, some to jump over. */
export function buildPipeMaze() {
  const name = 'pipe maze';
  const gaps = [[-8, 9, 1], [-16, -9, 3], [-24, 9, 1], [-32, 0, 3]];
  return piece({ to: [0, 0, -41] }, (room) => {
    hall(room, `${name}: walls and ceiling`, 0, -40, [-4, -36]);
    room.box([0, -8, -20], [28, 8, 40], 'grate', { note: `${name}: floor` });
    gaps.forEach(([z, x, high], i) => {
      room.wallWithDoorway(z, [-14, 14], [0, CEILING], { x, width: 3.4, height: high }, i % 2 ? 'iron' : 'copper', { note: `${name}: wall ${i + 1}` });
      // Pipes in front of it, with a frame around the gap.
      for (const [j, y] of [3.8, 5.4, 7.6, 10].entries()) room.pipe([0, y, z + 0.6], 27.6, 'x', 0.3 + (j % 2) * 0.2, j % 2 ? 'brass' : 'dark bronze', SHOW_ONLY);
      for (const side of BOTH_SIDES) room.box([x + side * 1.85, 0, z], [0.3, high + 0.2, 1.3], 'hazard');
      room.box([x, high, z], [4, 0.25, 1.3], 'hazard');
    });
    // In the rows between them. Pipes from wall to wall: you slide under the thick ones, and jump over the thin ones.
    const under = (x, z, more = {}) => {
      room.box([x, 1, z], [1.6, 5, 7], 'copper', more);
      for (const side of BOTH_SIDES) room.pipe([x + side * 0.9, 1.3, z], 7, 'z', 0.25, 'brass', SHOW_ONLY);
    };
    const over = (x, z, more = {}) => room.pipe([x, 0.45, z], 7, 'z', 0.5, 'brass', more);
    under(2.4, -12, { note: `${name}: to slide under` });
    over(-4, -12, { note: `${name}: to jump over` });
    over(4.6, -20);
    under(-3, -20);
    under(5, -28);
    const steam = { kind: 'steam', size: [1.4, 2.4, 6.6], push: [0, 5, 0], damage: 10, on: 1.2, off: 2.2 };
    room.add('jets', { note: `${name}: steam`, ...steam, at: [-0.9, 0, -12] });
    room.add('jets', { ...steam, at: [1, 0, -20], delay: 1 });
    for (const [x, z] of [[-0.9, -12], [1, -20]]) room.box([x, 0, z], [1.2, 0.06, 6.4], 'dark bronze', SHOW_ONLY);

    for (const [i, [x, z]] of [[-11.6, -3.4], [11.8, -37], [-11.8, -28]].entries()) boiler(room, x, z, 1.5, 4.6, i === 0 ? { note: `${name}: boilers` } : {});
    crate(room, 11, -3.4, 2.2);
    crate(room, -11.4, -36.4, 2.4, 2.4, 'brass');
    wallCog(room, 1, [6.4, -12], 2.6, 14, 'brass', { note: `${name}: on the walls` });
    wallCog(room, -1, [6.4, -20], 2.6, -14, 'copper');
    lastWall(room, -40.5, name);

    room.lamp([0, 9, -4], '#ffb45e', 2, 22);
    room.lamp([-7, 8, -12], '#6fd8ff', 1.5, 20);
    room.lamp([7, 8, -20], '#ffb45e', 1.8, 20);
    room.lamp([-2, 8, -28], '#6fd8ff', 1.5, 20);
    room.lamp([0, 9, -36], '#ffb45e', 2, 22);
    room.add('checkpoints', { at: [0, 0, -3.6], radius: 3 });
    room.add('checkpoints', { at: [-9, 0, -12], radius: 2.6 });
    room.add('checkpoints', { at: [9, 0, -20], radius: 2.6 });
    room.add('checkpoints', { at: [0, 0, -36], radius: 3 });
    room.add('enemies', { note: name, kind: 'spider', at: [-13.6, 5, -11] });
    room.add('enemies', { kind: 'spider', at: [13.6, 5, -19] });
    room.add('enemies', { kind: 'drone', at: [-6, 5, -28] });
  });
}

/** Calm: where the workers eat. Nobody is there, and a few cogs were forgotten. */
export function buildCanteen() {
  const name = 'canteen';
  return piece({ to: [0, 0, -35] }, (room) => {
    hall(room, `${name}: walls and ceiling`, 0, -34, [-9, -25]);
    room.box([0, -8, -17], [28, 8, 34], 'planks', { note: `${name}: floor` });
    for (const side of BOTH_SIDES) room.box([side * 13.8, 0, -17], [0.4, 2.2, 33.6], 'dark wood');
    lastWall(room, -34.5, name);

    // Long tables with benches, plates and cups.
    for (const [i, [x, z]] of [[-7, -8], [-7, -17], [7.4, -8], [7.4, -17]].entries()) {
      room.box([x, 0.85, z], [6.4, 0.16, 1.7], 'planks', i === 0 ? { note: `${name}: tables and benches` } : {});
      for (const end of BOTH_SIDES) room.box([x + end * 2.6, 0, z], [0.3, 0.85, 1.3], 'iron');
      for (const side of BOTH_SIDES) {
        room.box([x, 0.4, z + side * 1.7], [6, 0.14, 0.6], 'dark wood');
        for (const end of BOTH_SIDES) room.box([x + end * 2.4, 0, z + side * 1.7], [0.24, 0.4, 0.5], 'iron');
        for (const [j, along] of [-2.3, -0.7, 0.9, 2.4].entries()) {
          if ((i + j + (side > 0 ? 1 : 0)) % 3 === 0) continue;
          room.post([x + along, 1.01, z + side * 0.5], 0.24, 0.05, 'copper', SHOW_ONLY);
          room.post([x + along + 0.42, 1.01, z + side * 0.42], 0.09, 0.22, j % 2 ? 'brass' : 'iron', SHOW_ONLY);
        }
      }
      room.post([x, 1.01, z], 0.2, 0.34, 'brass', SHOW_ONLY);
    }

    // The counter, with the stove behind it.
    room.box([-5.2, 0, -25.6], [13, 1.1, 1.2], 'brass', { note: `${name}: counter and kitchen` });
    room.box([-5.2, 1.1, -25.6], [13.3, 0.14, 1.5], 'dark wood');
    room.box([-7.6, 0, -32.2], [6, 1.2, 2.2], 'iron');
    for (const [j, x] of [-9.4, -7.6, -5.8].entries()) {
      room.box([x, 0.3, -31.05], [1, 0.5, 0.14], 'molten', SHOW_ONLY);
      room.post([x, 1.2, -32.2], 0.6, 0.7 + (j % 2) * 0.35, 'copper', SHOW_ONLY);
    }
    room.taper([-7.6, 4.4, -32.4], [6.4, 1.6, 2.6], [1.4, 1.4], 'copper');
    room.post([-7.6, 6, -32.4], 0.6, 8, 'iron');
    room.add('smoke', { note: `${name}: from the pots`, at: [-9.4, 2, -32.2], push: [0.2, 2, 0.3], size: 0.35 });
    for (const [j, y] of [1.5, 2.6, 3.7].entries()) {
      room.box([-13.2, y, -29], [1, 0.12, 4.6], 'dark wood');
      for (const along of [-1.6, -0.5, 0.7, 1.7]) room.post([-13.2, y + 0.12, -29 + along], 0.22 + (j % 2) * 0.08, 0.5, (j + Math.round(along)) % 2 ? 'brass' : 'copper', SHOW_ONLY);
    }
    for (const [x, size, height] of [[-3, 0.8, 1.2], [-1.6, 0.7, 1.5]]) room.post([x, 0, -32.6], size, height, 'planks');

    // A corner to rest in, with coats and a board of the day's work.
    room.box([11, 0, -29], [4, 0.5, 2], 'dark wood', { note: `${name}: a corner to rest in` });
    room.box([11, 0.5, -29.8], [4, 1, 0.4], 'dark wood');
    for (const z of [-22.6, -24.2, -25.8]) {
      room.box([13.4, 2.6, z], [0.3, 0.2, 0.2], 'brass', SHOW_ONLY);
      room.taper([13.3, 1, z], [0.5, 1.6, 1], [0.3, 0.5], z === -24.2 ? 'dark bronze' : 'rubber', SHOW_ONLY);
    }
    room.add('rings', { at: [6, 7, -33.95], radius: 1.5, thickness: 0.16, material: 'brass' });
    room.pipe([6, 7, -33.95], 0.1, 'z', 1.45, 'clock cream', SHOW_ONLY);
    room.box([6, 7, -33.86], [0.1, 1.1, 0.05], 'dark bronze', SHOW_ONLY);
    room.box([6.35, 6.95, -33.86], [0.8, 0.1, 0.05], 'dark bronze', SHOW_ONLY);

    room.add('cogPiles', { note: `${name}: forgotten on a table, behind the counter, and in the corner`, at: [9.8, 1.5, -17], cogs: 3 });
    room.add('cogPiles', { at: [-11, 0.6, -29], cogs: 4 });
    room.add('cogPiles', { at: [11.6, 1, -29], cogs: 3 });
    for (const [x, z] of [[-7, -8], [7.4, -17]]) room.post([x, 6, z], 0.05, 8, 'iron', SHOW_ONLY);
    room.lamp([-7, 5.8, -8], '#ffc27a', 1.9, 22);
    room.lamp([7.4, 5.8, -17], '#ffc27a', 1.9, 22);
    room.lamp([-7.6, 3.4, -29], '#ff9a4a', 1.5, 18);
    room.add('checkpoints', { at: [0, 0, -4], radius: 4 });
    room.add('checkpoints', { at: [0, 0, -30], radius: 3 });
  });
}
