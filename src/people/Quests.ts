import type { Keepsake, PeopleData, QuestData } from './peopleData';

/** Nobody asked you yet, you are at it, you have everything, or you have your thanks. */
export type QuestState = 'new' | 'active' | 'ready' | 'done';

type Store = Pick<Storage, 'getItem' | 'setItem'>;
type Listener = (quests: Quests) => void;

interface Progress {
  state: QuestState;
  /** The parts that are done, by their numbers. */
  parts: Set<number>;
}

const STORAGE_KEY = 'quests';
const STATES: readonly QuestState[] = ['new', 'active', 'ready', 'done'];

/** How far you are with the side quests. It is remembered between visits, and nothing in the game takes it away. */
export class Quests {
  private readonly progress = new Map<string, Progress>();
  private readonly listeners: Listener[] = [];

  constructor(
    readonly data: PeopleData,
    private readonly store: Store,
  ) {
    const saved = readSaved(store);
    for (const id of this.ids) this.progress.set(id, readProgress(saved[id]));
  }

  get ids(): string[] {
    return Object.keys(this.data.quests);
  }

  questOf(id: string): QuestData {
    return this.data.quests[id];
  }

  stateOf(id: string): QuestState {
    return this.progress.get(id)?.state ?? 'new';
  }

  /** How many parts are done. */
  countOf(id: string): number {
    return this.progress.get(id)?.parts.size ?? 0;
  }

  hasPart(id: string, part: number): boolean {
    return this.progress.get(id)?.parts.has(part) ?? false;
  }

  /** The things that you got. All of them work at the same time. */
  get keepsakes(): Keepsake[] {
    return this.ids.filter((id) => this.stateOf(id) === 'done').map((id) => this.questOf(id).keepsake);
  }

  start(id: string): void {
    if (this.stateOf(id) === 'new') this.change(id, 'active');
  }

  /** Does one part of `parts`. Returns false if that changes nothing. */
  finishPart(id: string, part: number, parts: number): boolean {
    const progress = this.progress.get(id);
    if (progress?.state !== 'active' || progress.parts.has(part)) return false;
    progress.parts.add(part);
    this.change(id, progress.parts.size >= parts ? 'ready' : 'active');
    return true;
  }

  /** Gives you the keepsake. */
  finish(id: string): Keepsake | null {
    if (this.stateOf(id) !== 'ready') return null;
    this.change(id, 'done');
    return this.questOf(id).keepsake;
  }

  /** Calls the listener now and after every change. */
  watch(listener: Listener): void {
    this.listeners.push(listener);
    listener(this);
  }

  private change(id: string, state: QuestState): void {
    const progress = this.progress.get(id);
    if (!progress) return;
    progress.state = state;
    try {
      const all = [...this.progress].filter(([, each]) => each.state !== 'new');
      this.store.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(all.map(([key, each]) => [key, { state: each.state, parts: [...each.parts] }]))));
    } catch {
      // Storage can be full or blocked. It still counts for this visit.
    }
    for (const listener of this.listeners) listener(this);
  }
}

function readSaved(store: Store): Record<string, unknown> {
  try {
    return (JSON.parse(store.getItem(STORAGE_KEY) ?? '{}') ?? {}) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function readProgress(saved: unknown): Progress {
  const { state, parts } = (saved ?? {}) as { state?: QuestState; parts?: unknown };
  if (!state || !STATES.includes(state)) return { state: 'new', parts: new Set() };
  return { state, parts: new Set(Array.isArray(parts) ? parts.filter((part) => Number.isInteger(part)) : []) };
}
