import { MathUtils } from 'three';

/** If you use the weapon before it is done, the rest goes this many times faster. */
const HURRY = 5;

/** A stretch of the movement, from its start to its end, as shares of the whole. */
export type Stretch = readonly [number, number];

/** The clock of a weapon that unfolds when you take it in your hand. Only for show. */
export class Unfolding {
  /** From 0 (folded) to 1 (ready). */
  progress = 0;
  private before = 0;

  constructor(private readonly duration: number) {}

  update(seconds: number, inHand: boolean, inUse: boolean): void {
    this.before = this.progress;
    const step = (seconds * (inUse ? HURRY : 1)) / this.duration;
    this.progress = inHand ? Math.min(1, this.progress + step) : 0;
  }

  /** How far a part is that moves during this stretch, from 0 to 1. */
  share([start, end]: Stretch): number {
    return MathUtils.smoothstep(this.progress, start, end);
  }

  /** Whether the latest step went past this moment. */
  passed(moment: number): boolean {
    return this.before < moment && this.progress >= moment;
  }
}

/** From 0 to 1, a little too far on the way. */
export function springOpen(share: number): number {
  return share + 0.25 * Math.sin(share * Math.PI) * share;
}
