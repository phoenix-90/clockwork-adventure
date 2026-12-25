import type { Triple } from '../world/roomData';
import type { Progress } from './Progress';
import type { NumberChange, TunedNumbers } from './TunedNumbers';

export interface ForeverUpgrade {
  /** What it is saved as. If you change it, players lose what they built. */
  id: string;
  name: string;
  /** What it makes better, to tell the cards apart at a glance. */
  for: 'Body' | 'Potions' | 'Hook' | 'Cogs';
  text: string;
  /** In cogs, for each time that you can build it. */
  prices: number[];
  /** What each time changes. */
  changes: NumberChange[];
}

/** The format of assets/data/workbench.json. */
export interface WorkbenchData {
  upgrades: ForeverUpgrade[];
}

/** Why you cannot build something: you have all of it, or too few cogs. */
export type BuildProblem = 'complete' | 'poor';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

const STORAGE_KEY = 'workbench';
const FILE = 'assets/data/workbench.json';

/** Width, height and depth of what is solid of a workbench that is not turned. */
export const WORKBENCH_SIZE: Triple = [2.2, 2.3, 1.1];

/**
 * Upgrades that stay when a round ends. They are remembered between visits, and nothing in the
 * game takes them away again.
 */
export class Workbench {
  private readonly built: Map<string, number>;
  /** To try out in the sandbox. They are not saved. */
  private readonly tried = new Map<string, number>();

  constructor(
    private readonly data: WorkbenchData,
    private readonly numbers: TunedNumbers,
    private readonly store: Store,
  ) {
    for (const { changes } of data.upgrades) numbers.prepare(FILE, changes);
    this.built = readSaved(store, data.upgrades);
    this.apply();
  }

  get upgrades(): readonly ForeverUpgrade[] {
    return this.data.upgrades;
  }

  /** How many times you have it. */
  countOf({ id }: ForeverUpgrade): number {
    return (this.built.get(id) ?? 0) + (this.tried.get(id) ?? 0);
  }

  /** What the next one costs, or null if there is none. */
  priceOf(upgrade: ForeverUpgrade): number | null {
    return upgrade.prices[this.countOf(upgrade)] ?? null;
  }

  /** True if there is nothing left to build. */
  get complete(): boolean {
    return this.upgrades.every((upgrade) => this.priceOf(upgrade) === null);
  }

  /** Pays with the cogs of the round. Returns why not if that is impossible. */
  build(upgrade: ForeverUpgrade, progress: Progress): BuildProblem | null {
    const price = this.priceOf(upgrade);
    if (price === null) return 'complete';
    if (!progress.spend(price)) return 'poor';
    this.built.set(upgrade.id, (this.built.get(upgrade.id) ?? 0) + 1);
    this.save();
    this.apply();
    return null;
  }

  /** Yours for free until `takeBack`. */
  tryOut(upgrade: ForeverUpgrade): BuildProblem | null {
    if (this.priceOf(upgrade) === null) return 'complete';
    this.tried.set(upgrade.id, (this.tried.get(upgrade.id) ?? 0) + 1);
    this.apply();
    return null;
  }

  /** Takes away what you only tried out. */
  takeBack(): void {
    if (this.tried.size === 0) return;
    this.tried.clear();
    this.apply();
  }

  private apply(): void {
    const changes = this.upgrades.flatMap((upgrade) =>
      Array.from({ length: this.countOf(upgrade) }, () => upgrade.changes).flat(),
    );
    this.numbers.changeForever(changes);
  }

  private save(): void {
    try {
      this.store.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(this.built)));
    } catch {
      // Storage can be full or blocked. It still counts for this visit.
    }
  }
}

/** Keeps only upgrades that still exist, and never more than you can build. */
function readSaved(store: Store, upgrades: readonly ForeverUpgrade[]): Map<string, number> {
  const built = new Map<string, number>();
  try {
    const saved = (JSON.parse(store.getItem(STORAGE_KEY) ?? '{}') ?? {}) as Record<string, unknown>;
    for (const { id, prices } of upgrades) {
      const count = saved[id];
      if (typeof count === 'number' && Number.isInteger(count) && count > 0) built.set(id, Math.min(count, prices.length));
    }
  } catch {
    // What was saved cannot be read.
  }
  return built;
}
