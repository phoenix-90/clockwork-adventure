// Creates the placeholder textures in assets/textures.
// Existing files are kept, so hand-painted textures are never overwritten.
// Run with: node tools/make-textures.mjs
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';

const SIZE = 32;
const outputDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'textures');

function pngChunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const chunk = Buffer.alloc(body.length + 8);
  chunk.writeUInt32BE(data.length, 0);
  body.copy(chunk, 4);
  chunk.writeUInt32BE(crc32(body), body.length + 4);
  return chunk;
}

function encodePng(pixelAt) {
  const rows = Buffer.alloc(SIZE * (SIZE * 3 + 1));
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const offset = y * (SIZE * 3 + 1) + 1 + x * 3;
      pixelAt(x, y).forEach((value, i) => {
        rows[offset + i] = Math.max(0, Math.min(255, Math.round(value)));
      });
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(SIZE, 0);
  header.writeUInt32BE(SIZE, 4);
  header[8] = 8; // bits per channel
  header[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(rows)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Repeatable pseudo-random number from 0 to 1 for a pixel. */
function noise(x, y, seed) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

const shade = (color, amount) => color.map((channel) => channel * amount);

/** Metal plates with a dark seam, a light top edge and rivets in the corners. */
function plates(color, plateSize, seed) {
  return (x, y) => {
    const px = x % plateSize;
    const py = y % plateSize;
    let light = 0.88 + noise(x, y, seed) * 0.16;
    light *= 0.93 + noise(Math.floor(x / plateSize), Math.floor(y / plateSize), seed + 1) * 0.14;
    if (px === 0 || py === 0) light *= 0.5;
    else if (px === 1 || py === 1) light *= 1.2;
    const nearEdge = (p) => p === 3 || p === plateSize - 3;
    if (nearEdge(px) && nearEdge(py)) light *= 1.45;
    return shade(color, light);
  };
}

function bricks(color, seed) {
  return (x, y) => {
    const row = Math.floor(y / 8);
    const shifted = (x + (row % 2) * 8) % SIZE;
    if (y % 8 === 0 || shifted % 16 === 0) return shade([62, 52, 48], 0.9 + noise(x, y, seed) * 0.2);
    const brick = noise(Math.floor(shifted / 16), row, seed);
    return shade(color, 0.72 + brick * 0.35 + noise(x, y, seed) * 0.14);
  };
}

function planks(color, seed) {
  return (x, y) => {
    const board = Math.floor(y / 8);
    if (y % 8 === 0) return shade(color, 0.4);
    const grain = noise(Math.floor(x / 5), y, seed) * 0.2;
    return shade(color, 0.72 + noise(board, 0, seed) * 0.25 + grain);
  };
}

function molten(seed) {
  return (x, y) => {
    const wave = Math.sin((x * Math.PI * 4) / SIZE) + Math.sin((y * Math.PI * 4) / SIZE);
    const heat = 0.55 + wave * 0.15 + noise(Math.floor(x / 2), Math.floor(y / 2), seed) * 0.3;
    return [255 * Math.min(1, heat + 0.35), 150 * heat, 30 * heat];
  };
}

const textures = {
  'brass.png': plates([190, 142, 62], 16, 1),
  'iron.png': plates([92, 94, 102], 32, 2),
  'copper.png': plates([176, 96, 62], 16, 3),
  'brick.png': bricks([134, 74, 56], 4),
  'planks.png': planks([128, 88, 54], 5),
  'molten.png': molten(6),
};

mkdirSync(outputDir, { recursive: true });
for (const [name, pixelAt] of Object.entries(textures)) {
  const file = join(outputDir, name);
  if (existsSync(file)) {
    console.log(`kept    ${name}`);
  } else {
    writeFileSync(file, encodePng(pixelAt));
    console.log(`created ${name}`);
  }
}
