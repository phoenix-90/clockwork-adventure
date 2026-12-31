// Three more pieces of armor for the player: ram shoulders, spare heart and shadow cloak. The others are in armor-shapes.mjs.
// Measurements are in Blockbench units: 16 units are 1 metre.
// Each group goes on the part of the player with the same name, and its pivot is the same joint. So
// everything is where it would be on a player who stands straight.
import { onVest } from './body-basics.mjs';
import { blob, loft, loftSurface, shell, shift, soft, solid, strand } from './round-shapes.mjs';
import { box, colors, group } from './shapes.mjs';
import { band, circle, hoop, toothed, turned } from './weapon-shapes.mjs';

const SIDES = [-1, 1];
const nameOf = (side) => (side < 0 ? 'left' : 'right');
const radians = (angle) => (angle * Math.PI) / 180;
const mix = (a, b, share) => a + (b - a) * share;

/** Where the upper arms turn, as in player-shapes.mjs. */
const SHOULDER = { x: 5.4, y: 22 };

/** Moves every point of a mesh. `mirrored` is for a move that turns left into right. */
const bend = (move, mirrored = false) => (mesh) => {
  if (mesh.rotation) throw new Error(`${mesh.name} is turned, so its points cannot be moved`);
  return { ...mesh, origin: move(mesh.origin), points: mesh.points.map(move), faces: mirrored ? mesh.faces.map((face) => face.toReversed()) : mesh.faces };
};
const mirror = bend(([x, y, z]) => [-x, y, z], true);

/** Turns something at the centre, first up or down and then around, and brings it to a place. In degrees. */
function placed(parts, [x, y, z], { up = 0, turn = 0, size = 1 }) {
  const [a, b] = [radians(up), radians(turn)];
  return parts.map(bend(([px, py, pz]) => {
    const [h, d] = [py * Math.cos(a) - pz * Math.sin(a), py * Math.sin(a) + pz * Math.cos(a)];
    return [x + (px * Math.cos(b) + d * Math.sin(b)) * size, y + h * size, z + (d * Math.cos(b) - px * Math.sin(b)) * size];
  }));
}

/** Runs through [at, value, value...] and mixes the two rows next to it. */
function between(rows, at) {
  const next = Math.max(1, rows.findIndex(([place]) => place >= at));
  const [before, after] = [rows[next - 1], rows[next]];
  const share = (at - before[0]) / (after[0] - before[0]);
  return before.slice(1).map((value, i) => mix(value, after[i + 1], share));
}

/** The game shows the group that fits the body. */
const forBoth = (name, make) => ['male', 'female'].map((gender) => group(`${gender}_${name}`, [0, 13, 0], make(gender, (x, y, side, out = 0.2) => [x, y, onVest(gender, x, y, side) + side * out])));

/** A horn that curls once around, with ridges. It is on the right of a head that looks along -Z. */
function horn() {
  const count = 44;
  const steps = Array.from({ length: count + 1 }, (_, i) => i / count);
  return strand(
    'horn', 'steel',
    [[0.62, 0.5, -0.5], [0.78, 1.15, -0.4], ...steps.map((t) => {
      const angle = radians(118 - 415 * t);
      const reach = mix(1.72, 0.42, t ** 1.15);
      return [0.92 + 0.8 * Math.min(1, t * 3) + 0.95 * t ** 1.6, 0.02 + Math.sin(angle) * reach, 0.62 + Math.cos(angle) * reach];
    })],
    [0.5, 0.6, ...steps.map((t, i) => mix(0.66, 0.1, t ** 1.1) * (i % 2 ? 1.1 : 0.9))],
    { around: [999, 0], steps: 1, sides: 9 },
  );
}

/** A gauge that looks along -Z. */
const gauge = (radius) => [
  turned('gauge', 'gunmetal', 'z', [0, 0], [[0.4, radius * 0.9], [-0.1, radius]], { sides: 14 }),
  hoop('gauge_rim', 'gold', 'z', [0, 0], -0.12, radius * 0.95, radius * 0.17, 16),
  turned('glow_dial', 'monocle', 'z', [0, 0], [[0, radius * 0.8], [-0.16, radius * 0.8]], { sides: 14 }),
  strand('needle', 'gunmetal', [[radius * 0.16, -radius * 0.2, -0.2], [-radius * 0.42, radius * 0.5, -0.2]], [radius * 0.1, 0.03], { around: [0, 99], steps: 1, sides: 4, flat: true }),
];

/** The head of a ram that looks along -Z. The centre is between its ears. */
function ramHead() {
  const right = [
    horn(),
    // Its brow hangs low over the eye.
    strand('brow', 'gold', [[0.22, 0.42, -1.72], [0.72, 0.68, -1.34], [1.14, 0.6, -0.72]], [[0.16, 0.18], [0.24, 0.26], [0.1, 0.12]], { around: [0, 0], sides: 6 }),
    blob('eye_socket', 'gunmetal', [0.82, 0.24, -1.2], [0.32, 0.3, 0.34], undefined, 8),
    blob('glow_eye', 'monocle', [0.98, 0.24, -1.34], [0.18, 0.15, 0.22], undefined, 8),
    strand('ear', 'bronze', [[1, 0.1, -0.35], [1.7, -0.1, -0.5], [2.35, -0.55, -0.55]], [[0.2, 0.16], [0.36, 0.14], [0.05, 0.05]], { around: [0, 99], sides: 6 }),
    blob('nostril', 'gunmetal', [0.32, -0.5, -3.16], [0.17, 0.13, 0.16], undefined, 6),
    strand('mouth', 'gunmetal', [[0, -0.92, -3.22], [0.5, -0.88, -2.94], [0.76, -0.72, -2.2], [0.8, -0.5, -1.6]], 0.08, { around: [0, 0], sides: 5 }),
    ...[-1.75, -2.3].map((z, i) => blob('rivet', 'gold', [0.72 - i * 0.06, -0.12 - i * 0.18, z], 0.12, undefined, 6)),
  ];
  return [
    turned('skull', 'brass', 'z', [0, 0], [
      [1.5, 0.5], [1.1, 1.05, 1], [0.2, 1.22, 1.1], [-0.8, 1.1, 1.02, 0, -0.06], [-1.7, 0.84, 0.84, 0, -0.22], [-2.4, 0.74, 0.68, 0, -0.44], [-2.95, 0.72, 0.58, 0, -0.58], [-3.25, 0.5, 0.4, 0, -0.62], [-3.36, 0.2, 0.18, 0, -0.62],
    ], { sides: 16, square: 2.4 }),
    // A strip of steel over the nose, that wears off where it hits.
    strand('nose_plate', 'steel', [[0, 0.98, -0.7], [0, 0.72, -1.5], [0, 0.34, -2.3], [0, 0.08, -2.9], [0, -0.3, -3.3]], [[0.42, 0.12], [0.4, 0.12], [0.3, 0.12], [0.36, 0.12], [0.3, 0.1]], { around: [0, 99], sides: 8 }),
    ...placed(gauge(0.5), [0, 1.08, -0.92], { up: 40 }),
    ...right,
    ...right.map(mirror),
  ];
}

/** The right shoulder. The left one is its mirror image. */
function ramShoulder() {
  const x = SHOULDER.x + 0.12;
  const lame = (name, color, rows) => shift(shell(name, color, rows, { sides: 14, thickness: 0.26 }), [x, 0, 0]);
  const onRim = (angle, radius, y) => [x + Math.sin(radians(angle)) * radius, y, -Math.cos(radians(angle)) * radius];
  return [
    loft('dome', 'iron', [[20.75, 2.4, 2.46], [20.95, 2.56, 2.62], [21.8, 2.52, 2.58], [22.6, 2.12, 2.2], [23.2, 1.5, 1.56], [23.55, 0.7, 0.75], [23.62, 0.2, 0.2]], { x, sides: 20 }),
    loft('dome_rim', 'gold', [[20.62, 2.5, 2.56], [20.7, 2.68, 2.74], [21, 2.7, 2.76], [21.1, 2.52, 2.58]], { x, sides: 20 }),
    ...[-20, 12, 44, 76, 108, 140, 172, 204].map((angle) => blob('rivet', 'brass', onRim(angle, 2.6, 21.38), 0.17, undefined, 6)),
    // Two plates below it slide over each other when the arm bends.
    lame('lame', 'iron', [[19.55, 2.36, 2.42, 0, 12, 168], [19.75, 2.42, 2.48, 0, 4, 176], [20.8, 2.36, 2.42, 0, 0, 180]]),
    lame('lame_edge', 'gold', [[19.45, 2.46, 2.52, 0, 10, 170], [19.75, 2.54, 2.6, 0, 6, 174]]),
    lame('lame', 'iron', [[18.5, 2.12, 2.18, 0, 26, 154], [18.7, 2.2, 2.26, 0, 18, 162], [19.7, 2.18, 2.24, 0, 10, 170]]),
    lame('lame_edge', 'gold', [[18.4, 2.22, 2.28, 0, 24, 156], [18.7, 2.32, 2.38, 0, 20, 160]]),
    ...[30, 90, 150].map((angle) => blob('rivet', 'brass', onRim(angle, 2.44, 20.2), 0.15, undefined, 6)),
    // It looks aside, and a bit ahead.
    ...placed(ramHead(), [x + 1.05, 22.72, -0.35], { up: -16, turn: -62, size: 1.14 }),
  ];
}

/** Steel shoulders with the head of a brass ram on each. They hang on the upper arms. */
export function ramShouldersParts() {
  const right = ramShoulder();
  return [
    ...SIDES.map((side) => group(`armor_${nameOf(side)}_shoulder`, [side * SHOULDER.x, SHOULDER.y, 0], side < 0 ? right.map(mirror) : right)),
    group('armor_body', [0, 13, 0], forBoth('strap', (gender, on) => [
      // A strap from shoulder to shoulder, with a ring in the middle, in front and behind.
      ...SIDES.flatMap((end) => [
        ...SIDES.map((side) => soft(strand)('strap', 'leather', [on(side * 0.4, 20.45, end), on(side * 1.4, 20.75, end), on(side * 2.4, 21.2, end), on(side * 3.1, 21.7, end, 0.1)], [0.46, 0.15], { flat: true, steps: 3 })),
        hoop('ring', 'brass', 'z', [0, 20.4], on(0, 20.4, end, 0.28)[2], 0.52, 0.15, 14),
        ...SIDES.map((side) => blob('rivet', 'gold', on(side * 1.2, 20.68, end, 0.34), [0.15, 0.15, 0.1], undefined, 6)),
      ]),
    ])),
  ];
}

/** The outline of a heart of this half width, seen from the front. */
const heartOutline = (size) =>
  Array.from({ length: 28 }, (_, i) => {
    const t = (i / 28) * Math.PI * 2;
    return [Math.sin(t) ** 3 * size, ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.5) / 16) * size];
  });
/** The middle of the spare heart, on the left breast. Its back lies on the vest, and it stands out far enough for the chest plate. */
const HEART = [-2.15, 19.75, -3.5];

/** A clockwork heart in a cage of brass. It glows until you have used it. */
export function spareHeartParts() {
  const [x, y, z] = HEART;
  const middle = [x, y];
  /** `half` thick, with round edges. */
  const heart = (name, color, size, at, half) =>
    solid(name, color, [[-1, 0.5], [-0.8, 0.8], [-0.3, 0.98], [0.3, 0.98], [0.8, 0.8], [1, 0.5]].map(([move, share]) => heartOutline(size * share).map(([dx, dy]) => [x + dx, y + dy, at + move * half])));
  const state = (name, part, color) => group(name, HEART, [heart(part, color, 1.08, z, 0.62)]);
  /** One bar of the cage, from the cap to the foot. */
  const bar = (angle) => {
    const [dx, dz] = [Math.sin(radians(angle)), -Math.cos(radians(angle))];
    return strand('cage_bar', 'brass', [[0.62, 1.42], [1.2, 1.05], [1.36, 0], [1.2, -1.05], [0.62, -1.42]].map(([out, up]) => [x + dx * out, y + up, z + 0.1 + dz * out * 0.92]), 0.1, { around: [x, z], sides: 6, steps: 3 });
  };
  return [group('armor_body', [0, 13, 0], [
    // The glass is behind the heart, so that it stays clear to see.
    turned('back_plate', 'brass', 'z', middle, [[z + 1.45, 1.3], [z + 1.35, 1.62], [z + 0.52, 1.62], [z + 0.4, 1.48]], { sides: 22 }),
    hoop('back_rim', 'gold', 'z', middle, z + 0.42, 1.5, 0.15, 22),
    turned('glass', 'glass', 'z', middle, [[z + 0.6, 1.4], [z + 0.38, 1.36], [z + 0.2, 1]], { sides: 20 }),
    ...circle(6, 1.6, Math.PI / 6).map(([dx, dy]) => blob('rivet', 'copper', [x + dx, y + dy, z + 0.62], 0.17, undefined, 6)),
    state('heart_full', 'glow_heart', 'potion'),
    state('heart_empty', 'heart', 'gunmetal'),
    // The clockwork on it.
    ...toothed('gold', 'oldCopper', 'z', [x + 0.2, y - 0.12, z - 0.68], 0.4, 0.16, 8),
    ...toothed('brass', 'oldCopper', 'z', [x - 0.32, y + 0.3, z - 0.66], 0.27, 0.14, 7),
    ...[-78, -30, 30, 78].map(bar),
    turned('cage_cap', 'gold', 'y', [x, z + 0.1], [[y + 1.3, 0.72, 0.7], [y + 1.42, 0.8, 0.76], [y + 1.62, 0.74, 0.7], [y + 1.78, 0.4]], { sides: 14 }),
    turned('cage_foot', 'gold', 'y', [x, z + 0.1], [[y - 1.3, 0.72, 0.7], [y - 1.42, 0.8, 0.76], [y - 1.62, 0.7, 0.66], [y - 1.86, 0.3], [y - 2, 0.12]], { sides: 14 }),
    // Thin pipes like arteries: two from the top, and one from below to the side.
    ...forBoth('pipes', (gender, on) => {
      const low = gender === 'male' ? [-3.9, -4.15] : [-3.2, -3.1];
      return [
        strand('pipe', 'copper', [[x + 0.2, y + 1.6, z], [x + 0.45, y + 2.2, z + 0.1], [x + 1.1, y + 2.1, z + 0.5], on(-0.3, 21.2, -1, 0.25), on(0.7, 20.6, -1, 0.22), on(1.4, 20.9, -1, 0.05)], 0.15, { around: [0, 9], sides: 6, steps: 4 }),
        strand('pipe', 'copper', [[x - 0.2, y + 1.6, z], [x - 0.35, y + 2.2, z + 0.25], [x - 0.6, y + 2.5, z + 1], on(-2.9, 22, -1, 0)], 0.15, { around: [0, 9], sides: 6, steps: 4 }),
        strand('pipe', 'copper', [[x - 0.2, y - 1.6, z + 0.1], [x - 0.4, y - 2.2, z + 0.4], on(low[0] * 0.82, 17.3, -1, 0.3), [low[0] - 0.05, 17, -0.6], [low[1], 17.2, 0.6]], 0.15, { around: [0, 0], sides: 6, steps: 4 }),
        hoop('pipe_ring', 'gold', 'x', [21.05, on(0.2, 21, -1, 0.25)[2]], 0.05, 0.18, 0.07, 8),
      ];
    }),
    // The strap goes from the left shoulder to the right hip, in front and behind.
    ...forBoth('strap', (gender, on) => {
      const top = gender === 'male' ? 3 : 2.4;
      const line = (side) => [0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map((t) => on(-top + t * (top + 2.5), 21.7 - t * 7, side));
      return [
        soft(strand)('strap', 'leather', [...line(1).reverse(), [-top - 0.15, 22.6, 0.1], ...line(-1)], [0.5, 0.15], { flat: true }),
        ...[['buckle', 'gold', 0.6, 0.32], ['buckle_hole', 'leather', 0.34, 0.38]].map(([name, color, half, out]) => {
          const [bx, by, bz] = on(-top + 0.74 * (top + 2.5), 21.7 - 0.74 * 7, -1, out);
          return box(name, color, [bx - half, by - half, bz], [bx + half, by + half, bz + 0.3], { origin: [bx, by, bz], rotation: [0, 0, 38] });
        }),
      ];
    }),
  ])];
}

/** A cloth of any shape with a lining. `at(u, v)` is a point on the outside, with both from 0 to 1. */
function sheet(name, [outside, lining], at, columns, rows, thick = 0.16) {
  const minus = (a, b) => a.map((value, i) => value - b[i]);
  const E = 0.004;
  const front = [];
  const back = [];
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const [u, v] = [column / columns, row / rows];
      const [across, down] = [minus(at(u + E, v), at(u - E, v)), minus(at(u, Math.min(1, v + E)), at(u, Math.max(0, v - E)))];
      const out = [across[1] * down[2] - across[2] * down[1], across[2] * down[0] - across[0] * down[2], across[0] * down[1] - across[1] * down[0]];
      const point = at(u, v);
      // Both sides meet at the edges.
      const deep = (column % columns && row % rows ? thick : 0.02) / Math.hypot(...out);
      front.push(point);
      back.push(point.map((value, axis) => value - out[axis] * deep));
    }
  }
  const faces = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const i = row * (columns + 1) + column;
      faces.push([i, i + 1, i + columns + 2, i + columns + 1]);
    }
  }
  const uvs = front.map((_, i) => [0.1 + 0.7 * Math.abs(((i % (columns + 1)) / columns) * 2 - 1), 0.1 + (0.7 * Math.floor(i / (columns + 1))) / rows]);
  const side = (part, color, points, all) => ({ name: `matte_${part}`, color: colors[color], origin: points[0], points, uvs, faces: all });
  return [side(name, outside, front, faces), side(`${name}_lining`, lining, back, faces.map((face) => face.toReversed()))];
}

/** How far the edge of a torn cloth goes up: round scallops, and some of the cuts between them are deeper. */
function torn(u, count, deep, cuts) {
  const place = u * count;
  const near = Math.round(place);
  // Also just outside the cloth, where `sheet` measures which way its edge looks.
  const scallop = 1 - Math.abs(Math.sin(place * Math.PI)) ** 0.7;
  const cut = Math.max(0, 1 - Math.abs(place - near) / 0.34) * (cuts[near] ?? 0);
  return scallop * deep + cut;
}

const CLOAK = ['crownHat', 'hourClothDark'];
/** Where the cloth of the cloak swings, below the collar. */
const NECK = [0, 22.2, 2.1];

/** The cloth on the back: [height, half width, how far behind, how deep its folds are]. */
const FALL = [[-22.2, 2.7, 2.35, 0], [-21.2, 3.2, 2.8, 0.05], [-20.4, 3.5, 3.22, 0.08], [-19.7, 3.6, 3.66, 0.14], [-17, 3.7, 3.88, 0.26], [-14, 3.9, 4.02, 0.4], [-11, 4.2, 4.2, 0.52], [-9.2, 4.4, 4.36, 0.58]];

/** A short cloak, held by a clasp at the neck. The game swings its cloth. */
export function shadowCloakParts() {
  const cloth = (u, v) => {
    const end = 9.3 + torn(u, 7, 0.55, [0, 0.5, 1.5, 0.2, 0.9, 0.1, 1.2]);
    const y = mix(NECK[1], end, v);
    const [wide, behind, fold] = between(FALL, -y);
    const a = u * 2 - 1;
    // From the right to the left. The folds are not all the same.
    return [-a * wide, y, behind - (y > 16 ? 0.4 : mix(0.8, 0.4, (y - 9) / 7)) * a ** 2 - 0.25 * a ** 6 + Math.cos(a * 10.5 + 0.5 + 0.25 * Math.sin(y * 0.3)) * fold * (0.8 + 0.2 * Math.sin(a * 5 + 1))];
  };
  /** The short cape over the shoulders: [how far down, height, half width, half depth, forwards, where it starts in front]. */
  const CAPE = [[0, 23, 2.62, 2.3, 0.52, 5], [0.25, 22.6, 3, 2.5, 0.45, 7], [0.5, 22, 3.75, 2.68, 0.32, 12], [0.75, 21.4, 4.35, 2.98, 0.24, 24], [1, 20.6, 4.5, 3.28, 0.16, 40]];
  const cape = (u, v) => {
    const [y, wide, deep, ahead, start] = between(CAPE, v);
    // From the right side in front, around the back, to the left side.
    const angle = radians(mix(360 - start, start, u));
    const round = (value) => Math.sign(value) * Math.abs(value) ** (2 / 2.5);
    // It lies high on the shoulders, over the straps.
    const lift = 0.85 * Math.sin(angle) ** 4 * Math.sin(Math.min(1, v * 1.15) * Math.PI) ** 0.8;
    const fold = 1 + 0.035 * v * Math.cos(u * Math.PI * 2 * 9);
    return [-round(Math.sin(angle)) * wide * fold, y + lift + v ** 6 * torn(u, 14, 0.32, [0, 0, 0.2, 0, 0, 0.35, 0, 0.25, 0, 0, 0.3]), ahead - round(Math.cos(angle)) * deep * fold];
  };
  const collar = (name, color, inwards, rows) => soft(shell)(name, color, rows.map(([y, wide, deep, ahead, start]) => [y, wide - inwards, deep - inwards, ahead, start, 360 - start]), { square: 2.8, sides: 22, thickness: 0.12 });
  const COLLAR = [[22.4, 2.7, 2.35, 0.5, 14], [23, 2.74, 2.45, 0.55, 18], [23.8, 2.95, 2.65, 0.6, 32], [24.7, 3.4, 3.05, 0.7, 58]];
  const clasp = [0, 22.35, -2.42];
  const [, cy, cz] = clasp;
  return [group('armor_body', [0, 13, 0], [
    ...sheet('cape', CLOAK, cape, 84, 8),
    collar('collar', CLOAK[0], 0, COLLAR),
    collar('collar_lining', CLOAK[1], 0.12, COLLAR.map(([y, ...rest], i) => [y + (i === 3 ? 0.02 : 0), ...rest])),
    // A cog with a stone, and two buttons that hold it with a chain.
    ...toothed('brass', 'gold', 'z', clasp, 0.8, 0.26, 10),
    hoop('stone_ring', 'gold', 'z', [0, cy], cz - 0.2, 0.4, 0.1, 14),
    blob('glow_stone', 'hourClothLight', [0, cy, cz - 0.2], [0.34, 0.34, 0.26], undefined, 10),
    ...SIDES.flatMap((side) => {
      const button = [side * 1.55, 22.05, -2.28];
      return [
        blob('button', 'brass', button, [0.36, 0.36, 0.22], undefined, 10),
        ...[0.25, 0.42, 0.59, 0.76].map((t, i) => blob('chain', 'gold', [mix(side * 0.5, button[0], t), mix(cy - 0.25, 21.95, t) - Math.sin(t * Math.PI) * 0.28, mix(cz, button[2], t) - 0.14], i % 2 ? [0.16, 0.08, 0.1] : [0.13, 0.13, 0.07], undefined, 6)),
      ];
    }),
    group('cloak_cloth', NECK, sheet('cloth', CLOAK, cloth, 56, 14)),
  ])];
}
