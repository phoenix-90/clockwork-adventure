import type { Slot } from '../combat/Arsenal';
import { ARMOR_IDS, isArmorId, NOTHING_WORN, type ArmorId, type Worn } from '../player/armor';

type Listener = (wardrobe: Wardrobe) => void;
type Store = Pick<Storage, 'getItem' | 'setItem'>;

const STORAGE_KEY = 'armor';

/**
 * The armor that belongs to the player, and what they wear in the two slots. It works like the
 * weapons in the `Inventory`, except that a slot can be empty: bought once, it is yours forever.
 */
export class Wardrobe {
  /** While it is locked, you cannot change what you wear. Outside of safe zones it is. */
  private isLocked = false;
  private readonly bought: Set<ArmorId>;
  private slots: Worn;
  /** Armor to try out in the sandbox. It is not saved. */
  private readonly lent = new Set<ArmorId>();
  /** What was worn before the first piece was lent. */
  private wornBefore: Worn;
  private readonly listeners: Listener[] = [];

  constructor(private readonly store: Store) {
    const saved = readSaved(store);
    this.bought = new Set(saved.bought);
    this.slots = saved.worn;
    this.wornBefore = this.slots;
  }

  /** What is in each slot. The same piece is never in both. */
  get worn(): Worn {
    return this.slots;
  }

  /** The same without empty slots. */
  get pieces(): ArmorId[] {
    return this.slots.filter((id) => id !== null);
  }

  /** The first slot with nothing in it, or null. */
  get freeSlot(): Slot | null {
    const slot = this.slots.indexOf(null);
    return slot < 0 ? null : (slot as Slot);
  }

  get locked(): boolean {
    return this.isLocked;
  }

  set locked(locked: boolean) {
    if (locked === this.isLocked) return;
    this.isLocked = locked;
    this.tellListeners();
  }

  owns(id: ArmorId): boolean {
    return this.bought.has(id);
  }

  isLent(id: ArmorId): boolean {
    return this.lent.has(id) && !this.bought.has(id);
  }

  /** True for everything that you can put on now. */
  has(id: ArmorId): boolean {
    return this.bought.has(id) || this.lent.has(id);
  }

  /** Yours forever. */
  add(id: ArmorId): void {
    this.bought.add(id);
    this.changed();
  }

  /** Yours until `takeBack`. */
  lend(id: ArmorId): void {
    if (this.lent.size === 0) this.wornBefore = this.slots;
    this.lent.add(id);
    this.changed();
  }

  /** Ends the loan of everything that was lent. */
  takeBack(): void {
    if (this.lent.size === 0) return;
    if (this.wearsLoans) this.slots = this.wornBefore;
    this.lent.clear();
    this.changed();
  }

  /** Puts armor in a slot. If it was in the other one, the two swap places. */
  wear(slot: Slot, id: ArmorId): void {
    if (this.isLocked || !this.has(id) || this.slots[slot] === id) return;
    const other = this.slots[1 - slot];
    const kept = other === id ? this.slots[slot] : other;
    this.slots = slot === 0 ? [id, kept] : [kept, id];
    this.changed();
  }

  takeOff(id: ArmorId): void {
    if (this.isLocked || !this.slots.includes(id)) return;
    const [first, second] = this.slots;
    this.slots = [first === id ? null : first, second === id ? null : second];
    this.changed();
  }

  /** Calls the listener now and after every change. */
  watch(listener: Listener): void {
    this.listeners.push(listener);
    listener(this);
  }

  private get wearsLoans(): boolean {
    return this.pieces.some((id) => this.isLent(id));
  }

  private changed(): void {
    // A loan must not end up in the next visit.
    const worn = this.wearsLoans ? this.wornBefore : this.slots;
    try {
      this.store.setItem(STORAGE_KEY, JSON.stringify({ bought: [...this.bought], worn }));
    } catch {
      // Storage can be full or blocked. The armor still counts for this visit.
    }
    this.tellListeners();
  }

  private tellListeners(): void {
    for (const listener of this.listeners) listener(this);
  }
}

/** Keeps only armor that still exists, and only wears what was bought. */
function readSaved(store: Store): { bought: ArmorId[]; worn: Worn } {
  try {
    const saved = (JSON.parse(store.getItem(STORAGE_KEY) ?? '{}') ?? {}) as Record<string, unknown>;
    const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
    const bought = ARMOR_IDS.filter((id) => list(saved.bought).includes(id));
    const [first, second] = list(saved.worn).map((id) => (isArmorId(id) && bought.includes(id) ? id : null));
    return { bought, worn: [first ?? null, second === first ? null : (second ?? null)] };
  } catch {
    return { bought: [], worn: NOTHING_WORN };
  }
}
