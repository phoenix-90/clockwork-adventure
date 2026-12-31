import { MECH_WEAPON_IDS, STARTING_MECH_WEAPONS, type MechWeaponId } from './tuning';

type Listener = (hangar: Hangar) => void;
type Store = Pick<Storage, 'getItem' | 'setItem'>;

const STORAGE_KEY = 'hangar';

/** The weapons of the mech that belong to the player. Like their own weapons, they stay when a round ends. */
export class Hangar {
  private readonly bought: Set<MechWeaponId>;
  /** Weapons to try out in the sandbox. They are not saved. */
  private readonly lent = new Set<MechWeaponId>();
  private readonly listeners: Listener[] = [];

  constructor(private readonly store: Store) {
    this.bought = new Set([...STARTING_MECH_WEAPONS, ...readSaved(store)]);
  }

  /** Everything that the mech carries now. */
  get weapons(): ReadonlySet<MechWeaponId> {
    return new Set([...this.bought, ...this.lent]);
  }

  owns(id: MechWeaponId): boolean {
    return this.bought.has(id);
  }

  /** Yours forever. */
  add(id: MechWeaponId): void {
    this.bought.add(id);
    try {
      this.store.setItem(STORAGE_KEY, JSON.stringify([...this.bought]));
    } catch {
      // Storage can be full or blocked. The weapon still counts for this visit.
    }
    this.tellListeners();
  }

  /** Yours until `takeBack`. */
  lend(id: MechWeaponId): void {
    this.lent.add(id);
    this.tellListeners();
  }

  /** In the sandbox you can try them all. */
  lendAll(): void {
    for (const id of MECH_WEAPON_IDS) this.lent.add(id);
    this.tellListeners();
  }

  takeBack(): void {
    if (this.lent.size === 0) return;
    this.lent.clear();
    this.tellListeners();
  }

  /** Calls the listener now and after every change. */
  watch(listener: Listener): void {
    this.listeners.push(listener);
    listener(this);
  }

  private tellListeners(): void {
    for (const listener of this.listeners) listener(this);
  }
}

/** Keeps only weapons that still exist. */
function readSaved(store: Store): MechWeaponId[] {
  try {
    const saved: unknown = JSON.parse(store.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(saved) ? MECH_WEAPON_IDS.filter((id) => saved.includes(id)) : [];
  } catch {
    return [];
  }
}
