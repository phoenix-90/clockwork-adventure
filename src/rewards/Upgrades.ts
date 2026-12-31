import { WEAPON_IDS, type WeaponId } from '../combat/Arsenal';
import type { ArmorId } from '../player/armor';
import type { Progress } from './Progress';
import type { NumberChange, TunedNumbers } from './TunedNumbers';

export interface Upgrade {
  name: string;
  /** What it makes better, to tell the cards apart at a glance. */
  for: 'Sword' | 'Rifle' | 'Gauntlet' | 'Hammer' | 'Cannon' | 'Saws' | 'Chain' | 'Revolver' | 'Thrower' | 'Bombs' | 'Wrench' | 'Bow' | 'Umbrella' | 'Lance' | 'Magnet' | 'Fists' | 'Gramophone' | 'Body' | 'Hook';
  text: string;
  /** How often you can take it in one round. */
  most: number;
  changes: NumberChange[];
}

/** The format of assets/data/upgrades.json. */
export interface UpgradesData {
  /** How many you can choose from at a level-up. */
  choices: number;
  upgrades: Upgrade[];
}

const FILE = 'assets/data/upgrades.json';

/** Upgrades for a weapon only help while you carry it, and those for the hook while you wear the grapple. */
export function helpsWith({ for: thing }: Pick<Upgrade, 'for'>, weapons: readonly WeaponId[], armor: readonly ArmorId[]): boolean {
  if (thing === 'Hook') return armor.includes('grapple');
  const id = WEAPON_IDS.find((weapon) => weapon === thing.toLowerCase());
  return !id || weapons.includes(id);
}

/**
 * The upgrades of this round. They change the numbers of the tuning files in memory, which the
 * rules read in every step. So a new upgrade usually needs no code, only an entry in the file.
 */
export class Upgrades {
  /** In the order in which you took them. */
  private taken: Upgrade[] = [];
  private drawn: Upgrade[] = [];
  private chosen = 0;

  constructor(
    private readonly data: UpgradesData,
    private readonly numbers: TunedNumbers,
    private readonly progress: Progress,
    /** Only offers what the player can use. */
    private readonly isUseful: (upgrade: Upgrade) => boolean = () => true,
  ) {
    for (const { changes } of data.upgrades) numbers.prepare(FILE, changes);
  }

  /**
   * What you can choose from now, or nothing if there is no level-up left to spend. It stays the
   * same until you choose. Several level-ups at once are spent one by one.
   */
  get offer(): readonly Upgrade[] {
    if (this.chosen >= this.progress.level - 1) return [];
    if (this.drawn.length === 0) this.drawn = this.draw();
    return this.drawn;
  }

  /** Everything you have, in the order in which you first took it. */
  get all(): readonly { upgrade: Upgrade; count: number }[] {
    return [...new Set(this.taken)].map((upgrade) => ({ upgrade, count: this.countOf(upgrade) }));
  }

  countOf(upgrade: Upgrade): number {
    return this.taken.filter((each) => each === upgrade).length;
  }

  /** Takes one of the offer. Returns null if there is no such choice. */
  choose(index: number): Upgrade | null {
    const upgrade = this.offer[index];
    if (!upgrade) return null;
    this.taken.push(upgrade);
    this.chosen++;
    this.drawn = [];
    this.apply();
    return upgrade;
  }

  /** Takes all upgrades away again. */
  reset(): void {
    this.taken = [];
    this.apply();
    this.drawn = [];
    this.chosen = 0;
  }

  private apply(): void {
    this.numbers.changeForRound(this.taken.flatMap(({ changes }) => changes));
  }

  private draw(): Upgrade[] {
    const left = this.data.upgrades.filter((upgrade) => this.countOf(upgrade) < upgrade.most && this.isUseful(upgrade));
    const drawn: Upgrade[] = [];
    while (drawn.length < this.data.choices && left.length > 0) {
      drawn.push(...left.splice(Math.floor(Math.random() * left.length), 1));
    }
    return drawn;
  }
}
