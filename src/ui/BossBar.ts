import { element } from './dom';

export interface BossStatus {
  name: string;
  health: number;
  maxHealth: number;
  /** Where its next stages begin, as shares of its health. */
  marks: readonly number[];
  /** True once its second stage has begun. */
  brokenOpen: boolean;
  stunned: boolean;
}

/** The health of a boss, across the top of the screen while you fight it. */
export class BossBar {
  private readonly name = element('div', 'boss-name');
  private readonly fill = element('div', 'fill');
  /** Follows slowly, so that you see how much a blow took away. */
  private readonly loss = element('div', 'boss-loss');
  private readonly bar = element('div', 'bar', '', this.loss, this.fill);
  private readonly marks: HTMLElement[] = [];
  readonly root = element('div', 'boss-bar', '', this.name, this.bar);

  /** Null hides it. It keeps its texts until it is out of view. */
  update(boss: BossStatus | null): void {
    this.root.dataset.open = String(boss !== null);
    if (!boss) return;
    const share = `${boss.health / boss.maxHealth} 1`;
    this.name.textContent = boss.name;
    this.fill.style.scale = share;
    this.loss.style.scale = share;
    this.showMarks(boss.marks, boss.health / boss.maxHealth);
    this.root.dataset.broken = String(boss.brokenOpen);
    this.root.dataset.stunned = String(boss.stunned);
  }

  /** Those that it has passed are pale. */
  private showMarks(places: readonly number[], share: number): void {
    while (this.marks.length < places.length) {
      const mark = element('div', 'boss-mark');
      this.marks.push(mark);
      this.bar.append(mark);
    }
    this.marks.forEach((mark, i) => {
      mark.hidden = i >= places.length;
      mark.style.left = `${(places[i] ?? 0) * 100}%`;
      // A little more than its health, because that is not exact.
      mark.dataset.passed = String(share <= (places[i] ?? 0) + 1e-6);
    });
  }
}
