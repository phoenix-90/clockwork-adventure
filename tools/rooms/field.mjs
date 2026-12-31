import { buildSea, SHORE } from './harbor.mjs';
import { LOWLAND } from './placeParts.mjs';
import { addPeople } from './people.mjs';
import { buildPlaces, PLACES } from './places.mjs';
import { RoomBuilder } from './RoomBuilder.mjs';

/** The wall between the sandbox and the field. The field goes from there towards -X. */
const WALL = -36;
/** The door from the start of the sandbox is at this z. */
const DOOR = 75;
/** Width and depth of the open ground. */
const SIZE = 300;
const LEFT = WALL - 2 - SIZE;
const [BACK, FRONT] = [DOOR - SIZE / 2, DOOR + SIZE / 2];
const MIDDLE = [WALL - 2 - SIZE / 2, 0, DOOR];
/** What the Eva can reach with its jets: two corners as [x, z]. */
const LAND = { from: [-1480, -600], to: [WALL - 2, 770], ceiling: 230 };
/** West of this x the land is of its own making, down to the sea. */
const WEST = -920;
/** The ground goes on behind the edge of the land, so that nobody sees where it ends. */
const BEYOND = 420;

/** Repeatable "random" numbers from 0 to 1. */
function scatter(i, salt) {
  const n = Math.sin(i * 91.7 + salt * 37.3) * 43758.5453;
  return n - Math.floor(n);
}
const between = (i, salt, from, to) => from + (to - from) * scatter(i, salt);

/**
 * The giant open field next to the sandbox, for the Eva: unit zx, and the places around it that it can fly to.
 * It has no roof. The game puts it together with the sandbox. `field` has what only this room needs. See `FieldData` in src/world/roomData.ts.
 */
export function buildField() {
  const room = new RoomBuilder({
    field: {
      at: MIDDLE,
      size: [SIZE, SIZE],
      landing: [-100, 0, DOOR],
      sky: { color: '#d9b98a', top: '#6f8ea6' },
      clearView: 2.6,
      land: LAND,
      places: PLACES,
      hot: [],
      // Both are filled in by the forest and the colosseum.
      bouncers: [],
      trial: null,
    },
  });
  buildGround(room);
  buildLowland(room);
  buildWall(room);
  buildEdge(room);
  buildRocks(room);
  buildWreck(room);
  buildTargets(room);
  plantTrees(room);
  buildPlaces(room);
  buildSea(room, LAND.from.map((edge) => edge - BEYOND), [WALL, LAND.to[1] + BEYOND]);
  room.sign([-43, 0, DOOR + 6], 'The open field\nArrow keys: up, left, down, right\ncall the Eva: unit zx', 90);
  room.sign([-43, 0, DOOR - 6], 'Press {shop} at its feet to get in\n{attack} left arm   {secondary} right arm\n{weapon1} and {weapon2} change the arms\nHold {jump} to fly', 90);
  room.add('checkpoints', { at: [-44, 0, DOOR], radius: 6 });
  addPeople(room);
  return room;
}

function buildGround(room) {
  room.box([WALL - 170, -2, DOOR], [340, 2, 380], 'field grass', { note: 'ground' });
  // Bare earth, flat enough to walk over. Each patch has a height of its own, or they would flicker.
  for (let i = 0; i < 34; i++) {
    const at = [between(i, 1, LEFT + 20, WALL - 20), 0, between(i, 2, BACK + 15, FRONT - 15)];
    room.post(at, between(i, 3, 5, 13), 0.02 + i * 0.001, 'field earth', { solid: false, ...(i === 0 ? { note: 'bare earth' } : {}) });
  }
  for (let i = 0; i < 9; i++) {
    room.box([WALL - 6 - i * 6.4, 0, DOOR], [6, 0.07, 7 - (i % 2) * 0.8], 'field earth', { solid: false, ...(i === 0 ? { note: 'path from the door to the landing place' } : {}) });
  }
  const [x, , z] = room.basics.field.landing;
  room.post([x, 0, z], 15, 0.08, 'hazard', { solid: false, note: 'landing place' });
  room.post([x, 0, z], 13.6, 0.11, 'iron', { solid: false });
  room.post([x, 0, z], 5, 0.13, 'grate', { solid: false });
}

/** The land between the field and the places around it. The Eva can walk over all of it. */
function buildLowland(room) {
  const [low, high] = [LAND.from.map((edge) => edge - BEYOND), LAND.to[1] + BEYOND];
  const [wide, deep] = [WALL - SHORE, high - low[1]];
  room.box([WALL - wide / 2, LOWLAND - 2, low[1] + deep / 2], [wide, 2, deep], 'field grass', { note: 'the land around the field' });
  // Behind the wall, only to look at from above. The hall of the sandbox is in between.
  const seen = { solid: false };
  room.box([WALL + 250, LOWLAND - 2, (low[1] - 92) / 2], [500, 2, -92 - low[1]], 'field grass', { ...seen, note: 'behind the sandbox' });
  room.box([WALL + 250, LOWLAND - 2, (high + 184) / 2], [500, 2, high - 184], 'field grass', seen);
  // The samples of the last two levels go further to the right than the halls.
  room.box([WALL + 200, LOWLAND - 2, 3], [76, 2, 190], 'field grass', seen);
  room.box([WALL + 369, LOWLAND - 2, 46], [262, 2, 276], 'field grass', seen);

  const isFree = (x, z) => {
    if (x > LEFT - 60 && z > BACK - 100 && z < FRONT + 100) return false;
    return PLACES.every(({ at, radius, name }) => name.includes('sky') || Math.hypot(at[0] - x, at[2] - z) > radius + 24);
  };
  // First what is near, and then the west.
  const near = 150;
  for (let i = 0; i < near + 60; i++) {
    const [left, right] = i < near ? [WEST, WALL - 50] : [SHORE + 34, WEST];
    const [x, z] = [between(i, 120, left, right), between(i, 121, LAND.from[1], LAND.to[1])];
    if (!isFree(x, z)) continue;
    if (i % 3 === 0) {
      room.post([x, LOWLAND - 0.3, z], between(i, 122, 8, 22), 0.32 + i * 0.002, 'field earth', { solid: false });
    } else if (i % 3 === 1) {
      const [wide, tall] = [between(i, 123, 26, 60), between(i, 124, 6, 22)];
      room.taper([x, LOWLAND - 1, z], [wide, tall, wide * 0.8], [wide * 0.44, wide * 0.3], 'field grass', { turn: [0, Math.round(between(i, 125, 0, 180)), 0] });
    } else {
      const wide = between(i, 126, 5, 16);
      room.taper([x, LOWLAND - 0.6, z], [wide, wide * 0.9, wide * 0.9], [wide * 0.4, wide * 0.3], 'field rock', { turn: [0, Math.round(between(i, 127, 0, 90)), 0] });
    }
  }
  const nearTrees = 240;
  for (let i = 0; i < nearTrees + 70; i++) {
    const [left, right] = i < nearTrees ? [WEST, WALL - 50] : [SHORE + 16, WEST];
    const [x, z] = [between(i, 128, left, right), between(i, 129, LAND.from[1], LAND.to[1])];
    if (isFree(x, z)) room.add('trees', { at: [x, LOWLAND, z], height: between(i, 130, 5, 11), turn: Math.round(between(i, 131, 0, 360)) });
  }
}

/** The outside of the sandbox, with the big doorway. It is high enough to hide what is behind it. */
function buildWall(room) {
  const [x, high, thick] = [WALL - 1, 24, 2];
  const [from, to] = [BACK - 30, FRONT + 30];
  const [doorFrom, doorTo, doorTop] = [DOOR - 3, DOOR + 3, 5.6];
  room.box([x, -1, (from + doorFrom) / 2], [thick, high, doorFrom - from], 'brick', { note: 'outside of the sandbox, with the doorway' });
  room.box([x, -1, (doorTo + to) / 2], [thick, high, to - doorTo], 'brick');
  room.box([x, doorTop, DOOR], [thick, high - 1 - doorTop, 6], 'brick');
  for (const y of [9, 16, 23]) room.box([x - 0.9, y, DOOR], [1.4, 0.8, to - from], y === 23 ? 'dark bronze' : 'iron');
  for (let z = from + 10; z < to; z += 20) {
    if (Math.abs(z - DOOR) < 6) continue;
    room.box([x - 1.6, -1, z], [1.8, 23.4, 2.4], 'dark bronze');
    room.box([x - 1.7, 23, z], [2.6, 1.6, 3.2], 'brass');
  }
  for (const side of [-1, 1]) {
    room.box([x - 1.3, 0, DOOR + side * 3.6], [1.2, 6.8, 1.2], 'hazard');
    room.ball([x - 2.1, 7.3, DOOR + side * 3.6], [0.7, 0.9, 0.7], 'lantern', { solid: false });
  }
  room.box([x - 1.3, 5.6, DOOR], [1.4, 1.2, 6], 'hazard');
  for (const [dz, y, radius, teeth, spin, material] of [[-16, 13, 5, 18, 9, 'brass'], [-8.2, 16.6, 3.2, 12, -13.5, 'copper'], [15, 13.4, 4.4, 16, -10, 'brass']]) {
    room.cog([x - 2.4, y, DOOR + dz], radius, teeth, spin, material, [0, 90, 0]);
  }
  for (const y of [11.6, 12.8]) room.pipe([x - 1.6, y, DOOR + 84], 110, 'z', 0.4, 'copper');
}

/** Hills all around, so that nobody walks off the field, and mountains behind them. */
function buildEdge(room) {
  let i = 0;
  const hill = (x, z, alongX) => {
    const [long, deep, high] = [between(i, 5, 44, 54), between(i, 6, 34, 40), between(i, 7, 13, 21)];
    const size = alongX ? [long, high, deep] : [deep, high, long];
    const top = alongX ? [long * 0.62, deep * 0.32] : [deep * 0.32, long * 0.62];
    room.taper([x, -1, z], size, top, 'field grass', i === 0 ? { note: 'hills around the field' } : {});
    i++;
  };
  const step = 30;
  for (let x = LEFT - 8; x < WALL + 10; x += step) for (const z of [BACK - 9, FRONT + 9]) hill(Math.min(x, WALL - 24), z, true);
  for (let z = BACK + 10; z < FRONT + 10; z += step) hill(LEFT - 9, z, false);

  let first = true;
  const mountain = (x, z) => {
    // Three blocks that go through each other look like a ridge, and not like a pyramid.
    const [wide, high] = [between(i, 8, 80, 120), between(i, 9, 26, 50)];
    for (let part = 0; part < 3; part++) {
      const share = [1, 0.74, 0.56][part];
      const [dx, dz] = [between(i, 40 + part, -0.42, 0.42) * wide * Math.sign(part), between(i, 50 + part, -0.3, 0.3) * wide * Math.sign(part)];
      const size = [wide * share, high * share, wide * share * between(i, 60 + part, 0.55, 0.85)];
      const top = [size[0] * between(i, 70 + part, 0.2, 0.42), size[2] * between(i, 80 + part, 0.12, 0.3)];
      const turn = [between(i, 90 + part, -5, 5), between(i, 100 + part, 0, 180), between(i, 110 + part, -6, 6)].map(Math.round);
      // Not over the sandbox.
      const across = Math.min(x + dx, WALL - 70);
      room.taper([across, -5, z + dz], size, top, 'field rock', { ...(first ? { note: 'mountains around the field' } : {}), turn });
      first = false;
    }
    i++;
  };
  for (let x = LEFT - 40; x < WALL; x += 62) for (const z of [BACK - 80, FRONT + 80]) mountain(x, z + between(i, 11, -14, 14));
  for (let z = BACK; z < FRONT + 40; z += 58) mountain(LEFT - 84 + between(i, 12, -14, 14), z);
}

/** What is higher than its knees stops the Eva. It walks over everything else. */
function buildRocks(room) {
  const big = [[-190, 12, 9], [-262, 40, 12], [-228, 172, 10], [-150, 190, 8], [-300, 98, 11], [-118, -30, 9]];
  big.forEach(([x, z, high], i) => {
    const wide = high * between(i, 20, 1.1, 1.5);
    room.taper([x, -0.6, z], [wide, high, wide * 0.9], [wide * 0.45, wide * 0.3], 'field rock', { ...(i === 0 ? { note: 'rocks' } : {}), turn: [0, Math.round(between(i, 21, 0, 90)), 0] });
    room.taper([x + wide * 0.45, -0.5, z + wide * 0.3], [wide * 0.6, high * 0.45, wide * 0.6], [wide * 0.2, wide * 0.25], 'field rock', { turn: [0, Math.round(between(i, 22, 0, 90)), 0] });
  });
  for (let i = 0; i < 46; i++) {
    const at = [between(i, 23, LEFT + 14, WALL - 30), -0.3, between(i, 24, BACK + 14, FRONT - 14)];
    const [x, , z] = at;
    if (Math.hypot(x - room.basics.field.landing[0], z - DOOR) < 24 || Math.abs(z - DOOR) < 6) continue;
    const wide = between(i, 25, 1, 3.4);
    room.taper(at, [wide, wide * 0.7, wide * 0.9], [wide * 0.5, wide * 0.4], 'field rock', { turn: [0, Math.round(between(i, 26, 0, 90)), 0] });
  }
}

/** An airship that came down here long ago, and two broken towers. */
function buildWreck(room) {
  room.add('hulls', { note: 'wreck of an airship', at: [-282, -1.4, 176], size: [15, 7, 34], bow: 10, material: 'bronze plates', trim: 'dark bronze', turn: [6, 32, 17] });
  for (let i = 0; i < 6; i++) {
    room.add('rings', { at: [-268 + i * 6.2, 3 - i * 0.25, 199 - i * 3.6], radius: 8.4 - i * 0.7, thickness: 0.3, material: 'copper', turn: [0, 59, 0] });
  }
  for (const [x, z, high, lean] of [[-206, 118, 15, 5], [-172, -34, 19, -4]]) {
    room.box([x, -1, z], [7, high, 7], 'brick', { turn: [0, 20, 0], ...(lean > 0 ? { note: 'broken towers' } : {}) });
    room.box([x, high - 1.2, z], [7.8, 1, 7.8], 'dark bronze', { turn: [0, 20, 0] });
    room.taper([x + 0.6, high - 0.3, z], [6, 3.4, 6], [1.4, 4], 'brick', { turn: [0, 20, lean] });
    room.box([x + 7, -0.4, z + 5], [3.4, 2, 2.6], 'brick', { turn: [12, 40, 8] });
  }
}

function buildTargets(room) {
  const target = (kind, at, more = {}) => room.add('targets', { ...more, kind, at });
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 6; i++) target('dummy', [-142 - row * 6, 0, 36 + i * 5], { ...(row + i === 0 ? { note: 'open field: a small army to walk over' } : {}), turn: -90, quest: 'field' });
  }
  for (let i = 0; i < 6; i++) target('samurai-dummy', [-150, 0, 100 + i * 6], { ...(i === 0 ? { note: 'open field: warriors in a row' } : {}), turn: -90 });
  for (let i = 0; i < 5; i++) target('spider-dummy', [-168 - (i % 2) * 7, 0, 98 + i * 7], { turn: -90 });
  [[-178, 75], [-216, 48], [-216, 100], [-248, 74], [-190, 150], [-140, -10]].forEach(([x, z], i) => target('giant-dummy', [x, 0, z], { ...(i === 0 ? { note: 'open field: giant dummies' } : {}), turn: -90 }));
  target('giant-dummy', [-268, 0, 0], { note: 'open field: walks from side to side', turn: -90, moveTo: [-268, 0, 60], moveTime: 9 });
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    target(i % 2 ? 'balloon-mine-dummy' : 'drone-dummy', [-205 + Math.cos(angle) * 26, 20 + (i % 3) * 6, 10 + Math.sin(angle) * 20], { ...(i === 0 ? { note: 'open field: high in the air, for the missiles' } : {}), turn: -90 });
  }
}

/** Bare trees. Most of them stand along the edge. The Eva knocks them over. */
function plantTrees(room) {
  const isFree = (x, z) => {
    if (Math.abs(z - DOOR) < 16 && x > -128) return false;
    return ![...(room.lists.targets ?? [])].some(({ at }) => Math.hypot(at[0] - x, at[2] - z) < 9);
  };
  for (let i = 0; i < 300; i++) {
    const atEdge = i % 5 !== 0;
    let [x, z] = [between(i, 30, LEFT + 6, WALL - 12), between(i, 31, BACK + 6, FRONT - 6)];
    if (atEdge) {
      // Squared, so that they stand closer together towards the edge.
      const inwards = 4 + 34 * scatter(i, 32) ** 2;
      const side = i % 3;
      if (side === 0) z = BACK + inwards;
      if (side === 1) z = FRONT - inwards;
      if (side === 2) x = LEFT + inwards;
    }
    if (!isFree(x, z)) continue;
    room.add('trees', { at: [x, 0, z], height: between(i, 33, 5, atEdge ? 11 : 8), turn: Math.round(between(i, 34, 0, 360)) });
  }
}
