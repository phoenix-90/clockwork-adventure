import type { PieceFile, RoomData, RoomFile, ShuffleData, Triple } from './roomData';

/** Every second piece can be put in place turned around, or as in a mirror that swaps left and right. */
export type Flip = 'turned' | 'mirrored';

/** Any part of a room. Which of these fields it has depends on the list that it is in. */
interface Part {
  at?: Triple;
  to?: Triple;
  moveTo?: Triple;
  hides?: Triple;
  perches?: Triple[];
  push?: Triple;
  speed?: [x: number, z: number];
  turn?: number | Triple;
  spin?: number;
  along?: 'x' | 'z';
  readable?: Triple;
}
type Lists = Record<string, unknown>;

export interface Place {
  name: string;
  /** Where you come in. */
  at: Triple;
  flip: Flip | undefined;
}

/** What the door at the end needs when it needs whatever the pieces of this round have. */
const ALL_OF_THEM = '@pieces';

/** Picks the pieces of a level for a new round, in a random order. It is never the same as `last`. */
export function drawMix({ pick, pieces }: Pick<ShuffleData, 'pick' | 'pieces'>, last: readonly string[] | null = null, random: () => number = Math.random): string[] {
  // A level that only has one mix would never get another.
  for (let tries = 1; ; tries++) {
    const mix = shuffled(Object.entries(pick).flatMap(([kind, count]) => shuffled(pieces[kind], random).slice(0, count)), random);
    if (tries > 50 || mix.join() !== last?.join()) return mix;
  }
}

/** Every mix that a level can have. */
export function allMixes({ pick, pieces }: Pick<ShuffleData, 'pick' | 'pieces'>): string[][] {
  const chosen = Object.entries(pick).reduce<string[][]>(
    (sets, [kind, count]) => sets.flatMap((set) => subsets(pieces[kind], count).map((more) => [...set, ...more])),
    [[]],
  );
  return chosen.flatMap(orders);
}

/** Where each piece of a mix, and then the end of the level, was put. */
export function placesOf({ from, flip, end }: ShuffleData, mix: readonly string[], files: Readonly<Record<string, PieceFile>>): Place[] {
  const places: Place[] = [];
  let at = from;
  mix.forEach((name, i) => {
    const place = { name, at, flip: i % 2 === 1 ? flip : undefined };
    places.push(place);
    at = add(at, flipped(files[name].end, place.flip));
  });
  return [...places, { name: end, at, flip: undefined }];
}

/** Puts a level together: its start, the pieces of `mix` one after the other, and its end. */
export function joinPieces(room: RoomFile, mix: readonly string[], files: Readonly<Record<string, PieceFile>>): RoomFile {
  const { shuffle, ...start } = room;
  if (!shuffle) return room;
  const joined: Lists = { ...start };
  const locks = mix.flatMap((name) => files[name].opens ?? []);
  // The end is never turned around, so a level with a flip needs an even number of pieces before it.
  for (const { name, at, flip } of placesOf(shuffle, mix, files)) {
    addTo(joined, files[name], at, flip);
    const { exit } = files[name];
    if (exit) joined.exit = movePart('exit', exit, at);
  }
  const result = joined as unknown as RoomFile;
  result.doors = result.doors
    ?.map((door) => (door.switches ? { ...door, switches: door.switches.flatMap((name) => (name === ALL_OF_THEM ? locks : name)) } : door))
    // If no piece of this round has a switch, there is nothing to keep it shut.
    .filter(({ switches }) => switches?.length !== 0);
  return result;
}

function addTo(joined: Lists, lists: object, by: Triple, flip?: Flip): void {
  for (const [name, parts] of Object.entries(lists)) {
    if (!Array.isArray(parts) || name === 'opens') continue;
    joined[name] = [...((joined[name] as unknown[]) ?? []), ...parts.map((part: Part) => movePart(name as keyof RoomData, part, by, flip))];
  }
}

/** Puts one part of a room somewhere else. `list` is where it belongs in the room file. */
export function movePart<T extends Part>(list: string, part: T, by: Triple, flip?: Flip): T {
  const moved: Part = { ...part };
  const place = (at: Triple) => add(flipped(at, flip), by);
  if (part.at) moved.at = place(part.at);
  if (part.to) moved.to = place(part.to);
  if (part.moveTo) moved.moveTo = place(part.moveTo);
  if (part.hides) moved.hides = place(part.hides);
  if (part.perches) moved.perches = part.perches.map(place);
  if (part.readable) moved.readable = place(part.readable);
  if (!flip) return moved as T;

  if (part.push) moved.push = flipped(part.push, flip);
  if (part.speed) moved.speed = [-part.speed[0], flip === 'turned' ? -part.speed[1] : part.speed[1]];
  moved.turn = flippedTurn(list, part.turn, flip);
  if (moved.turn === undefined) delete moved.turn;
  if (part.spin !== undefined && spinsOtherWay(list, part, flip)) moved.spin = -part.spin;
  if (flip === 'mirrored' && part.at && part.readable) {
    // Numbers on a clock must not be mirrored, so only the whole clock moves over to the other side.
    const middle = moved.readable!;
    moved.at = [middle[0] + part.at[0] - part.readable[0], moved.at![1], moved.at![2]];
    moved.turn = part.turn;
  }
  return moved as T;
}

const add = (a: Triple, b: Triple): Triple => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

export function flipped([x, y, z]: Triple, flip?: Flip): Triple {
  if (!flip) return [x, y, z];
  return flip === 'turned' ? [-x, y, -z] : [-x, y, z];
}

/** These look somewhere even if their file does not say where. */
const LOOKS_AHEAD = ['switches', 'shops', 'workbenches', 'enemies', 'signs', 'targets', 'clockHands', 'cogs', 'propellers', 'rings'];

function flippedTurn(list: string, turn: number | Triple | undefined, flip: Flip): number | Triple | undefined {
  if (flip === 'mirrored') return typeof turn === 'object' ? [turn[0], -turn[1], -turn[2]] : turn && -turn;
  if (typeof turn === 'object') return [-turn[0], turn[1] + 180, turn[2]];
  if (turn !== undefined) return turn + 180;
  if (!LOOKS_AHEAD.includes(list)) return undefined;
  return ['cogs', 'propellers', 'rings'].includes(list) ? [0, 180, 0] : 180;
}

/** Cogs turn around an axis of their own, which was turned along with them. The others turn around one of the room. */
function spinsOtherWay(list: string, { along }: Part, flip: Flip): boolean {
  if (list === 'wheels') return flip === 'turned' || along === 'x';
  return flip === 'mirrored';
}

function shuffled<T>(all: readonly T[], random: () => number): T[] {
  const left = [...all];
  return all.map(() => left.splice(Math.floor(random() * left.length), 1)[0]);
}

function subsets<T>(all: readonly T[], count: number): T[][] {
  if (count === 0) return [[]];
  return all.flatMap((first, i) => subsets(all.slice(i + 1), count - 1).map((others) => [first, ...others]));
}

function orders<T>(all: readonly T[]): T[][] {
  if (all.length < 2) return [[...all]];
  return all.flatMap((first, i) => orders([...all.slice(0, i), ...all.slice(i + 1)]).map((others) => [first, ...others]));
}
