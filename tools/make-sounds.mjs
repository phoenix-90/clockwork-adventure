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
