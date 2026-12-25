// Creates the rooms of the three levels in assets/rooms.
// Existing files are kept, so changes made by hand are never overwritten.
// Run with: node tools/make-rooms.mjs
// To make one again: node tools/make-rooms.mjs --replace factory
// To make the samples of the levels in the sandbox again: node tools/make-rooms.mjs --replace samples
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAirships } from './rooms/airships.mjs';
import { buildFactory } from './rooms/factory.mjs';
import { replaceEnds } from './rooms/replaceEnds.mjs';
import { buildSamples } from './rooms/samples.mjs';
import { buildTemple } from './rooms/temple.mjs';

const outputDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'rooms');
const rooms = { factory: buildFactory, airships: buildAirships, temple: buildTemple };

const replaceAt = process.argv.indexOf('--replace');
const toReplace = replaceAt < 0 ? [] : process.argv.slice(replaceAt + 1);

for (const [name, build] of Object.entries(rooms)) {
  const file = join(outputDir, `${name}.json`);
  if (existsSync(file) && !toReplace.includes(name)) {
    console.log(`kept    ${name}.json`);
  } else {
    writeFileSync(file, build().toJson());
    console.log(`created ${name}.json`);
  }
}

// The rest of the sandbox was made by hand, so only the samples in it are replaced.
if (toReplace.includes('samples')) {
  const file = join(outputDir, 'sandbox.json');
  writeFileSync(file, replaceEnds(readFileSync(file, 'utf8'), buildSamples()));
  console.log('changed sandbox.json');
}
