/** Five more places of the village. You come in at z = 0, as high as the harbor, and go towards -z. */
import { piece } from './pieces.mjs';
import { scatter } from './scenery.mjs';
import { lanternString } from './townParts.mjs';
import { boat, crate, deck, dockLamp, fence, hut, SEA, stall, stilts, wheelFrame } from './villageParts.mjs';

const BOTH_SIDES = [-1, 1];
const SHOW_ONLY = { solid: false };

/** A fish that lies along x, or hangs with its head up. */
function fish(room, [x, y, z], material, { size = 1, hangs = false } = {}) {
  const at = (along, across) => (hangs ? [x + across, y - along, z] : [x + along, y + across, z]);
  const by = (long, high, deep) => (hangs ? [high * size, long * size, deep * size] : [long * size, high * size, deep * size]);
  room.ball(at(0, 0), by(0.9, 0.34, 0.2), material, SHOW_ONLY);
  const [tailX, tailY, tailZ] = at(0.5 * size, 0);
  room.box([tailX, tailY - 0.15 * size, tailZ], [0.3 * size, 0.3 * size, 0.07], material, { ...SHOW_ONLY, turn: [0, 0, 45] });
}

/** A post with a lantern that leans, half under water. */
function leaningLamp(room, [x, z], lean) {
  room.post([x, -6.4, z], 0.11, 6.6, 'dark wood', { ...SHOW_ONLY, turn: [0, 0, lean] });
  const top = Math.sin((-lean * Math.PI) / 180) * 3.3;
  room.box([x + top, 0, z], [0.42, 0.6, 0.42], 'lantern', { ...SHOW_ONLY, turn: [0, 0, lean] });
}

/** Stalls full of fish on both sides of two canals. */
export function buildFishMarket() {
  const name = 'fish market';
  return piece({ to: [0, 0, -50] }, (room) => {
    deck(room, [-8, 8], [-11, -0.05], 0, { note: `${name}: in front of the first canal` });
    stall(room, [-5, 0, -6], -1, 'blue canvas', { note: `${name}: stalls` });
    stall(room, [5, 0, -6], 1, 'red canvas');
    deck(room, [-10, 10], [-33, -15.5], 0, { note: `${name}: between the canals` });
    stall(room, [-3.4, 0, -20.4], 1, 'canvas');
    stall(room, [3.6, 0, -25], -1, 'blue canvas');
    stall(room, [-5.4, 0, -28.6], -1, 'red canvas');
    const colors = ['copper', 'red paint', 'teal paint', 'orange paint', 'iron'];
    [[-5, -6], [5, -6], [-3.4, -20.4], [3.6, -25], [-5.4, -28.6]].forEach(([x, z], i) => {
      for (const along of [-1.5, -0.5, 0.6, 1.5]) fish(room, [x, 1.34, z + along], colors[(i + Math.round(along + 2)) % 5], { size: 0.9 });
    });
    // Racks where they dry.
    for (const [i, [x, z]] of [[7.6, -19.4], [-8, -23.4], [7.6, -30]].entries()) {
      for (const end of BOTH_SIDES) room.post([x, 0, z + end * 1.7], 0.1, 2.7, 'dark wood', i + end === -1 ? { note: `${name}: racks with fish` } : {});
      room.box([x, 2.6, z], [0.12, 0.12, 3.8], 'dark wood');
      for (const along of [-1.3, -0.65, 0, 0.65, 1.3]) fish(room, [x, 1.9, z + along], colors[Math.abs(Math.round(along * 2 + i)) % 5], { hangs: true });
    }
    // A tank with fish that are still alive.
    room.box([0, 0, -29.6], [3.4, 0.5, 1.8], 'brass', { note: `${name}: tank` });
    room.box([0, 0.5, -29.6], [3.2, 1.5, 1.6], 'clock glass');
    room.box([0, 2, -29.6], [3.4, 0.14, 1.8], 'brass');
    [[-0.9, 1, 'orange paint'], [0.3, 1.4, 'red paint'], [0.9, 0.9, 'yellow paint']].forEach(([x, y, color]) => fish(room, [x, y, -29.6 + x * 0.3], color, { size: 0.8 }));
    for (const [x, z, size, material] of [[8.6, -24.6, 1.3, 'planks'], [9, -26, 1, 'copper'], [-8.8, -18, 1.4, 'planks'], [6.8, -1.6, 1.2, 'planks']]) crate(room, [x, 0, z], size, material);

    // The second canal is wider. A ferry goes along it.
    room.add('lifts', { note: `${name}: ferry`, at: [-4, -1.6, -37.5], to: [4, -1.6, -37.5], size: [4.4, 0.5, 4], time: 3.6, pause: 0.9, material: 'planks' });
    deck(room, [-6, 6], [-50, -42], 0, { note: `${name}: behind the second canal` });
    for (const x of BOTH_SIDES) {
      fence(room, 0, [x * 7.85, -10.8], [x * 7.85, -0.3], x < 0 ? { note: `${name}: railings` } : {});
      fence(room, 0, [x * 5.85, -49.8], [x * 5.85, -46.6]);
      hut(room, [x * 13.8, 0, -23], [6.6, 4.2, 8], x < 0 ? 101 : 104, { sea: true, flat: true, paint: x < 0 ? 'green paint' : 'yellow paint' }, x < 0 ? { note: `${name}: houses with the ninja on their roofs` } : {});
      for (const z of [-26.9, -19.1]) room.box([x * 13.8, 4.5, z], [7.2, 0.7, 0.2], 'dark wood');
    }
    boat(room, [-12, -13.4], 88, null);
    boat(room, [12.4, -13], 95, 'canvas');
    boat(room, [-14, -38], 84, 'blue canvas');
    dockLamp(room, [-7.2, 0, -10.2], false);
    dockLamp(room, [9.2, 0, -16.4], true, -1);
    dockLamp(room, [-9.2, 0, -32.2], true);
    dockLamp(room, [5.2, 0, -42.8], false, -1);
    room.add('checkpoints', { at: [0, 0, -3], radius: 3 });
    room.add('checkpoints', { at: [0, 0, -18], radius: 3 });
    room.add('checkpoints', { at: [0, 0, -45], radius: 3 });
    room.add('enemies', { note: `${name}: climbs out of the water beside the stalls`, kind: 'diver', at: [7, 1, -22.6], hides: [11.6, SEA, -30] });
    room.add('enemies', { kind: 'diver', at: [-3.6, 1, -44.6], hides: [-8.4, SEA, -44.6] });
    room.add('enemies', { kind: 'gull', at: [2, 7, -34] });
    room.add('enemies', { note: `${name}: leaps between the two roofs`, kind: 'ninja', at: [11, 5.2, -21], perches: [[11, 5.2, -25], [-11, 5.2, -25], [-11, 5.2, -21]] });
  });
}

/** A street that sank into the sea. Its houses look out of the water with their roofs. */
export function buildSunkenStreet() {
  const name = 'sunken street';
  const low = -2;
  return piece({ to: [0, 0, -52] }, (room) => {
    deck(room, [-3, 3], [-3, -0.05], 0, { note: `${name}: steps down` });
    for (let i = 0; i < 4; i++) {
      room.box([0, -0.8 - i * 0.4, -3.4 - i * 0.8], [4.6, 0.4, 0.8], 'drift wood');
      room.box([0, low + i * 0.4, -46.4 - i * 0.8], [4.6, 0.4, 0.8], 'drift wood', i === 0 ? { note: `${name}: steps up again` } : {});
    }
    deck(room, [-3, 3], [-52, -49.2], 0);
    /** A piece of the street that is still above the water. */
    const street = ([left, right], [front, back], more) => {
      room.box([(left + right) / 2, low - 0.4, (front + back) / 2], [right - left, 0.4, back - front], 'cobbles', more);
      room.box([(left + right) / 2, low - 1.6, (front + back) / 2], [right - left - 0.3, 1.2, back - front - 0.3], 'stone', SHOW_ONLY);
      stilts(room, [left, right], [front, back], low);
    };
    street([-4, 4], [-14, -6.2], { note: `${name}: what is left of the street` });
    street([-7, 1], [-27, -20]);
    street([5.6, 12], [-30, -20]);
    street([-4, 4], [-46, -37.6]);
    room.box([-2, low - 0.3, -17], [1.3, 0.3, 6.2], 'planks', { note: `${name}: narrow plank` });
    [2.15, 4.45].forEach((x, i) => room.add('crumbling', { ...(i === 0 ? { note: `${name}: rotten planks` } : {}), at: [x, low - 0.3, -23.6], size: [2.2, 0.3, 2.4], material: 'planks', holds: 0.8, returns: 4 }));

    // A roof to walk over, and others to look at.
    room.box([8.8, -7, -36.4], [6.4, 6.2, 6.8], 'dark wood', { note: `${name}: roof on your way` });
    room.box([8.8, -0.85, -36.4], [7, 0.1, 7.4], 'roof tiles');
    room.box([11, -0.8, -38.4], [1, 1.8, 1], 'brick');
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? 1 : -1;
      const [x, z] = [side * (12 + scatter(i, 31) * 5) + (side > 0 ? 6 : 0), -5 - i * 5.2];
      const [wide, deep] = [5 + scatter(i, 32) * 2.4, 5 + scatter(i, 33) * 2];
      const lean = (scatter(i, 34) - 0.5) * 26;
      room.taper([x, SEA - 1 + scatter(i, 35) * 0.9, z], [wide, 2.6, deep], [wide * 0.3, deep * 0.7], ['roof tiles', 'copper', 'jade tiles'][i % 3], { ...SHOW_ONLY, turn: [0, 0, lean], ...(i === 0 ? { note: `${name}: roofs in the water` } : {}) });
      room.post([x + wide * 0.2, SEA, z + 0.6], 0.3, 2.6, 'brick', { ...SHOW_ONLY, turn: [0, 0, lean] });
    }
    for (const [x, z, lean] of [[-5.4, -11, 9], [5.2, -17, -12], [-9, -31, 14], [1.4, -33, -7], [-6, -40, 8]]) leaningLamp(room, [x, z], lean);
    for (const [x, z, height] of [[-3.4, -7, 1.9], [0.4, -26.4, 1.5], [11.4, -20.6, 2.2], [3.4, -45, 1.4]]) {
      room.box([x, low, z], [0.9, height, 0.9], 'brick');
      room.box([x, low + height, z], [1.1, 0.14, 1.1], 'moss');
    }
    crate(room, [-6, low, -21], 1.3);
    crate(room, [3.2, low, -38.6], 1.2, 'copper');
    boat(room, [7, -12], 40, null);
    boat(room, [-12, -46], -30, 'canvas');
    dockLamp(room, [-3.5, low, -13.4], true);
    dockLamp(room, [6.2, low, -29.4], true);
    dockLamp(room, [-3.5, low, -45.4], true);
    room.add('checkpoints', { at: [0, low, -8.6], radius: 2.6 });
    room.add('checkpoints', { at: [-3.4, low, -22.4], radius: 2.4 });
    room.add('checkpoints', { at: [8.6, low, -24], radius: 2.6 });
    room.add('checkpoints', { at: [0, low, -42], radius: 2.8 });
    room.add('enemies', { note: `${name}: climb out of the water`, kind: 'diver', at: [2.4, low + 1, -11.6], hides: [6.8, SEA, -11.6] });
    room.add('enemies', { kind: 'diver', at: [-5, low + 1, -25], hides: [-9.6, SEA, -25] });
    room.add('enemies', { kind: 'diver', at: [-2.4, low + 1, -40], hides: [-7, SEA, -40] });
    room.add('enemies', { kind: 'gull', at: [2, 5, -30] });
  });
}

/** A spool with rope around it. You can stand on it. */
function spool(room, [x, y, z], radius, height, more = {}) {
  room.post([x, y, z], radius, height, 'dark wood', more);
  room.post([x, y + 0.24, z], radius * 1.02, height - 0.48, 'canvas', SHOW_ONLY);
  for (let up = 0.5; up < height - 0.4; up += 0.45) room.post([x, y + up, z], radius * 1.05, 0.1, 'drift wood', SHOW_ONLY);
}

/** Up over spools, and between two towers on platforms that hang from ropes. */
export function buildRopeWorks() {
  const name = 'rope works';
  const high = 5.4;
  return piece({ to: [0, 0, -54] }, (room) => {
    deck(room, [-6, 6], [-14, -0.05], 0, { note: `${name}: yard` });
    [[2.4, -6, 1.4], [3.6, -9.2, 2.8], [1.4, -12, 4.2]].forEach(([x, z, height], i) => spool(room, [x, 0, z], 1.3, height, i === 0 ? { note: `${name}: spools to climb on` } : {}));
    spool(room, [-4, 0, -4], 1, 1.6);
    spool(room, [-4.4, 0, -11.6], 1.2, 2.2);
    for (const [front, back] of [[-22, -14.4], [-43, -34.4]]) {
      deck(room, [-4.4, 4.4], [front, back], high, { note: `${name}: tower` });
      for (const side of BOTH_SIDES) {
        fence(room, high, [side * 4.25, front + 0.2], [side * 4.25, back - 0.2]);
        for (const z of [front + 0.5, back - 0.5]) room.post([side * 3.9, high, z], 0.16, 6.4, 'dark wood');
      }
      room.taper([0, high + 6.4, (front + back) / 2], [10, 1.6, back - front + 1.6], [4, 3], 'roof tiles');
      for (const side of BOTH_SIDES) room.cog([side * 4.5, high + 4.6, (front + back) / 2], 1.3, 12, side * 24, 'brass', [0, 90, 0]);
    }
    const platform = { size: [3.4, 0.4, 3.4], material: 'planks', time: 3.2, pause: 0.8, chain: 6.4 };
    room.add('lifts', { note: `${name}: platforms that hang from ropes`, ...platform, at: [-3.4, high - 0.4, -25.2], to: [3.4, high - 0.4, -25.2] });
    room.add('lifts', { ...platform, at: [3.4, high - 0.4, -31], to: [-3.4, high - 0.4, -31] });
    for (const z of [-25.2, -31]) room.box([0, high + 6.4, z], [9, 0.36, 0.36], 'dark wood');
    // Ropes from tower to tower.
    for (const [x, y, radius] of [[-3.9, 11, 0.12], [3.9, 11, 0.12], [-2, 11.6, 0.08], [2, 11.6, 0.08]]) room.pipe([x, y, -28.2], 13.4, 'z', radius, 'canvas', { ...SHOW_ONLY, ...(x < -3 ? { note: `${name}: ropes` } : {}) });

    deck(room, [-6, 6], [-54, -41.6], 0, { note: `${name}: store` });
    for (const side of BOTH_SIDES) {
      fence(room, 0, [side * 5.85, -13.8], [side * 5.85, -0.3], side < 0 ? { note: `${name}: railings` } : {});
      fence(room, 0, [side * 5.85, -53.8], [side * 5.85, -50]);
    }
    spool(room, [-4.4, 0, -51], 1.2, 1.5);
    spool(room, [4.6, 0, -52], 1, 1.3);
    for (let i = 0; i < 3; i++) room.add('rings', { at: [-4.6, 0.3 + i * 0.3, -44.4], radius: 0.9, thickness: 0.2, turn: [90, 0, 0], material: 'canvas' });
    hut(room, [11.4, 0, -40], [7, 5, 8], 111, { sea: true, flat: true, paint: 'orange paint' }, { note: `${name}: house with the ninja on its roof` });
    for (const z of [-43.9, -36.1]) room.box([11.4, 5.3, z], [7.6, 0.7, 0.2], 'dark wood');
    hut(room, [-11.4, 0, -8], [7, 5.4, 8], 113, { sea: true, paint: 'teal paint', smoke: true, cog: { x: 3.7, y: 3.6, z: 0, radius: 1.5, side: true } });
    boat(room, [9, -22], 10, 'red canvas');
    boat(room, [-9, -30], -12, null);
    dockLamp(room, [-5.2, 0, -1.2], true);
    dockLamp(room, [5.2, 0, -43], true, -1);
    room.lamp([0, high + 5, -18], '#ffb860', 1.3, 18);
    room.lamp([0, high + 5, -38.6], '#ffb860', 1.3, 18);
    room.add('checkpoints', { at: [0, 0, -3], radius: 3 });
    room.add('checkpoints', { at: [0, high, -18], radius: 2.8 });
    room.add('checkpoints', { at: [0, high, -38], radius: 2.8 });
    room.add('checkpoints', { at: [0, 0, -50], radius: 2.8 });
    room.add('enemies', { note: name, kind: 'gull', at: [6, 9, -21] });
    room.add('enemies', { note: `${name}: leaps between the roof and the second tower`, kind: 'ninja', at: [8.6, 6, -40], perches: [[8.6, 6, -42.4], [3.4, high + 0.7, -42], [8.6, 6, -37.6]] });
    room.add('enemies', { note: `${name}: climbs out of the water beside the store`, kind: 'diver', at: [3.8, 1, -47], hides: [8.4, SEA, -48] });
  });
}

/** Millstones that turn over the water, stamps that crush the grain, and a gate with a button. */
export function buildWaterMill() {
  const name = 'water mill';
  const [half, roof] = [8, 8.4];
  return piece({ to: [0, 0, -40], opens: ['mill button'] }, (room) => {
    deck(room, [-5, 5], [-6, -0.05], 0, { note: `${name}: pier in front of it` });
    room.wallWithDoorway(-5.4, [-half - 0.3, half + 0.3], [-0.6, roof], { width: 5, height: 5 }, 'drift wood', { note: `${name}: the mill`, thickness: 0.6 });
    for (const side of BOTH_SIDES) {
      room.box([side * half, -0.6, -21], [0.6, roof + 0.6, 30.6], 'drift wood');
      for (const z of [-10, -17, -24, -31]) {
        room.box([side * (half - 0.36), -0.6, z], [0.3, roof + 0.6, 0.5], 'dark wood');
        room.box([side * (half - 0.34), 3.2, z + 3.4], [0.1, 2, 1.8], 'amber window', SHOW_ONLY);
      }
    }
    room.taper([0, roof, -21], [half * 2 + 2.4, 3.4, 33], [1, 29], 'roof tiles');
    for (const z of [-10, -17, -24, -31]) room.box([0, roof - 0.7, z], [half * 2, 0.5, 0.5], 'dark wood');
    // The stones, each with its axle.
    [[1, 0, -10.6, 30], [-1.6, 0.7, -17, -34]].forEach(([x, top, z, spin], i) => {
      room.add('turntables', { ...(i === 0 ? { note: `${name}: millstones` } : {}), at: [x, top - 0.9, z], radius: 2.9, height: 0.9, teeth: 30, spin, material: 'stone' });
      room.post([x, top, z], 0.34, roof - 0.7 - top, 'dark wood');
      room.cog([x, 6.4, z], 1.5, 14, -spin, 'brass', [90, 0, 0]);
      room.post([x, -9, z], 0.5, 8, 'dark bronze', SHOW_ONLY);
    });
    deck(room, [-half + 0.3, half - 0.3], [-36, -21], 0, { note: `${name}: floor with the stamps` });
    for (const [i, x] of [-3.85, 3.85].entries()) {
      room.add('hammers', { ...(i === 0 ? { note: `${name}: stamps` } : {}), at: [x, 0, -28.9], size: [7.1, 2.2, 2.6], material: 'iron', rise: 4, hangsFrom: roof - 0.8, every: 2.8, delay: i * 1.4, damage: 30 });
      room.box([x, 0, -28.9], [7.1, 0.06, 3], 'hazard', SHOW_ONLY);
    }
    for (const [x, z] of [[-6.4, -22.6], [-5.2, -22.2], [6.4, -35.2], [-6.9, -26.2]]) room.ball([x, 0.45, z], [1.2, 1, 1.1], 'canvas');
    room.add('cogPiles', { note: `${name}: behind the sacks`, at: [-7, 0.6, -34.6], cogs: 2 });
    room.box([7.1, 0, -33], [0.5, 3.2, 2.6], 'dark wood');
    room.add('switches', { note: `${name}: on the wall with the wheel`, name: 'mill button', kind: 'button', at: [6.85, 1.5, -33], turn: -90 });
    const wall = -36.4;
    room.wallWithDoorway(wall, [-half - 0.3, half + 0.3], [-0.6, roof], { width: 4, height: 4.4 }, 'drift wood', { note: `${name}: wall with the gate`, thickness: 1, step: 'dark wood' });
    room.cog([0, 6.2, wall + 0.7], 1.3, 12, 20, 'brass');
    room.add('doors', { note: `${name}: gate`, at: [0, 0, wall], size: [4, 4.4, 0.5], material: 'brass', switches: ['mill button'] });
    deck(room, [-4, 4], [-40, -36.9], 0);

    // The wheel that drives it all.
    const wheel = [11.4, 1.6, -28];
    room.add('wheels', { note: `${name}: its wheel`, at: wheel, radius: 5.2, along: 'z', floors: 8, size: [3, 0.3, 1.8], spin: 24, paddles: true, material: 'dark wood', floor: 'drift wood' });
    wheelFrame(room, wheel, 2.4, 'z');
    room.pipe([9.4, 1.6, -28], 4, 'x', 0.3, 'dark bronze', SHOW_ONLY);
    hut(room, [-13, 0, -14], [6.6, 5, 8], 121, { sea: true, paint: 'plaster', smoke: true });
    boat(room, [-10, -33], 8, 'canvas');
    boat(room, [11, -10], -20, null);
    room.lamp([0, 6.4, -13.8], '#ffb860', 1.5, 20);
    room.lamp([0, 6.6, -31.6], '#ffb860', 1.5, 20);
    room.add('checkpoints', { at: [0, 0, -2.6], radius: 2.4 });
    room.add('checkpoints', { at: [0, 0, -23], radius: 2.4 });
    room.add('checkpoints', { at: [0, 0, -33], radius: 2.8 });
    for (const side of BOTH_SIDES) room.box([side * 7, 3.4, -33.4], [1.7, 0.3, 3], 'planks', side < 0 ? { note: `${name}: shelves for the ninja` } : {});
    room.box([-7, 3.4, -23], [1.7, 0.3, 3], 'planks');
    room.add('enemies', { note: name, kind: 'diver', at: [-4, 1, -33] });
    room.add('enemies', { kind: 'ninja', at: [-6.8, 4.6, -33.4], perches: [[6.8, 4.6, -33.4], [-6.8, 4.6, -23]] });
  });
}

/** Calm: hot baths over the cold sea. */
export function buildBathhouse() {
  const name = 'bathhouse';
  return piece({ to: [0, 0, -37] }, (room) => {
    deck(room, [-3, 3], [-7, -0.05], 0, { note: `${name}: its beginning` });
    deck(room, [-12, 12], [-31, -6.95], 0, { note: `${name}: the floor` });
    deck(room, [-3, 3], [-37, -30.95], 0);
    for (const side of BOTH_SIDES) {
      fence(room, 0, [side * 2.85, -6.8], [side * 2.85, -0.3], side < 0 ? { note: `${name}: railings` } : {});
      fence(room, 0, [side * 2.85, -36.8], [side * 2.85, -31.2]);
      fence(room, 0, [side * 11.85, -30.8], [side * 11.85, -7.2]);
      fence(room, 0, [side * 3.2, -7.1], [side * 11.7, -7.1]);
      fence(room, 0, [side * 3.2, -30.85], [side * 11.7, -30.85]);
    }
    /** A basin that you can climb into. */
    const basin = ([x, z], [wide, long], more) => {
      for (const side of BOTH_SIDES) {
        room.box([x + side * (wide / 2), 0, z], [0.5, 0.8, long + 0.5], 'stone', side < 0 ? more : {});
        room.box([x, 0, z + side * (long / 2)], [wide - 0.5, 0.8, 0.5], 'stone');
      }
      room.box([x, 0.02, z], [wide - 0.5, 0.56, long - 0.5], 'glowing water', SHOW_ONLY);
      for (const [dx, dz] of [[-0.25, -0.25], [0.2, 0.1], [-0.1, 0.32]]) room.add('smoke', { at: [x + dx * wide, 0.8, z + dz * long], push: [0.5, 2.6, 0.3], size: 0.7 });
    };
    basin([-7, -19], [6.4, 10], { note: `${name}: hot baths` });
    basin([7.4, -13.4], [5, 4.6]);
    basin([7.4, -24], [5, 4.6]);
    // A roof over the large one, with cloths in front of it.
    for (const x of [-11.2, -2.9]) for (const z of [-25.4, -19, -12.6]) room.box([x, 0, z], [0.34, 4.2, 0.34], 'lacquer');
    room.taper([-7, 4.2, -19], [10.4, 2, 15], [3, 10], 'jade tiles');
    room.box([-7, 3.9, -19], [8.8, 0.3, 13.4], 'dark wood');
    for (let i = 0; i < 6; i++) room.box([-2.9, 2.7, -13.6 - i * 2.1], [0.06, 1.2, 1.9], i % 2 ? 'blue canvas' : 'red canvas', SHOW_ONLY);
    // The stove that heats the water.
    room.post([-7, 0, -28.6], 1.3, 2.6, 'copper', { note: `${name}: stove` });
    room.post([-7, 2.6, -28.6], 0.4, 4.6, 'dark bronze');
    room.box([-7, 0.5, -27.3], [0.9, 0.7, 0.2], 'molten', SHOW_ONLY);
    room.add('smoke', { at: [-7, 7.4, -28.6], push: [2, 4.4, 0.8], size: 1.1 });
    room.pipe([-7, 0.7, -26], 3.4, 'z', 0.2, 'brass', SHOW_ONLY);
    // Benches, buckets and towels.
    for (const [x, z] of [[3.2, -11], [10.6, -18.8]]) {
      room.box([x, 0, z], x > 5 ? [0.9, 0.5, 3] : [3, 0.5, 0.9], 'planks');
      room.box([x, 0.5, z], [0.7, 0.2, 0.6], x > 5 ? 'teal paint' : 'canvas', SHOW_ONLY);
    }
    for (const [x, z] of [[-2, -26.6], [-1.3, -27.4], [4.2, -18.6], [3.8, -17.8]]) {
      room.post([x, 0, z], 0.32, 0.45, 'planks', SHOW_ONLY);
      room.post([x, 0.3, z], 0.34, 0.07, 'brass', SHOW_ONLY);
    }
    const posts = [[11.2, -8], [11.2, -30]];
    for (const [x, z] of posts) room.post([x, 0, z], 0.13, 5.2, 'dark wood');
    lanternString(room, [11.2, 5.1, -30], [11.2, 5.1, -8], { count: 7, sag: 1, more: { note: `${name}: lanterns` } });
    dockLamp(room, [2.6, 0, -1], false, -1);
    dockLamp(room, [3.4, 0, -29.8], true);
    room.lamp([-7, 3.2, -19], '#8fe8dc', 1.1, 14);
    room.lamp([6, 4.2, -18.8], '#ffb45e', 1.4, 20);
    hut(room, [-16.8, 0, -20], [6, 5, 8], 131, { sea: true, paint: 'yellow paint', smoke: true });
    boat(room, [16, -25], 8, 'canvas');
    room.add('cogPiles', { note: `${name}: in the small bath, and behind the stove`, at: [7.4, 1, -24], cogs: 3 });
    room.add('cogPiles', { at: [-10.4, 0.8, -29.4], cogs: 4 });
    room.add('checkpoints', { at: [0, 0, -13.6], radius: 2.8 });
    room.add('checkpoints', { at: [0, 0, -33.4], radius: 2.4 });
  });
}
