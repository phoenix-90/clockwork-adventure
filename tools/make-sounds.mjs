// Creates the placeholder sounds in assets/sounds.
// Existing files are kept, so your own recordings are never overwritten.
// Run with: node tools/make-sounds.mjs
// To make one again: node tools/make-sounds.mjs --replace rifle-shot
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 44100;
const outputDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sounds');

// Building blocks. Each one returns a function that gives the next sample.

/** Repeatable random numbers from -1 to 1. */
function randomSource(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 31 - 1;
  };
}

/** Rushing noise. `cutoff(t)` in Hz: low is dull like steam in a pipe, high is sharp. */
function hiss(seed, cutoff) {
  const random = randomSource(seed);
  let low = 0;
  let lower = 0;
  return (t) => {
    const share = 1 - Math.exp((-2 * Math.PI * cutoff(t)) / RATE);
    low += (random() - low) * share;
    lower += (low - lower) * share;
    return lower * 2.5;
  };
}

/** A tone. `pitch(t)` in Hz. */
function tone(pitch, shape = Math.sin) {
  let phase = 0;
  return (t) => {
    phase += (2 * Math.PI * pitch(t)) / RATE;
    return shape(phase);
  };
}

const buzz = (phase) => Math.tanh(Math.sin(phase) * 3);
const slide = (from, to, seconds) => (t) => from * (to / from) ** Math.min(1, t / seconds);
const steady = (value) => () => value;
/** Loud at once, then fades. Smaller `seconds` is shorter. */
const fade = (t, seconds, start = 0) => (t < start ? 0 : Math.exp(-(t - start) / seconds));
/** Swells and dies away, like something passing by. */
const swell = (t, seconds) => Math.sin(Math.PI * Math.min(1, t / seconds)) ** 2;

/** Metal struck: a few tones that do not fit together, which is what makes it metal. */
function clang(pitch, seconds) {
  const parts = [1, 2.76, 5.4, 8.93].map((ratio) => tone(steady(pitch * ratio)));
  return (t, start = 0) =>
    parts.reduce((sum, part, i) => sum + (part(t) * fade(t, seconds / (i + 1), start)) / (i + 1.5), 0);
}

// The sounds. `make` prepares the building blocks and returns the final mix.

const sounds = {
  'sword-swing': {
    seconds: 0.3,
    make: () => {
      const air = hiss(1, (t) => 500 + 2600 * swell(t, 0.26));
      const hum = tone((t) => 150 + 130 * swell(t, 0.26), buzz);
      return (t) => (air(t) * 0.9 + hum(t) * 0.22) * swell(t, 0.28);
    },
  },
  // The shield of light. Whole numbers of waves in a second, so that it repeats without a click.
  'sword-guard': {
    seconds: 1,
    loop: true,
    make: () => {
      const hum = tone(steady(110), buzz);
      const fifth = tone(steady(165));
      const high = tone(steady(660));
      const air = hiss(2, steady(900));
      const wave = (t) => 0.75 + 0.25 * Math.sin(t * Math.PI * 4);
      return (t) => (hum(t) * 0.22 + fifth(t) * 0.25 + high(t) * 0.05 + air(t) * 0.25) * wave(t);
    },
  },
  'sword-block': {
    seconds: 0.4,
    make: () => {
      const crackle = hiss(19, slide(8000, 2500, 0.2));
      const ring = clang(880, 0.11);
      const hum = tone(slide(420, 160, 0.25), buzz);
      return (t) => crackle(t) * fade(t, 0.05) + ring(t) * 0.45 + hum(t) * fade(t, 0.09) * 0.4;
    },
  },
  'sword-hit': {
    seconds: 0.35,
    make: () => {
      const sizzle = hiss(3, slide(7000, 1500, 0.25));
      const metal = clang(620, 0.09);
      return (t) => sizzle(t) * fade(t, 0.06) + metal(t) * 0.5;
    },
  },
  'rifle-shot': {
    seconds: 0.5,
    make: () => {
      const zap = tone(slide(1900, 170, 0.16), buzz);
      const steam = hiss(4, slide(6000, 900, 0.4));
      return (t) => zap(t) * 0.55 * fade(t, 0.06) + steam(t) * 0.7 * fade(t, 0.12);
    },
  },
  'rifle-power-shot': {
    seconds: 1.3,
    make: () => {
      const zap = tone(slide(2600, 60, 0.5), buzz);
      const boom = tone(slide(130, 34, 0.5));
      const steam = hiss(5, slide(8000, 400, 0.9));
      return (t) =>
        zap(t) * 0.45 * fade(t, 0.16) + boom(t) * 0.9 * fade(t, 0.3) + steam(t) * 0.8 * fade(t, 0.28);
    },
  },
  'rifle-hit': {
    seconds: 0.8,
    make: () => {
      const crack = hiss(6, slide(9000, 500, 0.3));
      const thump = tone(slide(170, 40, 0.25));
      const metal = clang(330, 0.22);
      return (t) => crack(t) * fade(t, 0.07) + thump(t) * 0.9 * fade(t, 0.14) + metal(t) * 0.5;
    },
  },
  'laser-on-wall': {
    seconds: 0.3,
    make: () => {
      const crackle = hiss(7, slide(5000, 700, 0.2));
      const ping = tone(slide(1400, 500, 0.15));
      return (t) => crackle(t) * 0.8 * fade(t, 0.05) + ping(t) * 0.2 * fade(t, 0.05);
    },
  },
  'target-break': {
    seconds: 1,
    make: () => {
      const crash = hiss(8, slide(6000, 600, 0.6));
      const pieces = [[410, 0], [560, 0.07], [350, 0.15], [700, 0.24], [480, 0.36]].map(
        ([pitch, start]) => ({ metal: clang(pitch, 0.13), start }),
      );
      return (t) =>
        crash(t) * 0.8 * fade(t, 0.12) +
        pieces.reduce((sum, { metal, start }) => sum + metal(t, start) * 0.4, 0);
    },
  },
  'rifle-empty': {
    seconds: 0.12,
    make: () => {
      const click = hiss(9, steady(3500));
      const metal = clang(900, 0.02);
      return (t) => click(t) * 0.6 * fade(t, 0.008) + metal(t) * 0.4 + metal(t, 0.05) * 0.2;
    },
  },
  // The Hourkeeper: steel that sings, and the clockwork inside of it.
  'hourkeeper-step': {
    seconds: 0.3,
    make: () => {
      const thump = tone(slide(120, 48, 0.1));
      const cloth = hiss(401, slide(2600, 600, 0.2));
      const metal = clang(460, 0.05);
      return (t) => thump(t) * 0.8 * fade(t, 0.06) + cloth(t) * 0.3 * fade(t, 0.07) + metal(t, 0.03) * 0.12;
    },
  },
  'hourkeeper-draw': {
    seconds: 0.8,
    make: () => {
      const scrape = hiss(402, slide(2500, 9000, 0.35));
      const ring = clang(1180, 0.32);
      const hum = tone(slide(110, 190, 0.5), buzz);
      return (t) => scrape(t) * 0.5 * swell(t, 0.4) + ring(t, 0.16) * 0.4 + hum(t) * 0.16 * swell(t, 0.8);
    },
  },
  'hourkeeper-cut': {
    seconds: 0.5,
    make: () => {
      const air = hiss(403, (t) => 350 + 2900 * swell(t, 0.26));
      const hum = tone((t) => 75 + 110 * swell(t, 0.28), buzz);
      const ring = clang(740, 0.14);
      return (t) => air(t) * 1.3 * swell(t, 0.3) + hum(t) * 0.36 * swell(t, 0.36) + ring(t, 0.08) * 0.22;
    },
  },
  'hourkeeper-thrust': {
    seconds: 0.9,
    make: () => {
      const air = hiss(404, slide(5200, 500, 0.7));
      const hum = tone(slide(260, 58, 0.7), buzz);
      const ring = clang(980, 0.3);
      return (t) => air(t) * 1.1 * fade(t, 0.28) + hum(t) * 0.42 * fade(t, 0.3) + ring(t) * 0.35;
    },
  },
  // The sword goes deep into the floor, and trembles.
  'hourkeeper-stick': {
    seconds: 1.3,
    make: () => {
      const thump = tone(slide(150, 40, 0.2));
      const stones = hiss(405, slide(4200, 400, 0.4));
      const metal = clang(310, 0.5);
      const tremble = tone((t) => 196 + 5 * Math.sin(t * 70), buzz);
      return (t) => thump(t) * 1.1 * fade(t, 0.13) + stones(t) * 0.8 * fade(t, 0.1) + metal(t) * 0.6 + tremble(t) * 0.18 * fade(t, 0.35);
    },
  },
  'hourkeeper-sweep': {
    seconds: 0.85,
    make: () => {
      const air = hiss(406, (t) => 260 + 2200 * swell(t, 0.6));
      const hum = tone((t) => 58 + 80 * swell(t, 0.65), buzz);
      const sparks = hiss(407, steady(7000));
      return (t) => air(t) * 1.3 * swell(t, 0.62) + hum(t) * 0.4 * swell(t, 0.7) + sparks(t) * 0.22 * swell(t, 0.6) * (0.5 + 0.5 * Math.sin(t * 190));
    },
  },
  // Somebody winds up a very large clock.
  'hourkeeper-wind': {
    seconds: 0.65,
    make: () => {
      const clicks = Array.from({ length: 9 }, (_, i) => ({ metal: clang(700 + i * 55, 0.035), start: 0.02 + i * 0.058 }));
      const spring = tone((t) => 70 + 170 * t, buzz);
      return (t) => clicks.reduce((sum, { metal, start }) => sum + metal(t, start) * 0.6, 0) + spring(t) * 0.2 * Math.min(1, t * 3.5) * fade(t, 0.22, 0.45);
    },
  },
  'hourkeeper-chime': {
    seconds: 3,
    make: () => {
      const blades = clang(1240, 0.25);
      const bell = clang(196, 1.1);
      const deep = clang(98, 1.3);
      const wave = hiss(408, slide(1500, 200, 1.2));
      return (t) => blades(t) * 0.45 + bell(t) * 0.75 + deep(t) * 0.55 + wave(t) * 0.5 * fade(t, 0.35);
    },
  },
  // Two flaps spring open, and behind them something golden turns.
  'hourkeeper-open': {
    seconds: 1.4,
    make: () => {
      const latch = clang(520, 0.09);
      const steam = hiss(409, slide(5000, 1500, 0.5));
      const notes = [784, 988, 1175].map((pitch, i) => ({ bell: clang(pitch, 0.3), start: 0.12 + i * 0.09 }));
      return (t) => latch(t) * 0.7 + steam(t) * 0.4 * fade(t, 0.16) + notes.reduce((sum, { bell, start }) => sum + bell(t, start) * 0.3, 0);
    },
  },
  'hourkeeper-call': {
    seconds: 1,
    make: () => {
      const charge = tone(slide(90, 520, 0.9), buzz);
      const air = hiss(410, slide(500, 6500, 0.9));
      const ticks = Array.from({ length: 10 }, (_, i) => ({ metal: clang(1500, 0.025), start: 0.9 * (1 - (1 - i / 10) ** 1.7) }));
      return (t) => (charge(t) * 0.24 + air(t) * 0.4) * Math.min(1, t / 0.85) ** 1.5 + ticks.reduce((sum, { metal, start }) => sum + metal(t, start) * 0.3, 0);
    },
  },
  'hour-strike': {
    seconds: 1.5,
    make: () => {
      const crack = hiss(411, slide(11000, 900, 0.25));
      const roll = hiss(412, slide(700, 110, 1.2));
      const boom = tone(slide(140, 32, 0.4));
      return (t) => crack(t) * 1.2 * fade(t, 0.07) + roll(t) * 1.2 * fade(t, 0.4) + boom(t) * fade(t, 0.25);
    },
  },
  'hourkeeper-vanish': {
    seconds: 0.7,
    make: () => {
      const air = hiss(413, slide(400, 7000, 0.5));
      const pull = tone(slide(120, 900, 0.5));
      return (t) => (air(t) * 0.9 + pull(t) * 0.25) * Math.min(1, t / 0.48) ** 2 * (t > 0.5 ? fade(t, 0.03, 0.5) : 1);
    },
  },
  'hourkeeper-appear': {
    seconds: 0.8,
    make: () => {
      const air = hiss(414, slide(7500, 500, 0.4));
      const drop = tone(slide(700, 70, 0.3));
      const metal = clang(620, 0.2);
      return (t) => air(t) * fade(t, 0.12) + drop(t) * 0.5 * fade(t, 0.12) + metal(t) * 0.35;
    },
  },
  // Each turn of the sword cuts the air once.
  'hourkeeper-throw': {
    seconds: 1.4,
    make: () => {
      const air = hiss(415, (t) => 700 + 1900 * (0.5 + 0.5 * Math.sin(t * 40)));
      const ring = clang(1320, 0.25);
      return (t) => air(t) * 1.1 * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 40))) * fade(t, 0.6) + ring(t) * 0.25;
    },
  },
  'hourkeeper-catch': {
    seconds: 0.4,
    make: () => {
      const metal = clang(840, 0.12);
      const slap = hiss(416, slide(3000, 500, 0.1));
      return (t) => metal(t) * 0.6 + slap(t) * 0.7 * fade(t, 0.03);
    },
  },
  // The works below the dial begin to turn.
  'hourkeeper-hands': {
    seconds: 3,
    make: () => {
      const grind = hiss(417, (t) => 260 + 160 * Math.sin(t * 9));
      const gears = tone((t) => 41 + 7 * Math.min(1, t), buzz);
      const teeth = Array.from({ length: 13 }, (_, i) => ({ metal: clang(180 + (i % 3) * 32, 0.09), start: 0.2 + i * 0.2 }));
      return (t) => (grind(t) * 0.8 + gears(t) * 0.36) * swell(t, 3) + teeth.reduce((sum, { metal, start }) => sum + metal(t, start) * 0.42, 0);
    },
  },
  'hourkeeper-light': {
    seconds: 1.2,
    make: () => {
      const flame = hiss(418, slide(500, 3400, 0.4));
      const hum = tone(slide(60, 130, 0.6), buzz);
      const ping = clang(1050, 0.5);
      return (t) => flame(t) * 0.8 * swell(t, 0.8) + hum(t) * 0.22 * swell(t, 1.2) + ping(t, 0.05) * 0.25;
    },
  },
  // A voice out of a copper mask.
  'hourkeeper-shout': {
    seconds: 1.7,
    make: () => {
      const throat = tone((t) => 128 + 46 * swell(t, 1.3) + 9 * Math.sin(t * 58), buzz);
      const mask = tone((t) => 386 + 120 * swell(t, 1.3) + 22 * Math.sin(t * 58), buzz);
      const breath = hiss(419, (t) => 900 + 2600 * swell(t, 1.3));
      return (t) => (throat(t) * 0.5 + mask(t) * 0.2 + breath(t) * 0.6) * swell(t, 1.5);
    },
  },
  'hourkeeper-stagger': {
    seconds: 1.8,
    make: () => {
      const crash = clang(270, 0.6);
      const springs = [[820, 0.1], [640, 0.32], [930, 0.5], [520, 0.78]].map(([pitch, start]) => ({ twang: tone((t) => pitch * (1 + 0.12 * Math.sin((t - start) * 60) * fade(t, 0.12, start))), start }));
      const steam = hiss(420, slide(5000, 900, 1));
      return (t) => crash(t) * 0.8 + springs.reduce((sum, { twang, start }) => sum + twang(t) * 0.22 * fade(t, 0.16, start), 0) + steam(t) * 0.35 * fade(t, 0.4);
    },
  },
  // One last tock, and its spring runs down.
  'hourkeeper-stop': {
    seconds: 1.6,
    make: () => {
      const tock = clang(330, 0.25);
      const spring = tone(slide(420, 48, 1.1), buzz);
      const air = hiss(421, slide(1800, 200, 1.2));
      return (t) => tock(t) * 0.9 + spring(t) * 0.22 * fade(t, 0.5) * (0.6 + 0.4 * Math.sin(t * 75 * Math.exp(-t))) + air(t) * 0.35 * swell(t, 1.5);
    },
  },
  'hourkeeper-fall': {
    seconds: 2.6,
    make: () => {
      const random = randomSource(422);
      const cogs = Array.from({ length: 34 }, () => ({ metal: clang(330 + 900 * Math.abs(random()), 0.06 + 0.08 * Math.abs(random())), start: 0.05 + 1.7 * Math.abs(random()) ** 1.4 }));
      const crash = hiss(423, slide(4200, 500, 0.8));
      const thump = tone(slide(110, 38, 0.3));
      return (t) => thump(t) * fade(t, 0.2) + crash(t) * 0.6 * fade(t, 0.3) + cogs.reduce((sum, { metal, start }) => sum + (t < start ? 0 : metal(t, start) * 0.26), 0);
    },
  },
  'midnight-toll': {
    seconds: 3.6,
    make: () => {
      const bell = clang(65, 1.9);
      const over = clang(131, 1.2);
      const strike = hiss(424, slide(2600, 300, 0.2));
      return (t) => bell(t) * 1.1 + over(t) * 0.5 + strike(t) * 0.5 * fade(t, 0.05);
    },
  },
  // Four pieces of the dial break off and fall into the clouds.
  'dial-break': {
    seconds: 2.6,
    make: () => {
      const crack = hiss(425, slide(6500, 500, 0.4));
      const stones = hiss(426, (t) => 320 + 500 * Math.abs(Math.sin(t * 23)) * Math.exp(-t));
      const boom = tone(slide(100, 27, 0.7));
      const metal = [[210, 0.05], [156, 0.24], [262, 0.42], [187, 0.7]].map(([pitch, start]) => ({ plate: clang(pitch, 0.4), start }));
      return (t) => crack(t) * fade(t, 0.1) + stones(t) * 1.2 * fade(t, 0.6) + boom(t) * 1.1 * fade(t, 0.4) + metal.reduce((sum, { plate, start }) => sum + plate(t, start) * 0.4, 0);
    },
  },
  // The Furnace Colossus. Everything about it is low and slow, because it is as heavy as a house.
  'colossus-step': {
    seconds: 0.55,
    make: () => {
      const thump = tone(slide(95, 34, 0.18));
      const grit = hiss(201, slide(1400, 250, 0.3));
      const metal = clang(140, 0.12);
      return (t) => thump(t) * fade(t, 0.12) + grit(t) * 0.5 * fade(t, 0.07) + metal(t) * 0.25;
    },
  },
  // Pistons fill with steam while it lifts its arms.
  'colossus-raise': {
    seconds: 1.1,
    make: () => {
      const gears = tone((t) => 70 + 90 * t + 6 * Math.sin(t * 90), buzz);
      const steam = hiss(202, slide(700, 3800, 0.9));
      const clicks = (t) => 0.5 + 0.5 * Math.sign(Math.sin(t * Math.PI * 2 * 16));
      const strength = (t) => Math.min(1, t * 6) * (t < 0.7 ? 1 : fade(t, 0.12, 0.7));
      return (t) => (gears(t) * 0.45 * clicks(t) + steam(t) * 0.5) * strength(t);
    },
  },
  // A steam whistle in the throat of a beast.
  'colossus-roar': {
    seconds: 1.9,
    make: () => {
      const low = tone((t) => 62 + 30 * swell(t, 1.7) + 5 * Math.sin(t * 60), buzz);
      const throat = tone((t) => 128 + 70 * swell(t, 1.7) + 12 * Math.sin(t * 47), buzz);
      const whistle = tone((t) => 520 + 260 * swell(t, 1.8) + 9 * Math.sin(t * 38));
      const steam = hiss(203, (t) => 700 + 2600 * swell(t, 1.8));
      return (t) => (low(t) * 0.55 + throat(t) * 0.4 + whistle(t) * 0.12 + steam(t) * 0.7) * swell(t, 1.9) ** 0.5;
    },
  },
  'colossus-smash': {
    seconds: 1.4,
    make: () => {
      const boom = tone(slide(120, 26, 0.5));
      const stones = hiss(204, slide(3600, 260, 0.8));
      const metal = clang(105, 0.4);
      return (t) => boom(t) * 1.1 * fade(t, 0.3) + stones(t) * 0.8 * fade(t, 0.2) + metal(t) * 0.5;
    },
  },
  // As long as `time` of its breath in enemies.json.
  'colossus-fire': {
    seconds: 2.9,
    make: () => {
      const roar = hiss(205, (t) => 900 + 500 * Math.sin(t * 23) + 300 * Math.sin(t * 57));
      const air = hiss(206, steady(4200));
      const low = tone((t) => 48 + 8 * Math.sin(t * 31), buzz);
      const strength = (t) => Math.min(1, t * 7) * Math.min(1, Math.max(0, (2.85 - t) / 0.35));
      return (t) => (roar(t) * 1.1 + air(t) * 0.22 + low(t) * 0.35) * strength(t);
    },
  },
  // It runs into something: a bell as big as a house, and steam that escapes.
  'colossus-crash': {
    seconds: 2.4,
    make: () => {
      const boom = tone(slide(150, 28, 0.6));
      const bell = clang(82, 1.1);
      const plates = [[190, 0.05], [260, 0.16], [150, 0.3], [310, 0.46]].map(([pitch, start]) => ({ metal: clang(pitch, 0.25), start }));
      const steam = hiss(207, slide(5200, 1400, 1.6));
      return (t) =>
        boom(t) * fade(t, 0.32) + bell(t) * 0.8 + plates.reduce((sum, { metal, start }) => sum + metal(t, start) * 0.4, 0) + steam(t) * 0.45 * fade(t, 0.7, 0.3);
    },
  },
  'colossus-throw': {
    seconds: 1,
    make: () => {
      const shots = [0, 0.07, 0.13, 0.21, 0.27].map((start, i) => ({ start, pop: tone((t) => 190 - 15 * i - 120 * Math.min(1, Math.max(0, t - start) * 6)) }));
      const air = hiss(208, slide(3000, 700, 0.6));
      return (t) => shots.reduce((sum, { start, pop }) => sum + pop(t) * 0.6 * fade(t, 0.06, start), 0) + air(t) * 0.7 * fade(t, 0.24);
    },
  },
  'coal-lands': {
    seconds: 0.9,
    make: () => {
      const thump = tone(slide(140, 40, 0.2));
      const fire = hiss(209, slide(3800, 500, 0.6));
      return (t) => thump(t) * 0.9 * fade(t, 0.1) + fire(t) * 0.9 * fade(t, 0.2);
    },
  },
  // Its furnace catches fire: gas that rushes out, and then burns.
  'colossus-lights': {
    seconds: 1.7,
    make: () => {
      const gas = hiss(230, slide(5200, 2600, 0.3));
      const whoosh = hiss(231, (t) => 300 + 2200 * swell(t, 1.5));
      const low = tone(slide(46, 92, 0.5), buzz);
      return (t) => gas(t) * 0.35 * fade(t, 0.14) + whoosh(t) * 1.2 * swell(t, 1.6) + low(t) * 0.35 * swell(t, 1.5);
    },
  },
  // Thick metal that tears, crack after crack, faster and faster.
  'colossus-cracks': {
    seconds: 2.6,
    make: () => {
      const cracks = Array.from({ length: 13 }, (_, i) => {
        const start = 2.35 * (1 - (1 - i / 13) ** 1.6);
        return { start, metal: clang(210 + 67 * ((i * 5) % 7), 0.14), snap: hiss(232 + i, slide(7000, 1500, 0.1)) };
      });
      const groan = tone((t) => 54 + 16 * t + 5 * Math.sin(t * 44), buzz);
      return (t) =>
        cracks.reduce((sum, { start, metal, snap }) => sum + metal(t, start) * 0.45 + snap(t) * 1.1 * fade(t, 0.035, start), 0) +
        groan(t) * 0.3 * Math.min(1, t) * Math.min(1, (2.6 - t) * 5);
    },
  },
  // Lava breaks out of its body: a blast, and something thick that splashes.
  'colossus-lava': {
    seconds: 2,
    make: () => {
      const boom = tone(slide(110, 30, 0.5));
      const spray = hiss(250, slide(4200, 600, 1.2));
      const thick = hiss(251, (t) => 420 + 260 * Math.sin(t * 34) * Math.sin(t * 13));
      return (t) => boom(t) * 1.1 * fade(t, 0.28) + spray(t) * 0.9 * fade(t, 0.35) + thick(t) * 1.3 * Math.min(1, t * 9) * fade(t, 0.6);
    },
  },
  'geyser': {
    seconds: 1,
    make: () => {
      const pop = tone(slide(160, 48, 0.16));
      const jet = hiss(252, (t) => 900 + 2600 * swell(t, 0.8));
      return (t) => pop(t) * fade(t, 0.09) + jet(t) * 1.1 * swell(t, 0.95) ** 0.7;
    },
  },
  // All of its pistons at once.
  'colossus-leap': {
    seconds: 1.2,
    make: () => {
      const thump = tone(slide(70, 170, 0.16));
      const steam = hiss(253, slide(6000, 900, 0.8));
      const air = hiss(254, (t) => 260 + 700 * swell(t, 1.1));
      return (t) => thump(t) * fade(t, 0.12) + steam(t) * 0.8 * fade(t, 0.2) + air(t) * 0.8 * swell(t, 1.2);
    },
  },
  // It blows up piece by piece, and then for good.
  'colossus-falls': {
    seconds: 4.4,
    make: () => {
      const blasts = [0, 0.32, 0.6, 1, 1.35, 1.75, 2.1].map((start, i) => ({ start, air: hiss(210 + i, slide(3600, 700, 2)), metal: clang(130 + 37 * (i % 4), 0.3) }));
      const groan = tone((t) => 88 - 22 * t + 5 * Math.sin(t * 40), buzz);
      const boom = tone((t) => 90 * Math.exp(-Math.max(0, t - 2.6) * 1.6) + 24);
      const last = hiss(220, (t) => 400 + 4200 * Math.exp(-Math.max(0, t - 2.6) * 2.4));
      return (t) =>
        blasts.reduce((sum, { start, air, metal }) => sum + air(t) * 0.5 * fade(t, 0.12, start) + metal(t, start) * 0.3, 0) +
        (t < 2.6 ? groan(t) * 0.25 : 0) + boom(t) * 1.2 * fade(t, 0.5, 2.6) + last(t) * 1.1 * fade(t, 0.45, 2.6);
    },
  },
  // The end of the boss: its furnace blows up. A crack, a very deep boom that rolls away, and then its pieces come down.
  'colossus-explodes': {
    seconds: 5,
    make: () => {
      const crack = hiss(260, slide(11000, 2200, 0.25));
      const boom = tone((t) => 105 * Math.exp(-t * 3.2) + 23);
      const second = tone((t) => 80 * Math.exp(-Math.max(0, t - 0.16) * 2.4) + 27);
      const fire = hiss(261, slide(5200, 260, 2.6));
      const thunder = hiss(262, (t) => 150 + 70 * Math.sin(t * 11) * Math.sin(t * 4.3));
      const pieces = [[118, 0.62], [205, 0.95], [150, 1.1], [92, 1.25], [262, 1.42], [134, 1.72], [310, 1.95], [188, 2.3]].map(([pitch, start], i) => ({
        start,
        metal: clang(pitch, 0.4),
        thud: hiss(263 + i, slide(2400, 500, 2)),
      }));
      const end = (t) => Math.min(1, (5 - t) / 0.8);
      return (t) =>
        (crack(t) * 1.4 * fade(t, 0.09) +
          boom(t) * 1.5 * fade(t, 0.75) +
          second(t) * 0.9 * fade(t, 0.5, 0.16) +
          fire(t) * 1.3 * fade(t, 0.65) +
          thunder(t) * 1.9 * Math.min(1, t * 4) * fade(t, 1.5) +
          pieces.reduce((sum, { start, metal, thud }) => sum + metal(t, start) * 0.42 + thud(t) * 0.5 * fade(t, 0.09, start), 0)) *
        end(t);
    },
  },
  // Loops: these repeat for as long as they are needed.
  'rifle-reloading': {
    seconds: 1,
    loop: true,
    make: () => {
      const steam = hiss(10, steady(2600));
      const pump = (t) => 0.55 + 0.45 * Math.sin(t * Math.PI * 2 * 7);
      return (t) => steam(t) * pump(t) * 0.8;
    },
  },
  'rifle-power-up': {
    seconds: 1,
    loop: true,
    make: () => {
      const low = tone(steady(110), buzz);
      const high = tone(steady(221));
      const pulse = (t) => 0.75 + 0.25 * Math.sin(t * Math.PI * 2 * 12);
      return (t) => (low(t) * 0.35 + high(t) * 0.4) * pulse(t);
    },
  },
  'rifle-reloaded': {
    seconds: 0.45,
    make: () => {
      const latch = hiss(11, steady(3000));
      const metal = clang(520, 0.06);
      const ready = tone(slide(500, 880, 0.12));
      return (t) =>
        latch(t) * 0.6 * fade(t, 0.015) + metal(t) * 0.45 + ready(t) * 0.25 * fade(t, 0.1, 0.05);
    },
  },
  'weapon-draw': {
    seconds: 0.25,
    make: () => {
      const cloth = hiss(12, slide(900, 3000, 0.15));
      const metal = clang(760, 0.04);
      return (t) => cloth(t) * 0.5 * swell(t, 0.18) + metal(t, 0.11) * 0.3;
    },
  },
  // A sharp crack of lightning, with sparks after it.
  'gauntlet-zap': {
    seconds: 0.4,
    make: () => {
      const crack = hiss(71, slide(11000, 2200, 0.2));
      const arc = tone((t) => 190 + 90 * Math.sin(t * 410) + 60 * Math.sin(t * 1130), buzz);
      const sparks = hiss(72, (t) => 5200 + 4600 * Math.sin(t * 300));
      return (t) => crack(t) * fade(t, 0.03) + arc(t) * 0.45 * fade(t, 0.07) + sparks(t) * 0.5 * fade(t, 0.09, 0.03);
    },
  },
  // Deeper and longer: it charges for a blink, and then thunders.
  'gauntlet-shock': {
    seconds: 1.2,
    make: () => {
      const crack = hiss(73, slide(12000, 900, 0.5));
      const boom = tone(slide(170, 42, 0.4));
      const arc = tone((t) => 110 + 50 * Math.sin(t * 330) + 40 * Math.sin(t * 870), buzz);
      const sparks = hiss(74, (t) => 4600 + 4200 * Math.sin(t * 210));
      return (t) =>
        crack(t) * fade(t, 0.08) + boom(t) * 0.8 * fade(t, 0.2) + arc(t) * 0.45 * fade(t, 0.25) + sparks(t) * 0.5 * fade(t, 0.3, 0.06);
    },
  },
  // A drawer of coins opens, and a bell rings.
  'shop-buy': {
    seconds: 1.2,
    make: () => {
      const drawer = hiss(75, slide(1800, 4200, 0.12));
      const coins = [[2100, 0.06], [2600, 0.11], [2350, 0.17], [2900, 0.22]].map(([pitch, start]) => ({ metal: clang(pitch, 0.05), start }));
      const bell = tone(steady(1318));
      const fifth = tone(steady(1976));
      return (t) =>
        drawer(t) * 0.5 * fade(t, 0.04) +
        coins.reduce((sum, { metal, start }) => sum + metal(t, start) * 0.3, 0) +
        (bell(t) * 0.35 + fifth(t) * 0.25) * fade(t, 0.3, 0.26);
    },
  },
  // A cork pops, and then three gulps. As long as `drinkTime` in player.json.
  'potion-drink': {
    seconds: 1.15,
    make: () => {
      const pop = tone(slide(260, 900, 0.05));
      const air = hiss(76, slide(2600, 900, 0.1));
      const gulps = [0.5, 0.7, 0.9].map((start, i) => ({
        start,
        throat: tone((t) => 150 + 20 * i + 190 * Math.max(0, Math.min(1, (t - start) / 0.09))),
        wet: hiss(77 + i, steady(700)),
      }));
      const during = (t, start, seconds) => (t < start ? 0 : swell(t - start, seconds));
      return (t) =>
        pop(t) * 0.6 * fade(t, 0.025, 0.34) +
        air(t) * 0.35 * fade(t, 0.03, 0.34) +
        gulps.reduce((sum, { start, throat, wet }) => sum + (throat(t) * 0.7 + wet(t) * 0.5) * during(t, start, 0.13), 0);
    },
  },
  // Soft and rising, like warmth that spreads.
  'potion-heal': {
    seconds: 1.3,
    make: () => {
      const notes = [[523, 0], [784, 0.09], [1047, 0.18]].map(([pitch, start]) => ({ sound: tone(steady(pitch)), start }));
      const shine = hiss(80, slide(3000, 8000, 0.5));
      const soft = (t, start) => (t < start ? 0 : Math.min(1, (t - start) / 0.03) * fade(t, 0.3, start));
      return (t) => notes.reduce((sum, { sound, start }) => sum + sound(t) * soft(t, start), 0) * 0.5 + shine(t) * 0.12 * swell(t, 0.8);
    },
  },
  // Something big and heavy goes past.
  'hammer-swing': {
    seconds: 0.55,
    make: () => {
      const air = hiss(81, (t) => 220 + 1300 * swell(t, 0.5));
      const low = tone((t) => 60 + 50 * swell(t, 0.5));
      return (t) => (air(t) * 1.3 + low(t) * 0.35) * swell(t, 0.52);
    },
  },
  'hammer-hit': {
    seconds: 0.7,
    make: () => {
      const thud = tone(slide(170, 46, 0.12));
      const crack = hiss(82, slide(5200, 700, 0.12));
      const metal = clang(236, 0.3);
      return (t) => thud(t) * 1.1 * fade(t, 0.12) + crack(t) * 0.8 * fade(t, 0.035) + metal(t) * 0.55;
    },
  },
  // Whole numbers of waves in a second, so that it repeats without a click.
  'hammer-steam': {
    seconds: 1,
    loop: true,
    make: () => {
      const steam = hiss(83, steady(3600));
      const boiler = tone(steady(70), buzz);
      const rattle = tone(steady(210));
      const wave = (t) => 0.7 + 0.3 * Math.sin(t * Math.PI * 24);
      return (t) => steam(t) * 0.55 + (boiler(t) * 0.25 + rattle(t) * 0.12) * wave(t);
    },
  },
  'hammer-rocket': {
    seconds: 1,
    make: () => {
      const jet = hiss(84, slide(7000, 1200, 0.7));
      const roar = hiss(85, slide(900, 250, 0.6));
      const boom = tone(slide(140, 50, 0.25));
      return (t) => (jet(t) * 0.8 + roar(t) * 1.3) * Math.min(1, t / 0.02) * fade(t, 0.28) + boom(t) * 0.8 * fade(t, 0.14);
    },
  },
  'hammer-smash': {
    seconds: 1.4,
    make: () => {
      const boom = tone(slide(130, 26, 0.35));
      const crack = hiss(86, slide(8000, 400, 0.35));
      const rubble = hiss(87, slide(1500, 250, 0.9));
      const metal = clang(158, 0.5);
      return (t) => boom(t) * 1.2 * fade(t, 0.26) + crack(t) * 0.9 * fade(t, 0.07) + rubble(t) * 0.9 * fade(t, 0.3, 0.03) + metal(t) * 0.45;
    },
  },
  'cannon-shot': {
    seconds: 0.8,
    make: () => {
      const crack = hiss(88, slide(12000, 900, 0.18));
      const boom = tone(slide(190, 44, 0.16));
      const air = hiss(89, slide(1800, 260, 0.5));
      return (t) => crack(t) * 1.1 * fade(t, 0.05) + boom(t) * fade(t, 0.13) + air(t) * 0.9 * fade(t, 0.15);
    },
  },
  'cannon-both': {
    seconds: 1.3,
    make: () => {
      const crack = hiss(90, slide(12000, 600, 0.3));
      const boom = tone(slide(150, 30, 0.26));
      const air = hiss(91, slide(1700, 180, 0.9));
      const second = hiss(92, slide(9000, 700, 0.2));
      return (t) => crack(t) * 1.1 * fade(t, 0.07) + second(t) * 0.6 * fade(t, 0.05, 0.035) + boom(t) * 1.2 * fade(t, 0.24) + air(t) * 1.3 * fade(t, 0.28);
    },
  },
  // The barrels fold down, and two shells go in.
  'cannon-opens': {
    seconds: 0.95,
    make: () => {
      const latch = clang(640, 0.05);
      const hinge = clang(330, 0.08);
      const shells = [clang(880, 0.04), clang(930, 0.04)];
      const click = hiss(93, steady(3200));
      return (t) =>
        latch(t) * 0.5 + click(t) * 0.5 * fade(t, 0.012) + hinge(t, 0.14) * 0.5 +
        shells[0](t, 0.62) * 0.4 + shells[1](t, 0.72) * 0.4 + click(t) * 0.3 * (fade(t, 0.012, 0.62) + fade(t, 0.012, 0.72));
    },
  },
  'cannon-closes': {
    seconds: 0.35,
    make: () => {
      const snap = hiss(94, steady(3600));
      const metal = clang(420, 0.08);
      const thud = tone(slide(180, 80, 0.05));
      return (t) => snap(t) * 0.7 * fade(t, 0.014) + metal(t) * 0.6 + thud(t) * 0.5 * fade(t, 0.05);
    },
  },
  'pellet-hit': {
    seconds: 0.3,
    make: () => {
      const rattle = hiss(95, (t) => 5200 + 3000 * Math.sin(t * 380));
      const metal = clang(760, 0.05);
      const thud = tone(slide(240, 90, 0.06));
      return (t) => rattle(t) * 0.9 * fade(t, 0.045) + metal(t) * 0.4 + thud(t) * 0.5 * fade(t, 0.05);
    },
  },
  // A short, dry bang, and the steam behind it.
  'revolver-shot': {
    seconds: 0.7,
    make: () => {
      const crack = hiss(320, slide(14000, 1200, 0.09));
      const boom = tone(slide(260, 58, 0.09));
      const click = clang(1500, 0.02);
      const steam = hiss(321, slide(4200, 700, 0.4));
      return (t) => crack(t) * 1.25 * fade(t, 0.032) + boom(t) * 0.95 * fade(t, 0.075) + click(t) * 0.35 + steam(t) * 0.55 * fade(t, 0.13);
    },
  },
  // The cylinder swings out, the old rounds fall, and six new ones go in at once.
  'revolver-opens': {
    seconds: 1.15,
    make: () => {
      const latch = clang(980, 0.04);
      const swing = clang(520, 0.05);
      const falling = Array.from({ length: 6 }, (_, i) => ({ ring: clang(1900 + ((i * 410) % 1100), 0.045), start: 0.42 + i * 0.047 }));
      const push = clang(700, 0.05);
      const click = hiss(322, steady(4200));
      return (t) =>
        latch(t) * 0.5 + click(t) * 0.4 * fade(t, 0.01) + swing(t, 0.12) * 0.45 +
        falling.reduce((sum, { ring, start }) => sum + ring(t, start) * 0.16, 0) + push(t, 0.94) * 0.5 + click(t) * 0.35 * fade(t, 0.012, 0.94);
    },
  },
  // It clicks shut, and spins to a stop.
  'revolver-closes': {
    seconds: 0.5,
    make: () => {
      const snap = clang(760, 0.05);
      const click = hiss(323, steady(4600));
      const ticks = [0.07, 0.12, 0.18, 0.26].map((start, i) => ({ tick: clang(1700 - i * 90, 0.015), start }));
      return (t) => snap(t) * 0.7 + click(t) * 0.6 * fade(t, 0.012) + ticks.reduce((sum, { tick, start }) => sum + tick(t, start) * 0.25, 0);
    },
  },
  'bullet-hit': {
    seconds: 0.35,
    make: () => {
      const crack = hiss(324, slide(8500, 1400, 0.08));
      const metal = clang(540, 0.07);
      const thud = tone(slide(230, 70, 0.08));
      return (t) => crack(t) * 0.9 * fade(t, 0.035) + metal(t) * 0.5 + thud(t) * 0.7 * fade(t, 0.06);
    },
  },
  // Fire that roars and flutters.
  'flames': {
    seconds: 1.4,
    loop: true,
    make: () => {
      const roar = hiss(340, (t) => 850 + 350 * Math.sin(t * 43) * Math.sin(t * 17));
      const air = hiss(341, steady(4200));
      const low = hiss(342, steady(160));
      const flutter = hiss(343, steady(22));
      return (t) => roar(t) * (0.9 + 2.2 * Math.abs(flutter(t))) + air(t) * 0.28 + low(t) * 1.5;
    },
  },
  'steam-blast': {
    seconds: 1,
    make: () => {
      const valve = clang(640, 0.06);
      const steam = hiss(344, slide(9500, 1800, 0.7));
      const push = hiss(345, slide(900, 160, 0.4));
      const thump = tone(slide(150, 45, 0.15));
      return (t) => valve(t) * 0.4 + steam(t) * 0.8 * fade(t, 0.22) + push(t) * 1.4 * fade(t, 0.15) + thump(t) * 0.8 * fade(t, 0.1);
    },
  },
  // A hollow tube, and the drum turns.
  'bomb-flies': {
    seconds: 0.5,
    make: () => {
      const tube = tone(slide(330, 120, 0.12));
      const air = hiss(346, slide(2600, 500, 0.2));
      const click = clang(820, 0.035);
      return (t) => tube(t) * 1.1 * fade(t, 0.07) + air(t) * 0.8 * fade(t, 0.08) + click(t, 0.16) * 0.6 + click(t) * 0.2;
    },
  },
  'bomb-sticks': {
    seconds: 0.4,
    make: () => {
      const claws = [0, 0.018, 0.04].map((start, i) => ({ ring: clang(1250 + i * 210, 0.04), start }));
      const thud = tone(slide(260, 110, 0.05));
      const beep = tone(steady(1480));
      return (t) => claws.reduce((sum, { ring, start }) => sum + ring(t, start) * 0.4, 0) + thud(t) * 0.7 * fade(t, 0.04) + beep(t) * 0.22 * (t > 0.16 ? fade(t, 0.05, 0.16) : 0);
    },
  },
  // The plunger goes down.
  'bombs-lit': {
    seconds: 0.35,
    make: () => {
      const ratchet = tone(slide(420, 190, 0.07), buzz);
      const spark = hiss(347, (t) => 7000 + 3000 * Math.sin(t * 900));
      const stop = clang(560, 0.05);
      return (t) => ratchet(t) * 0.4 * fade(t, 0.04) + stop(t, 0.06) * 0.6 + spark(t) * 0.6 * fade(t, 0.06, 0.06);
    },
  },
  'bomb-explodes': {
    seconds: 1.6,
    make: () => {
      const crack = hiss(348, slide(11000, 500, 0.3));
      const boom = tone(slide(125, 27, 0.35));
      const rumble = hiss(349, slide(700, 90, 0.9));
      const scrap = clang(1050, 0.12);
      return (t) => crack(t) * 1.1 * fade(t, 0.08) + boom(t) * 1.3 * fade(t, 0.26) + rumble(t) * 2 * fade(t, 0.34) + scrap(t, 0.12) * 0.12;
    },
  },
  'wrench-swing': {
    seconds: 0.4,
    make: () => {
      const air = hiss(350, (t) => 380 + 1900 * swell(t, 0.36));
      const low = tone((t) => 90 + 60 * swell(t, 0.36));
      return (t) => (air(t) * 1.1 + low(t) * 0.2) * swell(t, 0.38);
    },
  },
  'wrench-hit': {
    seconds: 0.8,
    make: () => {
      const ring = clang(392, 0.22);
      const second = clang(655, 0.12);
      const crack = hiss(351, slide(6500, 1100, 0.08));
      const thud = tone(slide(210, 60, 0.09));
      return (t) => ring(t) * 0.75 + second(t, 0.05) * 0.3 + crack(t) * 0.8 * fade(t, 0.03) + thud(t) * 0.9 * fade(t, 0.09);
    },
  },
  // Legs, drum and head click into place, and the spring is wound.
  'turret-built': {
    seconds: 1,
    make: () => {
      const clicks = [0, 0.09, 0.17, 0.3].map((start, i) => ({ ring: clang([430, 560, 640, 880][i], 0.06), start }));
      const steam = hiss(352, slide(5200, 1600, 0.4));
      const spring = tone((t) => 160 + 260 * Math.max(0, t - 0.36), buzz);
      const teeth = (t) => Math.max(0, Math.sin(t * 190)) ** 4;
      return (t) => clicks.reduce((sum, { ring, start }) => sum + ring(t, start) * 0.6, 0) + steam(t) * 0.5 * fade(t, 0.14) + (t > 0.36 && t < 0.85 ? spring(t) * teeth(t) * 0.5 : 0);
    },
  },
  'turret-wound': {
    seconds: 0.6,
    make: () => {
      const hit = clang(620, 0.08);
      const spring = tone((t) => 210 + 420 * t, buzz);
      const teeth = (t) => Math.max(0, Math.sin(t * 230)) ** 4;
      return (t) => hit(t) * 0.7 + spring(t) * teeth(t) * 0.55 * Math.min(1, t * 20) * Math.max(0, 1 - t / 0.55);
    },
  },
  // The spring has run down, and it falls apart.
  'turret-stops': {
    seconds: 1,
    make: () => {
      const spring = tone(slide(300, 60, 0.4), buzz);
      const parts = [0.34, 0.45, 0.52, 0.66].map((start, i) => ({ ring: clang([510, 760, 430, 980][i], 0.07), start }));
      const steam = hiss(353, slide(4200, 900, 0.7));
      return (t) => spring(t) * 0.35 * Math.max(0, 1 - t / 0.4) + parts.reduce((sum, { ring, start }) => sum + ring(t, start) * 0.5, 0) + steam(t) * 0.45 * fade(t, 0.2, 0.3);
    },
  },
  'turret-shot': {
    seconds: 0.25,
    make: () => {
      const crack = hiss(354, slide(9500, 1800, 0.05));
      const pop = tone(slide(420, 150, 0.04));
      const click = clang(1700, 0.015);
      return (t) => crack(t) * 0.9 * fade(t, 0.022) + pop(t) * 0.7 * fade(t, 0.035) + click(t, 0.05) * 0.25;
    },
  },
  // Wood that bends, and the teeth of two gears.
  'bow-draws': {
    seconds: 0.8,
    make: () => {
      const wood = tone((t) => 95 + 70 * t + 9 * Math.sin(t * 60), buzz);
      const teeth = Array.from({ length: 9 }, (_, i) => ({ ring: clang(900 + i * 70, 0.018), start: 0.05 + i * 0.078 }));
      const air = hiss(500, steady(900));
      return (t) => wood(t) * 0.16 * swell(t, 0.8) + air(t) * 0.12 * swell(t, 0.8) + teeth.reduce((sum, { ring, start }) => sum + ring(t, start) * 0.45, 0);
    },
  },
  'arrow-flies': {
    seconds: 0.5,
    make: () => {
      const string = tone((t) => 196 + 8 * Math.sin(t * 90), buzz);
      const snap = hiss(501, slide(7000, 900, 0.06));
      const air = hiss(502, slide(5200, 1200, 0.35));
      return (t) => string(t) * 0.5 * fade(t, 0.09) + snap(t) * 0.9 * fade(t, 0.03) + air(t) * 0.45 * swell(t, 0.4);
    },
  },
  'arrow-hit': {
    seconds: 0.35,
    make: () => {
      const thud = tone(slide(260, 90, 0.05));
      const crack = hiss(503, slide(6000, 800, 0.05));
      const shiver = tone((t) => 310 + 25 * Math.sin(t * 190));
      return (t) => thud(t) * 0.9 * fade(t, 0.05) + crack(t) * 0.9 * fade(t, 0.025) + shiver(t) * 0.22 * fade(t, 0.12);
    },
  },
  'wire-ties': {
    seconds: 0.9,
    make: () => {
      const zing = tone(slide(700, 2100, 0.3));
      const reel = Array.from({ length: 10 }, (_, i) => ({ ring: clang(1500 + 60 * i, 0.012), start: i * 0.03 }));
      const lock = clang(620, 0.2);
      return (t) => zing(t) * 0.28 * swell(t, 0.34) + reel.reduce((sum, { ring, start }) => sum + ring(t, start) * 0.35, 0) + lock(t, 0.32) * 0.7;
    },
  },
  'wire-breaks': {
    seconds: 0.5,
    make: () => {
      const twang = tone((t) => 520 * 0.35 ** (t / 0.4) + 30 * Math.sin(t * 160), buzz);
      const snap = clang(2100, 0.05);
      return (t) => twang(t) * 0.32 * fade(t, 0.12) + snap(t) * 0.5;
    },
  },
  'umbrella-stab': {
    seconds: 0.28,
    make: () => {
      const air = hiss(504, (t) => 900 + 3400 * swell(t, 0.2));
      const ring = clang(1350, 0.05);
      return (t) => air(t) * 0.9 * swell(t, 0.22) + ring(t, 0.05) * 0.2;
    },
  },
  // Eight steel plates fold out, one after the other, and lock.
  'umbrella-opens': {
    seconds: 0.6,
    make: () => {
      const plates = Array.from({ length: 8 }, (_, i) => ({ ring: clang(520 + 90 * i, 0.05), start: i * 0.016 }));
      const air = hiss(505, (t) => 500 + 2600 * swell(t, 0.24));
      const lock = clang(330, 0.16);
      return (t) => air(t) * 1 * swell(t, 0.26) + plates.reduce((sum, { ring, start }) => sum + ring(t, start) * 0.2, 0) + lock(t, 0.15) * 0.7;
    },
  },
  'umbrella-closes': {
    seconds: 0.45,
    make: () => {
      const plates = Array.from({ length: 8 }, (_, i) => ({ ring: clang(1150 - 80 * i, 0.04), start: i * 0.014 }));
      const air = hiss(506, slide(2600, 500, 0.2));
      return (t) => air(t) * 0.7 * swell(t, 0.22) + plates.reduce((sum, { ring, start }) => sum + ring(t, start) * 0.2, 0);
    },
  },
  'umbrella-blast': {
    seconds: 1.1,
    make: () => {
      const boom = tone(slide(150, 34, 0.25));
      const burst = hiss(507, slide(9000, 350, 0.3));
      const low = hiss(508, slide(900, 120, 0.4));
      const ring = clang(470, 0.35);
      return (t) => boom(t) * 1.1 * fade(t, 0.18) + burst(t) * 0.9 * fade(t, 0.09) + low(t) * 1.3 * fade(t, 0.22) + ring(t) * 0.35;
    },
  },
  'drill-starts': {
    seconds: 0.5,
    make: () => {
      const motor = tone(slide(45, 120, 0.35), buzz);
      const steam = hiss(509, steady(3400));
      return (t) => motor(t) * 0.4 * swell(t, 0.5) + steam(t) * 0.4 * fade(t, 0.1);
    },
  },
  'drilling': {
    seconds: 1,
    loop: true,
    make: () => {
      const motor = tone(steady(118), buzz);
      const gear = tone((t) => 354 + 10 * Math.sin(t * Math.PI * 44));
      const grind = hiss(510, (t) => 2300 + 900 * Math.sin(t * Math.PI * 36));
      return (t) => motor(t) * 0.3 + gear(t) * 0.16 + grind(t) * 0.45 * (0.7 + 0.3 * Math.sin(t * Math.PI * 24));
    },
  },
  'lance-rush': {
    seconds: 0.7,
    make: () => {
      const jet = hiss(511, slide(1200, 5200, 0.35));
      const low = tone(slide(70, 170, 0.4), buzz);
      const kick = tone(slide(130, 45, 0.1));
      return (t) => jet(t) * 1 * fade(t, 0.28) + low(t) * 0.3 * swell(t, 0.6) + kick(t) * 0.9 * fade(t, 0.09);
    },
  },
  'lance-slam': {
    seconds: 1,
    make: () => {
      const thud = tone(slide(140, 32, 0.18));
      const plate = clang(210, 0.35);
      const second = clang(347, 0.22);
      const rubble = hiss(512, slide(3200, 260, 0.4));
      return (t) => thud(t) * 1.1 * fade(t, 0.16) + plate(t) * 0.75 + second(t, 0.02) * 0.4 + rubble(t) * 0.7 * fade(t, 0.16);
    },
  },
  // A hum that snaps shut, and iron on iron.
  'magnet-grabs': {
    seconds: 0.6,
    make: () => {
      const hum = tone(slide(70, 210, 0.14), buzz);
      const clank = clang(410, 0.14);
      const zap = hiss(520, slide(7000, 1800, 0.12));
      return (t) => hum(t) * 0.4 * swell(t, 0.24) + clank(t, 0.12) * 0.7 + zap(t) * 0.5 * fade(t, 0.06);
    },
  },
  'magnet-hums': {
    seconds: 1,
    loop: true,
    make: () => {
      const hum = tone(steady(74), buzz);
      const high = tone((t) => 296 + 8 * Math.sin(t * Math.PI * 12));
      const crackle = hiss(521, steady(5200));
      return (t) => hum(t) * 0.36 * (0.75 + 0.25 * Math.sin(t * Math.PI * 16)) + high(t) * 0.12 + crackle(t) * 0.1 * Math.max(0, Math.sin(t * Math.PI * 22)) ** 6;
    },
  },
  'magnet-throws': {
    seconds: 0.7,
    make: () => {
      const push = tone(slide(260, 48, 0.2), buzz);
      const thump = tone(slide(150, 42, 0.12));
      const air = hiss(522, slide(1000, 4200, 0.25));
      return (t) => push(t) * 0.4 * fade(t, 0.14) + thump(t) * 0.9 * fade(t, 0.1) + air(t) * 0.8 * swell(t, 0.5);
    },
  },
  'magnet-crash': {
    seconds: 1,
    make: () => {
      const thud = tone(slide(150, 36, 0.16));
      const plates = [265, 418, 733].map((pitch, i) => ({ ring: clang(pitch, 0.24 - 0.05 * i), start: 0.012 * i }));
      const bits = hiss(523, slide(6500, 900, 0.35));
      return (t) => thud(t) * 1.1 * fade(t, 0.13) + plates.reduce((sum, { ring, start }) => sum + ring(t, start) * 0.38, 0) + bits(t) * 0.7 * fade(t, 0.13);
    },
  },
  // It pulls for more than half a second, and then they all bump together.
  'magnet-heaps': {
    seconds: 1.2,
    make: () => {
      const rise = tone(slide(50, 260, 0.6), buzz);
      const wind = hiss(524, slide(600, 4000, 0.6));
      const clanks = [330, 505, 245].map((pitch, i) => ({ ring: clang(pitch, 0.18), start: 0.56 + 0.05 * i }));
      const thud = tone(slide(120, 40, 0.8));
      return (t) => rise(t) * 0.4 * swell(t, 0.72) + wind(t) * 0.6 * swell(t, 0.7) + clanks.reduce((sum, { ring, start }) => sum + ring(t, start) * 0.42, 0) + thud(t) * 0.8 * fade(t, 0.1, 0.56);
    },
  },
  'scrap-flies': {
    seconds: 0.45,
    make: () => {
      const kick = tone(slide(190, 58, 0.08));
      const rattle = [980, 1430, 1890].map((pitch, i) => ({ ring: clang(pitch, 0.05), start: 0.018 * i }));
      const air = hiss(525, slide(5200, 900, 0.18));
      return (t) => kick(t) * 0.9 * fade(t, 0.07) + rattle.reduce((sum, { ring, start }) => sum + ring(t, start) * 0.26, 0) + air(t) * 0.8 * fade(t, 0.07);
    },
  },
  'scrap-hits': {
    seconds: 0.5,
    make: () => {
      const rings = [620, 910, 1370].map((pitch, i) => ({ ring: clang(pitch, 0.09), start: 0.022 * i }));
      const crunch = hiss(526, slide(4200, 700, 0.12));
      return (t) => rings.reduce((sum, { ring, start }) => sum + ring(t, start) * 0.36, 0) + crunch(t) * 0.9 * fade(t, 0.05);
    },
  },
  // A piston goes out with a puff of steam.
  punches: {
    seconds: 0.24,
    make: () => {
      const puff = hiss(527, slide(3600, 1200, 0.12));
      const piston = clang(760, 0.035);
      const low = tone(slide(130, 70, 0.08));
      return (t) => puff(t) * 0.9 * fade(t, 0.05) + piston(t) * 0.3 + low(t) * 0.5 * fade(t, 0.05);
    },
  },
  'punch-hits': {
    seconds: 0.3,
    make: () => {
      const thud = tone(slide(210, 70, 0.07));
      const smack = hiss(528, slide(3800, 700, 0.07));
      const ring = clang(540, 0.05);
      return (t) => thud(t) * 1 * fade(t, 0.06) + smack(t) * 0.9 * fade(t, 0.03) + ring(t) * 0.25;
    },
  },
  'heavy-punch-hits': {
    seconds: 0.6,
    make: () => {
      const thud = tone(slide(170, 40, 0.12));
      const smack = hiss(529, slide(5200, 500, 0.11));
      const ring = clang(330, 0.13);
      return (t) => thud(t) * 1.3 * fade(t, 0.11) + smack(t) * 1 * fade(t, 0.045) + ring(t) * 0.42;
    },
  },
  uppercut: {
    seconds: 0.6,
    make: () => {
      const jet = hiss(530, slide(900, 6000, 0.26));
      const rise = tone(slide(60, 230, 0.26), buzz);
      return (t) => jet(t) * 0.95 * swell(t, 0.42) + rise(t) * 0.34 * swell(t, 0.38);
    },
  },
  'uppercut-lands': {
    seconds: 0.8,
    make: () => {
      const thud = tone(slide(190, 38, 0.15));
      const bell = clang(392, 0.28);
      const smack = hiss(531, slide(6800, 600, 0.13));
      return (t) => thud(t) * 1.3 * fade(t, 0.13) + bell(t) * 0.5 + smack(t) * 0.9 * fade(t, 0.05);
    },
  },
  // A short, brassy chord out of the horn.
  'wave-flies': {
    seconds: 0.5,
    make: () => {
      const chord = [196, 247, 294].map((pitch) => tone((t) => pitch * (1 + 0.012 * Math.sin(t * 70)), buzz));
      const low = tone(slide(150, 90, 0.12));
      return (t) => chord.reduce((sum, voice) => sum + voice(t) * 0.17, 0) * fade(t, 0.15) + low(t) * 0.8 * fade(t, 0.08);
    },
  },
  'wave-hits': {
    seconds: 0.4,
    make: () => {
      const wobble = tone((t) => 300 + 60 * Math.sin(t * 130));
      const thump = tone(slide(140, 60, 0.08));
      return (t) => wobble(t) * 0.35 * fade(t, 0.09) + thump(t) * 0.8 * fade(t, 0.06);
    },
  },
  // A small waltz of its own, with the crackle of an old record.
  'tune-plays': {
    seconds: 2.2,
    make: () => {
      const beat = 0.17;
      const melody = [659, 784, 988, 880, 784, 659, 740, 880, 1175, 988].map((pitch, i) => ({ start: i * beat, voice: tone((t) => pitch * (1 + 0.006 * Math.sin(t * 38))), soft: tone(steady(pitch * 2)) }));
      const bass = [165, 247, 247, 147, 220, 220, 165, 247, 247, 165].map((pitch, i) => ({ start: i * beat, voice: tone(steady(pitch), buzz) }));
      const crackle = hiss(532, steady(6200));
      return (t) =>
        melody.reduce((sum, { start, voice, soft }) => sum + (voice(t) * 0.3 + soft(t) * 0.08) * fade(t, 0.16, start), 0) +
        bass.reduce((sum, { start, voice }) => sum + voice(t) * 0.12 * fade(t, 0.08, start), 0) +
        crackle(t) * 0.12 * Math.max(0, Math.sin(t * 47)) ** 10;
    },
  },
  // Two brass horns and a heavy body.
  'ram-hit': {
    seconds: 0.8,
    make: () => {
      const thud = tone(slide(160, 40, 0.14));
      const horns = clang(300, 0.2);
      const crack = hiss(360, slide(5200, 600, 0.12));
      return (t) => thud(t) * 1.3 * fade(t, 0.13) + horns(t) * 0.55 + crack(t) * 0.9 * fade(t, 0.045);
    },
  },
  // A clockwork winds up, and then it beats three times.
  'heart-beats': {
    seconds: 1.9,
    make: () => {
      const spring = tone((t) => 180 + 500 * t, buzz);
      const teeth = (t) => Math.max(0, Math.sin(t * 210)) ** 4;
      const beats = [0.4, 0.62, 0.98, 1.2, 1.52].map((start) => ({ start, drum: tone((t) => 42 + 50 * Math.exp(-Math.max(0, t - start) / 0.05)) }));
      const bell = clang(740, 0.35);
      return (t) => spring(t) * teeth(t) * 0.35 * Math.max(0, 1 - t / 0.4) + beats.reduce((sum, { start, drum }) => sum + drum(t) * 1.2 * fade(t, 0.09, start), 0) + bell(t, 0.4) * 0.3;
    },
  },
  // Cloth, and all sound sinks away.
  'cloak-closes': {
    seconds: 0.9,
    make: () => {
      const cloth = hiss(361, slide(4200, 260, 0.6));
      const sink = tone(slide(420, 70, 0.7));
      return (t) => cloth(t) * 1.1 * swell(t, 0.7) + sink(t) * 0.45 * swell(t, 0.85);
    },
  },
  'cloak-opens': {
    seconds: 0.7,
    make: () => {
      const cloth = hiss(362, slide(400, 4600, 0.4));
      const rise = tone(slide(90, 460, 0.45));
      return (t) => cloth(t) * swell(t, 0.5) + rise(t) * 0.35 * swell(t, 0.55);
    },
  },
  'cloak-ready': {
    seconds: 0.6,
    make: () => {
      const low = tone(steady(392));
      const high = tone(steady(587));
      return (t) => low(t) * 0.5 * fade(t, 0.12) + high(t) * 0.5 * fade(t, 0.16, 0.09);
    },
  },
  // Everything sinks, and one deep stroke of a clock.
  'watch-starts': {
    seconds: 1.3,
    make: () => {
      const sink = tone(slide(620, 70, 0.8));
      const wind = hiss(540, slide(5200, 240, 0.8));
      const bell = clang(165, 0.55);
      const click = clang(1900, 0.03);
      return (t) => sink(t) * 0.4 * swell(t, 1) + wind(t) * 0.7 * swell(t, 0.9) + bell(t) * 0.7 + click(t) * 0.5;
    },
  },
  // Two slow ticks in a second.
  'watch-ticks': {
    seconds: 1,
    loop: true,
    make: () => {
      const tick = clang(1250, 0.05);
      const tock = clang(880, 0.06);
      const low = tone(slide(140, 70, 0.1));
      return (t) => tick(t, 0.02) * 0.7 + tock(t, 0.52) * 0.7 + low(t) * 0.35 * (fade(t, 0.05, 0.02) + fade(t, 0.05, 0.52));
    },
  },
  'watch-ends': {
    seconds: 0.8,
    make: () => {
      const rise = tone(slide(80, 560, 0.5));
      const wind = hiss(541, slide(300, 5000, 0.5));
      const click = clang(1500, 0.05);
      return (t) => rise(t) * 0.35 * swell(t, 0.6) + wind(t) * 0.7 * swell(t, 0.6) + click(t, 0.5) * 0.4;
    },
  },
  'watch-ready': {
    seconds: 0.7,
    make: () => {
      const wheel = Array.from({ length: 6 }, (_, i) => ({ ring: clang(1500 + 60 * i, 0.03), start: 0.035 * i }));
      const bell = clang(1046, 0.18);
      return (t) => wheel.reduce((sum, { ring, start }) => sum + ring(t, start) * 0.22, 0) + bell(t, 0.24) * 0.5;
    },
  },
  // Glass and silver.
  'mirrors-flash': {
    seconds: 0.9,
    make: () => {
      const rings = [1320, 1980, 2640].map((pitch, i) => ({ ring: clang(pitch, 0.24), start: 0.012 * i }));
      const beam = tone(slide(400, 2600, 0.16));
      const spark = hiss(542, slide(9000, 3000, 0.2));
      return (t) => rings.reduce((sum, { ring, start }) => sum + ring(t, start) * 0.3, 0) + beam(t) * 0.35 * fade(t, 0.1) + spark(t) * 0.6 * fade(t, 0.07);
    },
  },
  'mirrors-ready': {
    seconds: 0.6,
    make: () => {
      const [low, high] = [tone(steady(1568)), tone(steady(2349))];
      return (t) => low(t) * 0.4 * fade(t, 0.1) + high(t) * 0.4 * fade(t, 0.16, 0.08);
    },
  },
  'pressure-rises': {
    seconds: 0.8,
    make: () => {
      const steam = hiss(543, slide(2000, 6500, 0.4));
      const whistle = tone((t) => 880 * (1 + 0.05 * Math.min(1, t / 0.2)) + 8 * Math.sin(t * 90));
      const thump = tone(slide(130, 50, 0.1));
      return (t) => steam(t) * 0.8 * swell(t, 0.55) + whistle(t) * 0.22 * swell(t, 0.5) + thump(t) * 0.8 * fade(t, 0.08);
    },
  },
  // Two hoots from a small brass pipe, and wings.
  'owl-flies': {
    seconds: 1,
    make: () => {
      const hoot = tone((t) => 430 + 40 * Math.sin(Math.min(1, t / 0.2) * Math.PI));
      const breath = hiss(544, steady(900));
      const wings = hiss(545, steady(1700));
      return (t) => {
        const hoots = swell(t, 0.22) + (t > 0.28 ? swell(t - 0.28, 0.42) : 0);
        return (hoot(t) * 0.5 + breath(t) * 0.3) * hoots + wings(t) * 0.5 * Math.max(0, Math.sin(t * 34)) * fade(t, 0.5);
      };
    },
  },
  'owl-pecks': {
    seconds: 0.25,
    make: () => {
      const beak = clang(2300, 0.03);
      const metal = clang(1150, 0.06);
      return (t) => beak(t) * 0.6 + metal(t, 0.015) * 0.5;
    },
  },
  'owl-lands': {
    seconds: 0.6,
    make: () => {
      const wings = hiss(546, steady(1500));
      const claws = clang(1700, 0.04);
      const hoot = tone(slide(420, 350, 0.25));
      return (t) => wings(t) * 0.5 * Math.max(0, Math.sin(t * 38)) * fade(t, 0.12) + claws(t, 0.16) * 0.4 + (t > 0.24 ? hoot(t) * 0.4 * swell(t - 0.24, 0.28) : 0);
    },
  },
  // Small wheels, and steam from the nozzles.
  skating: {
    seconds: 1.2,
    loop: true,
    make: () => {
      const steam = hiss(547, steady(3200));
      const wheels = hiss(548, steady(420));
      const turns = (2 * Math.PI) / 1.2;
      return (t) => steam(t) * 0.45 + wheels(t) * 1.1 * (0.75 + 0.25 * Math.sin(t * turns * 14));
    },
  },
  // A hammer on an anvil, with the whole floor below it.
  'anvil-lands': {
    seconds: 1.8,
    make: () => {
      const rings = [523, 1318, 2093].map((pitch, i) => ({ ring: clang(pitch, 0.5 - 0.12 * i), loud: 0.42 - 0.1 * i }));
      const thump = tone(slide(110, 28, 0.35));
      const rubble = hiss(549, slide(1800, 160, 0.5));
      return (t) => rings.reduce((sum, { ring, loud }) => sum + ring(t) * loud, 0) + thump(t) * 1.1 * fade(t, 0.3) + rubble(t) * 0.9 * fade(t, 0.28);
    },
  },
  // A thumb flicks it, and it sings while it spins.
  'coin-thrown': {
    seconds: 0.7,
    make: () => {
      const flick = clang(2100, 0.05);
      const ring = tone((t) => 3150 + 30 * Math.sin(t * 120));
      const high = tone(steady(4730));
      return (t) => flick(t) * 0.5 + (ring(t) * 0.24 + high(t) * 0.1) * fade(t, 0.2) * (0.6 + 0.4 * Math.sin(t * 120));
    },
  },
  // The bullet rings the coin like a bell, and whines away.
  'coin-hit': {
    seconds: 0.95,
    make: () => {
      const bell = clang(1560, 0.24);
      const bright = tone(steady(3120));
      const spark = hiss(325, slide(12000, 5000, 0.1));
      const whine = tone(slide(3400, 900, 0.45));
      return (t) => bell(t) * 0.75 + bright(t) * 0.22 * fade(t, 0.3) + spark(t) * 0.7 * fade(t, 0.02) + whine(t) * 0.2 * fade(t, 0.16);
    },
  },
  'coin-lands': {
    seconds: 0.6,
    make: () => {
      const bounces = [0, 0.13, 0.22, 0.28, 0.32].map((start, i) => ({ ring: clang(2300 + i * 60, 0.06), start, volume: 0.6 * 0.68 ** i }));
      return (t) => bounces.reduce((sum, { ring, start, volume }) => sum + ring(t, start) * volume, 0);
    },
  },
  // The spring lets go, and the saw sings away.
  'saw-flies': {
    seconds: 0.7,
    make: () => {
      const spring = clang(520, 0.07);
      const whirr = tone((t) => (780 - 260 * t) * (1 + 0.05 * Math.sin(t * 260)), buzz);
      const air = hiss(301, slide(6500, 1500, 0.5));
      const thump = tone(slide(210, 80, 0.07));
      return (t) => spring(t) * 0.7 + whirr(t) * 0.32 * fade(t, 0.2, 0.01) + air(t) * 0.8 * fade(t, 0.14) + thump(t) * 0.8 * fade(t, 0.06);
    },
  },
  'saw-hit': {
    seconds: 0.4,
    make: () => {
      const teeth = hiss(302, (t) => 6200 + 3600 * Math.sin(t * 620));
      const grind = tone((t) => 340 + 60 * Math.sin(t * 300), buzz);
      const metal = clang(700, 0.08);
      return (t) => teeth(t) * 1.1 * fade(t, 0.09) + grind(t) * 0.4 * fade(t, 0.08) + metal(t) * 0.4;
    },
  },
  'saw-bounce': {
    seconds: 0.6,
    make: () => {
      const ring = clang(1240, 0.16);
      const low = clang(610, 0.08);
      const spark = hiss(303, steady(8500));
      return (t) => ring(t) * 0.6 + low(t) * 0.5 + spark(t) * 0.7 * fade(t, 0.025);
    },
  },
  // A whistle that rises, like a magnet that gets stronger.
  'saws-called': {
    seconds: 0.6,
    make: () => {
      const rise = tone(slide(260, 980, 0.4));
      const second = tone(slide(390, 1470, 0.4));
      const latch = clang(460, 0.06);
      const air = hiss(304, slide(900, 5200, 0.4));
      return (t) => latch(t) * 0.7 + (rise(t) * 0.4 + second(t) * 0.2 + air(t) * 0.5) * swell(t, 0.55);
    },
  },
  'saw-caught': {
    seconds: 0.35,
    make: () => {
      const clack = clang(560, 0.06);
      const ring = clang(1180, 0.09);
      const click = hiss(305, steady(4200));
      return (t) => clack(t) * 0.8 + ring(t) * 0.3 + click(t) * 0.6 * fade(t, 0.015);
    },
  },
  // Many links, one after the other, and the air around the blade.
  'chain-swing': {
    seconds: 0.75,
    make: () => {
      const links = Array.from({ length: 13 }, (_, i) => ({ ring: clang(1500 + ((i * 370) % 900), 0.035), start: 0.02 + i * 0.045 }));
      const air = hiss(306, (t) => 700 + 3400 * Math.exp(-(((t - 0.31) / 0.09) ** 2)));
      return (t) => links.reduce((sum, { ring, start }) => sum + ring(t, start) * 0.22, 0) + air(t) * 1.4 * Math.exp(-(((t - 0.31) / 0.11) ** 2));
    },
  },
  'chain-thrown': {
    seconds: 0.55,
    make: () => {
      const links = Array.from({ length: 14 }, (_, i) => ({ ring: clang(1700 + ((i * 290) % 800), 0.03), start: 0.01 + i * 0.024 }));
      const air = hiss(307, slide(5200, 1100, 0.3));
      const snap = clang(430, 0.06);
      return (t) => links.reduce((sum, { ring, start }) => sum + ring(t, start) * 0.24, 0) + air(t) * 1.1 * fade(t, 0.12) + snap(t) * 0.6;
    },
  },
  'chain-pulls': {
    seconds: 0.6,
    make: () => {
      const tight = clang(300, 0.14);
      const ratchet = Array.from({ length: 12 }, (_, i) => ({ tick: clang(900 + i * 45, 0.025), start: 0.06 + i * 0.036 }));
      const strain = tone(slide(120, 260, 0.45), buzz);
      return (t) => tight(t) * 0.8 + ratchet.reduce((sum, { tick, start }) => sum + tick(t, start) * 0.3, 0) + strain(t) * 0.25 * fade(t, 0.25);
    },
  },
  'chain-hit': {
    seconds: 0.45,
    make: () => {
      const cut = hiss(308, slide(9500, 1600, 0.12));
      const metal = clang(480, 0.11);
      const links = [clang(1500, 0.05), clang(1900, 0.05)];
      const thud = tone(slide(200, 70, 0.08));
      return (t) => cut(t) * 0.9 * fade(t, 0.05) + metal(t) * 0.6 + links[0](t, 0.04) * 0.25 + links[1](t, 0.08) * 0.2 + thud(t) * 0.7 * fade(t, 0.07);
    },
  },
  'player-hurt': {
    seconds: 0.35,
    make: () => {
      const thump = tone(slide(220, 70, 0.2), buzz);
      const scrape = hiss(13, slide(2500, 400, 0.2));
      return (t) => thump(t) * 0.5 * fade(t, 0.09) + scrape(t) * 0.8 * fade(t, 0.06);
    },
  },
  'spider-step': {
    seconds: 0.18,
    make: () => {
      const tap = hiss(14, steady(1800));
      const metal = clang(300, 0.035);
      return (t) => tap(t) * 0.6 * fade(t, 0.012) + metal(t) * 0.6 + metal(t, 0.06) * 0.35;
    },
  },
  'spider-hiss': {
    seconds: 0.55,
    make: () => {
      const steam = hiss(15, slide(1500, 7000, 0.5));
      const growl = tone(slide(70, 120, 0.5), buzz);
      return (t) => (steam(t) * 0.9 + growl(t) * 0.25) * Math.min(1, t / 0.4) ** 1.5;
    },
  },
  'spider-bite': {
    seconds: 0.4,
    make: () => {
      const snap = hiss(16, slide(6000, 800, 0.1));
      const metal = clang(240, 0.09);
      return (t) => snap(t) * fade(t, 0.025) + metal(t) * 0.8 + metal(t, 0.05) * 0.5;
    },
  },
  'spider-leap': {
    seconds: 0.45,
    make: () => {
      const release = hiss(19, slide(7000, 1200, 0.35));
      const spring = tone(slide(140, 420, 0.2), buzz);
      return (t) => release(t) * 0.9 * fade(t, 0.12) + spring(t) * 0.35 * fade(t, 0.08);
    },
  },
  'spider-land': {
    seconds: 0.6,
    make: () => {
      const thump = tone(slide(120, 40, 0.2));
      const dust = hiss(20, slide(2500, 400, 0.2));
      const metal = clang(190, 0.13);
      return (t) =>
        thump(t) * fade(t, 0.12) + dust(t) * 0.6 * fade(t, 0.06) + metal(t) * 0.5 + metal(t, 0.07) * 0.3;
    },
  },
  'spider-vent': {
    seconds: 1.9,
    make: () => {
      const steam = hiss(21, (t) => 4200 + 900 * Math.sin(t * 40));
      const whistle = tone((t) => 1150 + 40 * Math.sin(t * 60));
      const flow = (t) => Math.min(1, t / 0.06) * Math.min(1, Math.max(0, 1.85 - t) / 0.35);
      return (t) => (steam(t) + whistle(t) * 0.12) * flow(t);
    },
  },
  'drone-aim': {
    seconds: 0.6,
    make: () => {
      const whine = tone(slide(500, 1500, 0.6), buzz);
      return (t) => whine(t) * Math.min(1, t / 0.5) * (0.6 + 0.4 * Math.sign(Math.sin(t * 95)));
    },
  },
  'drone-shot': {
    seconds: 0.35,
    make: () => {
      const zap = tone(slide(1500, 240, 0.2), buzz);
      const crackle = hiss(17, slide(5000, 1000, 0.2));
      return (t) => zap(t) * 0.6 * fade(t, 0.07) + crackle(t) * 0.4 * fade(t, 0.05);
    },
  },
  'mine-tick': {
    seconds: 0.09,
    make: () => {
      const beep = tone(steady(1250), buzz);
      const click = clang(1900, 0.02);
      return (t) => beep(t) * 0.5 * fade(t, 0.025) + click(t) * 0.5;
    },
  },
  'mine-blast': {
    seconds: 1.6,
    make: () => {
      const boom = tone(slide(120, 28, 0.5));
      const crack = hiss(39, slide(9000, 300, 0.6));
      const rumble = hiss(40, slide(700, 160, 1.2));
      const pieces = [[330, 0.12], [470, 0.22], [390, 0.36]].map(([pitch, start]) => ({ metal: clang(pitch, 0.12), start }));
      return (t) =>
        boom(t) * fade(t, 0.28) + crack(t) * 0.9 * fade(t, 0.12) + rumble(t) * 1.4 * fade(t, 0.4) +
        pieces.reduce((sum, { metal, start }) => sum + metal(t, start) * 0.25, 0);
    },
  },
  // The crank tightens the spring, click by click, for as long as it aims.
  'harpoon-aim': {
    seconds: 0.9,
    make: () => {
      const clicks = Array.from({ length: 9 }, (_, i) => ({ click: clang(420 + i * 45, 0.025), start: i * 0.085 }));
      const spring = tone(slide(90, 210, 0.85), buzz);
      return (t) => clicks.reduce((sum, { click, start }) => sum + click(t, start), 0) * 0.7 + spring(t) * 0.2 * Math.min(1, t / 0.8);
    },
  },
  'harpoon-throw': {
    seconds: 0.8,
    make: () => {
      const puff = hiss(41, slide(6500, 900, 0.4));
      const thump = tone(slide(210, 60, 0.15));
      const chain = hiss(42, (t) => 3200 + 2400 * Math.sin(t * 260));
      return (t) => puff(t) * fade(t, 0.09) + thump(t) * 0.8 * fade(t, 0.08) + chain(t) * 0.5 * swell(t, 0.75);
    },
  },
  'harpoon-catch': {
    seconds: 0.8,
    make: () => {
      const hook = clang(280, 0.12);
      const chain = hiss(43, (t) => 2600 + 2000 * Math.sin(t * 200));
      const winch = tone(slide(70, 150, 0.6), buzz);
      return (t) => hook(t) + chain(t) * 0.5 * swell(t, 0.75) + winch(t) * 0.25 * swell(t, 0.7);
    },
  },
  // It lifts the anchor first. The hit comes after half a second, like in enemies.json.
  'harpooner-strike': {
    seconds: 1,
    make: () => {
      const creak = tone((t) => 95 + 70 * t + 14 * Math.sin(t * 70), buzz);
      const air = hiss(44, (t) => 500 + 2400 * swell(t - 0.35, 0.25));
      const thump = tone((t) => 130 - 70 * Math.min(1, Math.max(0, t - 0.5) / 0.15));
      const metal = clang(170, 0.12);
      return (t) =>
        creak(t) * 0.25 * swell(t, 0.5) + (t > 0.35 && t < 0.6 ? air(t) * swell(t - 0.35, 0.25) : 0) +
        thump(t) * fade(t, 0.1, 0.5) + metal(t, 0.5) * 0.6;
    },
  },
  // Air comes up through the water before the diver does.
  'diver-bubbles': {
    seconds: 1.2,
    make: () => {
      const starts = Array.from({ length: 16 }, (_, i) => i * 0.066 + 0.02 * Math.sin(i * 7));
      const pops = starts.map((start, i) => ({ start, blub: tone((t) => (210 + 130 * Math.sin(i * 2.3)) * (1 + 5 * Math.max(0, t - start))) }));
      const water = hiss(141, (t) => 500 + 300 * Math.sin(t * 31));
      return (t) => pops.reduce((sum, { start, blub }) => sum + blub(t) * fade(t, 0.04, start), 0) * 0.7 + water(t) * 0.35 * swell(t, 1.2);
    },
  },
  'diver-climb': {
    seconds: 1.4,
    make: () => {
      const splash = hiss(142, slide(5200, 600, 0.9));
      const drops = hiss(143, (t) => 2600 + 1800 * Math.sin(t * 90));
      const step = clang(150, 0.14);
      const thump = tone(slide(120, 45, 0.3));
      return (t) => splash(t) * fade(t, 0.28) + drops(t) * 0.35 * swell(t, 1.3) + thump(t) * 0.7 * fade(t, 0.12) + step(t, 0.95) * 0.5;
    },
  },
  // As long as the warning before its blast in enemies.json.
  'diver-hiss': {
    seconds: 0.95,
    make: () => {
      const steam = hiss(144, (t) => 1800 + 5200 * t);
      const gurgle = tone((t) => 85 + 60 * t + 26 * Math.sin(t * 64), buzz);
      return (t) => (steam(t) * 0.7 + gurgle(t) * 0.25) * Math.min(1, t / 0.7);
    },
  },
  'diver-blast': {
    seconds: 0.8,
    make: () => {
      const water = hiss(145, slide(4200, 500, 0.5));
      const thump = tone(slide(170, 48, 0.2));
      return (t) => water(t) * fade(t, 0.16) + thump(t) * 0.9 * fade(t, 0.1);
    },
  },
  // As long as the warning before its dive in enemies.json.
  'gull-screech': {
    seconds: 0.8,
    make: () => {
      const cry = (start, length) => {
        const voice = tone((t) => 1500 + 900 * swell(t - start, length) + 60 * Math.sin(t * 210), buzz);
        return (t) => (t > start && t < start + length ? voice(t) * swell(t - start, length) : 0);
      };
      const [first, second] = [cry(0, 0.3), cry(0.32, 0.46)];
      const air = hiss(146, steady(5200));
      return (t) => first(t) * 0.5 + second(t) * 0.6 + air(t) * 0.2 * swell(t, 0.8);
    },
  },
  'gull-dive': {
    seconds: 0.6,
    make: () => {
      const air = hiss(147, slide(900, 5200, 0.5));
      const whistle = tone(slide(700, 1500, 0.5));
      return (t) => (air(t) + whistle(t) * 0.12) * swell(t, 0.6);
    },
  },
  // The beak goes into the wood and shakes there.
  'gull-stick': {
    seconds: 0.8,
    make: () => {
      const knock = tone(slide(260, 90, 0.08));
      const wood = hiss(148, slide(2600, 500, 0.1));
      const twang = tone((t) => 190 + 30 * Math.sin(t * 150), buzz);
      const metal = clang(520, 0.1);
      return (t) => knock(t) * fade(t, 0.05) + wood(t) * 0.8 * fade(t, 0.04) + twang(t) * 0.35 * fade(t, 0.2) + metal(t) * 0.35;
    },
  },
  // Wood creaks, and the works start to turn faster and faster. As long as `wakeTime` in enemies.json.
  'clock-wake': {
    seconds: 1,
    make: () => {
      const creak = tone((t) => 120 + 60 * t + 22 * Math.sin(t * 46), buzz);
      const starts = Array.from({ length: 11 }, (_, i) => 0.86 * (1 - (1 - i / 11) ** 1.7));
      const ticks = starts.map((start, i) => ({ start, tick: clang(760 + (i % 2) * 240, 0.03) }));
      const thump = tone(slide(110, 48, 0.2));
      return (t) => creak(t) * 0.28 * swell(t, 0.9) + ticks.reduce((sum, { start, tick }) => sum + tick(t, start), 0) * 0.5 + thump(t) * 0.6 * fade(t, 0.09);
    },
  },
  // It draws the pendulum back first. The hit comes after 0.65 seconds, like in enemies.json.
  'clock-swing': {
    seconds: 1.1,
    make: () => {
      const chain = hiss(151, (t) => 2400 + 1700 * Math.sin(t * 170));
      const air = hiss(152, (t) => 500 + 2800 * swell(t - 0.52, 0.26));
      const thump = tone((t) => 140 - 80 * Math.min(1, Math.max(0, t - 0.66) / 0.15));
      const metal = clang(230, 0.16);
      return (t) => chain(t) * 0.4 * swell(t, 0.6) + (t > 0.52 && t < 0.78 ? air(t) * swell(t - 0.52, 0.26) : 0) + thump(t) * 0.8 * fade(t, 0.09, 0.66) + metal(t, 0.66) * 0.5;
    },
  },
  // Four notes before the hour strikes. As long as the warning in enemies.json.
  'clock-chime': {
    seconds: 1.25,
    make: () => {
      const notes = [[659, 0], [523, 0.26], [587, 0.52], [392, 0.78]].map(([pitch, start]) => ({ start, low: tone(steady(pitch)), high: tone(steady(pitch * 2.76)) }));
      return (t) => notes.reduce((sum, { start, low, high }) => sum + low(t) * 0.55 * fade(t, 0.24, start) + high(t) * 0.2 * fade(t, 0.07, start), 0);
    },
  },
  // The hour: one deep stroke.
  'clock-toll': {
    seconds: 2.4,
    make: () => {
      const parts = [[98, 0.9, 0.8], [196, 0.7, 0.6], [233, 0.45, 0.4], [294, 0.3, 0.32], [541, 0.18, 0.2]].map(([pitch, seconds, loud]) => ({ seconds, loud, part: tone((t) => pitch * (1 + 0.002 * Math.sin(t * 24))) }));
      const strike = hiss(153, slide(5200, 700, 0.12));
      const air = hiss(154, slide(2600, 400, 0.8));
      return (t) => parts.reduce((sum, { seconds, loud, part }) => sum + part(t) * loud * fade(t, seconds), 0) + strike(t) * fade(t, 0.03) + air(t) * 0.35 * fade(t, 0.25);
    },
  },
  // A hit on its open works: glass and springs.
  'clock-heart': {
    seconds: 0.7,
    make: () => {
      const glass = clang(1460, 0.12);
      const spring = tone((t) => 420 + 160 * Math.sin(t * 95) * Math.exp(-t * 5), buzz);
      const crack = hiss(155, slide(9000, 1800, 0.2));
      return (t) => glass(t) * 0.8 + spring(t) * 0.3 * fade(t, 0.16) + crack(t) * 0.8 * fade(t, 0.04);
    },
  },
  // As long as the warning before its jump in enemies.json.
  'mouse-squeak': {
    seconds: 0.36,
    make: () => {
      const first = tone((t) => 2100 + 1500 * swell(t, 0.16));
      const second = tone((t) => 2500 + 1300 * swell(t - 0.15, 0.2));
      const creak = tone((t) => 900 + 500 * t, buzz);
      return (t) => first(t) * 0.5 * swell(t, 0.16) + (t > 0.15 ? second(t) * 0.6 * swell(t - 0.15, 0.2) : 0) + creak(t) * 0.08 * swell(t, 0.34);
    },
  },
  'mouse-bite': {
    seconds: 0.3,
    make: () => {
      const snap = clang(980, 0.05);
      const second = clang(1300, 0.04);
      const click = hiss(156, slide(7500, 1500, 0.08));
      return (t) => snap(t) * 0.8 + second(t, 0.06) * 0.6 + click(t) * fade(t, 0.025);
    },
  },
  // Its works run down, and then the key clicks for as long as `rewind` in enemies.json.
  'mouse-rewind': {
    seconds: 2,
    make: () => {
      const whirr = tone((t) => 520 * Math.exp(-t * 4.5) + 50, buzz);
      const clicks = Array.from({ length: 14 }, (_, i) => ({ start: 0.42 + i * 0.105, click: clang(560 + i * 42, 0.022) }));
      return (t) => whirr(t) * 0.4 * fade(t, 0.14) + clicks.reduce((sum, { start, click }) => sum + click(t, start), 0) * 0.6;
    },
  },
  // Giant pliers open with a scrape, and snap shut after 0.65 seconds, like in enemies.json.
  'inspector-snap': {
    seconds: 1,
    make: () => {
      const scrape = hiss(161, (t) => 1800 + 2600 * t + 700 * Math.sin(t * 210));
      const creak = tone((t) => 210 + 190 * t, buzz);
      const [snap, ring] = [clang(640, 0.07), clang(1180, 0.14)];
      const thump = tone(slide(190, 60, 0.1));
      return (t) => scrape(t) * 0.4 * swell(t, 0.6) + creak(t) * 0.12 * swell(t, 0.6) + snap(t, 0.65) + ring(t, 0.66) * 0.5 + thump(t) * 0.7 * fade(t, 0.06, 0.65);
    },
  },
  // The chain rattles, and steam gathers in the whistle. As long as its warning in enemies.json.
  'inspector-pull': {
    seconds: 1.6,
    make: () => {
      const steam = hiss(162, (t) => 900 + 4200 * (t / 1.6) ** 2);
      const pitch = tone((t) => 420 + 520 * (t / 1.6) ** 2 + 9 * Math.sin(t * 60));
      const links = Array.from({ length: 7 }, (_, i) => ({ start: i * 0.07, link: clang(1500 + (i % 3) * 260, 0.02) }));
      return (t) => (steam(t) * 0.7 + pitch(t) * 0.35) * (t / 1.6) ** 1.4 + links.reduce((sum, { start, link }) => sum + link(t, start), 0) * 0.35;
    },
  },
  // Three pipes of a steam whistle at once.
  'inspector-whistle': {
    seconds: 1.3,
    make: () => {
      const pipes = [880, 1108, 1318].map((pitch) => tone((t) => pitch * (0.93 + 0.07 * Math.min(1, t / 0.08)) * (1 + 0.006 * Math.sin(t * 42))));
      const steam = hiss(163, steady(6200));
      const loud = (t) => Math.min(1, t / 0.04) * (t < 0.75 ? 1 : fade(t, 0.13, 0.75));
      return (t) => (pipes.reduce((sum, pipe) => sum + pipe(t), 0) * 0.3 + steam(t) * 0.45) * loud(t);
    },
  },
  // The whistle chokes, and its head swings loosely.
  'inspector-stunned': {
    seconds: 1.5,
    make: () => {
      const choke = tone((t) => 900 * Math.exp(-t * 3.4) + 90 + 60 * Math.sin(t * 70), buzz);
      const steam = hiss(164, slide(5200, 500, 0.6));
      const bells = [0, 0.32, 0.64, 0.96].map((start, i) => ({ start, bell: clang(720 - i * 60, 0.1) }));
      return (t) => choke(t) * 0.45 * fade(t, 0.2) + steam(t) * 0.7 * fade(t, 0.2) + bells.reduce((sum, { start, bell }, i) => sum + bell(t, start) * (0.6 - i * 0.12), 0);
    },
  },
  // Latches rattle and spring open.
  'suitcase-wake': {
    seconds: 0.55,
    make: () => {
      const latches = [0, 0.07, 0.13, 0.2, 0.3].map((start, i) => ({ start, latch: clang(1250 + (i % 2) * 420, 0.03) }));
      const leather = tone((t) => 150 + 210 * t + 30 * Math.sin(t * 80), buzz);
      return (t) => latches.reduce((sum, { start, latch }) => sum + latch(t, start), 0) * 0.7 + leather(t) * 0.2 * swell(t, 0.5);
    },
  },
  // Old leather and a dry hinge, before it jumps.
  'suitcase-creak': {
    seconds: 0.45,
    make: () => {
      const hinge = tone((t) => 330 + 420 * t + 50 * Math.sin(t * 130), buzz);
      const growl = tone((t) => 92 + 14 * Math.sin(t * 75), buzz);
      return (t) => (hinge(t) * 0.3 + growl(t) * 0.45) * swell(t, 0.45);
    },
  },
  'suitcase-bite': {
    seconds: 0.4,
    make: () => {
      const clap = hiss(165, slide(4200, 500, 0.09));
      const thump = tone(slide(230, 80, 0.08));
      const [first, second] = [clang(860, 0.04), clang(1120, 0.05)];
      return (t) => clap(t) * fade(t, 0.035) + thump(t) * 0.8 * fade(t, 0.06) + first(t) * 0.5 + second(t, 0.05) * 0.4;
    },
  },
  // It lands, and its lid falls open.
  'suitcase-open': {
    seconds: 0.7,
    make: () => {
      const thump = tone(slide(170, 62, 0.1));
      const hinge = tone((t) => 520 - 340 * t, buzz);
      const second = hiss(166, slide(2200, 420, 0.1));
      return (t) => thump(t) * 0.9 * fade(t, 0.07) + hinge(t) * 0.18 * swell(t - 0.06, 0.3) * (t > 0.06 && t < 0.36 ? 1 : 0) + second(t) * fade(t, 0.06, 0.34);
    },
  },
  'suitcase-hurt': {
    seconds: 0.4,
    make: () => {
      const yelp = tone((t) => 640 * Math.exp(-t * 4) + 120, buzz);
      const rip = hiss(167, slide(5200, 1100, 0.2));
      return (t) => yelp(t) * 0.35 * fade(t, 0.1) + rip(t) * 0.8 * fade(t, 0.06);
    },
  },
  // The wheels of a heavy train over the joints of the rails. It repeats without a click.
  'train-rolls': {
    seconds: 2,
    loop: true,
    make: () => {
      const rumble = hiss(168, steady(170));
      const air = hiss(169, (t) => 620 + 160 * Math.sin(t * Math.PI * 2));
      const beats = [0.1, 0.26, 1.1, 1.26].map((start, i) => ({ start, thump: tone(steady(i % 2 ? 74 : 88)), click: clang(i % 2 ? 390 : 330, 0.035) }));
      return (t) => rumble(t) * 1.3 + air(t) * 0.28 + beats.reduce((sum, { start, thump, click }) => sum + thump(t) * 0.5 * fade(t, 0.07, start) + click(t, start) * 0.16, 0);
    },
  },
  // It leaves the platform: a long whistle, and the first strokes of the engine.
  'train-departs': {
    seconds: 3.6,
    make: () => {
      const pipes = [392, 494, 587].map((pitch) => tone((t) => pitch * (1 + 0.004 * Math.sin(t * 34))));
      const breath = hiss(170, steady(4200));
      const strokes = [1.5, 2.15, 2.7, 3.15].map((start, i) => ({ start, steam: hiss(171 + i, slide(2600, 300, 0.3)) }));
      const loud = (t) => Math.min(1, t / 0.08) * (t < 1 ? 1 : fade(t, 0.16, 1));
      return (t) => (pipes.reduce((sum, pipe) => sum + pipe(t), 0) * 0.28 + breath(t) * 0.25) * loud(t) + strokes.reduce((sum, { start, steam }) => sum + steam(t) * fade(t, 0.11, start), 0);
    },
  },
  // The brakes scream, and steam is let off at the end. As long as the train takes to stop in rooms/express.json.
  'train-brakes': {
    seconds: 7.4,
    make: () => {
      const slows = (t) => Math.max(0, 1 - t / 6);
      const squeal = tone((t) => 1500 + 900 * slows(t) + 24 * Math.sin(t * 90));
      const second = tone((t) => 2250 + 700 * slows(t) + 40 * Math.sin(t * 61));
      const grind = hiss(176, (t) => 500 + 2400 * slows(t));
      const clunk = clang(120, 0.3);
      const steam = hiss(177, slide(5200, 900, 7));
      return (t) => (t < 6 ? (squeal(t) * 0.22 + second(t) * 0.12 + grind(t) * 0.5) * Math.min(1, t / 0.4) * (0.35 + 0.65 * slows(t) ** 0.5) : 0) + clunk(t, 6) * 0.7 + steam(t) * 0.7 * fade(t, 0.4, 6.05);
    },
  },
  // A bell on a signal mast, right before you get to it.
  'signal-rings': {
    seconds: 0.7,
    make: () => {
      const strikes = [0, 0.13, 0.26].map((start) => ({ start, bell: clang(1380, 0.09), low: tone(steady(690)) }));
      return (t) => strikes.reduce((sum, { start, bell, low }) => sum + bell(t, start) * 0.6 + low(t) * 0.25 * fade(t, 0.1, start), 0);
    },
  },
  // Two blades of light are drawn back, with a rising hum. As long as the warning in enemies.json.
  'samurai-raise': {
    seconds: 0.75,
    make: () => {
      const scrape = clang(1180, 0.16);
      const hum = tone(slide(130, 420, 0.7), buzz);
      const shimmer = tone((t) => 900 + 700 * t + 30 * Math.sin(t * 90));
      const steam = hiss(51, slide(1800, 5200, 0.6));
      return (t) => scrape(t) * 0.5 + (hum(t) * 0.3 + shimmer(t) * 0.12) * Math.min(1, t / 0.6) + steam(t) * 0.35 * swell(t, 0.7);
    },
  },
  'samurai-slash': {
    seconds: 0.55,
    make: () => {
      const air = hiss(52, (t) => 700 + 4200 * swell(t, 0.24));
      const second = hiss(53, (t) => 900 + 5200 * swell(t - 0.07, 0.22));
      const hum = tone(slide(520, 120, 0.3), buzz);
      return (t) => air(t) * swell(t, 0.26) + (t > 0.07 ? second(t) * 0.8 * swell(t - 0.07, 0.24) : 0) + hum(t) * 0.35 * fade(t, 0.14);
    },
  },
  // A hit rings on its crossed swords. Brighter than the block of the player.
  'samurai-block': {
    seconds: 0.5,
    make: () => {
      const ring = clang(1320, 0.16);
      const low = clang(540, 0.08);
      const crackle = hiss(54, slide(9000, 3000, 0.15));
      return (t) => ring(t) * 0.8 + low(t) * 0.5 + crackle(t) * 0.7 * fade(t, 0.03);
    },
  },
  // The guard breaks: a crash, and then its works wind down.
  'samurai-stunned': {
    seconds: 1.3,
    make: () => {
      const crash = clang(300, 0.24);
      const crack = hiss(55, slide(9000, 700, 0.3));
      const winding = tone((t) => (240 - 150 * Math.min(1, t / 1.2)) * (1 + 0.05 * Math.sin(t * 60)), buzz);
      const steam = hiss(56, slide(5200, 1200, 1));
      return (t) => crash(t) + crack(t) * fade(t, 0.07) + winding(t) * 0.22 * swell(t, 1.25) + steam(t) * 0.6 * fade(t, 0.35, 0.08);
    },
  },
  // Three thin blades slide out, one after the other. As long as the warning in enemies.json.
  'ninja-draw': {
    seconds: 0.55,
    make: () => {
      const blades = [1900, 2250, 2650].map((pitch) => clang(pitch, 0.09));
      const slip = hiss(61, slide(3200, 9000, 0.45));
      return (t) => blades.reduce((sum, blade, i) => sum + (t > i * 0.13 ? blade(t, i * 0.13) * 0.5 : 0), 0) + slip(t) * 0.4 * swell(t, 0.5);
    },
  },
  // A flick of the hand, and the whirr of the blades.
  'ninja-throw': {
    seconds: 0.5,
    make: () => {
      const flick = hiss(62, slide(7000, 1400, 0.16));
      const whirr = hiss(63, (t) => 3600 + 2600 * Math.sin(t * 230));
      const ring = tone((t) => 1500 - 700 * t + 120 * Math.sin(t * 230));
      return (t) => flick(t) * 1.1 * fade(t, 0.06) + whirr(t) * 0.6 * swell(t, 0.46) + ring(t) * 0.08 * fade(t, 0.16);
    },
  },
  'ninja-leap': {
    seconds: 0.5,
    make: () => {
      const push = tone(slide(170, 70, 0.1));
      const cloth = hiss(64, (t) => 600 + 1900 * swell(t, 0.4));
      const flutter = hiss(65, (t) => 900 + 500 * Math.sin(t * 95));
      return (t) => push(t) * 0.5 * fade(t, 0.05) + cloth(t) * swell(t, 0.42) + flutter(t) * 0.4 * swell(t, 0.48);
    },
  },
  // A smoke bomb: a dull pop, and a long hiss.
  'ninja-smoke': {
    seconds: 1,
    make: () => {
      const pop = tone(slide(230, 48, 0.12));
      const burst = hiss(66, slide(4200, 380, 0.35));
      const smoke = hiss(67, slide(2600, 900, 0.9));
      return (t) => pop(t) * 0.9 * fade(t, 0.08) + burst(t) * fade(t, 0.11) + smoke(t) * 0.45 * fade(t, 0.3, 0.05);
    },
  },
  'lava-jump': {
    seconds: 0.6,
    make: () => {
      const bubble = tone(slide(90, 330, 0.18));
      const roar = hiss(22, slide(700, 2600, 0.4));
      return (t) => bubble(t) * 0.6 * fade(t, 0.09) + roar(t) * swell(t, 0.55);
    },
  },
  'lava-plop': {
    seconds: 0.5,
    make: () => {
      const plop = tone(slide(260, 70, 0.14));
      const sizzle = hiss(23, slide(2200, 500, 0.4));
      return (t) => plop(t) * 0.8 * fade(t, 0.08) + sizzle(t) * 0.5 * fade(t, 0.14);
    },
  },
  'lava-burst': {
    seconds: 1,
    make: () => {
      const boom = tone(slide(150, 38, 0.35));
      const fire = hiss(24, slide(5200, 350, 0.7));
      const crackle = hiss(25, (t) => 3000 + 2500 * Math.sin(t * 160));
      return (t) =>
        boom(t) * 0.8 * fade(t, 0.18) + fire(t) * fade(t, 0.2) + crackle(t) * 0.35 * fade(t, 0.3);
    },
  },
  'switch-on': {
    seconds: 0.5,
    make: () => {
      const latch = hiss(26, steady(2200));
      const metal = clang(260, 0.07);
      const chime = tone((t) => (t < 0.12 ? 660 : 990));
      return (t) => latch(t) * 0.6 * fade(t, 0.02) + metal(t) * 0.6 + chime(t) * 0.35 * fade(t, 0.12, 0.05);
    },
  },
  'switch-off': {
    seconds: 0.45,
    make: () => {
      const latch = hiss(27, steady(1500));
      const metal = clang(200, 0.07);
      const chime = tone((t) => (t < 0.12 ? 520 : 350));
      return (t) => latch(t) * 0.6 * fade(t, 0.02) + metal(t) * 0.6 + chime(t) * 0.3 * fade(t, 0.1, 0.05);
    },
  },
  'key-taken': {
    seconds: 0.9,
    make: () => {
      const notes = [[784, 0], [988, 0.08], [1319, 0.16]].map(([pitch, start]) => ({
        bell: clang(pitch, 0.22),
        start,
      }));
      return (t) => notes.reduce((sum, { bell, start }) => sum + bell(t, start), 0);
    },
  },
  'door-opens': {
    seconds: 1.3,
    make: () => {
      const steam = hiss(28, slide(5000, 900, 0.8));
      const grinding = hiss(29, (t) => 420 + 260 * Math.sin(t * 90));
      const chain = tone(steady(58), buzz);
      const bolt = clang(150, 0.12);
      return (t) =>
        bolt(t) * 0.7 + steam(t) * 0.6 * fade(t, 0.18) + (grinding(t) + chain(t) * 0.2) * swell(t, 1.25);
    },
  },
  'door-closes': {
    seconds: 1.5,
    make: () => {
      const grinding = hiss(30, (t) => 380 + 220 * Math.sin(t * 80));
      const chain = tone(steady(50), buzz);
      const thump = tone((t) => 95 - 50 * Math.min(1, Math.max(0, t - 1) / 0.2));
      const slam = clang(120, 0.13);
      return (t) =>
        (grinding(t) + chain(t) * 0.2) * swell(t, 1.1) + thump(t) * fade(t, 0.12, 1) + slam(t, 1) * 0.6;
    },
  },
  'hammer-slam': {
    seconds: 0.9,
    make: () => {
      const thump = tone(slide(110, 38, 0.2));
      const metal = clang(105, 0.2);
      const steam = hiss(31, slide(3500, 700, 0.6));
      return (t) => thump(t) * fade(t, 0.16) + metal(t) * 0.7 + steam(t) * 0.4 * fade(t, 0.2, 0.08);
    },
  },
  'clock-tick': {
    seconds: 0.5,
    make: () => {
      const knock = tone(slide(240, 70, 0.05));
      const [click, gear] = [clang(290, 0.05), clang(170, 0.16)];
      return (t) => knock(t) * 0.8 * fade(t, 0.05) + click(t) * 0.6 + gear(t, 0.07) * 0.5;
    },
  },
  splash: {
    seconds: 1.1,
    make: () => {
      const water = hiss(91, slide(4200, 500, 0.7));
      const body = hiss(92, slide(900, 220, 0.4));
      const plunge = tone(slide(190, 60, 0.2));
      return (t) => water(t) * 0.9 * (fade(t, 0.09) + 0.6 * swell(Math.max(0, t - 0.08), 0.7)) + body(t) * fade(t, 0.18) + plunge(t) * 0.5 * fade(t, 0.09);
    },
  },
  'ground-slam': {
    seconds: 0.6,
    make: () => {
      const thump = tone(slide(150, 36, 0.14));
      const crack = hiss(41, slide(2600, 500, 0.12));
      const rubble = hiss(42, slide(1400, 400, 0.4));
      return (t) => thump(t) * 1.1 * fade(t, 0.13) + crack(t) * 0.6 * fade(t, 0.05) + rubble(t) * 0.35 * fade(t, 0.15, 0.05);
    },
  },
  // The boots: two valves pop, and steam pushes you up.
  'boots-jump': {
    seconds: 0.45,
    make: () => {
      const steam = hiss(101, slide(2200, 7000, 0.18));
      const push = tone(slide(130, 330, 0.14));
      const valve = clang(740, 0.03);
      return (t) => steam(t) * 0.8 * Math.min(1, t / 0.008) * fade(t, 0.09) + push(t) * 0.6 * fade(t, 0.08) + valve(t) * 0.35;
    },
  },
  // The legs: the pistons strike, and you rush by.
  'legs-dash': {
    seconds: 0.55,
    make: () => {
      const rush = hiss(102, slide(6500, 900, 0.32));
      const thud = tone(slide(170, 60, 0.1));
      const piston = clang(290, 0.05);
      return (t) => rush(t) * 1.1 * Math.min(1, t / 0.015) * fade(t, 0.14) + thud(t) * 0.8 * fade(t, 0.07) + piston(t) * 0.45;
    },
  },
  // The wings: brass ribs slide out one after the other, and the cloth catches the air.
  'wings-open': {
    seconds: 0.6,
    make: () => {
      const cloth = hiss(361, slide(1500, 380, 0.25));
      const snap = hiss(362, slide(5200, 1800, 0.06));
      const ribs = [0, 0.03, 0.06, 0.09].map((start, i) => ({ tick: clang(900 + i * 170, 0.035), start }));
      return (t) => cloth(t) * 1.2 * swell(t, 0.32) + snap(t) * 0.7 * fade(Math.max(0, t - 0.1), 0.05) * (t > 0.1 ? 1 : 0) + ribs.reduce((sum, { tick, start }) => sum + tick(t, start) * 0.28, 0);
    },
  },
  // Wind in the cloth. Whole waves fit into it, so it goes on without a seam.
  'glide-wind': {
    seconds: 3,
    loop: true,
    make: () => {
      const wind = hiss(363, (t) => 620 + 180 * Math.sin((t * Math.PI * 2) / 3));
      const flutter = hiss(364, steady(1700));
      return (t) => wind(t) * (0.8 + 0.2 * Math.sin((t * Math.PI * 4) / 3)) + flutter(t) * 0.22 * (0.6 + 0.4 * Math.sin(t * Math.PI * 22));
    },
  },
  // The belt lets everything go at once.
  'belt-zap': {
    seconds: 0.8,
    make: () => {
      const crack = hiss(365, slide(9000, 2200, 0.12));
      const hum = tone(slide(420, 90, 0.35), buzz);
      const thump = tone(slide(190, 50, 0.12));
      const crackle = hiss(366, steady(6500));
      return (t) => crack(t) * 0.9 * fade(t, 0.07) + hum(t) * 0.5 * fade(t, 0.2) + thump(t) * 0.8 * fade(t, 0.09) + crackle(t) * 0.45 * fade(t, 0.22) * (Math.sin(t * 190) > 0.1 ? 1 : 0.15);
    },
  },
  // Its coil lights up again.
  'belt-ready': {
    seconds: 0.5,
    make: () => {
      const rise = tone(slide(380, 1100, 0.2));
      const ping = clang(1320, 0.12);
      return (t) => rise(t) * 0.3 * swell(t, 0.22) + ping(t, 0.17) * 0.4;
    },
  },
  'steam-jet': {
    seconds: 1.1,
    make: () => {
      const steam = hiss(32, slide(7000, 3000, 0.9));
      const pipe = hiss(33, steady(500));
      return (t) => (steam(t) + pipe(t) * 0.5) * Math.min(1, t / 0.04) * fade(t, 0.4);
    },
  },
  'laser-fence': {
    seconds: 0.5,
    make: () => {
      const hum = tone(slide(300, 95, 0.12), buzz);
      const crackle = hiss(34, steady(6000));
      return (t) => hum(t) * 0.5 * fade(t, 0.15) + crackle(t) * 0.3 * fade(t, 0.05);
    },
  },
  'floor-cracks': {
    seconds: 0.5,
    make: () => {
      const wood = hiss(35, (t) => 900 + 700 * Math.sin(t * 160));
      const snaps = [0, 0.11, 0.19, 0.33].map((start) => ({ snap: clang(310 + start * 400, 0.03), start }));
      return (t) => wood(t) * 0.6 * fade(t, 0.2) + snaps.reduce((sum, { snap, start }) => sum + snap(t, start), 0) * 0.5;
    },
  },
  'floor-breaks': {
    seconds: 0.8,
    make: () => {
      const rumble = hiss(36, slide(2200, 250, 0.5));
      const thump = tone(slide(140, 55, 0.25));
      return (t) => rumble(t) * fade(t, 0.22) + thump(t) * 0.5 * fade(t, 0.1);
    },
  },
  'level-done': {
    seconds: 2.2,
    make: () => {
      const notes = [[523, 0], [659, 0.14], [784, 0.28], [1047, 0.42]].map(([pitch, start]) => ({
        bell: clang(pitch, 0.6),
        start,
      }));
      const steam = hiss(37, slide(5000, 1200, 1));
      return (t) => notes.reduce((sum, { bell, start }) => sum + bell(t, start), 0) + steam(t) * 0.25 * fade(t, 0.4);
    },
  },
  // Air is drawn into the ring, and a bell rings where you come out.
  portal: {
    seconds: 1.6,
    make: () => {
      const air = hiss(38, (t) => 300 + 5200 * Math.min(1, t / 0.55) ** 2);
      const turning = tone((t) => 90 + 520 * Math.min(1, t / 0.6) ** 2 + 14 * Math.sin(t * 46));
      const bells = [523, 784, 1175].map((pitch, i) => ({ bell: clang(pitch, 0.5), start: 0.55 + i * 0.05 }));
      const rise = (t) => (t < 0.55 ? (t / 0.55) ** 2 : fade(t, 0.12, 0.55));
      return (t) => air(t) * rise(t) + turning(t) * 0.35 * rise(t) + bells.reduce((sum, { bell, start }) => sum + bell(t, start), 0) * 0.3;
    },
  },
  'cog-taken': {
    seconds: 0.25,
    make: () => {
      const metal = clang(1250, 0.07);
      return (t) => metal(t);
    },
  },
  'exp-taken': {
    seconds: 0.3,
    make: () => {
      const chime = tone(slide(700, 1250, 0.12));
      return (t) => chime(t) * Math.min(1, t / 0.01) * fade(t, 0.08);
    },
  },
  'level-up': {
    seconds: 1.4,
    make: () => {
      const notes = [[587, 0], [880, 0.1], [1175, 0.2]].map(([pitch, start]) => ({ bell: clang(pitch, 0.4), start }));
      const steam = hiss(38, slide(2000, 6000, 0.3));
      return (t) => notes.reduce((sum, { bell, start }) => sum + bell(t, start), 0) + steam(t) * 0.2 * fade(t, 0.2);
    },
  },
  'drone-hum': {
    seconds: 1,
    loop: true,
    make: () => {
      const motor = tone(steady(95), buzz);
      const air = hiss(18, steady(900));
      const blades = (t) => 0.6 + 0.4 * Math.sin(t * Math.PI * 2 * 24);
      return (t) => (motor(t) * 0.35 + air(t) * 0.7) * blades(t);
    },
  },

  // The Eva: unit zx. Even lower and slower than the Colossus.

  // It comes closer for 2.4 seconds, as long as `fallTime` in mech.json.
  'mech-falls': {
    seconds: 2.5,
    make: () => {
      const air = hiss(301, (t) => 250 + 3600 * (t / 2.4) ** 2.5);
      const whistle = tone((t) => 1250 - 340 * t + 14 * Math.sin(t * 37));
      const fire = hiss(302, (t) => 420 + 260 * Math.sin(t * 41));
      return (t) => (air(t) * 1.2 + whistle(t) * 0.1 + fire(t) * 0.8) * (0.06 + 0.94 * (t / 2.4) ** 2.4);
    },
  },
  'mech-lands': {
    seconds: 3.2,
    make: () => {
      const boom = tone((t) => 95 * Math.exp(-t * 3) + 22);
      const crack = hiss(303, slide(9000, 900, 0.3));
      const stones = hiss(304, slide(2600, 180, 1.8));
      const bell = clang(61, 1.3);
      return (t) => boom(t) * 1.3 * fade(t, 0.6) + crack(t) * 0.8 * fade(t, 0.09) + stones(t) * 1.1 * fade(t, 0.6) + bell(t) * 0.6;
    },
  },
  'mech-step': {
    seconds: 0.9,
    make: () => {
      const thump = tone(slide(72, 25, 0.25));
      const earth = hiss(305, slide(900, 140, 0.4));
      const metal = clang(84, 0.2);
      const piston = hiss(306, slide(3400, 1500, 0.4));
      return (t) => thump(t) * 1.2 * fade(t, 0.2) + earth(t) * 0.9 * fade(t, 0.14) + metal(t) * 0.3 + piston(t) * 0.22 * fade(t, 0.12, 0.2);
    },
  },
  // The rubbery cap of a giant mushroom: a deep "boing".
  'mech-bounces': {
    seconds: 1.4,
    make: () => {
      const skin = tone((t) => 70 + 120 * Math.min(1, t * 3.2) + 16 * Math.sin(t * 46) * Math.exp(-t * 3));
      const deep = tone(slide(95, 38, 0.3));
      const spores = hiss(330, slide(3800, 900, 0.9));
      return (t) => skin(t) * 0.8 * fade(t, 0.42) + deep(t) * 1.1 * fade(t, 0.16) + spores(t) * 0.35 * swell(t, 1.2);
    },
  },
  // A giant foot in the sea.
  'mech-splashes': {
    seconds: 1.6,
    make: () => {
      const plunge = tone(slide(110, 30, 0.3));
      const water = hiss(331, slide(3400, 420, 1));
      const body = hiss(332, slide(700, 160, 0.6));
      const drops = hiss(333, (t) => 2400 + 1500 * Math.sin(t * 70));
      return (t) => plunge(t) * 0.8 * fade(t, 0.16) + body(t) * 1.3 * fade(t, 0.26) + water(t) * 0.9 * swell(t, 1.1) + drops(t) * 0.25 * swell(Math.max(0, t - 0.4), 1.1);
    },
  },
  // The trial of the colosseum: a gong, a horn for each wave, bells for a win, and a horn that gives up.
  'trial-starts': {
    seconds: 3,
    make: () => {
      const gong = clang(98, 1.5);
      const low = tone(steady(65));
      return (t) => gong(t) * 0.9 + low(t) * 0.5 * fade(t, 0.9);
    },
  },
  'trial-wave': {
    seconds: 1.5,
    make: () => {
      const horns = [146.8, 220, 293.7].map((pitch) => tone((t) => pitch * (1 - 0.06 * Math.exp(-t * 18)), buzz));
      return (t) => horns.reduce((sum, horn) => sum + horn(t), 0) * 0.22 * Math.min(1, t * 22) * Math.min(1, (1.5 - t) * 2.4);
    },
  },
  'trial-won': {
    seconds: 3,
    make: () => {
      const notes = [293.7, 370, 440, 587.3].map((pitch, i) => ({ bell: clang(pitch, 0.9), horn: tone(steady(pitch / 2), buzz), start: i * 0.17 }));
      return (t) => notes.reduce((sum, { bell, horn, start }) => sum + bell(t, start) * 0.4 + horn(t) * 0.13 * Math.min(1, Math.max(0, t - start) * 20) * Math.exp(-t * 0.9), 0);
    },
  },
  'trial-ends': {
    seconds: 1.6,
    make: () => {
      const horn = tone(slide(196, 98, 1.2), buzz);
      const low = tone(slide(98, 49, 1.2), buzz);
      return (t) => (horn(t) * 0.35 + low(t) * 0.35) * Math.min(1, t * 20) * fade(t, 0.8);
    },
  },
  rain: {
    seconds: 4,
    loop: true,
    make: () => {
      const drops = hiss(340, steady(5200));
      const sea = hiss(341, (t) => 320 + 160 * Math.sin((t * Math.PI) / 2));
      return (t) => drops(t) * 0.55 + sea(t) * 1.1 * (0.75 + 0.25 * Math.sin(t * Math.PI));
    },
  },
  'sand-wind': {
    seconds: 4,
    loop: true,
    make: () => {
      const wind = hiss(342, (t) => 520 + 300 * Math.sin((t * Math.PI) / 2) + 90 * Math.sin(t * Math.PI * 1.5));
      const sand = hiss(343, steady(6400));
      return (t) => wind(t) * 1.1 * (0.7 + 0.3 * Math.sin((t * Math.PI) / 2)) + sand(t) * 0.14;
    },
  },
  // Its eye lights up, and it growls.
  'mech-wakes': {
    seconds: 2.4,
    make: () => {
      const start = tone(slide(60, 420, 0.8));
      const growl = tone((t) => 47 + 24 * swell(t, 2.2) + 5 * Math.sin(t * 53), buzz);
      const throat = tone((t) => 96 + 48 * swell(t, 2.2) + 10 * Math.sin(t * 41), buzz);
      const breath = hiss(307, (t) => 500 + 1900 * swell(t, 2.3));
      return (t) => start(t) * 0.3 * fade(t, 0.4) + (growl(t) * 0.6 + throat(t) * 0.35 + breath(t) * 0.8) * swell(t, 2.4) ** 0.6;
    },
  },
  'mech-opens': {
    seconds: 1.5,
    make: () => {
      const steam = hiss(308, slide(7000, 2200, 0.7));
      const motor = tone((t) => 96 + 40 * Math.min(1, t * 2), buzz);
      const lock = clang(330, 0.12);
      const stop = clang(170, 0.3);
      return (t) => lock(t) * 0.8 + steam(t) * 0.8 * fade(t, 0.3) + motor(t) * 0.25 * swell(t, 1) + stop(t, 0.85) * 0.7;
    },
  },
  'mech-jumps': {
    seconds: 1.3,
    make: () => {
      const thump = tone(slide(52, 130, 0.2));
      const steam = hiss(309, slide(5200, 700, 0.9));
      const engine = hiss(310, (t) => 300 + 500 * swell(t, 1.2));
      return (t) => thump(t) * fade(t, 0.16) + steam(t) * 0.7 * fade(t, 0.3) + engine(t) * 1.1 * swell(t, 1.3);
    },
  },
  // The jets start with a bang and a rising roar.
  'mech-ignites': {
    seconds: 1.8,
    make: () => {
      const boom = tone(slide(120, 34, 0.4));
      const fire = hiss(330, (t) => 260 + 1500 * swell(t, 1.7));
      const whine = tone((t) => 180 + 620 * Math.min(1, t / 0.7), buzz);
      return (t) => boom(t) * 1.1 * fade(t, 0.25) + fire(t) * 1.5 * swell(t, 1.8) ** 0.5 + whine(t) * 0.12 * swell(t, 1.6);
    },
  },
  // A blast of the jets, and the air that it pushes away.
  'mech-dash': {
    seconds: 1.2,
    make: () => {
      const boom = tone(slide(150, 30, 0.22));
      const blast = hiss(340, slide(3200, 260, 0.7));
      const wind = hiss(341, (t) => 500 + 2600 * swell(t, 0.9));
      const metal = clang(96, 0.18);
      return (t) => boom(t) * 1.3 * fade(t, 0.18) + blast(t) * 1.3 * fade(t, 0.24) + wind(t) * 0.8 * swell(t, 1) + metal(t) * 0.3;
    },
  },
  'mech-jets': {
    seconds: 1.6,
    loop: true,
    make: () => {
      const low = hiss(331, steady(240));
      const mid = hiss(332, steady(900));
      const drone = tone((t) => 56 + 2 * Math.sin(t * Math.PI * 2 * 5), buzz);
      const flutter = (t) => 0.85 + 0.15 * Math.sin(t * Math.PI * 2 * 15);
      return (t) => (low(t) * 1.5 + mid(t) * 0.6) * flutter(t) + drone(t) * 0.16;
    },
  },
  // Boots on the armor of the mech.
  'pilot-clanks': {
    seconds: 0.6,
    make: () => {
      const plate = clang(210, 0.16);
      const ring = clang(520, 0.09);
      const thud = tone(slide(140, 60, 0.1));
      return (t) => plate(t) * 0.8 + ring(t, 0.03) * 0.4 + thud(t) * 0.7 * fade(t, 0.07);
    },
  },
  // Plates open, one weapon folds away and another one locks in.
  'mech-switches': {
    seconds: 1.1,
    make: () => {
      const clicks = [0, 0.1, 0.19, 0.42, 0.5, 0.57].map((start, i) => ({ start, metal: clang(240 + 60 * ((i * 3) % 5), 0.07) }));
      const motor = tone((t) => 120 + 130 * swell(t, 0.8), buzz);
      const lock = clang(118, 0.35);
      const steam = hiss(311, slide(5200, 2500, 0.5));
      return (t) =>
        clicks.reduce((sum, { start, metal }) => sum + metal(t, start) * 0.5, 0) + motor(t) * 0.3 * swell(t, 0.8) + lock(t, 0.8) + steam(t) * 0.45 * fade(t, 0.16);
    },
  },
  'missile-flies': {
    seconds: 1.1,
    make: () => {
      const pop = tone(slide(210, 70, 0.1));
      const jet = hiss(312, (t) => 900 + 3300 * swell(t + 0.1, 1.2));
      return (t) => pop(t) * fade(t, 0.05) + jet(t) * 1.1 * Math.min(1, t * 20) * fade(t, 0.3);
    },
  },
  'missile-explodes': {
    seconds: 1.9,
    make: () => {
      const boom = tone((t) => 120 * Math.exp(-t * 6) + 30);
      const blast = hiss(313, slide(6800, 300, 0.9));
      const rumble = hiss(314, steady(190));
      return (t) => boom(t) * fade(t, 0.26) + blast(t) * 1.3 * fade(t, 0.17) + rumble(t) * 1.8 * fade(t, 0.5);
    },
  },
  // A blade as long as a house goes through the air.
  'mech-swings': {
    seconds: 1,
    make: () => {
      const servo = tone((t) => 90 + 60 * t, buzz);
      const air = hiss(315, (t) => 160 + 1700 * Math.exp(-(((t - 0.42) / 0.13) ** 2)));
      const hum = tone((t) => 74 + 70 * Math.exp(-(((t - 0.42) / 0.16) ** 2)), buzz);
      const blow = (t) => Math.exp(-(((t - 0.42) / 0.17) ** 2));
      return (t) => servo(t) * 0.2 * fade(t, 0.15) + air(t) * 2 * blow(t) + hum(t) * 0.4 * blow(t);
    },
  },
  'mech-cuts': {
    seconds: 1.8,
    make: () => {
      const metal = clang(132, 0.7);
      const high = clang(415, 0.3);
      const boom = tone(slide(110, 30, 0.3));
      const heat = hiss(316, slide(8200, 1600, 0.6));
      return (t) => metal(t) + high(t) * 0.6 + boom(t) * fade(t, 0.22) + heat(t) * 0.7 * fade(t, 0.2);
    },
  },
  // The dagger: short, thin and sharp.
  'mech-slices': {
    seconds: 0.6,
    make: () => {
      const blow = (t) => Math.exp(-(((t - 0.17) / 0.06) ** 2));
      const air = hiss(330, (t) => 900 + 7000 * blow(t));
      const ring = [2093, 3136, 4699].map((pitch) => tone(steady(pitch)));
      return (t) => air(t) * 1.6 * blow(t) + ring.reduce((sum, each) => sum + each(t), 0) * 0.13 * fade(t, 0.12, 0.17);
    },
  },
  // As long as `charge` of the cut through reality in mech.json. Everything else is quiet then.
  'reality-hushes': {
    seconds: 0.85,
    make: () => {
      const low = tone((t) => 62 - 24 * (t / 0.8));
      const high = [1318, 1327, 1976].map((pitch) => tone((t) => pitch * (1 + 0.06 * t)));
      const breath = hiss(331, (t) => 500 + 5200 * (t / 0.8) ** 3);
      return (t) => low(t) * 0.7 * swell(t, 0.82) + high.reduce((sum, each) => sum + each(t), 0) * 0.13 * (t / 0.8) ** 2 + breath(t) * 0.9 * (t / 0.8) ** 3;
    },
  },
  'reality-cuts': {
    seconds: 1.5,
    make: () => {
      const edge = hiss(332, slide(16000, 5000, 0.12));
      const ring = [2637, 3951, 5274, 7040].map((pitch) => tone((t) => pitch * (1 - 0.012 * t)));
      const hollow = tone(slide(180, 46, 0.5));
      return (t) => edge(t) * 1.6 * fade(t, 0.035) + ring.reduce((sum, each, i) => sum + (each(t) * fade(t, 0.5 / (i + 1))) / (i + 2), 0) * 0.8 + hollow(t) * 0.35 * fade(t, 0.5);
    },
  },
  // The world breaks like glass and falls back into place.
  'reality-snaps': {
    seconds: 2.4,
    make: () => {
      const crack = hiss(333, slide(15000, 3000, 0.2));
      const boom = tone((t) => 120 * Math.exp(-t * 6) + 28);
      const thunder = hiss(334, (t) => 140 + 900 * Math.exp(-t * 3));
      const random = randomSource(335);
      const pieces = Array.from({ length: 16 }, () => ({ start: Math.abs(random()) ** 1.6 * 0.8, sound: tone(steady(2200 + 5200 * Math.abs(random()))) }));
      return (t) =>
        crack(t) * 1.3 * fade(t, 0.07) + boom(t) * 1.2 * fade(t, 0.4) + thunder(t) * 1.2 * fade(t, 0.6) +
        pieces.reduce((sum, { start, sound }) => sum + sound(t) * fade(t, 0.07, start), 0) * 0.16;
    },
  },
  // As long as `charge` of the rail gun in mech.json.
  'rail-charges': {
    seconds: 1.12,
    make: () => {
      const rising = tone((t) => 80 * 13 ** (t / 1.1), buzz);
      const high = tone((t) => 240 * 9 ** (t / 1.1));
      const crackle = hiss(317, steady(7000));
      const jumps = (t) => Math.max(0, Math.sin(t * 171) * Math.sin(t * 67));
      return (t) => (rising(t) * 0.35 + high(t) * 0.35 + crackle(t) * 0.7 * jumps(t)) * (0.15 + 0.85 * (t / 1.1) ** 1.5);
    },
  },
  'rail-fires': {
    seconds: 2.8,
    make: () => {
      const crack = hiss(318, slide(14000, 2600, 0.12));
      const boom = tone((t) => 170 * Math.exp(-t * 7) + 26);
      const zap = tone(slide(2400, 90, 0.35), buzz);
      const thunder = hiss(319, (t) => 160 + 1100 * Math.exp(-t * 3));
      return (t) => crack(t) * 1.4 * fade(t, 0.06) + boom(t) * 1.1 * fade(t, 0.4) + zap(t) * 0.35 * fade(t, 0.13) + thunder(t) * 1.5 * fade(t, 0.75);
    },
  },
  'mech-laser': {
    seconds: 1,
    loop: true,
    make: () => {
      const low = tone((t) => 70 + 3 * Math.sin(t * Math.PI * 2 * 9), buzz);
      const mid = tone(steady(211), buzz);
      const high = tone((t) => 940 + 24 * Math.sin(t * Math.PI * 2 * 13));
      const burn = hiss(320, steady(3600));
      return (t) => low(t) * 0.5 + mid(t) * 0.22 + high(t) * 0.12 + burn(t) * 0.6;
    },
  },
  // Somebody mumbles a few syllables. The game plays it higher or lower for each voice.
  'person-talks': {
    seconds: 0.75,
    make: () => {
      const syllables = [[0, 150], [0.14, 185], [0.27, 165], [0.42, 200], [0.55, 140]];
      const throat = tone((t) => syllables.findLast(([start]) => t >= start)[1] * (1 + 0.04 * Math.sin(t * 40)), buzz);
      const mouth = tone((t) => 520 + 260 * Math.sin(t * 23));
      const breath = hiss(331, steady(1800));
      return (t) => {
        const since = t - syllables.findLast(([start]) => t >= start)[0];
        const open = Math.min(1, since * 60) * Math.exp(-since / 0.07);
        return (throat(t) * (0.55 + 0.45 * mouth(t)) + breath(t) * 0.12) * open;
      };
    },
  },
  'quest-starts': {
    seconds: 1,
    make: () => {
      const notes = [392, 587.3].map((pitch, i) => ({ bell: clang(pitch, 0.5), start: i * 0.13 }));
      return (t) => notes.reduce((sum, { bell, start }) => sum + bell(t, start), 0);
    },
  },
  'quest-step': {
    seconds: 0.9,
    make: () => {
      const notes = [659.3, 880, 1318.5].map((pitch, i) => ({ sound: tone(steady(pitch)), start: i * 0.06 }));
      const sparkle = hiss(332, steady(9000));
      return (t) => notes.reduce((sum, { sound, start }) => sum + sound(t) * fade(t, 0.22, start), 0) + sparkle(t) * 0.3 * fade(t, 0.12);
    },
  },
  'quest-done': {
    seconds: 2.4,
    make: () => {
      const notes = [392, 493.9, 587.3, 784].map((pitch, i) => ({ bell: clang(pitch, 0.8), warm: tone(steady(pitch / 2)), start: i * 0.13 }));
      return (t) => notes.reduce((sum, { bell, warm, start }) => sum + bell(t, start) * 0.4 + warm(t) * 0.3 * fade(t, 0.7, start), 0);
    },
  },
  // The last boss, and everyone who watches it.
  'mech-hurt': {
    seconds: 0.9,
    make: () => {
      const plate = clang(210, 0.3);
      const deep = tone(slide(120, 38, 0.3));
      const crunch = hiss(401, slide(3400, 300, 0.4));
      return (t) => plate(t) * 0.6 + deep(t) * fade(t, 0.2) + crunch(t) * fade(t, 0.13) * 0.8;
    },
  },
  'mech-breaks': {
    seconds: 3,
    make: () => {
      const falls = tone(slide(300, 28, 1.6), buzz);
      const plate = clang(120, 0.8);
      const boom = hiss(402, slide(1800, 90, 1.4));
      return (t) => falls(t) * fade(t, 0.7) * 0.5 + plate(t, 0) * 0.5 + boom(t) * (fade(t, 0.4) + 0.8 * fade(t, 0.6, 1.3));
    },
  },
  'mech-repairs': {
    seconds: 1.6,
    make: () => {
      const ratchet = hiss(403, steady(3200));
      const rising = tone(slide(220, 660, 1.1));
      const ring = clang(740, 0.4);
      return (t) => ratchet(t) * fade((t % 0.13), 0.02) * (t < 0.9 ? 1 : 0) + rising(t) * 0.35 * swell(t, 1.4) + ring(t, 0.95) * 0.6;
    },
  },
  'crown-step': {
    seconds: 0.9,
    make: () => {
      const thud = tone(slide(75, 26, 0.3));
      const sand = hiss(404, slide(900, 160, 0.4));
      const plate = clang(95, 0.16);
      return (t) => thud(t) * fade(t, 0.2) + sand(t) * fade(t, 0.17) * 0.8 + plate(t, 0.03) * 0.25;
    },
  },
  'crown-winds': {
    seconds: 1.1,
    make: () => {
      const works = tone((t) => 60 + 130 * t, buzz);
      const steam = hiss(405, (t) => 500 + 2400 * t);
      return (t) => works(t) * 0.35 * swell(t, 1.1) + steam(t) * 0.5 * swell(t, 1.05);
    },
  },
  'crown-charges': {
    seconds: 2.2,
    make: () => {
      const horn = tone((t) => 92 + 10 * Math.min(1, t * 4), buzz);
      const second = tone((t) => 138 + 14 * Math.min(1, t * 4), buzz);
      const steam = hiss(406, (t) => 400 + 1800 * t);
      return (t) => (horn(t) * 0.45 + second(t) * 0.3) * swell(t, 1.5) + steam(t) * 0.55 * swell(t, 2.1);
    },
  },
  'crown-crashes': {
    seconds: 2.2,
    make: () => {
      const wall = tone(slide(95, 22, 0.6));
      const plates = [clang(150, 0.7), clang(217, 0.5), clang(98, 0.9)];
      const rubble = hiss(407, slide(2600, 200, 1.4));
      return (t) => wall(t) * fade(t, 0.4) + plates.reduce((sum, plate, i) => sum + plate(t, i * 0.13) * 0.3, 0) + rubble(t) * fade(t, 0.45) * 0.9;
    },
  },
  'crown-smash': {
    seconds: 2,
    make: () => {
      const hit = tone(slide(130, 20, 0.7));
      const head = clang(74, 0.7);
      const sand = hiss(408, slide(2200, 110, 1));
      return (t) => hit(t) * fade(t, 0.45) * 1.2 + head(t) * 0.4 + sand(t) * fade(t, 0.35);
    },
  },
  'crown-swing': {
    seconds: 0.9,
    make: () => {
      const air = hiss(409, (t) => 180 + 1300 * swell(t, 0.7));
      const low = tone((t) => 50 + 45 * swell(t, 0.7), buzz);
      return (t) => (air(t) * 1.1 + low(t) * 0.25) * swell(t, 0.8);
    },
  },
  'crown-fires': {
    seconds: 0.8,
    make: () => {
      const shot = tone(slide(210, 45, 0.2), buzz);
      const horn = tone(slide(420, 300, 0.3), buzz);
      const smoke = hiss(410, slide(3800, 300, 0.4));
      return (t) => shot(t) * fade(t, 0.12) * 0.8 + horn(t) * fade(t, 0.1) * 0.25 + smoke(t) * fade(t, 0.16);
    },
  },
  'crown-shell-lands': {
    seconds: 1.3,
    make: () => {
      const boom = tone(slide(110, 26, 0.4));
      const blast = hiss(411, slide(3200, 130, 0.7));
      return (t) => boom(t) * fade(t, 0.25) + blast(t) * fade(t, 0.24) * 1.1;
    },
  },
  'crown-throws': {
    seconds: 0.8,
    make: () => {
      const chain = hiss(412, steady(5200));
      const air = hiss(413, (t) => 400 + 2200 * swell(t, 0.6));
      return (t) => chain(t) * fade(t % 0.045, 0.012) * 0.8 * fade(t, 0.5) + air(t) * swell(t, 0.7);
    },
  },
  'crown-clang': {
    seconds: 1,
    make: () => {
      const plate = clang(260, 0.4);
      const low = clang(131, 0.3);
      return (t) => plate(t) * 0.7 + low(t) * 0.5;
    },
  },
  'crown-leaps': {
    seconds: 1.8,
    make: () => {
      const jets = hiss(414, slide(500, 3000, 0.9));
      const roar = tone(slide(48, 105, 1), buzz);
      return (t) => (jets(t) * 1.1 + roar(t) * 0.35) * fade(t, 0.7) * Math.min(1, t * 20);
    },
  },
  'crown-lands': {
    seconds: 2.4,
    make: () => {
      const hit = tone(slide(105, 17, 0.9));
      const plates = clang(88, 0.8);
      const sand = hiss(415, slide(1700, 90, 1.3));
      return (t) => hit(t) * fade(t, 0.55) * 1.3 + plates(t) * 0.35 + sand(t) * fade(t, 0.5);
    },
  },
  'crown-slash': {
    seconds: 0.6,
    make: () => {
      const blade = hiss(416, (t) => 900 + 5200 * swell(t, 0.35));
      const ring = tone(slide(1700, 900, 0.4));
      return (t) => blade(t) * swell(t, 0.42) * 1.2 + ring(t) * 0.14 * fade(t, 0.16);
    },
  },
  'crown-beam': {
    seconds: 3.3,
    make: () => {
      const jet = hiss(417, (t) => 2600 + 700 * Math.sin(t * 21));
      const low = tone((t) => 64 + 5 * Math.sin(t * 17), buzz);
      const starts = tone(slide(900, 120, 0.4), buzz);
      return (t) => (jet(t) + low(t) * 0.5) * Math.min(1, t * 12) * Math.min(1, Math.max(0, 3.1 - t) * 4) + starts(t) * fade(t, 0.12) * 0.6;
    },
  },
  'crown-opens': {
    seconds: 1.8,
    make: () => {
      const grind = tone((t) => 44 + 6 * Math.sin(t * 30), buzz);
      const steam = hiss(418, slide(2800, 700, 1.4));
      const bolt = clang(170, 0.3);
      return (t) => bolt(t) * 0.6 + grind(t) * 0.45 * swell(t, 1.7) + steam(t) * 0.5 * fade(t, 0.6);
    },
  },
  'crown-rises': {
    seconds: 3.8,
    make: () => {
      const lift = tone((t) => 30 + 10 * t, buzz);
      const chain = hiss(419, steady(2600));
      const deep = hiss(420, steady(240));
      return (t) => (lift(t) * 0.5 + deep(t) * 1.3 + chain(t) * fade(t % 0.16, 0.03) * 0.6) * Math.min(1, t * 3) * Math.min(1, Math.max(0, 3.7 - t) * 3);
    },
  },
  'crown-lights': {
    seconds: 1.2,
    make: () => {
      const hum = tone(slide(70, 280, 0.7), buzz);
      const spark = hiss(421, steady(7000));
      return (t) => hum(t) * 0.5 * swell(t, 1.2) + spark(t) * (fade(t, 0.04) + 0.7 * fade(t, 0.04, 0.17));
    },
  },
  // Its trumpets and its boiler together.
  'crown-roar': {
    seconds: 3,
    make: () => {
      const trumpets = [87, 131, 174, 262].map((pitch) => tone((t) => pitch * (1 + 0.03 * Math.sin(t * 33) - 0.12 * Math.max(0, t - 1.7)), buzz));
      const steam = hiss(422, (t) => 700 + 2200 * swell(t, 2.6));
      return (t) => (trumpets.reduce((sum, horn) => sum + horn(t), 0) * 0.24 + steam(t) * 0.9) * Math.min(1, t * 9) * Math.min(1, Math.max(0, 2.9 - t) * 1.6);
    },
  },
  'crown-steam': {
    seconds: 1.8,
    make: () => {
      const jet = hiss(423, slide(6500, 1800, 1.5));
      const whistle = tone((t) => 1250 + 30 * Math.sin(t * 40));
      return (t) => (jet(t) + whistle(t) * 0.12) * Math.min(1, t * 14) * fade(t, 0.8);
    },
  },
  'crown-bursts': {
    seconds: 2.2,
    make: () => {
      const boom = tone(slide(160, 24, 0.5));
      const plates = [clang(190, 0.6), clang(283, 0.5), clang(141, 0.8), clang(377, 0.4)];
      const blast = hiss(424, slide(6000, 260, 0.9));
      return (t) => boom(t) * fade(t, 0.3) + plates.reduce((sum, plate, i) => sum + plate(t, 0.05 + i * 0.21) * 0.3, 0) + blast(t) * fade(t, 0.3);
    },
  },
  'crown-ignites': {
    seconds: 2.4,
    make: () => {
      const flame = hiss(425, slide(300, 2600, 0.7));
      const swells = tone(slide(38, 118, 0.9), buzz);
      return (t) => (flame(t) * 1.2 + swells(t) * 0.5) * Math.min(1, t * 5) * fade(t, 1.1);
    },
  },
  'crown-pierced': {
    seconds: 2,
    make: () => {
      const blade = hiss(426, slide(9000, 1500, 0.5));
      const plate = clang(330, 0.6);
      const breaks = tone(slide(240, 40, 0.8), buzz);
      return (t) => blade(t) * fade(t, 0.2) * 1.1 + plate(t, 0.04) * 0.6 + breaks(t) * fade(t, 0.4) * 0.5;
    },
  },
  'crown-chokes': {
    seconds: 0.8,
    make: () => {
      const puff = hiss(427, slide(1100, 180, 0.5));
      const pipe = tone(slide(150, 62, 0.5), buzz);
      return (t) => puff(t) * fade(t, 0.18) * 1.2 + pipe(t) * fade(t, 0.16) * 0.4;
    },
  },
  'crown-explodes': {
    seconds: 5,
    make: () => {
      const boom = tone(slide(120, 13, 1.8));
      const blast = hiss(428, slide(5000, 70, 2.6));
      const second = hiss(429, slide(1500, 60, 2));
      const plates = [clang(83, 1.4), clang(131, 1), clang(207, 0.8)];
      return (t) => boom(t) * fade(t, 1.1) * 1.3 + blast(t) * fade(t, 0.8) * 1.2 + second(t) * fade(t, 1.3, 0.35) + plates.reduce((sum, plate, i) => sum + plate(t, 0.6 + i * 0.5) * 0.22, 0);
    },
  },
  'pistons-rise': {
    seconds: 0.8,
    make: () => {
      const rod = clang(180, 0.2);
      const steam = hiss(430, slide(5200, 900, 0.4));
      const thump = tone(slide(130, 40, 0.15));
      return (t) => thump(t) * fade(t, 0.1) + rod(t, 0.05) * 0.45 + steam(t) * fade(t, 0.15) * 0.8;
    },
  },
  // Thousands of voices: noise in the pitches of vowels, and some whistles.
  'crowd-cheers': {
    seconds: 4.2,
    make: () => {
      const voices = hiss(431, (t) => 900 + 500 * swell(t, 3.6));
      const low = hiss(432, steady(380));
      const calls = [310, 392, 466, 523].map((pitch, i) => tone((t) => pitch * (1 + 0.05 * Math.sin(t * (5 + i) + i))));
      const whistle = tone((t) => 2100 + 500 * Math.sin(t * 6));
      return (t) => {
        const loud = Math.min(1, t * 1.8) * Math.min(1, Math.max(0, 4.1 - t) * 0.55);
        const flutters = 0.8 + 0.2 * Math.sin(t * 23) * Math.sin(t * 7.1);
        return (voices(t) * 1.3 * flutters + low(t) * 0.8 + calls.reduce((sum, call, i) => sum + call(t) * (0.5 + 0.5 * Math.sin(t * (3.1 + i * 0.7) + i * 2)), 0) * 0.05 + whistle(t) * 0.05 * swell(Math.max(0, t - 1), 0.7)) * loud;
      };
    },
  },
};

function render({ seconds, make, loop }) {
  const next = make();
  const length = Math.round(seconds * RATE);
  // A loop fades its start into what would have come after its end, so no click is heard.
  const overlap = loop ? Math.round(0.1 * RATE) : 0;
  const all = Array.from({ length: length + overlap }, (_, i) => next(i / RATE));
  const samples = all.slice(0, length);
  for (let i = 0; i < overlap; i++) {
    const share = i / overlap;
    samples[i] = all[i] * share + all[length + i] * (1 - share);
  }
  if (!loop) {
    const tail = Math.round(0.02 * RATE);
    for (let i = 0; i < tail; i++) samples[length - 1 - i] *= i / tail;
  }
  const loudest = samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
  return samples.map((sample) => (sample / loudest) * 0.9);
}

/** Packs samples from -1 to 1 into a .wav file. */
function encodeWav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((sample, i) => data.writeInt16LE(Math.round(sample * 32767), i * 2));
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // uncompressed
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

const replaceAt = process.argv.indexOf('--replace');
const toReplace = replaceAt < 0 ? [] : process.argv.slice(replaceAt + 1);

mkdirSync(outputDir, { recursive: true });
for (const [name, sound] of Object.entries(sounds)) {
  const file = join(outputDir, `${name}.wav`);
  if (existsSync(file) && !toReplace.includes(name)) {
    console.log(`kept    ${name}.wav`);
  } else {
    writeFileSync(file, encodeWav(render(sound)));
    console.log(`created ${name}.wav`);
  }
}
