import { between, flat, Frame, landingPlace, plus, scatter } from './placeParts.mjs';

// The giants' graveyard: a desert with a canyon of red rock, and what is left of old mechs in the sand.

/** From the middle of the canyon to its walls at the bottom. */
const HALF_GAP = 22;
/** Where the canyon begins and ends, from the middle of the place. */
const CANYON = [84, -118];
const RUST = ['rust plates', 'dark bronze', 'rust plates', 'iron'];

/** The canyon winds a little: how far its middle is to the side at this depth. */
const bend = (dz) => -22 + 17 * Math.sin(dz / 46);

export function buildGraveyard(room, place) {
  const [ox, oy, oz] = place.at;
  room.post([ox, -2, oz], 170, 2 + oy, 'desert sand', { note: "GIANTS' GRAVEYARD: its ground" });
  buildDunes(room, place);
  buildCanyon(room, place);
  buildRibs(room, place);

  helmet(new Frame(room, [ox + bend(-150), oy, oz - 160], [-14, 12, 9]));
  hand(new Frame(room, [ox + 64, oy, oz + 126], [6, -30, -8]));
  fallenGiant(new Frame(room, [ox + 82, oy, oz - 20], [0, 24, 0]));
  kneelingGiant(new Frame(room, [ox - 112, oy, oz + 46], [0, -64, 0]));
  hand(new Frame(room, [ox - 130, oy, oz - 88], [-10, 80, 12]));
  const swords = [[104, 24, 34, 8], [118, -52, 40, -12], [70, -88, 36, 14], [40, 122, 44, -7], [-4, 138, 34, 11], [-52, 128, 38, -9], [-132, 0, 36, 13], [128, -8, 30, -15], [92, -112, 42, 6], [-84, 100, 32, -14]];
  swords.forEach(([dx, dz, long, lean], i) => {
    greatSword(new Frame(room, [ox + dx, oy, oz + dz], [lean, between(i, 210, 0, 180), lean * 0.6]), long, i === 0 ? 'the swords of the giants stand like gravestones' : undefined);
  });

  for (let i = 0; i < 26; i++) {
    const [dx, dz] = [between(i, 211, -150, 150), between(i, 212, -150, 150)];
    if (!isFree(place, dx, dz, 8)) continue;
    const at = [ox + dx, oy, oz + dz];
    if (i % 3 === 0) room.add('trees', { at, height: between(i, 213, 4, 8), turn: (i * 71) % 360 });
    else if (i % 3 === 1) halfBuriedCog(room, at, i);
    else scrap(room, at, i);
  }
  landingPlace(room, place, 'Old giants sleep in the sand\nThe canyon leads to the last of them');

  const target = (kind, dx, dz, more = {}) => room.add('targets', { ...more, kind, at: [ox + dx, oy, oz + dz] });
  target('giant-dummy', bend(60), 60, { note: "giants' graveyard: a giant in the canyon", turn: 0 });
  target('giant-dummy', bend(-60) - 8, -60, { turn: 0, moveTo: [ox + bend(-60) + 8, oy, oz - 60], moveTime: 4 });
  target('giant-dummy', bend(-104), -104, { turn: 0 });
  target('giant-dummy', 118, 40, { turn: 90 });
  target('giant-dummy', 30, 132, { turn: 0 });
  for (let i = 0; i < 6; i++) target('samurai-dummy', bend(100) - 10 + i * 4, 100, { turn: 0 });
  for (let i = 0; i < 6; i++) target('spider-dummy', 96 + (i % 2) * 6, 44 + i * 5, { turn: 90 });
  for (let i = 0; i < 6; i++) room.add('targets', { kind: 'drone-dummy', at: [ox + bend(-20 - i * 14), 58 + (i % 3) * 7, oz - 20 - i * 14], turn: 0 });
}

/** Nothing stands in the canyon or on the landing place. */
function isFree({ at, landing }, dx, dz, space) {
  const inCanyon = dz < CANYON[0] + 24 && dz > CANYON[1] - 50 && Math.abs(dx - bend(dz)) < 84;
  return !inCanyon && Math.hypot(dx, dz) < 154 && Math.hypot(at[0] + dx - landing[0], at[2] + dz - landing[2]) > 24 + space;
}

/** Low enough for the mech to walk over. */
function buildDunes(room, place) {
  const [ox, oy, oz] = place.at;
  for (let i = 0; i < 64; i++) {
    const [dx, dz] = [between(i, 200, -150, 150), between(i, 201, -150, 150)];
    const wide = between(i, 202, 22, 46);
    if (!isFree(place, dx, dz, wide / 2)) continue;
    const high = between(i, 203, 1.6, 4.4);
    room.taper([ox + dx, oy - 0.6, oz + dz], [wide, high, wide * 0.7], [wide * 0.34, wide * 0.06], 'desert sand', { turn: [0, Math.round(between(i, 204, 0, 60)), 0], ...(i === 0 ? { note: 'dunes' } : {}) });
  }
  // The sand lies higher along the edge, so that the ground does not end like a plate.
  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * Math.PI * 2;
    const wide = between(i, 205, 40, 58);
    room.taper([ox + Math.cos(angle) * 160, oy - 1.4, oz + Math.sin(angle) * 160], [wide, 4, wide * 0.8], [wide * 0.4, wide * 0.2], 'desert sand', { turn: [0, Math.round(-angle * 57.3) + 90, 0] });
  }
}

function buildCanyon(room, { at: [ox, oy, oz] }) {
  let i = 0;
  for (let dz = CANYON[0]; dz >= CANYON[1]; dz -= 25) {
    for (const side of [-1, 1]) {
      i++;
      const atEnd = dz === CANYON[0] || dz - 25 < CANYON[1];
      const wide = between(i, 220, 34, 46);
      const high = between(i, 221, 44, 66) * (atEnd ? 0.66 : 1);
      const x = ox + bend(dz) + side * (HALF_GAP + wide / 2);
      const turn = [0, Math.round(between(i, 222, -9, 9)), 0];
      room.taper([x, oy - 1, oz + dz], [wide, high * 0.6 + 1, 33], [wide * 0.86, 28], 'red rock', { turn, ...(i === 1 ? { note: 'walls of the canyon' } : {}) });
      room.taper([x + side * 3, oy + high * 0.6 - 0.5, oz + dz], [wide * 0.8, high * 0.4 + 0.5, 27], [wide * 0.6, 21], 'red rock', { turn });
      // Rocks at the bottom, and terraces on the outside.
      const low = between(i, 223, 10, 22);
      room.taper([x + side * wide * 0.52, oy - 1, oz + dz + between(i, 224, -7, 7)], [wide * 0.6, low, 24], [wide * 0.36, 14], 'red rock', { turn });
      const small = between(i, 225, 3, 6);
      room.taper([ox + bend(dz) + side * (HALF_GAP - 0.5), oy - 0.5, oz + dz + between(i, 226, -10, 10)], [small, small * 0.7, small], [small * 0.5, small * 0.4], 'red rock', { turn: [0, i * 41, 0] });
    }
  }
  // An arch of rock high above it.
  const [x, z] = [ox + bend(-42), oz - 42];
  room.box([x, oy + 37, z], [62, 7, 13], 'red rock', { turn: [0, 8, 3], note: 'arch over the canyon' });
  for (const side of [-1, 1]) room.taper([x + side * 24, oy + 28, z], [5, 11, 10], [22, 13], 'red rock', { turn: [0, 8, 0] });
  // Single rocks out in the desert.
  for (const [n, [dx, dz, wide, high]] of [[134, 70, 22, 40], [120, -92, 26, 34], [20, -140, 24, 30], [-140, -46, 24, 44], [-120, 96, 26, 36]].entries()) {
    room.taper([ox + dx, oy - 1, oz + dz], [wide, high, wide * 0.9], [wide * 0.7, wide * 0.6], 'red rock', { turn: [0, n * 34, 0] });
    room.taper([ox + dx, oy + high - 1.5, oz + dz], [wide * 0.9, 6, wide * 0.8], [wide * 0.8, wide * 0.7], 'red rock', { turn: [0, n * 34 + 10, 0] });
  }
}

/** The chest of a giant that lies on its back. The mech runs through below its ribs. */
function buildRibs(room, { at: [ox, oy, oz] }) {
  const [out, up] = [18.5, 37];
  const ribs = [60, 47, 34, 21, 8, -5];
  const pieces = 7;
  ribs.forEach((dz, i) => {
    const middle = ox + bend(dz);
    // Smaller towards its hips.
    const size = 1 - 0.035 * i;
    const at = (side, n) => {
      const angle = (n / pieces) * (Math.PI / 2);
      return [middle + side * out * Math.cos(angle) ** 0.75, oy - 1.5 + up * size * Math.sin(angle), oz + dz - 5 * Math.sin(angle)];
    };
    for (const side of [-1, 1]) {
      // Two of them are broken.
      const left = (i === 2 && side === 1) || (i === 4 && side === -1) ? 4 : pieces;
      for (let n = 0; n < left; n++) {
        const thick = 1.5 - 0.1 * n;
        room.ball(at(side, n), [thick * 2.3, thick * 2.3, thick * 2.3], 'dark bronze', flat);
        const [from, to] = [at(side, n), at(side, n + 1)];
        new Frame(room, [0, 0, 0]).rod(from, to, thick, RUST[(i + n) % RUST.length], i + n === 0 && side === -1 ? { note: 'ribs of a giant' } : {});
      }
    }
    // The spine.
    const top = [middle, oy - 1.5 + up * size, oz + dz - 5];
    room.box(plus(top, 0, -1.6, 0), [6.4, 4.4, 6], 'rust plates');
    room.taper(plus(top, 0, 2.6, 0), [3, 4.6, 4.4], [0.8, 1.4], 'dark bronze');
    if (i > 0) {
      const before = ribs[i - 1];
      const from = [ox + bend(before), oy - 1.5 + up * (size + 0.035), oz + before - 5];
      for (const dx of [-1.4, 1.4]) new Frame(room, [0, 0, 0]).rod(plus(from, dx, 0.4, 0), plus(top, dx, 0.4, 0), 0.75, 'copper');
    }
  });
}

/** Twice as large as the head of the Eva, and sunk into the sand up to its chin. One eye still glows. */
function helmet(frame) {
  frame.ball([0, 9, 0], [27, 29, 30], 'rust plates', { note: 'broken helmet of a giant' });
  frame.taper([0, 9, 15], [20, 19, 13], [13, 9], 'rust plates');
  frame.box([0, 12.6, 17.8], [19, 3.4, 9], 'dark bronze', { turn: [-8, 0, 0] });
  frame.box([0, 16.6, 16.2], [22, 3, 10], 'iron', { turn: [-14, 0, 0] });
  frame.ball([-5, 12.4, 22.1], [3.4, 1.9, 1.4], 'lantern', flat);
  frame.ball([5, 12.4, 22], [3.4, 1.9, 1.2], 'dark bronze', flat);
  for (let i = 0; i < 5; i++) frame.box([-6 + i * 3, 4.4, 20.6], [1.1, 7.5, 2], 'dark bronze', { turn: [-14, 0, 0] });
  frame.taper([0, 27, -2], [3.2, 13, 25], [1, 13], 'dark bronze', { turn: [-10, 0, 0] });
  for (const side of [-1, 1]) {
    frame.post([side * 13.4, 10, 1], 5.4, 3, 'copper', { turn: [0, 0, 90] });
    // One horn is broken off.
    const steps = side < 0 ? 5 : 2;
    let from = [side * 13, 15, 1];
    for (let n = 0; n < steps; n++) {
      const to = [side * (13 + 4.2 * (n + 1) - n * n * 0.5), 15 + 2.6 * (n + 1) + n * n * 0.7, 1 - n];
      frame.rod(from, to, 2.3 - n * 0.42, 'iron');
      from = to;
    }
  }
  frame.room.add('smoke', { at: frame.place([6, 26, 4]), push: [16, 13, 5], size: 3 });
}

/** It reaches out of the sand. */
function hand(frame) {
  frame.taper([0, 4, 0], [8.4, 12, 6], [11.4, 5], 'rust plates', { note: 'hand of a giant' });
  frame.post([0, -1, 0], 4.6, 7, 'dark bronze');
  for (let i = 0; i < 4; i++) {
    const x = -4.4 + i * 2.95;
    const long = [5, 6.2, 5.8, 4.4][i];
    const curl = [0.6, 0.25, 0.45, 0.9][i];
    let [from, angle] = [[x, 10, 0], curl * 0.4];
    for (let n = 0; n < 3; n++) {
      const length = long * (1 - n * 0.2);
      const to = [from[0] + (i - 1.5) * 0.3, from[1] + Math.cos(angle) * length, from[2] + Math.sin(angle) * length];
      frame.rod(from, to, 1.25 - n * 0.2, RUST[(i + n) % 3]);
      frame.ball(to, [2.5 - n * 0.35, 2.5 - n * 0.35, 2.5 - n * 0.35], 'copper', flat);
      [from, angle] = [to, angle + curl];
    }
  }
  frame.rod([-5, 5, 0], [-9.6, 8.6, 1.4], 1.5, 'rust plates');
  frame.rod([-9.6, 8.6, 1.4], [-11, 13.4, 3.4], 1.2, 'dark bronze');
}

/** It lies on its side, with an arm across the sand. */
function fallenGiant(frame) {
  frame.taper([0, 6, 0], [19, 17, 26], [12, 21], 'rust plates', { turn: [0, 0, 16], note: 'a giant that fell long ago' });
  frame.box([1, 12, 1], [13, 4, 17], 'dark bronze', { turn: [0, 0, 16] });
  frame.post([-3, 13.4, -4], 3.4, 3, 'copper', { turn: [0, 0, 16] });
  frame.post([-3.6, 15, -4], 2.3, 0.6, 'porthole light', { turn: [0, 0, 16], ...flat });
  for (let i = 0; i < 4; i++) frame.rod([7, 10 - i, -8 + i * 5], [13, -1, -9 + i * 6], 0.6, 'copper');
  // Shoulder, arm and fist.
  frame.ball([2, 7, 17], [12, 12, 12], 'iron');
  frame.rod([3, 5, 22], [16, 2.4, 35], 3.4, 'rust plates');
  frame.ball([16, 2.4, 35], [7.6, 7.6, 7.6], 'dark bronze');
  frame.rod([16, 2.4, 35], [34, 1.6, 33], 3, 'rust plates');
  frame.taper([38, 2, 32.6], [8, 6, 8], [6, 6], 'dark bronze');
  // Hips and one leg. The other one is gone.
  frame.box([0, 4, -17], [14, 9, 9], 'dark bronze', { turn: [0, 0, 10] });
  frame.rod([-3, 3.4, -20], [-9, 2.6, -40], 3.6, 'rust plates');
  frame.ball([-9, 2.6, -40], [8, 8, 8], 'copper');
  frame.rod([-9, 2.6, -40], [3, 1.4, -57], 3.2, 'iron');
  frame.taper([5.6, 2, -60], [7, 6, 13], [5, 8], 'dark bronze', { turn: [0, -34, 0] });
  frame.cog([9.6, 9, -2], 5, 14, 0, 'brass', [0, 68, 0]);
}

/** Without a head, on one knee, leaning on its sword. */
function kneelingGiant(frame) {
  frame.taper([0, 27, 0], [15, 16, 10], [21, 12], 'rust plates', { turn: [16, 0, 0], note: 'a giant that kneels, without its head' });
  frame.box([0, 17, -1.6], [11, 6, 8], 'dark bronze');
  frame.post([0, 36, 3], 3, 3, 'iron', { turn: [16, 0, 0] });
  for (let i = 0; i < 4; i++) frame.rod([-1.5 + i, 36, 3], [-3 + i * 2.2, 39 + (i % 2) * 2, 5 + i], 0.35, 'copper', flat);
  for (const side of [-1, 1]) frame.ball([side * 12, 32, 2], [9.6, 9, 9.6], 'dark bronze');
  // One foot is in front, the other knee on the ground.
  frame.rod([4.4, 16, 0], [6, 14, 13], 3, 'rust plates');
  frame.rod([6, 14, 13], [6, 0, 12], 2.8, 'iron');
  frame.box([6, 1.4, 14.6], [6, 3.4, 11], 'dark bronze');
  frame.rod([-4.4, 16, -1], [-6, 2.4, 2], 3, 'rust plates');
  frame.rod([-6, 2.4, 2], [-6, 1.4, -14], 2.8, 'iron');
  // Both hands on the sword.
  frame.rod([-12, 30, 3], [-9, 20, 13], 2.1, 'iron');
  frame.rod([-9, 20, 13], [-1.4, 25, 21], 1.9, 'rust plates');
  frame.rod([12, 30, 3], [10, 19, 13], 2.1, 'iron');
  frame.rod([10, 19, 13], [1.4, 23, 21], 1.9, 'rust plates');
  greatSword(new Frame(frame.room, frame.place([0, 0, 22]), frame.turned([-3, 0, 0])), 34);
}

/** It stands upright with its blade in the sand. */
function greatSword(frame, long, note) {
  const blade = long * 0.72;
  frame.taper([0, blade / 2 - 2, 0], [2.6, blade + 4, 0.7], [4.2, 0.9], 'iron', note ? { note } : {});
  frame.box([0, blade / 2, 0], [0.7, blade, 1.1], 'dark bronze', flat);
  frame.box([0, blade + 0.8, 0], [11, 1.8, 2.2], 'rust plates');
  for (const side of [-1, 1]) frame.ball([side * 5.6, blade + 0.8, 0], [2.6, 2.6, 2.6], 'copper');
  frame.post([0, blade + long * 0.13 + 1, 0], 0.75, long * 0.24, 'dark wood');
  frame.ball([0, long + 1, 0], [2.6, 2.6, 2.6], 'copper');
}

function halfBuriedCog(room, [x, y, z], i) {
  const radius = between(i, 230, 3, 6.4);
  const turn = [Math.round(between(i, 231, -24, 24)), i * 47, 0];
  room.cog([x, y + radius * 0.35, z], radius, 14, 0, i % 2 ? 'copper' : 'rust plates', turn);
}

/** Plates and pipes that the wind has not covered yet. */
function scrap(room, [x, y, z], i) {
  for (let n = 0; n < 4; n++) {
    const at = [x + between(i * 4 + n, 232, -5, 5), y - 0.8, z + between(i * 4 + n, 233, -5, 5)];
    const turn = [Math.round(between(i * 4 + n, 234, -28, 28)), n * 67 + i * 13, Math.round(between(i * 4 + n, 235, -20, 20))];
    if (n % 2) room.box(at, [between(i, 236, 3, 6), 0.5, 3.4], RUST[(i + n) % RUST.length], { turn });
    else room.post(at, 0.5 + 0.4 * scatter(i + n, 237), 4.6, 'copper', { turn: [turn[0] * 2.4, turn[1], turn[2] * 2.4] });
  }
}
