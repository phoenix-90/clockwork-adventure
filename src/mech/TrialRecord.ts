import type { BestTime } from './Trial';

const STORAGE_KEY = 'colosseum-best';

/** The best time in the colosseum, which is remembered between visits. */
export class TrialRecord implements BestTime {
  private time: number | null;

  constructor(private readonly store: Pick<Storage, 'getItem' | 'setItem'>) {
    const saved = Number.parseFloat(store.getItem(STORAGE_KEY) ?? '');
    this.time = Number.isFinite(saved) && saved > 0 ? saved : null;
  }

  get best(): number | null {
    return this.time;
  }

  set best(time: number | null) {
    if (time === null) return;
    this.time = time;
    this.store.setItem(STORAGE_KEY, String(time));
  }
}
