/** Five more ships of the fleet. You stand at the tip of a bow at z = 0, and go towards -z. */
import { airship, cabin } from './airship.mjs';
import { crates } from './airships.mjs';
import { turntable } from './clockParts.mjs';
import { piece } from './pieces.mjs';

const BOTH_SIDES = [-1, 1];
const SHOW_ONLY = { solid: false };

/** A wide plank with a handrail on both sides, from the bow before it to the stern at `to`. */
function gangway(room, to, note, x = 0) {
  const length = 1.6 - to;
  const middle = 1.6 - length / 2;
  room.box([x, -0.35, middle], [2.6, 0.3, length], 'planks', { note: `gangway to the ${note}` });
  for (const side of BOTH_SIDES) {
    room.box([x + side * 1.35, -0.42, middle], [0.12, 0.44, length], 'brass');
    room.box([x + side * 1.35, 0.9, middle - 0.7], [0.1, 0.1, length - 4], 'brass');
    for (const share of [-0.5, -0.17, 0.17, 0.5]) room.box([x + side * 1.35, 0, middle - 0.7 + share * (length - 4.2)], [0.12, 0.9, 0.12], 'brass');
  }
}

/** A balloon that carries something at `at`, on ropes. */
function carrier(room, [x, y, z], material, spread, more = {}) {
  room.add('balloons', { ...more, at: [x, y + 9.4, z], size: [5.4, 5, 5.4], material, ribs: 'copper', ribCount: 10, ribSize: 0.1 });
  for (const side of BOTH_SIDES) room.post([x + side * spread, y, z], 0.06, 8, 'iron', SHOW_ONLY);
}

/** Large flat rotors that keep themselves in the air, and the ship that they belong to. */
export function buildRotorShip() {
  const name = 'rotor ship';
  return piece({ to: [0, 0, -51] }, (room) => {
    const rotors = [[0, 0, -4.4, 2.7, 32], [-2.6, 0.8, -10.4, 2.7, -36], [1.8, 1.6, -15.6, 2.7, 34]];
    rotors.forEach(([x, top, z, radius, spin], i) => {
      turntable(room, [x, top, z], radius, spin, i === 0 ? { note: `${name}: rotors to cross` } : {});
      room.post([x, top - 2.6, z], 0.34, 2, 'copper');
      room.taper([x, top - 4, z], [0.2, 1.4, 0.2], [1.1, 1.1], 'bronze plates', SHOW_ONLY);
      room.add('propellers', { at: [x, top - 2.3, z], radius: 2.1, blades: 5, spin: spin * 9, turn: [90, 0, 0], material: 'dark bronze' });
      room.add('smoke', { at: [x, top - 4, z], push: [0, -2, 1.4], size: 0.4 });
    });
    room.add('jets', { note: `${name}: wind across the second rotor`, kind: 'wind', at: [-2.6, 0, -10.4], size: [12, 4, 3], push: [5, 0, 0], on: 1.6, off: 2.4 });
    airship(room, { note: name, x: 0, y: 0, z: -32, width: 12, length: 26, style: 'bronze', openStern: true });
    cabin(room, [2.8, 0, -34], [4.6, 2.8, 6], 'bronze');
    // Spare rotors on the deck.
    for (const [i, [x, z, radius]] of [[-4, -25, 1.5], [-4.2, -38, 1.3]].entries()) {
      for (const up of [0, 0.5]) room.add('cogs', { ...(i + up === 0 ? { note: `${name}: spare rotors` } : {}), at: [x, 0.3 + up, z], radius, teeth: 12, thickness: 0.3, turn: [90, 0, 0], spin: 0, material: up ? 'copper' : 'brass' });
      room.post([x, 0, z], radius * 0.8, 0.9, 'iron');
    }
    crates(room, [[4.6, 0, -22, 1.4], [3.2, 0, -21.6, 1.1, 'copper'], [-4.6, 0, -43, 1.4, 'brass']]);
    room.lamp([0, 5.4, -27], '#ffd08a', 1.4, 20);
    room.lamp([0, 5.4, -40], '#ffd08a', 1.2, 18);
    room.add('checkpoints', { at: [0, 0, -23], radius: 4 });
    room.add('checkpoints', { at: [0, 0, -43], radius: 4 });
    room.add('enemies', { note: name, kind: 'balloonMine', at: [5, 5, -11] });
    room.add('enemies', { kind: 'harpooner', at: [-2, 1, -30] });
    room.add('enemies', { kind: 'drone', at: [-5, 7, -42] });
  });
}

/** Two hulls side by side. Each of them is blocked somewhere, so you have to change from one to the other and back. */
export function buildTwinShip() {
  const name = 'twin ship';
  const [left, right] = [-6.5, 6.5];
  return piece({ to: [6.5, 0, -46.5] }, (room) => {
    room.box([0, -0.35, -3.2], [2.6, 0.3, 9.6], 'planks', { note: `gangway to the ${name}` });
    room.box([3.4, -0.35, -9.2], [9, 0.3, 2.8], 'planks');
    for (const [x, z, wide, long] of [[-1.35, -4.6, 0.12, 12], [3.4, -10.6, 9, 0.12]]) room.box([x, -0.42, z], [wide, 0.44, long], 'brass');
    const ship = { y: 0, z: -27, width: 9, length: 30 };
    airship(room, { ...ship, note: `${name}: right hull`, x: right, style: 'amber', openStern: true, gaps: [{ side: 'left', from: -17, to: -21.4 }, { side: 'left', from: -31, to: -37 }] });
    airship(room, { ...ship, note: `${name}: left hull`, x: left, style: 'amber', gaps: [{ side: 'right', from: -17, to: -21.4 }, { side: 'right', from: -31, to: -37 }] });
    // Beams that hold them together, too low and too thin to walk on.
    for (const [i, z] of [-14.6, -25, -39].entries()) room.pipe([0, -1.6, z], 4.4, 'x', 0.3, 'dark bronze', { ...SHOW_ONLY, ...(i === 0 ? { note: `${name}: what holds the hulls together` } : {}) });

    /** Cargo from rail to rail. */
    const block = (x, z, more) => {
      room.box([x, 0, z], [8.5, 4.4, 3.4], 'planks', more);
      for (const side of BOTH_SIDES) for (const end of BOTH_SIDES) room.box([x + side * 2.6, 0, z + end * 1.74], [0.3, 4.4, 0.12], 'dark bronze', SHOW_ONLY);
      room.box([x, 2, z], [8.56, 0.3, 3.52], 'copper', SHOW_ONLY);
      for (const side of BOTH_SIDES) room.box([x + side * 2, 4.4, z], [2.4, 1.4, 2.4], side > 0 ? 'copper' : 'planks');
    };
    block(right, -25.4, { note: `${name}: cargo that blocks each hull` });
    block(left, -40.2);
    const plank = { size: [1.9, 0.3, 2.4], material: 'planks', holds: 0.9, returns: 3 };
    for (const [i, x] of [-1, 1].entries()) room.add('crumbling', { ...(i === 0 ? { note: `${name}: rotten planks back to the right hull` } : {}), ...plank, at: [x * 0.98, -0.3, -34] });

    crates(room, [[9.4, 0, -16, 1.4], [-9.4, 0, -14, 1.6], [-9.2, 0, -16, 1.1, 'copper'], [-9.6, 0, -30, 1.4, 'brass'], [9.6, 0, -38.6, 1.3]]);
    room.post([-9, 0, -22.6], 0.7, 1.8, 'copper');
    room.lamp([right, 5.4, -17], '#ffd08a', 1.3, 18);
    room.lamp([left, 5.4, -27], '#ffd08a', 1.3, 18);
    room.lamp([right, 5.4, -36], '#ffd08a', 1.3, 18);
    room.add('checkpoints', { at: [right, 0, -15], radius: 3 });
    room.add('checkpoints', { at: [left, 0, -20], radius: 3 });
    room.add('checkpoints', { at: [right, 0, -36], radius: 3 });
    room.add('enemies', { note: name, kind: 'harpooner', at: [-7, 1, -27] });
    room.add('enemies', { kind: 'drone', at: [0, 6, -26] });
    room.add('enemies', { kind: 'drone', at: [10, 7, -42] });
  });
}

/** Gusts blow over the planks and over the deck, which has no railing there. Walls of cargo keep them off. */
export function buildStormShip() {
  const name = 'storm ship';
  return piece({ to: [0, 0, -54] }, (room) => {
    room.box([0, -0.35, -3.2], [2, 0.3, 9], 'planks', { note: `${name}: planks in the wind` });
    room.box([0, -0.5, -10], [5, 0.5, 5], 'bronze plates', { note: `${name}: raft with a shelter` });
    for (const side of BOTH_SIDES) room.box([side * 2.3, 0, -10], [0.3, 2.2, 3.6], 'bronze plates');
    carrier(room, [0, 2.2, -10], 'canvas', 2.3);
    room.box([0, -0.35, -16.2], [2, 0.3, 7.6], 'planks');
    for (const [z, long] of [[-3.2, 9], [-16.2, 7.6]]) for (const side of BOTH_SIDES) room.box([side * 1.05, -0.42, z], [0.12, 0.44, long], 'brass');
    const gust = { kind: 'wind', on: 1.7, off: 2 };
    room.add('jets', { note: `${name}: gusts`, ...gust, at: [0, 0, -4], size: [14, 3, 5], push: [7, 0, 0] });
    room.add('jets', { ...gust, at: [0, 0, -16], size: [14, 3, 5], push: [-7, 0, 0], delay: 1 });
    // Over the deck, from side to side.
    const gaps = BOTH_SIDES.flatMap((side) => [[-25, -30.4], [-35, -40.4]].map(([from, to]) => ({ side: side < 0 ? 'left' : 'right', from, to })));
    airship(room, { note: name, x: 0, y: 0, z: -34, width: 12, length: 28, style: 'bronze', openStern: true, gaps });
    room.add('jets', { ...gust, at: [0, 0, -27.7], size: [22, 3, 4.6], push: [13, 0, 0], delay: 0.6 });
    room.add('jets', { ...gust, at: [0, 0, -37.7], size: [22, 3, 4.6], push: [-13, 0, 0], delay: 1.6 });
    for (const z of [-27.7, -37.7]) {
      // Stripes on the deck show where it blows.
      for (const end of BOTH_SIDES) room.box([0, 0, z + end * 2.5], [11.6, 0.04, 0.3], 'hazard', SHOW_ONLY);
    }
    for (const [i, [x, z]] of [[-3.6, -23], [3.6, -32.7], [-3.6, -32.7], [3.6, -42.6]].entries()) {
      room.box([x, 0, z], [3.4, 2.4, 1.4], 'bronze plates', i === 0 ? { note: `${name}: walls against the wind` } : {});
      room.box([x, 2.4, z], [3.6, 0.2, 1.6], 'brass');
    }
    // Torn flags on the masts show the way of the wind.
    for (const [x, z, way] of [[-5.4, -24.4, 1], [5.4, -41, -1]]) {
      room.post([x, 0, z], 0.12, 5, 'iron');
      room.box([x + way * 1, 4, z], [1.9, 0.9, 0.06], 'red canvas', { ...SHOW_ONLY, turn: [0, 0, way * -8] });
      room.box([x + way * 2.1, 3.8, z], [0.9, 0.5, 0.06], 'red canvas', { ...SHOW_ONLY, turn: [0, 0, way * -20] });
    }
    crates(room, [[4.8, 0, -21.6, 1.2], [-4.6, 0, -43.4, 1.5, 'copper']]);
    room.lamp([0, 5.4, -32.7], '#9ad4ff', 1.5, 22);
    room.lamp([0, 4, -10], '#ffd08a', 1, 14);
    room.add('checkpoints', { at: [0, 0, -10], radius: 2.2 });
    room.add('checkpoints', { at: [0, 0, -22.6], radius: 2.4 });
    room.add('checkpoints', { at: [0, 0, -32.7], radius: 2 });
    room.add('checkpoints', { at: [0, 0, -45], radius: 3 });
    room.add('enemies', { note: name, kind: 'drone', at: [5, 6, -20] });
    room.add('enemies', { kind: 'drone', at: [-5, 7, -40] });
    room.add('enemies', { kind: 'balloonMine', at: [-8, 4, -14] });
  });
}

/** A warship with cannons on both sides, and the largest crew of all. Walls of iron give you cover. */
export function buildGunDeck() {
  const name = 'gun deck';
  return piece({ to: [0, 0, -50] }, (room) => {
    gangway(room, -10, name);
    airship(room, { note: name, x: 0, y: 0, z: -26, width: 16, length: 32, style: 'bronze', openStern: true, clearance: 9 });
    for (const [i, z] of [-15.4, -21.4, -29.4, -35.4].entries()) {
      for (const side of BOTH_SIDES) {
        room.box([side * 5.9, 0, z], [2.4, 0.7, 1.3], 'dark wood', i + side === -1 ? { note: `${name}: cannons` } : {});
        room.pipe([side * 6.4, 1.05, z], 3.2, 'x', 0.42, 'iron');
        for (const along of [5.1, 7.2]) room.pipe([side * along, 1.05, z], 0.3, 'x', 0.52, 'brass', SHOW_ONLY);
        for (const end of BOTH_SIDES) for (const along of [5.2, 6.6]) room.pipe([side * along, 0.34, z + end * 0.72], 0.16, 'z', 0.34, 'brass', SHOW_ONLY);
        room.ball([side * 4.1, 0.25, z + 0.9], [0.5, 0.5, 0.5], 'iron', SHOW_ONLY);
        room.ball([side * 4.2, 0.25, z + 1.5], [0.5, 0.5, 0.5], 'iron', SHOW_ONLY);
      }
    }
    const cover = [[0, -16.6, 4.4], [-3.2, -25, 3.2], [3.2, -25, 3.2], [0, -33.4, 4.4]];
    cover.forEach(([x, z, wide], i) => {
      room.box([x, 0, z], [wide, 1.5, 0.6], 'iron', i === 0 ? { note: `${name}: walls for cover` } : {});
      room.box([x, 1.5, z], [wide + 0.2, 0.16, 0.8], 'hazard');
      for (const side of BOTH_SIDES) room.box([x + side * (wide / 2 - 0.3), 0, z], [0.3, 1.4, 1.3], 'dark bronze');
    });
    // The tower of the captain. You can jump up on it from the box beside it.
    room.box([0, 0, -29.4], [3.6, 2.8, 3], 'bronze plates', { note: `${name}: tower of the captain` });
    room.box([0, 2.8, -29.4], [4, 0.2, 3.4], 'brass');
    room.box([2.6, 0, -29.4], [1.6, 1.4, 1.6], 'planks');
    for (const side of BOTH_SIDES) room.box([side * 1.82, 1.1, -29.4], [0.08, 0.9, 1.8], 'paper window');
    room.add('cogPiles', { note: `${name}: on the tower`, at: [0, 3.6, -29.4], cogs: 4 });
    room.lamp([0, 6, -18], '#ffb45e', 1.6, 22);
    room.lamp([0, 6, -35], '#ffb45e', 1.6, 22);
    room.add('checkpoints', { at: [0, 0, -12.6], radius: 3 });
    room.add('checkpoints', { at: [0, 0, -42], radius: 4 });
    room.add('enemies', { note: name, kind: 'harpooner', at: [0, 1, -21] });
    room.add('enemies', { kind: 'harpooner', at: [3, 1, -38] });
    room.add('enemies', { kind: 'drone', at: [5, 6, -23] });
    room.add('enemies', { kind: 'drone', at: [-5, 7, -34] });
    room.add('enemies', { kind: 'balloonMine', at: [0, 5, -41] });
  });
}

/** Calm: the ship that cooks for the whole fleet. The crew is gone, but the soup is still warm. */
export function buildKitchenShip() {
  const name = 'kitchen ship';
  return piece({ to: [0, 0, -40] }, (room) => {
    gangway(room, -10, name);
    airship(room, { note: name, x: 0, y: 0, z: -22, width: 12, length: 24, style: 'amber', openStern: true });
    // The kitchen, under a roof of cloth.
    for (const x of [-5.2, -1.6]) for (const z of [-15, -24]) room.post([x, 0, z], 0.12, 3.2, 'brass', x < -5 && z > -16 ? { note: `${name}: kitchen under a roof of cloth` } : {});
    room.taper([-3.4, 3.2, -19.5], [4.8, 1, 10.4], [1.6, 9.6], 'red canvas');
    room.box([-5, 0, -19.5], [1.2, 1.1, 8], 'copper');
    room.box([-5, 1.1, -19.5], [1.4, 0.1, 8.2], 'iron');
    for (const [i, z] of [-16.6, -18.4, -20.2, -22].entries()) {
      room.box([-4.36, 0.35, z], [0.1, 0.45, 0.9], 'molten', SHOW_ONLY);
      room.post([-5, 1.2, z], 0.46, 0.45 + (i % 2) * 0.3, i % 2 ? 'brass' : 'copper', SHOW_ONLY);
    }
    for (const z of [-18.4, -22]) room.add('smoke', { at: [-5, 2, z], push: [0.3, 2.4, 0.6], size: 0.35 });
    room.box([-2, 0, -19.5], [0.9, 1, 7], 'dark wood', { note: `${name}: counter` });
    room.box([-2, 1, -19.5], [1.2, 0.1, 7.3], 'planks');
    for (const [i, z] of [-17, -18.3, -20.6, -21.9].entries()) {
      room.post([-2, 1.1, z], 0.26, 0.1, 'clock cream', SHOW_ONLY);
      room.ball([-2, 1.25, z], [0.34, 0.24, 0.34], ['red paint', 'orange paint', 'yellow paint', 'green paint'][i], SHOW_ONLY);
    }
    room.pipe([-3.4, 2.9, -19.5], 8, 'z', 0.05, 'iron', SHOW_ONLY);
    for (const z of [-16.4, -17.6, -19, -20.4, -22]) room.post([-3.4, 2.2, z], 0.2, 0.5, z < -19.5 ? 'brass' : 'copper', SHOW_ONLY);

    // Tables in the sun.
    for (const [i, [x, z]] of [[3.4, -16], [3.6, -21], [3.2, -26]].entries()) {
      room.post([x, 0, z], 0.16, 0.9, 'iron', i === 0 ? { note: `${name}: tables` } : {});
      room.post([x, 0.9, z], 1.1, 0.12, 'planks');
      for (const angle of [0.6, 2.7, 4.8]) room.post([x + Math.sin(angle) * 1.6, 0, z + Math.cos(angle) * 1.6], 0.36, 0.55, 'dark wood');
      room.post([x, 1.02, z], 0.12, 0.4, 'brass', SHOW_ONLY);
      room.ball([x + 0.5, 1.12, z + 0.3], [0.3, 0.2, 0.3], 'orange paint', SHOW_ONLY);
    }
    // Barrels and sacks for the cook.
    for (const [x, z, radius, high] of [[-4.6, -27.4, 0.7, 1.5], [-3.2, -28.4, 0.6, 1.2], [4.8, -30.6, 0.7, 1.5]]) {
      room.post([x, 0, z], radius, high, 'dark wood');
      for (const up of [0.25, high - 0.35]) room.post([x, up, z], radius + 0.05, 0.12, 'brass', SHOW_ONLY);
    }
    for (const [x, z] of [[-4.8, -30], [-3.9, -30.8]]) room.ball([x, 0.45, z], [1.2, 1, 1.1], 'canvas');
    room.add('cogPiles', { note: `${name}: behind the barrels, and under the roof`, at: [-5.3, 0.6, -28.8], cogs: 4 });
    room.add('cogPiles', { at: [-3.4, 0.6, -22.6], cogs: 3 });
    room.lamp([-3.4, 2.7, -19.5], '#ff9a4a', 1, 14);
    room.lamp([2, 5.4, -24], '#ffd08a', 1.3, 20);
    room.add('checkpoints', { at: [0, 0, -12], radius: 3.6 });
    room.add('checkpoints', { at: [0, 0, -32], radius: 3.5 });
  });
}
