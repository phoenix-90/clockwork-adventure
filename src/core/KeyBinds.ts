export type Action =
  | 'forward'
  | 'back'
  | 'left'
  | 'right'
  | 'sprint'
  | 'crouch'
  | 'jump'
  | 'dash'
  | 'cloak'
  | 'watch'
  | 'hookFire'
  | 'hookReel'
  | 'attack'
  | 'secondary'
  | 'reload'
  | 'weapon1'
  | 'weapon2'
  | 'weapon3'
  | 'switchWeapon'
  | 'toggleView'
  | 'lockOn'
  | 'shop'
  | 'drink';

/**
 * Which keys trigger which action. Mouse buttons are "Mouse0" to "Mouse4", and the
 * wheel is "WheelUp" and "WheelDown".
 */
export type Bindings = Record<Action, string[]>;

type Listener = (bindings: Readonly<Bindings>) => void;
type Store = Pick<Storage, 'getItem' | 'setItem'>;

const STORAGE_KEY = 'keys';
/** What actions were called before, so that keys saved back then still count. */
const FORMER_NAMES: Partial<Record<Action, string>> = { weapon1: 'sword', weapon2: 'rifle' };

/** These last as long as the key is down. The mouse wheel cannot be held, so it does not work for them. */
const HELD_ACTIONS: ReadonlySet<Action> = new Set([
  'forward',
  'back',
  'left',
  'right',
  'sprint',
  'crouch',
  'hookFire',
  'hookReel',
  'secondary',
]);

/** Esc always gives the mouse back, and the Windows or Command key belongs to the computer. */
const RESERVED_KEYS: ReadonlySet<string> = new Set(['', 'Unidentified', 'Escape', 'MetaLeft', 'MetaRight']);

export const isWheel = (key: string): boolean => key.startsWith('Wheel');

export const canUseWheel = (action: Action): boolean => !HELD_ACTIONS.has(action);

export const canBind = (action: Action, key: string): boolean =>
  !RESERVED_KEYS.has(key) && (!isWheel(key) || canUseWheel(action));

/** The keys that the player chose. They are remembered between visits. */
export class KeyBinds {
  private bindings: Bindings;
  private readonly listeners: Listener[] = [];

  /** `defaults` are the keys from assets/data/controls.json. */
  constructor(
    private readonly defaults: Readonly<Bindings>,
    private readonly store: Store,
  ) {
    this.bindings = this.withDefaults(readSaved(store));
  }

  get values(): Readonly<Bindings> {
    return this.bindings;
  }

  /**
   * Adds a key to an action, or puts it in the place of the key `instead`. A key only does one
   * thing, so other actions lose it. Returns those.
   */
  bind(action: Action, key: string, instead?: string): Action[] {
    if (!canBind(action, key)) return [];
    const own = this.bindings[action];
    const keys = instead === undefined ? [...own, key] : own.map((old) => (old === instead ? key : old));
    const losers = actionsOf(this.bindings).filter((other) => other !== action && this.bindings[other].includes(key));
    const changed = { ...this.bindings, [action]: [...new Set(keys)] };
    for (const loser of losers) changed[loser] = without(changed[loser], [key]);
    this.replace(changed);
    return losers;
  }

  unbind(action: Action, key: string): void {
    this.replace({ ...this.bindings, [action]: without(this.bindings[action], [key]) });
  }

  reset(): void {
    this.replace({ ...this.defaults });
  }

  /** Calls the listener now and after every change. */
  watch(listener: Listener): void {
    this.listeners.push(listener);
    listener(this.bindings);
  }

  private replace(bindings: Bindings): void {
    this.bindings = bindings;
    // Only what differs, so that changes in controls.json still reach all other actions.
    const chosen = actionsOf(bindings).filter((action) => bindings[action].join() !== this.defaults[action].join());
    try {
      this.store.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(chosen.map((action) => [action, bindings[action]]))));
    } catch {
      // Storage can be full or blocked. The keys still apply for this visit.
    }
    for (const listener of this.listeners) listener(bindings);
  }

  private withDefaults(stored: Record<string, unknown>): Bindings {
    const bindings = { ...this.defaults };
    const saved = { ...stored };
    for (const action of actionsOf(bindings)) saved[action] ??= stored[FORMER_NAMES[action] ?? action];
    const chosen = actionsOf(bindings).filter((action) => isKeyList(saved[action]));
    for (const action of chosen) bindings[action] = (saved[action] as string[]).filter((key) => canBind(action, key));
    // controls.json may have changed since, and must not give a chosen key a second meaning.
    const taken = chosen.flatMap((action) => bindings[action]);
    for (const action of actionsOf(bindings)) {
      if (!chosen.includes(action)) bindings[action] = without(bindings[action], taken);
    }
    return bindings;
  }
}

const actionsOf = (bindings: Readonly<Bindings>) => Object.keys(bindings) as Action[];

const without = (keys: readonly string[], unwanted: readonly string[]) => keys.filter((key) => !unwanted.includes(key));

const isKeyList = (value: unknown): boolean => Array.isArray(value) && value.every((key) => typeof key === 'string');

function readSaved(store: Store): Record<string, unknown> {
  try {
    return (JSON.parse(store.getItem(STORAGE_KEY) ?? '{}') ?? {}) as Record<string, unknown>;
  } catch {
    return {};
  }
}
