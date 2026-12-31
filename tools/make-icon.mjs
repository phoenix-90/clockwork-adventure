/** Draws the icon of the desktop app: a brass cog with a glowing core. Run: node tools/make-icon.mjs */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from './png.mjs';

const SIZE = 256;
const SAMPLES = 4;
const TEETH = 10;
const DARK = [30, 22, 16];
const BRASS = [206, 146, 62];
const EDGE = [122, 78, 34];
const CORE = [92, 226, 255];

const mix = (a, b, amount) => a.map((channel, i) => channel + (b[i] - channel) * amount);

/** The colour at a point, with the middle of the picture at 0, 0 and its sides at -1 and 1. */
function colorAt(x, y) {
  const far = Math.hypot(x, y);
  const angle = Math.atan2(y, x);
  const tooth = Math.cos(angle * TEETH) > 0;
  const rim = tooth ? 0.92 : 0.74;
  if (far > rim) return DARK;
  if (far < 0.24) return mix([235, 253, 255], CORE, far / 0.24);
  if (far < 0.31) return EDGE;
  // Six spokes with flat shading, like the low-poly metal in the game.
  const spoke = Math.abs(Math.sin(angle * 3)) * far < 0.17;
  if (far > 0.38 && far < 0.54 && !spoke) return mix(DARK, CORE, 0.25 * (1 - far));
  if (far > rim - 0.05) return EDGE;
  const facet = Math.floor(((angle + Math.PI) / (2 * Math.PI)) * TEETH * 2);
  const light = 0.82 + 0.26 * Math.cos(((facet + 0.5) / (TEETH * 2)) * 2 * Math.PI - Math.PI / 4);
  return BRASS.map((channel) => channel * light);
}

/** The average of several points in a pixel, for smooth edges. */
function pixelAt(px, py) {
  const sum = [0, 0, 0];
  for (let i = 0; i < SAMPLES * SAMPLES; i++) {
    const x = ((px + ((i % SAMPLES) + 0.5) / SAMPLES) / SIZE) * 2 - 1;
    const y = ((py + (Math.floor(i / SAMPLES) + 0.5) / SAMPLES) / SIZE) * 2 - 1;
    colorAt(x, y).forEach((channel, c) => (sum[c] += channel));
  }
  return sum.map((channel) => channel / (SAMPLES * SAMPLES));
}

/** An .ico file with one picture in it. */
function encodeIcon(png) {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(1, 2); // an icon
  header.writeUInt16LE(1, 4); // one picture; its width and height of 0 mean 256
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(24, 12); // bits per pixel
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(header.length, 18);
  return Buffer.concat([header, png]);
}

const png = encodePng(SIZE, pixelAt);
writeFileSync(resolve(import.meta.dirname, '../desktop/icon.ico'), encodeIcon(png));
if (process.argv[2]) writeFileSync(process.argv[2], png);
