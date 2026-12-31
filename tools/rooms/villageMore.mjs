/** The places of the village that are not in every round. You come in at z = 0, as high as the harbor, and go towards -z. */
import { piece } from './pieces.mjs';
import { lanternString } from './townParts.mjs';
import { boat, crate, deck, dockLamp, fence, hut, SEA } from './villageParts.mjs';

const BOTH_SIDES = [-1, 1];
const SHOW_ONLY = { solid: false };

/** Pontoons that go up and down with the waves, and a shipyard with hammers beside a boat that is not finished. */
export function buildBoatyard() {
  return piece({ to: [0, 0, -39] }, (room) => {
    deck(room, [-5, 5], [-5, -0.05], 0, { note: 'boatyard: first pier' });
    dockLamp(room, [-4.4, 0, -4.2], true);
    [[-1.4, 1.9], [1.4, 2.3], [-1.2, 2.1]].forEach(([x, time], i) => {
      room.add('lifts', { ...(i === 0 ? { note: 'boatyard: pontoons on the waves' } : {}), at: [x, SEA + 0.7, -7.6 - i * 4], to: [x, SEA + 2.3, -7.6 - i * 4], size: [3.4, 0.5, 3.2], time, pause: 0.1, material: 'planks' });
    });

    deck(room, [-9, 9], [-39, -18.4], 0, { note: 'boatyard: slipway' });
    room.add('hulls', { note: 'boatyard: boat that is not finished', at: [-2.2, 0.7, -28], size: [5, 3, 9], bow: 3.4, material: 'drift wood', trim: 'dark wood' });
    for (const z of [-31.6, -28.4, -25.2]) room.box([-2.2, 0, z], [4, 0.8, 0.5], 'dark wood');
    for (const side of BOTH_SIDES) for (const z of [-24.6, -26.6, -28.6, -30.6]) room.box([-2.2 + side * 2.4, 3.4, z], [0.2, 1.6, 0.2], 'dark wood', { ...SHOW_ONLY, turn: [0, 0, side * -12] });
    [-24.4, -30.6].forEach((z, i) => {
      room.add('hammers', { ...(i === 0 ? { note: 'boatyard: hammers that bend the planks' } : {}), at: [5, 0, z], size: [7, 2.2, 2.4], material: 'iron', rise: 4.2, hangsFrom: 7.4, every: 2.8, delay: i * 1.3, damage: 30 });
      for (const x of [1.2, 8.75]) room.box([x, 0, z], [0.4, 7.4, 0.8], 'dark wood');
      room.box([5, 7.4, z], [8.6, 0.6, 1], 'dark wood');
      room.cog([8.2, 6.4, z + 0.8], 0.9, 10, i ? -30 : 30, 'brass');
    });
    // Left of the boat is timber to climb over.
    room.box([-7, 0, -24.4], [3.8, 1.5, 2.4], 'planks', { note: 'boatyard: timber' });
    room.box([-7, 0, -28], [3.8, 2.8, 4.6], 'planks');
    room.box([-7, 0, -31.8], [3.8, 1.4, 2.6], 'planks');
    for (let i = 0; i < 3; i++) room.pipe([-7.8 + i * 0.8, 3.1, -28], 4.4, 'z', 0.32, 'dark wood', SHOW_ONLY);
    crate(room, [-7.8, 0, -36.8], 1.4);
    crate(room, [7.8, 0, -36], 1.2, 'copper');
    for (const side of BOTH_SIDES) fence(room, 0, [side * 8.85, -38.8], [side * 8.85, -18.6], side < 0 ? { note: 'boatyard: railings' } : {});
    hut(room, [14, 0, -29], [7, 5, 8], 61, { sea: true, paint: 'teal paint', smoke: true, cog: { x: -3.75, y: 3.4, z: 0, radius: 1.7, side: true } }, { note: 'boatyard: house of the shipwright' });
    dockLamp(room, [8.2, 0, -19.4], true, -1);
    boat(room, [-13, -12], 30, null);
    boat(room, [12, -11], -20, 'red canvas');
    room.add('checkpoints', { at: [0, 0, -20.6], radius: 2.6 });
    room.add('checkpoints', { at: [0, 0, -36.6], radius: 2.4 });
    room.add('enemies', { note: 'boatyard', kind: 'gull', at: [-5, 6, -13] });
    room.add('enemies', { note: 'boatyard: climbs out of the water beside the pontoons', kind: 'diver', at: [-5, 1, -20.6], hides: [-5, SEA, -16.6] });
  });
}

/** A narrow pier in the wind, and a bell in the fog whose button opens the gate. */
export function buildBellPier() {
  return piece({ to: [0, 0, -42], opens: ['fog bell'] }, (room) => {
    deck(room, [-4, 4], [-4, -0.05], 0, { note: 'bell pier: its beginning' });
    room.box([0, -0.4, -17], [2.4, 0.4, 26], 'drift wood', { note: 'bell pier: narrow part' });
    for (const side of BOTH_SIDES) for (let i = 0; i < 6; i++) room.post([side * 1, -9, -6 - i * 4.4], 0.14, 8.6, 'dark wood');
    [[-9, 1], [-16, -1], [-23, 1]].forEach(([z, side], i) => {
      room.add('jets', { ...(i === 0 ? { note: 'bell pier: wind from both sides' } : {}), kind: 'wind', at: [0, 0, z], size: [13, 3, 4], push: [side * 6, 0, 0], on: 1.7, off: 2, delay: i * 1.1 });
      // Flags show where it comes from.
      room.post([side * -3.2, -9, z], 0.09, 13, 'dark wood');
      room.box([side * -2.5, 3.2, z], [1.3, 0.7, 0.05], i % 2 ? 'blue canvas' : 'red canvas', SHOW_ONLY);
    });

    deck(room, [-8, 8], [-42, -30], 0, { note: 'bell pier: in front of the gate' });
    [9.2, 11.5].forEach((x, i) => {
      room.add('crumbling', { ...(i === 0 ? { note: 'bell pier: rotten planks to the bell' } : {}), at: [x, -0.3, -34], size: [2.2, 0.3, 2.8], material: 'planks', holds: 0.8, returns: 4 });
      room.post([x, -9, -34], 0.14, 8.6, 'dark wood', SHOW_ONLY);
    });
    deck(room, [12.8, 18.4], [-37, -31], 0, { note: 'bell pier: the bell' });
    for (const z of [-36.4, -31.6]) room.box([15.6, 0, z], [0.5, 5.6, 0.5], 'dark wood');
    room.box([15.6, 5.6, -34], [0.7, 0.5, 5.8], 'dark wood');
    room.post([15.6, 3.6, -34], 0.95, 1.5, 'brass', SHOW_ONLY);
    room.post([15.6, 3.3, -34], 1.15, 0.35, 'gold', SHOW_ONLY);
    room.ball([15.6, 5.1, -34], [1.7, 0.9, 1.7], 'brass', SHOW_ONLY);
    room.box([17.9, 0, -34], [0.6, 3, 3], 'dark wood');
    room.add('switches', { note: 'bell pier: behind the bell', name: 'fog bell', kind: 'button', at: [17.6, 1.5, -34], turn: -90 });
    room.lamp([15.6, 6.8, -34], '#ffdf9e', 1.4, 18);

    const wall = -41.4;
    room.wallWithDoorway(wall, [-9, 9], [-0.6, 7], { width: 4, height: 4 }, 'drift wood', { note: 'bell pier: wall with the gate', thickness: 1.2, step: 'dark wood' });
    room.box([0, 7, wall], [18.8, 0.4, 1.9], 'dark wood');
    for (const x of [-8.6, -3.1, 3.1, 8.6]) room.box([x, 0, wall], [0.7, 7.1, 1.6], 'dark wood');
    room.cog([0, 5.6, wall + 0.85], 1.2, 12, 20, 'brass');
    room.add('doors', { note: 'bell pier: gate', at: [0, 0, wall], size: [4, 4, 0.5], material: 'brass', switches: ['fog bell'] });
    fence(room, 0, [-7.85, -40.6], [-7.85, -30.2], { note: 'bell pier: railings' });
    fence(room, 0, [7.85, -40.6], [7.85, -36]);
    hut(room, [-13, 0, -36], [7, 5.4, 8], 71, { sea: true, paint: 'yellow paint', smoke: true }, { note: 'bell pier: house of the keeper' });
    crate(room, [-6.6, 0, -39.6], 1.4);
    dockLamp(room, [-7.2, 0, -31], true);
    boat(room, [-10, -14], 15, 'canvas');
    room.add('checkpoints', { at: [0, 0, -2.4], radius: 2 });
    room.add('checkpoints', { at: [0, 0, -33], radius: 3 });
    room.add('enemies', { note: 'bell pier', kind: 'gull', at: [7, 7, -20] });
    room.add('enemies', { kind: 'gull', at: [-6, 8, -36] });
    room.add('enemies', { note: 'bell pier: climbs out of the water beside the gate', kind: 'diver', at: [-4.6, 1, -36.4], hides: [-9.4, SEA, -36.4] });
  });
}

/** Calm: a tea house between lanterns. */
export function buildTeaPier() {
  return piece({ to: [0, 0, -33] }, (room) => {
    deck(room, [-3, 3], [-8, -0.05], 0, { note: 'tea pier: its beginning' });
    for (const side of BOTH_SIDES) fence(room, 0, [side * 2.85, -7.8], [side * 2.85, -0.3], side < 0 ? { note: 'tea pier: railings' } : {});
    deck(room, [-12, 12], [-27, -7.95], 0, { note: 'tea pier: place in front of the tea house' });
    deck(room, [-3, 3], [-33, -26.95], 0);
    for (const side of BOTH_SIDES) {
      fence(room, 0, [side * 11.85, -26.8], [side * 11.85, -8.2]);
      fence(room, 0, [side * 3.2, -8.1], [side * 11.7, -8.1]);
      fence(room, 0, [side * 3.2, -26.85], [side * 11.7, -26.85]);
      fence(room, 0, [side * 2.85, -32.8], [side * 2.85, -27.2]);
    }
    hut(room, [-7, 0, -19], [7, 4, 9], 81, { paint: 'red paint', smoke: true, cog: { x: 3.75, y: 2.8, z: 2.6, radius: 1.1, side: true } }, { note: 'tea pier: tea house' });
    // Low tables with cushions and tea.
    [[5.4, -12.4], [8.4, -17], [5, -21.6]].forEach(([x, z], i) => {
      room.box([x, 0, z], [1.8, 0.5, 1.2], 'dark wood', i === 0 ? { note: 'tea pier: tables' } : {});
      room.post([x, 0.5, z], 0.2, 0.26, 'copper', SHOW_ONLY);
      for (const side of BOTH_SIDES) {
        room.post([x + side * 0.55, 0.5, z + side * 0.3], 0.09, 0.12, 'plaster', SHOW_ONLY);
        room.box([x, 0, z + side * 1.2], [1, 0.16, 0.8], i % 2 ? 'blue canvas' : 'red canvas', SHOW_ONLY);
      }
    });
    // Ropes with lanterns between four posts.
    const posts = [[-11.2, -9], [11.2, -9], [11.2, -26], [-11.2, -26]];
    for (const [i, [x, z]] of posts.entries()) {
      room.post([x, 0, z], 0.13, 5.4, 'dark wood', i === 0 ? { note: 'tea pier: lanterns' } : {});
      const [nextX, nextZ] = posts[(i + 1) % 4];
      if (z === nextZ) lanternString(room, [Math.min(x, nextX), 5.3, z], [Math.max(x, nextX), 5.3, z], { count: 6, sag: 1 });
      else lanternString(room, [x, 5.3, Math.min(z, nextZ)], [x, 5.3, Math.max(z, nextZ)], { count: 4, sag: 1 });
    }
    room.lamp([4, 4.4, -17], '#ffb45e', 1.6, 22);
    for (const [x, z] of [[-6, -4], [6, -30], [15, -14], [-15.4, -22]]) {
      room.box([x, SEA + 0.02, z], [0.8, 0.1, 0.8], 'dark wood', SHOW_ONLY);
      room.box([x, SEA + 0.12, z], [0.5, 0.55, 0.5], 'lantern', SHOW_ONLY);
    }
    crate(room, [-4, 0, -25.4], 1.3);
    crate(room, [10.6, 0, -25.4], 1.2, 'copper');
    boat(room, [15.6, -20], 5, null);
    boat(room, [-8, -31], 80, 'blue canvas');
    room.add('cogPiles', { note: 'tea pier: behind the tea house, and in a corner', at: [-11.1, 0.8, -20], cogs: 4 });
    room.add('cogPiles', { at: [11, 0.8, -9.4], cogs: 3 });
    room.add('checkpoints', { at: [0, 0, -13], radius: 4 });
    room.add('checkpoints', { at: [0, 0, -29.6], radius: 2.4 });
  });
}
