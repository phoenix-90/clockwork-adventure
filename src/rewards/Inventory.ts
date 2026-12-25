import { isWeaponId, STARTING_WEAPONS, type Carried, type Slot, type WeaponId } from '../combat/Arsenal';

type Listener = (inventory: Inventory) => void;
type Store = Pick<Storage, 'getItem' | 'setItem'>;

const STORAGE_KEY = 'inventory';

/**
 * The weapons that belong to the player, and the two that they carry. Both are remembered between
 * visits: nothing in the game takes a weapon away again, not even dying or resetting the settings.
 */
export class Inventory {
  private readonly bought: Set<WeaponId>;
  private carried: Carried;
  /** Weapons to try out in the sandbox. They are not saved. */
  private readonly lent = new Set<WeaponId>();
  /** What was carried before the first weapon was lent. */
  private carriedBefore: Carried;
  private readonly listeners: Listener[] = [];
  private isLocked = false;

  constructor(private readonly store: Store) {
    const saved = readSaved(store);
    this.bought = new Set([...STARTING_WEAPONS, ...saved.bought]);
    this.carried = saved.carried.every((id) => this.bought.has(id)) ? saved.carried : STARTING_WEAPONS;
    this.carriedBefore = this.carried;
  }

  /** The two weapons in your hands and on your back, by their slots. They are never the same. */
  get equipped(): Carried {
    return this.carried;
  }

  /** While it is locked, you cannot change what you carry. Outside of safe zones it is. */
  get locked(): boolean {
    return this.isLocked;
  }

  set locked(locked: boolean) {
    if (locked === this.isLocked) return;
    this.isLocked = locked;
    this.tellListeners();
  }

  /** Everything you can equip now, in the order in which you got it. */
  get weapons(): readonly WeaponId[] {
    return [...new Set([...this.bought, ...this.lent])];
  }

  owns(id: WeaponId): boolean {
    return this.bought.has(id);
  }

  isLent(id: WeaponId): boolean {
    return this.lent.has(id) && !this.bought.has(id);
  }

  /** Yours forever. */
  add(id: WeaponId): void {
    this.bought.add(id);
    this.changed();
  }

  /** Yours until `takeBack`. */
  lend(id: WeaponId): void {
    if (this.lent.size === 0) this.carriedBefore = this.carried;
    this.lent.add(id);
    this.changed();
  }

  /** Ends the loan of everything that was lent. */
  takeBack(): void {
    if (this.lent.size === 0) return;
    if (this.carried.some((id) => this.isLent(id))) this.carried = this.carriedBefore;
    this.lent.clear();
    this.changed();
  }

  /** Puts a weapon in a slot. If it was in the other one, the two swap places. */
  equip(slot: Slot, id: WeaponId): void {
    if (this.isLocked || !this.weapons.includes(id) || this.carried[slot] === id) return;
    const other = this.carried[1 - slot];
    const kept = other === id ? this.carried[slot] : other;
    this.carried = slot === 0 ? [id, kept] : [kept, id];
    this.changed();
  }

  /** Calls the listener now and after every change. */
  watch(listener: Listener): void {
    this.listeners.push(listener);
    listener(this);
  }

  private changed(): void {
    // A loan must not end up in the next visit.
    const carried = this.carried.some((id) => this.isLent(id)) ? this.carriedBefore : this.carried;
    try {
      this.store.setItem(STORAGE_KEY, JSON.stringify({ bought: [...this.bought], carried }));
    } catch {
      // Storage can be full or blocked. The weapons still count for this visit.
    }
    this.tellListeners();
  }

  private tellListeners(): void {
    for (const listener of this.listeners) listener(this);
  }
}

/** Keeps only weapons that still exist. */
function readSaved(store: Store): { bought: WeaponId[]; carried: Carried } {
  try {
    const saved = (JSON.parse(store.getItem(STORAGE_KEY) ?? '{}') ?? {}) as Record<string, unknown>;
    const weaponsIn = (list: unknown) => (Array.isArray(list) ? list.filter(isWeaponId) : []);
    const [first, second] = weaponsIn(saved.carried);
    const carried: Carried = first && second && first !== second ? [first, second] : STARTING_WEAPONS;
    return { bought: weaponsIn(saved.bought), carried };
  } catch {
    return { bought: [], carried: STARTING_WEAPONS };
  }
}
