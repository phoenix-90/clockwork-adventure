export interface LevelsTuning {
  /** EXP for the first level-up. */
  firstExp: number;
  /** Every level-up needs this much more EXP than the one before. */
  moreExpPerLevel: number;
}

/** What you have when a round begins. */
export interface RoundStart {
  potions: number;
  cogs: number;
}

/** What the player has earned in this round. It is kept from one room to the next. */
export class Progress {
  cogs: number;
  level = 1;
  /** Collected since the last level-up. */
  exp = 0;
  /** Healing potions that you carry. */
  potions: number;

  constructor(
    private readonly tuning: LevelsTuning,
    /** Asked for each round, because the workbench changes it. */
    private readonly start: () => RoundStart = () => ({ potions: 0, cogs: 0 }),
  ) {
    ({ potions: this.potions, cogs: this.cogs } = start());
  }

  /** EXP that the whole way from this level to the next one takes. */
  get expNeeded(): number {
    return this.tuning.firstExp + this.tuning.moreExpPerLevel * (this.level - 1);
  }

  /** Returns true if this was enough for a new level. EXP that is left over counts for the next one. */
  addExp(amount: number): boolean {
    const levelBefore = this.level;
    this.exp += amount;
    while (this.exp >= this.expNeeded) {
      this.exp -= this.expNeeded;
      this.level++;
    }
    return this.level > levelBefore;
  }

  /** Pays with cogs. Returns false, and takes none, if there are not enough. */
  spend(cogs: number): boolean {
    if (cogs > this.cogs) return false;
    this.cogs -= cogs;
    return true;
  }

  reset(): void {
    this.level = 1;
    this.exp = 0;
    ({ potions: this.potions, cogs: this.cogs } = this.start());
  }
}
