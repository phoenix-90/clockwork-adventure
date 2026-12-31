// Creates the rooms of the levels, and the open field of the sandbox, in assets/rooms.
// Existing files are kept, so changes made by hand are never overwritten.
// Run with: node tools/make-rooms.mjs
// To make one again, with all of its pieces: node tools/make-rooms.mjs --replace factory
// To make the samples of the levels in the sandbox again: node tools/make-rooms.mjs --replace samples
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAirships } from './rooms/airships.mjs';
import { buildBrassColosseum } from './rooms/brassColosseum.mjs';
import { buildBridge } from './rooms/bridge.mjs';
import { buildDial } from './rooms/dial.mjs';
import { buildExpress } from './rooms/express.mjs';
import { buildFactory } from './rooms/factory.mjs';
import { buildField } from './rooms/field.mjs';
import { replaceEnds } from './rooms/replaceEnds.mjs';
import { buildSamples } from './rooms/samples.mjs';
import { buildSkyclock } from './rooms/skyclock.mjs';
import { buildTemple } from './rooms/temple.mjs';
import { buildVillage } from './rooms/village.mjs';

const outputDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'rooms');
const rooms = { factory: buildFactory, airships: buildAirships, temple: buildTemple, bridge: buildBridge, village: buildVillage, skyclock: buildSkyclock, dial: buildDial, express: buildExpress, colosseum: buildBrassColosseum, field: buildField };

const replaceAt = process.argv.indexOf('--replace');
const toReplace = replaceAt < 0 ? [] : process.argv.slice(replaceAt + 1);

for (const [name, build] of Object.entries(rooms)) {
  const room = build();
  write(name, name, room);
  // The pieces of a level with random rooms are in a folder of their own.
  if (room.pieces) mkdirSync(join(outputDir, name), { recursive: true });
  for (const [piece, part] of Object.entries(room.pieces ?? {})) write(name, `${name}/${piece}`, part);
}

function write(level, path, room) {
  const file = join(outputDir, `${path}.json`);
  if (existsSync(file) && !toReplace.includes(level)) {
    console.log(`kept    ${path}.json`);
    return;
  }
  writeFileSync(file, room.toJson());
  console.log(`created ${path}.json`);
}

// The rest of the sandbox was made by hand, so only the samples in it are replaced.
if (toReplace.includes('samples')) {
  const file = join(outputDir, 'sandbox.json');
  writeFileSync(file, replaceEnds(readFileSync(file, 'utf8'), buildSamples()));
  console.log('changed sandbox.json');
}
