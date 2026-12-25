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
  const loudest = Math.max(...samples.map(Math.abs));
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
