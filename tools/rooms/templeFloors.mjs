/**
 * The floors of the temple that are not in every round. They stand on y = 0. You arrive at the right side of the back,
 * next to the hole of the stairs, and leave with the stairs at the left side of the front.
 */
import { pendulum, turntable } from './clockParts.mjs';
import { piece } from './pieces.mjs';
import { AISLE, AISLE_WIDTH, BRIGHT, DIM, edgeRailing, OPEN_X, OPEN_Z, PILLAR_X, railingNinja, storeyShell } from './temple.mjs';
import { carpet, cherryTree, drum, foldingScreen, guardian, incenseBurner, mats, paperLantern, SLAB, stairHole, stairwell, stoneLantern, STOREY } from './templeParts.mjs';

const BOTH_SIDES = [-1, 1];
const SHOW_ONLY = { solid: false };
export const FLOOR_CEILING = STOREY - SLAB;
const CEILING = FLOOR_CEILING;
const ARRIVAL = stairHole([15, -STOREY, -27.5], -1);
const STAIRS = { at: [-15, 0, 27.5], climbs: 1 };
/** How wide the curtains and the machines at the sides are. */
export const SIDE = 12;

/** Builds a floor with everything that all of them have. */
export function templeFloor(name, gong, storey, paint, build, more = {}) {
  return piece({ to: [0, STOREY, 0], opens: [gong] }, (room) => {
    storeyShell(room, 0, name, { holes: [ARRIVAL], storey, ...more });
    build(room);
    stairwell(room, STAIRS.at, STAIRS.climbs, -1, { switches: [gong] }, `${name} to the next floor`, paint);
    room.add('checkpoints', { note: name, at: [2, 0, -27.5], radius: 3 });
    room.add('checkpoints', { at: [-17.5, 0, 21.5], radius: 3 });
  });
}

/** A gong in a frame that stands on the floor. `turn` 0 can be hit by somebody who walks towards -z, 180 by the others. */
export function gongStand(room, [x, y, z], name, turn, note) {
  const front = turn === 180 ? -1 : 1;
  for (const side of BOTH_SIDES) room.box([x + side * 1.7, y, z], [0.4, 3.4, 0.4], 'lacquer', side < 0 ? { note } : {});
  room.box([x, y + 3.4, z], [4.6, 0.35, 0.6], 'lacquer');
  room.box([x, y, z], [3, 3.4, 0.24], 'dark wood');
  room.add('switches', { note: `gong: ${name}`, name, kind: 'button', at: [x, y + 1.5, z + front * 0.12], turn });
}

/** A calm garden under the roof. */
export function buildClockGarden() {
  const name = 'garden';
  return templeFloor(name, 'garden gong', 4, 'violet paint', (room) => {
    edgeRailing(room, 0, [], 'garden: railing');
    // Moss lies on the floor like a carpet, so feet do not notice it.
    for (const side of BOTH_SIDES) {
      room.box([side * AISLE, 0, 0], [AISLE_WIDTH - 0.6, 0.05, 30], 'moss', { ...SHOW_ONLY, ...(side < 0 ? { note: 'garden: moss' } : {}) });
    }
    [[1, 11.4], [1, 5.6], [1, -0.4], [1, -6.2], [1, -11.6], [-1, -13], [-1, -8.6], [-1, -4.2], [-1, 0]].forEach(([side, z], i) => {
      room.box([side * (12 + (i % 2) * 0.9), 0, z], [1.5, 0.08, 1.3], 'stone', { ...SHOW_ONLY, ...(i === 0 ? { note: 'garden: stepping stones' } : {}) });
    });
    [[16.4, -10, 0.86], [16.4, 9.8, 0.9], [-16.6, -11.6, 0.88], [-16.8, 11, 0.84]].forEach(([x, z, size], i) => {
      cherryTree(room, x, z, size, i === 0 ? { note: 'garden: cherry trees' } : {});
    });
    // A pond with a low rim of stones.
    room.box([16.6, 0, 0], [5.4, 0.3, 9], 'stone', { note: 'garden: pond' });
    room.box([16.6, 0.3, 0], [4.6, 0.05, 8.2], 'glowing water', SHOW_ONLY);
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2;
      room.ball([16.6 + Math.cos(angle) * 2.6, 0.36, Math.sin(angle) * 4.4], [1, 0.7, 1.1], 'stone', SHOW_ONLY);
    }
    for (const [x, z] of [[15.8, -2], [17.6, 1.6]]) {
      room.box([x, 0.35, z], [0.7, 0.08, 0.7], 'dark wood', SHOW_ONLY);
      room.box([x, 0.43, z], [0.45, 0.45, 0.45], 'paper window', SHOW_ONLY);
    }
    // Bamboo along the wall, and a water wheel that is only a cog.
    for (let i = 0; i < 9; i++) room.post([-19.3 + (i % 2) * 0.5, 0, -7 + i * 1.5], 0.09, 3.4 + ((i * 5) % 4) * 0.5, 'bamboo', i === 0 ? { ...SHOW_ONLY, note: 'garden: bamboo' } : SHOW_ONLY);
    room.cog([19.4, 2.2, 0], 2, 12, 10, 'copper', [0, 90, 0]);
    for (const [x, z] of [[11.4, -13.6], [-11, 3.4], [11.2, 13.4]]) stoneLantern(room, [x, 0, z]);
    gongStand(room, [-14.4, 0, 6.4], 'garden gong', 180, 'garden: gong');
    // A place to sit.
    room.box([-14.6, 0, -4.6], [3.4, 0.45, 1], 'planks', { note: 'garden: bench' });

    incenseBurner(room, [-6, 0, -20], { note: 'garden: incense' });
    guardian(room, [-12, 0, -26.8], 1.2, 1, { note: 'garden: guardian' });
    foldingScreen(room, [8, 0, 28.6], { note: 'garden: folding screen' });
    mats(room, 0, [6, 18, 16, 26], 'garden: mats');
    room.add('cogPiles', { note: 'garden: behind the pond, and behind the guardian', at: [19.2, 0.8, 5.2], cogs: 3 });
    room.add('cogPiles', { at: [-15.6, 0.8, -28.8], cogs: 4 });
    paperLantern(room, [0, 4.4, 20], CEILING, { note: 'garden: paper lanterns', light: BRIGHT });
    paperLantern(room, [0, 4.4, -19], CEILING, { light: BRIGHT });
    for (const side of BOTH_SIDES) paperLantern(room, [side * AISLE, 5, side * -2], CEILING, { light: DIM });
    room.add('checkpoints', { at: [12, 0, 14.5], radius: 3 });
  });
}

/** A theatre whose stage is a narrow bridge over the open middle, with pendulums that swing across it. */
export function buildTheatre() {
  const name = 'theatre';
  return templeFloor(name, 'stage gong', 5, 'red paint', (room) => {
    edgeRailing(room, 0, ['front', 'back'], 'theatre: railing');
    room.box([0, -0.4, 0], [2.4, 0.4, OPEN_Z * 2], 'lacquer', { note: 'theatre: stage over the open middle' });
    for (const side of BOTH_SIDES) room.box([side * 1.12, 0, 0], [0.12, 0.05, OPEN_Z * 2], 'brass', SHOW_ONLY);
    [-7, 0, 7].forEach((z, i) => pendulum(room, [0, 0, z], 'x', i * 1.1, { length: 4.2, radius: 1.2, swing: 48, every: 3, ...(i === 0 ? { note: 'theatre: pendulums over the stage' } : {}) }));
    for (const z of [-7, 0, 7]) room.box([0, 5.6, z], [OPEN_X * 2 + 1, 0.4, 0.4], 'dark wood');

    // Curtains close both sides, so that everybody has to go on stage.
    for (const side of BOTH_SIDES) {
      for (const z of [-10.4, 10.4]) {
        room.box([side * (OPEN_X + SIDE / 2), 0, z], [SIDE, CEILING, 0.3], 'red canvas', side < 0 && z < 0 ? { note: 'theatre: curtains' } : {});
        for (let i = 0; i < 6; i++) room.post([side * (OPEN_X + 1 + i * 2), 0, z + Math.sign(z) * 0.2], 0.26, CEILING, 'red canvas', SHOW_ONLY);
        room.box([side * (OPEN_X + SIDE / 2), CEILING - 0.9, z + Math.sign(z) * 0.24], [SIDE, 0.5, 0.2], 'gold', SHOW_ONLY);
      }
    }
    // Rows of cushions for the audience, and the drums of the orchestra.
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 4; i++) {
        if (row === 1 && i === 1) continue;
        room.box([-17.6 + i * 2.2, 0, -21.6 + row * 2.6], [1.2, 0.22, 1.2], i % 2 === row % 2 ? 'lacquer' : 'teal paint', { ...SHOW_ONLY, ...(row + i === 0 ? { note: 'theatre: cushions' } : {}) });
      }
    }
    drum(room, [-6, 0, -28], 1.1, { note: 'theatre: drums' });
    drum(room, [-9.4, 0, -28.2], 0.8);
    drum(room, [4.4, 0, 28], 1.2);
    // Masks of the actors.
    [[11.6, 'red paint'], [16, 'teal paint']].forEach(([x, paint], i) => {
      room.ball([x, 3.4, 29.3], [2.2, 2.8, 0.8], paint, { ...SHOW_ONLY, ...(i === 0 ? { note: 'theatre: masks' } : {}) });
      for (const side of BOTH_SIDES) room.ball([x + side * 0.5, 3.8, 28.9], [0.46, 0.3, 0.2], 'turbine light', SHOW_ONLY);
      room.box([x, 2.6, 28.94], [1, 0.2, 0.12], 'gold', SHOW_ONLY);
    });
    gongStand(room, [13.8, 0, 12.4], 'stage gong', 0, 'theatre: gong behind the stage');
    carpet(room, 0, [OPEN_Z, 25], 2.4, { note: 'theatre: carpet' });
    carpet(room, 0, [-22, -OPEN_Z], 2.4);
    foldingScreen(room, [16.8, 0, -13.6], { note: 'theatre: folding screens' });
    foldingScreen(room, [-14, 0, 13]);
    paperLantern(room, [4.6, 4.4, 19], CEILING, { note: 'theatre: paper lanterns', light: BRIGHT });
    paperLantern(room, [-4.6, 4.4, -18], CEILING, { light: BRIGHT });
    room.lamp([0, 3.4, 0], '#ffd08a', 1.4, 16);
    room.add('checkpoints', { at: [0, 0, -14.6], radius: 2.6 });
    room.add('checkpoints', { at: [0, 0, 14.6], radius: 2.6 });
    room.add('enemies', { note: 'theatre, beside the gong', kind: 'samurai', at: [8, 1, 23], turn: 0 });
    room.add('enemies', { kind: 'spider', at: [-13, 5.6, -17] });
    railingNinja(room, 0, [[-6.675, 1], [6.675, 1], [-6.675, -1], [6.675, -1]], { turn: 180 });
  });
}

/** Turning cogs over the open middle, and machines that fill the sides. */
export function buildCogFloor() {
  const name = 'cog floor';
  return templeFloor(name, 'cog gong', 6, 'green paint', (room) => {
    edgeRailing(room, 0, ['front', 'back'], 'cog floor: railing');
    // They hang from a beam, because something else may turn below them.
    room.box([0, 6, 0], [0.7, 0.4, OPEN_Z * 2 + 2], 'dark wood', { note: 'cog floor: beam that the cogs hang from' });
    [[-1.4, 0, -8, 2.6, 30], [2.2, 0.8, -2.8, 2.6, -34], [-2, 1.4, 2.4, 2.6, 30], [1.4, 0.7, 7.8, 2.6, -30]].forEach(([x, top, z, radius, spin], i) => {
      turntable(room, [x, top, z], radius, spin, i === 0 ? { note: 'cog floor: turning cogs' } : {});
      room.post([x, top, z], 0.09, 6.1 - top, 'iron', SHOW_ONLY);
      room.post([x, top, z], 0.3, 0.3, 'brass', SHOW_ONLY);
      room.box([x / 2, 6.1, z], [Math.abs(x) + 0.4, 0.3, 0.3], 'iron', SHOW_ONLY);
    });

    // Machines from wall to wall. The gong is behind those on the right, and you only get there from the front.
    for (const side of BOTH_SIDES) {
      room.box([side * 14, 0, -10], [SIDE, CEILING, 0.6], 'dark bronze', side < 0 ? { note: 'cog floor: machines that close the sides' } : {});
      for (const [i, [x, y, radius, material]] of [[10.4, 2.4, 1.9, 'brass'], [13.7, 3.8, 1.6, 'copper'], [17, 2.6, 2, 'brass']].entries()) {
        room.cog([side * x, y, -10.5], radius, Math.round(radius * 6), (i % 2 ? -26 : 22) / radius, material);
        room.cog([side * x, y, -9.5], radius, Math.round(radius * 6), (i % 2 ? -26 : 22) / radius, material);
      }
    }
    room.box([-14, 0, 9.6], [SIDE, CEILING, 0.6], 'dark bronze');
    for (const [x, y, radius] of [[-10.6, 2.8, 2], [-14.6, 3.2, 1.9], [-18, 2.4, 1.3]]) room.cog([x, y, 10.1], radius, Math.round(radius * 6), 24 / radius, 'brass');

    gongStand(room, [AISLE, 0, -8.4], 'cog gong', 0, 'cog floor: gong');
    [4.6, -1.6].forEach((z, i) => {
      room.add('jets', { ...(i === 0 ? { note: 'cog floor: steam in front of the gong' } : {}), kind: 'steam', at: [AISLE, 0, z], size: [10.6, 2.4, 1.3], push: [i ? -6 : 6, 1.5, 0], damage: 12, on: 1.3, off: 1.9, delay: i * 1.3 });
      room.pipe([i ? 19.5 : PILLAR_X + 0.4, 1.2, z], 0.9, 'x', 0.5, 'brass');
    });
    room.post([18.2, 0, 27.2], 1.4, 4.6, 'copper', { note: 'cog floor: boilers' });
    room.post([14.8, 0, 27.8], 1, 3.4, 'copper');
    room.pipe([16.6, 4, 27.4], 5, 'x', 0.2, 'brass');
    room.post([-17.6, 0, -26.6], 1.6, 4.8, 'copper');
    room.cog([-6, 3.4, -29.65], 2.4, 14, 12, 'brass');
    room.cog([-2.4, 2.6, -29.65], 1.4, 8, -21, 'copper');
    paperLantern(room, [-4.6, 4.6, 19], CEILING, { note: 'cog floor: paper lanterns', light: BRIGHT });
    paperLantern(room, [-4.6, 4.6, -19], CEILING, { light: BRIGHT });
    paperLantern(room, [AISLE, 5, 1.4], CEILING, { light: DIM });
    room.lamp([0, 4.6, 0], '#ffb45e', 1.1, 16);
    room.add('checkpoints', { at: [0, 0, -14.6], radius: 2.6 });
    room.add('checkpoints', { at: [0, 0, 14.6], radius: 2.6 });
    room.add('checkpoints', { at: [14, 0, 14], radius: 2.6 });
    room.add('enemies', { note: 'cog floor', kind: 'spider', at: [11, 5.6, 20] });
    room.add('enemies', { kind: 'spider', at: [-12, 5.6, -19] });
    railingNinja(room, 0, [[6.675, 1], [-6.675, 1], [-6.675, -1], [6.675, -1]], { turn: 180 });
  }, { machines: BOTH_SIDES });
}
