/** The ships of the fleet that are not in every round. You stand at the tip of a bow at z = 0, and go towards -z. */
import { airship, cabin } from './airship.mjs';
import { crates } from './airships.mjs';
import { piece } from './pieces.mjs';
import { scatter } from './scenery.mjs';

const BOTH_SIDES = [-1, 1];
const SHOW_ONLY = { solid: false };

/** A calm ship with a glass house full of plants on its deck. */
export function buildGreenhouseShip() {
  return piece({ to: [0, 0, -39] }, (room) => {
    room.box([0, -0.35, -3.9], [2.6, 0.3, 11], 'planks', { note: 'gangway to the greenhouse ship' });
    for (const side of BOTH_SIDES) {
      room.box([side * 1.35, -0.42, -3.9], [0.12, 0.44, 11], 'brass');
      room.box([side * 1.35, 0.9, -4.6], [0.1, 0.1, 7], 'brass');
      for (const z of [-1.2, -3.5, -5.8, -8]) room.box([side * 1.35, 0, z], [0.12, 0.9, 0.12], 'brass');
    }
    airship(room, { note: 'greenhouse ship', x: 0, y: 0, z: -21, width: 12, length: 24, style: 'amber', openStern: true });
    greenhouse(room, [0, 0, -21.5], [9, 3.4, 13]);
    room.lamp([0, 2.6, -18], '#d8ffb0', 0.7, 14);
    room.lamp([0, 2.6, -25], '#ffd08a', 0.7, 14);
    crates(room, [[-4.6, 0, -11.2, 1.3], [4.6, 0, -31.4, 1.4, 'copper']]);
    // A bench at the bow, to look at the clouds.
    room.box([-3.6, 0.45, -31.4], [2.4, 0.14, 0.7], 'planks', { note: 'greenhouse ship: bench' });
    for (const side of BOTH_SIDES) room.box([-3.6 + side * 0.9, 0, -31.4], [0.16, 0.45, 0.6], 'iron');
    room.add('cogPiles', { note: 'greenhouse ship: between the plants, and behind the glass house', at: [2.9, 1.3, -25.4], cogs: 4 });
    room.add('cogPiles', { at: [-5.2, 0.5, -26], cogs: 3 });
    room.add('checkpoints', { at: [0, 0, -12], radius: 4 });
    room.add('checkpoints', { at: [0, 0, -31], radius: 3.5 });
    room.add('enemies', { note: 'greenhouse ship', kind: 'drone', at: [9, 5, -36] });
  });
}

/** Glass on a frame of brass, open at both ends, with a path between beds of plants. */
function greenhouse(room, [x, y, z], [width, height, length]) {
  const door = 2.8;
  for (const side of BOTH_SIDES) {
    room.box([x + side * (width / 2), y, z], [0.3, 0.7, length], 'brass', side < 0 ? { note: 'greenhouse' } : {});
    room.box([x + side * (width / 2), y + 0.7, z], [0.1, height - 0.7, length], 'dome glass');
    room.box([x + side * (width / 2), y + height, z], [0.24, 0.2, length], 'brass');
    for (let i = 0; i <= 5; i++) room.box([x + side * (width / 2), y + 0.7, z + (i / 5 - 0.5) * length], [0.18, height - 0.7, 0.18], 'brass');
    for (const end of BOTH_SIDES) {
      const wide = (width - door) / 2;
      const at = [x + side * (door / 2 + wide / 2), z + end * (length / 2)];
      room.box([at[0], y, at[1]], [wide, 0.7, 0.3], 'brass');
      room.box([at[0], y + 0.7, at[1]], [wide, height - 0.7, 0.1], 'dome glass');
      room.box([x + side * (door / 2), y, at[1]], [0.2, height, 0.32], 'brass');
    }
    // Beds of plants, and the pipes that water them.
    room.box([x + side * 2.9, y, z], [1.9, 0.7, length - 2.4], 'dark wood');
    room.box([x + side * 2.9, y + 0.7, z], [1.7, 0.1, length - 2.6], 'moss');
    room.pipe([x + side * 2.9, y + 3, z], length - 1, 'z', 0.07, 'copper', SHOW_ONLY);
    for (let i = 0; i < 7; i++) {
      const at = [x + side * (2.9 + (scatter(i, side) - 0.5) * 0.7), z + (i / 6 - 0.5) * (length - 4)];
      const tall = 0.5 + scatter(i, side + 4) * 0.9;
      room.post([at[0], y + 0.8, at[1]], 0.06, tall, 'bamboo', SHOW_ONLY);
      const leaves = 0.8 + scatter(i, side + 7) * 0.5;
      room.ball([at[0], y + 0.9 + tall, at[1]], [leaves, leaves * 0.8, leaves], i % 3 === 1 ? 'blossom' : 'moss', SHOW_ONLY);
    }
  }
  for (const end of BOTH_SIDES) room.box([x, y + height, z + end * (length / 2)], [width, 0.2, 0.24], 'brass');
  room.taper([x, y + height + 0.2, z], [width + 0.1, 1.5, length], [0.4, length - 1], 'dome glass');
  room.box([x, y + height + 1.6, z], [0.4, 0.18, length - 1], 'brass', SHOW_ONLY);
}

/** Platforms on the chains of a crane, and a stack of cargo to climb over. */
export function buildCargoShip() {
  return piece({ to: [0, 0, -48] }, (room) => {
    const platform = { size: [3.4, 0.4, 3.4], material: 'planks', time: 3, pause: 0.8, chain: 7 };
    room.add('lifts', { note: 'crane platforms to the cargo ship', ...platform, at: [-3.6, -0.4, -4], to: [3.6, -0.4, -4] });
    room.add('lifts', { ...platform, at: [3.6, 0.2, -9.6], to: [-3.6, 0.2, -9.6] });
    for (const z of [-4, -9.6]) room.box([0, 6.9, z], [9.6, 0.4, 0.4], 'brass', { note: 'cargo ship: rails of the crane' });
    room.box([0, 7.3, -12.4], [0.6, 0.5, 19], 'hazard', { note: 'cargo ship: boom of the crane' });
    room.box([0, 0, -21.4], [1.2, 7.3, 1.2], 'iron');
    room.box([0, 0, -21.4], [2, 0.6, 2], 'brass');
    room.cog([0, 5.4, -20.7], 0.9, 12, 30, 'brass');

    airship(room, { note: 'cargo ship', x: 0, y: 0, z: -28, width: 12, length: 28, style: 'bronze', openStern: true });
    // The cargo fills the ship from side to side, so you have to climb over it.
    const wall = { note: 'cargo ship: cargo to climb over' };
    room.box([0, 0, -30], [11.4, 4.2, 5], 'planks', wall);
    for (const x of [-3.8, 0, 3.8]) {
      for (const z of [-27.44, -32.56]) for (const slant of [0.5, 2.1, 3.7]) room.box([x, slant, z], [3.4, 0.16, 0.12], 'copper', SHOW_ONLY);
      for (const side of BOTH_SIDES) for (const z of [-27.44, -32.56]) room.box([x + side * 1.8, 0, z], [0.18, 4.2, 0.14], 'dark wood', SHOW_ONLY);
    }
    crates(room, [[-4.4, 0, -22.6, 1.4], [-4.2, 0, -25.8, 2.8, 'copper'], [4.4, 0, -24.8, 1.6, 'brass'], [4.6, 0, -19.6, 1.3], [-3.4, 4.2, -30.6, 1.5], [3.6, 4.2, -29.4, 1.7, 'copper']]);
    crates(room, [[3.8, 0, -34, 2.6], [1.4, 0, -34.4, 1.3, 'brass'], [-4.6, 0, -39, 1.5]]);
    room.lamp([0, 5.4, -20], '#ffd08a', 1.4, 20);
    room.lamp([0, 6.4, -34], '#ffd08a', 1.4, 20);
    room.add('checkpoints', { at: [0, 0, -17.5], radius: 4 });
    room.add('checkpoints', { at: [0, 0, -38], radius: 4 });
    room.add('enemies', { note: 'cargo ship', kind: 'harpooner', at: [0.4, 5.2, -30] });
    room.add('enemies', { kind: 'drone', at: [-5, 7, -40] });
    room.add('enemies', { note: 'beside the crane', kind: 'balloonMine', at: [8, 3, -10] });
  });
}

/** What is left of a ship: a piece of its stern, rotten planks, and a deck where steam comes out of broken pipes. */
export function buildWreck() {
  return piece({ to: [0, 0, -47] }, (room) => {
    const plank = { size: [2.6, 0.3, 2.3], material: 'planks', holds: 0.8, returns: 3.5 };
    const planks = (x, first, count, more) => {
      for (let i = 0; i < count; i++) room.add('crumbling', { ...(i === 0 ? more : {}), ...plank, at: [x, -0.3, first - i * 2.36] });
    };
    planks(0, -2.2, 2, { note: 'wreck: rotten planks' });

    // The stern, that broke off and hangs from a balloon of its own.
    room.box([0, -0.5, -9.4], [9, 0.5, 6.6], 'planks', { note: 'wreck: stern that broke off' });
    room.taper([0, -4, -9.4], [4.4, 3.5, 4], [9.4, 7], 'bronze plates');
    room.add('balloons', { at: [0, 10.6, -9.4], size: [8, 5.4, 9], material: 'canvas', ribs: 'dark bronze', ribCount: 10, ribSize: 0.1 });
    for (const x of BOTH_SIDES) for (const z of BOTH_SIDES) room.post([x * 3.4, 0, -9.4 + z * 2.4], 0.07, 9, 'iron');
    // Ribs of the hull that stand out where it broke.
    for (const side of BOTH_SIDES) {
      for (const [i, z] of [-13.2, -15.4, -21.4, -23.4].entries()) {
        room.box([side * (4.3 - (i % 2) * 0.5), -3.6, z], [0.3, 3.4 + (i % 3) * 0.7, 0.4], 'dark bronze', { ...SHOW_ONLY, turn: [0, 0, side * -24] });
      }
      room.pipe([side * 2.4, -2.4, -14.6], 5, 'z', 0.24, 'copper', SHOW_ONLY);
    }
    crates(room, [[-3.2, 0, -8, 1.4], [3.2, 0, -10.8, 1.2, 'copper']]);
    planks(-2, -13.9, 2);
    planks(1.4, -18.4, 2);

    airship(room, { note: 'wreck', x: 0, y: 0, z: -31.6, width: 12, length: 18.8, style: 'bronze', openStern: true });
    cabin(room, [3.2, 0, -30], [4.4, 2.6, 5], 'bronze');
    for (const [i, z] of [-27.4, -31.9, -36.4].entries()) {
      room.add('jets', { ...(i === 0 ? { note: 'wreck: steam from broken pipes' } : {}), kind: 'steam', at: [-2.4, 0, z], size: [6.8, 2.6, 1.3], push: [6, 1, 0], on: 1.4, off: 2, delay: i * 0.9 });
      room.pipe([-5.7, 1.2, z], 0.8, 'x', 0.3, 'copper');
      room.post([-5.6, 0, z], 0.2, 1.2, 'copper');
      room.box([4.4, 0, z - 1.6], [2.4, 0.9, 0.6], 'bronze plates', { turn: [0, 12 * (i - 1), 0] });
    }
    // Behind the cabin there is no way through.
    crates(room, [[4.9, 0, -26, 1.8], [2.4, 0, -33.5, 1.7, 'copper'], [4.4, 0, -35.4, 2.2]]);
    room.lamp([-2, 5.4, -30], '#ffb45e', 1.4, 20);
    room.lamp([0, 4, -9.4], '#ffd08a', 1, 14);
    room.add('checkpoints', { at: [0, 0, -9.4], radius: 2.8 });
    room.add('checkpoints', { at: [-1, 0, -24], radius: 2.4 });
    room.add('checkpoints', { at: [0, 0, -40], radius: 3.4 });
    room.add('enemies', { note: 'wreck', kind: 'drone', at: [6, 6, -16] });
    room.add('enemies', { kind: 'drone', at: [-6, 6, -38] });
    room.add('enemies', { kind: 'balloonMine', at: [-7, 4, -17] });
  });
}
