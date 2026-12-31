import { AssetError } from '../core/assets';

/** Changes one number of a tuning file, or every number in a list. */
export interface NumberChange {
  /** The file and the names inside it, like "weapons.sword.swing.damage". */
  number: string;
  times?: number;
  plus?: number;
}

/** The loaded tuning files that upgrades can change, by the name of the file. */
export type UpgradableTuning = Record<'player' | 'grapple' | 'weapons' | 'rewards', object>;

/** A place where a number is kept, and what the file says. */
interface Spot {
  holder: Record<string, unknown>;
  key: string;
  original: number;
}

/**
 * Changes the numbers of the tuning files in memory, which the rules read in every step. What you
 * keep forever comes first: what you built and then what you got for quests. The upgrades of the round
 * build on that, whatever you got first.
 */
export class TunedNumbers {
  private readonly spots = new Map<string, Spot[]>();
  private forever: readonly NumberChange[] = [];
  private keepsakes: readonly NumberChange[] = [];
  private round: readonly NumberChange[] = [];

  constructor(private readonly tuning: UpgradableTuning) {}

  /** Call for everything that could be changed later. Throws if `file` names a number that does not exist. */
  prepare(file: string, changes: readonly NumberChange[]): void {
    for (const { number } of changes) {
      if (!this.spots.has(number)) this.spots.set(number, findSpots(this.tuning, number, file));
    }
  }

  changeForever(changes: readonly NumberChange[]): void {
    this.forever = changes;
    this.apply();
  }

  changeByKeepsakes(changes: readonly NumberChange[]): void {
    this.keepsakes = changes;
    this.apply();
  }

  changeForRound(changes: readonly NumberChange[]): void {
    this.round = changes;
    this.apply();
  }

  private apply(): void {
    for (const { holder, key, original } of [...this.spots.values()].flat()) holder[key] = original;
    for (const { number, times = 1, plus = 0 } of [...this.forever, ...this.keepsakes, ...this.round]) {
      for (const { holder, key } of this.spots.get(number) ?? []) holder[key] = (holder[key] as number) * times + plus;
    }
  }
}

function findSpots(tuning: UpgradableTuning, path: string, file: string): Spot[] {
  const names = path.split('.');
  const key = names.pop() ?? '';
  let holder: unknown = tuning;
  for (const name of names) holder = isHolder(holder) ? holder[name] : undefined;
  const value = isHolder(holder) ? holder[key] : undefined;
  if (isHolder(holder) && typeof value === 'number') return [{ holder, key, original: value }];
  if (Array.isArray(value) && value.length > 0 && value.every((each) => typeof each === 'number')) {
    const list = value as unknown as Record<string, unknown>;
    return value.map((original: number, i) => ({ holder: list, key: String(i), original }));
  }
  throw new AssetError(`${file} changes "${path}", but there is no such number`);
}

function isHolder(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
