/** Building blocks of the clocktower that move or tell the time. The sandbox has them too. */
import { MathUtils } from 'three';

const SHOW_ONLY = { solid: false };

/** The hands of the clocks that you walk on. */
export const HAND = { length: 8, width: 1.8, thickness: 0.5, step: 15, every: 1, material: 'dark bronze' };
/** The first number is at the top. */
const NUMBERS = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
/** The strokes of each letter: how far beside its middle, and how much it leans, both as shares of its height. */
const STROKES = { I: [[0, 0]], V: [[-0.17, 0.32], [0.17, -0.32]], X: [[0, 0.5], [0, -0.5]] };
const LETTER_WIDTH = { I: 0.34, V: 0.84, X: 0.8 };

/** A flat cog that turns. `at` is the middle of its top. */
export function turntable(room, at, radius, spin, more = {}) {
  room.add('turntables', { ...more, at: [at[0], at[1] - 0.6, at[2]], radius, height: 0.6, teeth: Math.round(radius * 5), spin, material: 'brass' });
}

/** A pendulum that swings over a beam. `at` is on the beam. It hangs so high that its disc just misses the beam. */
export function pendulum(room, [x, y, z], along, delay, { length = 7.5, radius = 1.5, swing = 42, every = 3.4, ...more } = {}) {
  const [thickness, damage, material] = [0.8, 20, 'gold'];
  room.add('pendulums', { ...more, at: [x, y + length + radius + 0.2, z], length, radius, thickness, along, swing, every, damage, material, delay });
}

/**
 * A lit clock with Roman numbers on a wall. `at` is its middle, on the wall. `turn` says where it looks, in quarter
 * turns like the hands.
 */
export function clockFace(room, [x, y, z], turn, radius = 8.7) {
  const angle = MathUtils.degToRad(turn);
  const [outX, outZ] = [Math.round(Math.sin(angle)), Math.round(Math.cos(angle))];
  const place = (across, up, out) => [x + outX * out + outZ * across, y + up, z + outZ * out - outX * across];
  const axis = outX === 0 ? 'z' : 'x';
  room.pipe(place(0, 0, 0.12), 0.2, axis, radius, 'clock cream', SHOW_ONLY);
  for (const [share, thickness, material] of [[1, 0.42, 'gold'], [1.07, 0.26, 'dark bronze'], [0.66, 0.07, 'dark bronze']]) {
    room.add('rings', { at: place(0, 0, 0.18), radius: radius * share, thickness: (thickness * radius) / 8.7, material, turn: [0, turn, 0] });
  }
  room.pipe(place(0, 0, 0.25), 0.4, axis, radius * 0.1, 'gold', SHOW_ONLY);

  const high = radius * 0.17;
  // Where its middle is, so that a mirrored room does not turn the numbers around.
  const readable = [x, y, z];
  const bar = (around, across, out, size, lean, material) => {
    const [side, up] = [Math.sin(around) * out + Math.cos(around) * across, Math.cos(around) * out - Math.sin(around) * across];
    const [barX, barY, barZ] = place(side, up, 0.27);
    room.box([barX, barY - size[1] / 2, barZ], [...size, 0.08], material, { ...SHOW_ONLY, turn: [0, turn, MathUtils.radToDeg(lean - around)], readable });
  };
  NUMBERS.forEach((letters, hour) => {
    const around = (hour / 12) * Math.PI * 2;
    const width = [...letters].reduce((sum, letter) => sum + LETTER_WIDTH[letter], 0);
    let across = -width / 2;
    for (const letter of letters) {
      const middle = across + LETTER_WIDTH[letter] / 2;
      for (const [beside, lean] of STROKES[letter]) bar(around, (middle + beside) * high, radius * 0.8, [high * 0.15, high * (1 + Math.abs(lean) * 0.1)], lean, 'dark bronze');
      across += LETTER_WIDTH[letter];
    }
    bar(around, 0, radius * 0.93, [high * 0.12, radius * 0.06], 0, 'dark bronze');
  });
}
