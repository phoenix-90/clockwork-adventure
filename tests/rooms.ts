import { readFileSync } from 'node:fs';
import type { LevelFiles } from '../src/world/Levels';
import { completeRoom, joinField, practiseIn, type FieldFile, type PieceFile, type PracticeFile, type RoomData, type RoomFile, type ShuffleData } from '../src/world/roomData';
import { drawMix, joinPieces } from '../src/world/shuffle';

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

/**
 * Some of the mixes of a level, always the same ones. Most levels have more than a million, so no test can take all of
 * them.
 */
export function someMixes(shuffle: Pick<ShuffleData, 'pick' | 'pieces'>, count: number): string[][] {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, () => drawMix(shuffle, null, random));
}

/** A short mix with this piece and another one. It is the first or the second of them. The end needs the whole level below it. */
export function mixWith(name: string, piece: string, at: 0 | 1 = 0): string[] {
  const shuffle = readLevel(name).room.shuffle!;
  const other = Object.values(shuffle.pieces).flat().find((each) => each !== piece)!;
  if (piece === shuffle.end) return shuffle.usual;
  if (piece === 'start') return [other, shuffle.usual.find((each) => each !== other)!];
  return at === 0 ? [piece, other] : [other, piece];
}

/**
 * Some mixes of a level, in which every piece comes first, comes last, and is also at an odd and at an even place, where it
 * can be turned around. Playing through many more of them would take too long.
 */
export function coveringMixes(name: string): string[][] {
  const { shuffle } = readLevel(name).room;
  if (!shuffle) return [[]];
  const names = Object.values(shuffle.pieces).flat();
  const facts = (mix: string[]) => [`first ${mix[0]}`, `last ${mix.at(-1)}`, ...mix.map((piece, i) => `${i % 2} ${piece}`)];
  const left = new Set(names.flatMap((piece) => [`first ${piece}`, `last ${piece}`, `0 ${piece}`, `1 ${piece}`]));
  const all = someMixes(shuffle, 4000);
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
