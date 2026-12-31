import { completeRoom, type PieceFile, type RoomData, type RoomFile } from './roomData';
import { drawMix, joinPieces } from './shuffle';

/** The files of one level. `pieces` is empty if it is always the same. */
export interface LevelFiles {
  room: RoomFile;
  pieces: Record<string, PieceFile>;
}

/** Loads a level and all of its pieces. `load` gets a path without its ending, such as 'factory/press-hall'. */
export async function loadLevel(name: string, load: <T>(path: string) => Promise<T>): Promise<LevelFiles> {
  const room = await load<RoomFile>(name);
  const names = room.shuffle ? [...Object.values(room.shuffle.pieces).flat(), room.shuffle.end] : [];
  const pieces = await Promise.all(names.map(async (piece) => [piece, await load<PieceFile>(`${name}/${piece}`)] as const));
  return { room, pieces: Object.fromEntries(pieces) };
}

/** The levels in their order. Each round has other rooms in them. */
export class Levels {
  /** As they are in this round. */
  rooms: RoomData[] = [];
  private mixes: (string[] | null)[];

  constructor(
    private readonly files: readonly LevelFiles[],
    private readonly random: () => number = Math.random,
  ) {
    this.mixes = files.map(() => null);
    this.shuffle();
  }

  /** Call at the start of every round. */
  shuffle(): void {
    this.mixes = this.files.map(({ room }, i) => (room.shuffle ? drawMix(room.shuffle, this.mixes[i], this.random) : null));
    this.rooms = this.files.map(({ room, pieces }, i) => completeRoom(joinPieces(room, this.mixes[i] ?? [], pieces)));
  }
}
