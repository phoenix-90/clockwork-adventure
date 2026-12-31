// What all clothes of the player are made with: coats around the chest, the pieces that hang from the hips, and sleeves.
import { ARM_X, CHEST, CHESTS, SIDES, WAIST } from './body-basics.mjs';
import { blob, loft, shell, soft, strand } from './round-shapes.mjs';
import { group } from './shapes.mjs';

const softLoft = soft(loft);
const softStrand = soft(strand);
const softShell = soft(shell);
export const ROUND = { square: CHEST, sides: 20 };
const GENDERS = ['male', 'female'];

export const inOutfit = (names, pivot, parts) => group(`outfit_${names.join('_')}`, pivot, parts);
export const cloth = (name, pivot, parts) => group(`cloth_${name}`, pivot, parts);
/** The same clothes around both bodies. The game shows those that fit. */
export const forBoth = (name, make) => GENDERS.map((gender) => group(`${gender}_${name}`, WAIST, make(gender)));

/** [half width, half depth, forwards] of levels like those of a `loft`, at any height. */
export function sizeAt(levels, y) {
  const next = Math.max(1, levels.findIndex(([height]) => height >= y));
  const [a, b] = [levels[next - 1], levels[next]];
  const share = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map((i) => (a[i] ?? 0) + ((b[i] ?? 0) - (a[i] ?? 0)) * share);
}

/** The hips are wider than the waist, and a coat goes over them. */
const OVER_HIPS = { below: 14.2, wide: 3.6, deep: 2.2 };

/** Levels around the chest, `out` from it. `rows` are [height, how far it is open in front in degrees]. */
export function around(gender, out, rows) {
  return rows.map(([y, open]) => {
    let [wide, deep, ahead] = sizeAt(CHESTS[gender], y);
    if (y < OVER_HIPS.below) [wide, deep] = [Math.max(wide, OVER_HIPS.wide), Math.max(deep, OVER_HIPS.deep)];
    return [y, wide + out, deep + out, ahead, open, 360 - open];
  });
}

/** A place on such a coat, seen from above: 0 degrees is the front, 90 the right. */
export function onCoat(levels, y, turn, out = 0) {
  const [wide, deep, ahead] = sizeAt(levels, y);
  const angle = ((turn - 90) * Math.PI) / 180;
  const bend = (value) => Math.sign(value) * Math.abs(value) ** (2 / CHEST);
  return [bend(Math.cos(angle)) * (wide + out), y, ahead + bend(Math.sin(angle)) * (deep + out)];
}

/** How far a coat is open at a height, in degrees. */
export const openAt = (levels, y) => sizeAt(levels.map(([height, , , , open]) => [height, open]), y)[0];

/** A band along both front edges of a coat, through these heights. */
export const edges = (name, color, levels, heights, size, out = 0.08, make = softStrand) =>
  SIDES.map((side) => make(name, color, heights.map((y) => onCoat(levels, y, side * (openAt(levels, y) + 2), out)), size, { flat: true, steps: 2 }));

/** The collar of a coat that folds open over the chest: `rows` are [height, half its width]. */
export const lapels = (levels, rows) =>
  SIDES.map((side) =>
    softStrand('lapel', 'plainShade', rows.map(([y, wide]) => onCoat(levels, y, side * (openAt(levels, y) + wide * 11), 0.14)), rows.map(([, wide]) => [Math.max(0.12, wide), 0.13])),
  );

export const button = (at, size = 0.26) => blob('button', 'gold', at, [size, size, size * 0.65], {}, 8);

/** A shirt and a waistcoat, seen between the edges of a coat. */
export function underCoat(gender, color) {
  const levels = around(gender, 0.3, [[12.9, 1], [15.6, 1], [17.6, 2], [19.4, 12], [20.9, 20], [21.9, 32], [22.5, 48]]);
  return [
    softLoft('chest_shirt', 'shirt', CHESTS[gender], ROUND),
    // Its back is never seen, and would stick through the coat.
    ...SIDES.map((side) => softShell('waistcoat', color, levels.map(([y, wide, deep, ahead, open]) => [y, wide, deep, ahead, side * open, side * 112]), { ...ROUND, sides: 14, thickness: 0.2 })),
    ...[13.9, 15.2, 16.5].map((y) => button(onCoat(levels, y, 0, 0.04), 0.2)),
  ];
}

/** The front and the back overlap at the side. The back is inside. */
export const SEAM = { front: 96, back: 84, inside: 0.1 };

/** A piece of a long coat with a hem. `from` and `to` say where it starts and ends at a level. */
export function coatPiece(name, side, levels, from, to, inside = 0, { color = 'plain', hemColor = 'plainShade' } = {}) {
  const rows = (list, out) => list.map((level) => [level[0], level[1] - inside + out, level[2] - inside + out, 0, side * from(level), side * to]);
  const [last, before] = [levels.at(-1), levels.at(-2)];
  const hem = [0.32, 0].map((share) => last.map((value, i) => value + (before[i] - value) * share));
  return [
    softShell(name, color, rows(levels, 0), { ...ROUND, sides: 10, thickness: 0.24 }),
    softShell(`${name}_hem`, hemColor, rows(hem, 0.06), { ...ROUND, sides: 10, thickness: 0.34 }),
  ];
}

/** A sleeve down to the elbow, `out` from the arm. */
export const upperSleeve = (side, out, color = 'plain') =>
  softLoft('sleeve', color, [
    [23.1, 0.6, 0.6, 0, -side * 0.35], [22.7, 1.2 + out, 1.2 + out, 0, -side * 0.2], [21.4, 1.52 + out, 1.58 + out], [19.8, 1.38 + out, 1.46 + out], [18.4, 1.26 + out, 1.36 + out], [17.2, 1.2 + out, 1.26 + out], [16.9, 0.9, 0.9],
  ], { x: side * ARM_X });

/** The rest of it, down to the wrist. */
export const lowerSleeve = (side, out, color = 'plain') =>
  softLoft('sleeve_low', color, [[18.3, 0.8, 0.85], [17.7, 1.2 + out, 1.26 + out], [16.2, 1.14 + out, 1.2 + out], [14.8, 1.04 + out, 1.1 + out], [14.25, 1.02 + out, 1.08 + out], [14.05, 0.85, 0.9]], { x: side * ARM_X });

/** A band around the forearm. */
export const cuffOn = (side, color, low, high, radius, make = softLoft) =>
  make('cuff', color, [[low, radius - 0.2, radius - 0.14], [low + 0.1, radius, radius + 0.06], [high - 0.1, radius + 0.04, radius + 0.1], [high, radius - 0.2, radius - 0.14]], { x: side * ARM_X });
