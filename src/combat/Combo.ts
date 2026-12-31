import type { Move, Scorer } from './Battlefield';

export interface ComboRank {
  /** The letter on the screen. */
  name: string;
  /** Points from this rank to the next one. */
  size: number;
  /** Share of extra cogs that enemies drop. 1 is twice as many. */
  extraCogs: number;
}

/** `combo` in assets/data/rewards.json. */
export interface ComboTuning {
  /** What a hit with each attack is worth. */
  points: Record<Move, number>;
  /** The share of the points that is left if you did the same attack 0, 1, 2 or 3 times in your last attacks. */
  repeats: number[];
  /** The share for each further enemy that the same attack hits. */
  crowdShare: number;
  /** Seconds without a hit until the meter starts to drop. */
  wait: number;
  /** At least this many seconds are left while you slide, swing or jump off walls. */
  moveWait: number;
  /** Points that it loses each second after that. */
  drain: number;
  /** After losing a rank, hits cost no further one for this many seconds. */
  mercy: number;
  /** From the lowest to the highest. */
  ranks: ComboRank[];
}

/** Hits of the same kind within this many seconds belong to one attack. Only the furnace thrower attacks this often, so its fire is worth little. */
const ONE_ATTACK_SECONDS = 0.15;
/** How full the meter is after losing a rank. */
const FILL_AFTER_LOSS = 0.5;

/** Judges how well you fight: different attacks without being hit raise your rank, which gives more cogs. */
export class Combo implements Scorer {
  private place = 0;
  /** Collected since the current rank began. */
  private points = 0;
  /** Seconds since something kept the meter up. */
  private quietFor = 0;
  private mercyLeft = 0;
  /** The latest attacks, the newest one last. */
  private recent: Move[] = [];
  private attackAge = Infinity;
  private attackPoints = 0;

  constructor(private readonly tuning: ComboTuning) {}

  get rank(): ComboRank {
    return this.tuning.ranks[this.place];
  }

  /** The place of the rank, from 0 for the lowest one to 1 for the highest one. */
  get height(): number {
    return this.place / (this.tuning.ranks.length - 1);
  }

  /** How far it is to the next rank, from 0 to 1. */
  get fill(): number {
    return this.points / this.rank.size;
  }

  /** False before the first hit, and after everything is lost. */
  get active(): boolean {
    return this.place > 0 || this.points > 0;
  }

  /** True while the meter drops, because nothing was hit for too long. */
  get dropping(): boolean {
    return this.active && this.quietFor > this.tuning.wait;
  }

  /** How many cogs an enemy drops that is destroyed now. */
  cogsFor(cogs: number): number {
    return Math.round(cogs * (1 + this.rank.extraCogs));
  }

  landed(move: Move): void {
    this.quietFor = 0;
    if (this.recent.at(-1) === move && this.attackAge < ONE_ATTACK_SECONDS) {
      this.add(this.attackPoints * this.tuning.crowdShare);
      return;
    }
    const { points, repeats } = this.tuning;
    const times = this.recent.filter((each) => each === move).length;
    this.attackPoints = points[move] * repeats[times];
    this.attackAge = 0;
    this.recent = [...this.recent, move].slice(1 - repeats.length);
    this.add(this.attackPoints);
  }

  hurt(): void {
    if (this.mercyLeft > 0) return;
    this.mercyLeft = this.tuning.mercy;
    if (this.place === 0) {
      this.points = 0;
      return;
    }
    this.place--;
    this.points = this.rank.size * FILL_AFTER_LOSS;
  }

  /** Quick movement keeps the meter from dropping, but does not raise it. */
  holdOn(): void {
    this.quietFor = Math.min(this.quietFor, this.tuning.wait - this.tuning.moveWait);
  }

  step(dt: number): void {
    this.quietFor += dt;
    this.attackAge += dt;
    this.mercyLeft -= dt;
    if (!this.dropping) return;
    this.points -= this.tuning.drain * dt;
    if (this.points > 0) return;
    if (this.place === 0) {
      this.reset();
      return;
    }
    this.place--;
    this.points += this.rank.size;
  }

  reset(): void {
    this.place = 0;
    this.points = 0;
    this.quietFor = 0;
    this.mercyLeft = 0;
    this.recent = [];
    this.attackAge = Infinity;
  }

  private add(points: number): void {
    this.points += points;
    while (this.points >= this.rank.size && this.place < this.tuning.ranks.length - 1) {
      this.points -= this.rank.size;
      this.place++;
    }
    this.points = Math.min(this.points, this.rank.size);
  }
}
