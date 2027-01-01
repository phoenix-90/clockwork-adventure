/** The halls of the foundry that are not in every round. You come in at z = 0 and walk towards -z. */
import { crate, hall, molten } from './factory.mjs';
import { pendulum, turntable } from './clockParts.mjs';
import { piece } from './pieces.mjs';

const LAVA = -7;
const CEILING = 14;
const BOTH_SIDES = [-1, 1];
const SHOW_ONLY = { solid: false };

/** The last wall of a hall, with the door to the next one. */
export function lastWall(room, z, name, lock) {
  room.wallWithDoorway(z, [-15, 15], [-8, CEILING], { width: 4, height: 4 }, 'brick', { note: `${name}: its last wall`, step: 'iron' });
  if (lock) room.add('doors', { note: `${name} to the next one`, at: [0, 0, z], size: [4, 4, 0.5], material: 'iron', ...lock });
}

/** Floors before and behind the lava. */
export function shores(room, name, first, last) {
  for (const [i, [back, front]] of [first, last].entries()) {
    room.box([0, -6, (back + front) / 2], [28, 6, back - front], 'grate', i === 0 ? { note: `${name}: floors before and behind the lava` } : {});
  }
}

/** Two buckets on chains carry you over the lava. The second one goes up to a gallery with the button. */
export function buildCastingHall() {
  const name = 'casting hall';
  return piece({ to: [0, 0, -50] }, molten(0, -50), (room) => {
    hall(room, `${name}: walls and ceiling`, 0, -49, [-6, -18, -30, -42]);
    shores(room, name, [0, -10], [-38, -49]);
    const bucket = { size: [3.6, 0.5, 3.6], material: 'copper', chain: 13, pause: 1.4 };
    room.add('lifts', { note: `${name}: buckets on chains`, ...bucket, at: [-5, -0.5, -12.2], to: [-5, -0.5, -23], time: 3.4 });
    room.box([0, LAVA, -23], [4.4, 7, 4.4], 'brass', { note: `${name}: island` });
    room.add('lifts', { ...bucket, at: [5, -0.5, -23], to: [8, 4.5, -35.6], time: 4.4, chain: 8.6 });
    // The rails that the chains hang from.
    room.box([-5, 12.6, -17.6], [0.5, 0.5, 15], 'iron', { note: `${name}: rails under the ceiling` });
    for (const side of BOTH_SIDES) room.box([side * 2, 12.6, -30], [0.3, 0.3, 16], 'iron', SHOW_ONLY);

    // Ladles that pour metal along the walls.
    for (const [i, [x, z]] of [[-11.6, -17], [11.6, -17], [-11.6, -30]].entries()) {
      room.post([x, 6.4, z], 1.5, 2.4, 'iron', { ...SHOW_ONLY, ...(i === 0 ? { note: `${name}: ladles` } : {}) });
      room.post([x, 8.7, z], 1.36, 0.16, 'molten', SHOW_ONLY);
      for (const up of [6.6, 8.3]) room.post([x, up, z], 1.6, 0.24, 'brass', SHOW_ONLY);
      const side = Math.sign(x);
      room.box([x - side * 1.55, LAVA, z], [0.5, 14.6, 0.8], 'molten', SHOW_ONLY);
      room.box([x - side * 1.3, 7.5, z], [1, 0.24, 1.1], 'iron', SHOW_ONLY);
      room.pipe([x + side * 1.6, 7.6, z], 1.6, 'x', 0.3, 'dark bronze', SHOW_ONLY);
      room.post([x, 8.8, z], 0.08, 5.2, 'iron', SHOW_ONLY);
    }

    room.box([7.5, 4, -43.5], [13, 0.5, 11], 'grate', { note: `${name}: gallery with the button` });
    for (const x of [1.4, 13.6]) room.box([x, 0, -38.4], [0.5, 4, 0.5], 'iron');
    room.add('switches', { note: `${name}: opens the door`, name: 'casting button', kind: 'button', at: [8, 5.9, -49], turn: 0 });
    // From the floor you can climb up too.
    crate(room, -3, -40.4, 2.4, 1.4, 'planks', { note: `${name}: steps up to the gallery` });
    crate(room, -3, -43.4, 2.4, 2.8);
    lastWall(room, -49.5, name, { switches: ['casting button'] });

    crate(room, -11, -3.4, 2.4);
    crate(room, -11.6, -6, 1.6, 1.6, 'copper');
    room.post([11.4, 0, -4.4], 1.8, 5.4, 'copper');
    room.post([11.4, 5.4, -4.4], 0.5, 9, 'iron');
    room.post([-11.6, 0, -45.6], 1.6, 6, 'copper');
    room.post([-11.6, 6, -45.6], 0.5, 8.4, 'iron');
    room.cog([13.7, 6, -30], 3, 14, 14, 'brass', [0, 90, 0]);
    room.cog([-13.7, 8, -8], 2.4, 12, -16, 'copper', [0, 90, 0]);
    room.add('lava', { note: name, at: [0, LAVA, -24], size: [24, 26], blobs: 6 });
    room.lamp([0, -5.5, -24], '#ff6a1e', 3, 26);
    room.lamp([0, 10, -6], '#ffb45e', 2.2, 24);
    room.lamp([0, 10, -43], '#ffb45e', 2.2, 24);
    room.add('checkpoints', { at: [0, 0, -4], radius: 5 });
    room.add('checkpoints', { at: [0, 0, -23], radius: 2.4 });
    room.add('checkpoints', { at: [8, 4.5, -42], radius: 4 });
    room.add('checkpoints', { at: [0, 0, -46], radius: 3 });
    room.add('enemies', { note: name, kind: 'drone', at: [5, 6, -16] });
    room.add('enemies', { kind: 'drone', at: [-6, 7, -33] });
    room.add('enemies', { kind: 'spider', at: [-13.6, 5, -42] });
  });
}

/** Turning cogs over the lava, with pendulums between them. The key floats over the one beside the way. */
export function buildCogHall() {
  const name = 'cog hall';
  return piece({ to: [0, 0, -48] }, molten(0, -48), (room) => {
    hall(room, `${name}: walls and ceiling`, 0, -47, [-5, -18.5, -30.5, -43]);
    shores(room, name, [0, -9], [-38, -47]);
    const cogs = [[0, 0, -12.4, 3, 26], [-5.2, 0.8, -18.5, 3, -30], [1, 1.6, -24, 3.2, 28], [-4.4, 0.8, -30.5, 3, -30], [1.4, 0, -35, 2.8, 26], [9, 1.6, -24, 2.8, -34]];
    cogs.forEach(([x, top, z, radius, spin], i) => {
      turntable(room, [x, top, z], radius, spin, i === 0 ? { note: `${name}: turning cogs` } : {});
      room.post([x, LAVA, z], 0.7, top - 0.6 - LAVA, 'iron');
      room.post([x, LAVA, z], 1.2, 1.2, 'brass', SHOW_ONLY);
    });
    [[-5.2, 0.8, -18.5], [-4.4, 0.8, -30.5]].forEach((at, i) => pendulum(room, at, 'x', i * 1.2, { swing: 34, ...(i === 0 ? { note: `${name}: pendulums` } : {}) }));
    for (const z of [-18.5, -30.5]) room.box([-5, 11, z], [18, 0.7, 0.7], 'brass');
    room.add('keys', { note: `${name}: over the cog beside the way`, name: 'cog key', at: [9, 2.8, -24], color: '#8fe0ff' });
    lastWall(room, -47.5, name, { key: 'cog key' });

    for (const [i, [side, y, z, radius, spin, material]] of [[-1, 6, -13, 4, 10, 'brass'], [-1, 9.4, -19.4, 2.8, -14.3, 'copper'], [1, 7, -34, 4.2, -10, 'copper'], [1, 3.6, -40, 2.6, 16, 'brass']].entries()) {
      room.add('cogs', { ...(i === 0 ? { note: `${name}: on the walls` } : {}), at: [side * 13.6, y, z], radius, teeth: Math.round(radius * 5), thickness: 0.5, spokes: 6, turn: [0, 90, 0], spin, material });
    }
    crate(room, 11, -3.6, 2.4, 2.4, 'planks', { note: `${name}: crates` });
    crate(room, 11.6, -6.4, 1.6, 1.6, 'copper');
    crate(room, -10.6, -43.4, 2.2, 2.2, 'brass');
    room.post([-11.4, 0, -4], 1.7, 5.6, 'copper');
    room.post([-11.4, 5.6, -4], 0.5, 8.8, 'iron');
    room.add('lava', { note: name, at: [0, LAVA, -23.5], size: [24, 26], blobs: 5 });
    room.lamp([0, -5.5, -23.5], '#ff6a1e', 3, 26);
    room.lamp([0, 10, -5], '#ffb45e', 2.2, 24);
    room.lamp([4, 9, -25], '#6fd8ff', 1.4, 20);
    room.lamp([0, 10, -42], '#ffb45e', 2.2, 24);
    room.add('checkpoints', { at: [0, 0, -4], radius: 4.6 });
    room.add('checkpoints', { at: [0, 0, -42.5], radius: 4.4 });
    room.add('enemies', { note: name, kind: 'drone', at: [8, 7, -14] });
    room.add('enemies', { kind: 'drone', at: [6, 7, -36] });
    room.add('enemies', { kind: 'spider', at: [13.6, 5, -43] });
  });
}

/** A calm hall without a puzzle: crates to climb, and a few cogs for those who look around. */
export function buildStoreRoom() {
  const name = 'store room';
  return piece({ to: [0, 0, -37] }, (room) => {
    hall(room, `${name}: walls and ceiling`, 0, -36, [-7, -18, -29]);
    room.box([0, -8, -18], [28, 8, 36], 'planks', { note: `${name}: floor` });
    lastWall(room, -36.5, name);

    // Shelves on both sides, with crates that lead up onto them.
    for (const [i, [x, z, length]] of [[-9, -13, 14], [8.6, -22, 16]].entries()) {
      for (const up of [0, 2.4, 4.8]) room.box([x, up + 0.0, z], [3, 0.24, length], 'iron', up === 0 && i === 0 ? { note: `${name}: shelves` } : {});
      for (const end of BOTH_SIDES) for (const side of BOTH_SIDES) room.box([x + side * 1.4, 0, z + end * (length / 2 - 0.15)], [0.24, 4.8, 0.24], 'brass');
      for (const [j, along] of [-0.36, -0.12, 0.14, 0.38].entries()) {
        const size = 1.3 + ((i + j) % 3) * 0.3;
        room.box([x, 0.24, z + along * length], [size, size, size], j % 2 ? 'planks' : 'copper');
        room.box([x, 2.64, z - along * length], [1.7, 1.2 + (j % 2) * 0.5, 1.9], j % 2 ? 'brass' : 'planks');
      }
    }
    crate(room, -8.8, -22.6, 2, 1.4, 'planks', { note: `${name}: crates to climb` });
    crate(room, -9, -20.9, 1.6, 2.8);
    crate(room, -6.6, -21, 1.8, 3.9);
    crate(room, 8.4, -11.4, 2.2, 1.4);
    crate(room, 10.8, -12.8, 2, 2.9);
    crate(room, 7.9, -13, 1.6, 4.1);
    crate(room, 0, -14, 2.6, 2.6);
    crate(room, 2.2, -13.2, 1.5, 1.5, 'copper');
    crate(room, -1, -25, 3, 1.5);
    crate(room, -1.4, -25.2, 1.6, 3);
    crate(room, 11.6, -33, 2.4);
    crate(room, -11.8, -33.4, 2.2);
    crate(room, -11.6, -31, 1.5, 1.5, 'copper');
    // A crane that nobody uses now.
    room.box([0, 11.4, -20], [27, 0.8, 1], 'hazard', { note: `${name}: crane` });
    room.post([-2, 7, -20], 0.06, 4.4, 'iron', SHOW_ONLY);
    room.box([-2, 5.4, -20], [2, 1.6, 2], 'planks');
    room.cog([13.7, 8, -10], 2.8, 14, 6, 'brass', [0, 90, 0]);

    room.add('cogPiles', { note: `${name}: on the shelves, and behind the crates`, at: [-9, 5.6, -8], cogs: 4 });
    room.add('cogPiles', { at: [8.6, 5.6, -28], cogs: 4 });
    room.add('cogPiles', { at: [12.8, 0.6, -34.6], cogs: 3 });
    room.lamp([0, 9, -7], '#ffb45e', 2.2, 24);
    room.lamp([0, 9, -29], '#ffb45e', 2.2, 24);
    room.lamp([-11.6, 3, -17], '#9dffd0', 0.8, 14);
    room.add('checkpoints', { at: [0, 0, -4], radius: 5 });
    room.add('checkpoints', { at: [0, 0, -31], radius: 4 });
    room.add('enemies', { note: name, kind: 'spider', at: [-13.6, 6, -25] });
    room.add('enemies', { kind: 'spider', at: [13.6, 6, -30] });
  });
}
