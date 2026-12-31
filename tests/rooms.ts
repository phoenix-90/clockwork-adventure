import { readFileSync } from 'node:fs';
import type { LevelFiles } from '../src/world/Levels';
import { completeRoom, joinField, practiseIn, type FieldFile, type PieceFile, type PracticeFile, type RoomData, type RoomFile } from '../src/world/roomData';
import { allMixes, joinPieces } from '../src/world/shuffle';

export const readAsset = <T>(path: string) => JSON.parse(readFileSync(`assets/${path}`, 'utf8')) as T;

const order = readAsset<{ levels: string[]; sandbox: string; field: string; practice: string }>('data/levels.json');
export const LEVELS = order.levels;
export const SANDBOX = order.sandbox;

export const FIELD = order.field;

export function readLevel(name: string): LevelFiles {
  const room = readAsset<RoomFile>(`rooms/${name}.json`);
  const names = room.shuffle ? [...Object.values(room.shuffle.pieces).flat(), room.shuffle.end] : [];
  return { room, pieces: Object.fromEntries(names.map((piece) => [piece, readAsset<PieceFile>(`rooms/${name}/${piece}.json`)])) };
}

/** A room as it is played. A level with random rooms gets its usual ones, or those of `mix`. */
export function readRoom(name: string, mix?: readonly string[]): RoomData {
  const { room, pieces } = readLevel(name);
  return completeRoom(joinPieces(room, mix ?? room.shuffle?.usual ?? [], pieces));
}

/** The levels with random rooms. */
export const SHUFFLED = LEVELS.filter((name) => readLevel(name).room.shuffle);

/** A mix of a level that has this piece, and has it first or second. */
export function mixWith(name: string, piece: string, at: 0 | 1 = 0): string[] {
  const { shuffle } = readLevel(name).room;
  // The start and the end are in all of them.
  return allMixes(shuffle!).find((mix) => mix[at] === piece) ?? shuffle!.usual;
}

/**
 * Some mixes of a level, in which every piece is at every place, and next to every other one if possible. The checks of
 * how they fit together take all mixes, but playing through each of them would take too long.
 */
export function coveringMixes(name: string): string[][] {
  const { shuffle } = readLevel(name).room;
  if (!shuffle) return [[]];
  const left = new Set<string>();
  const facts = (mix: string[]) => [...mix.map((piece, i) => `${i} ${piece}`), ...mix.slice(1).map((piece, i) => `${mix[i]} > ${piece}`)];
  const all = allMixes(shuffle);
  for (const mix of all) for (const fact of facts(mix)) left.add(fact);
  const chosen: string[][] = [];
  while (left.size > 0) {
    const news = (mix: string[]) => facts(mix).filter((fact) => left.has(fact)).length;
    const best = all.reduce((a, b) => (news(b) > news(a) ? b : a));
    chosen.push(best);
    for (const fact of facts(best)) left.delete(fact);
  }
  return chosen;
}

/** The last arena as a part of the sandbox. */
export function readPractice(): RoomData {
  const file = readAsset<PracticeFile>(`rooms/${order.practice}.json`);
  return practiseIn(readRoom(file.of), file);
}

/** The sandbox as it is played: together with the open field. */
export const readWholeSandbox = (): RoomData => joinField(readRoom(SANDBOX), readAsset<FieldFile>(`rooms/${FIELD}.json`));
