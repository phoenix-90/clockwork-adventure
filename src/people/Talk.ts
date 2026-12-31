import type { Keepsake } from './peopleData';
import type { Person } from './Person';

/** Letters that appear in a second. */
const LETTERS_PER_SECOND = 55;

export interface TalkOutcome {
  /** A question at the end, that you can say no to. */
  asks?: () => void;
  /** What happens after the last page. */
  ends?: () => void;
  /** What you get, on a page of its own at the end. */
  gives?: Keepsake;
}

/** A conversation, page by page. */
export class Talk {
  page = 0;
  /** Seconds since this page began. */
  private age = 0;
  over = false;

  constructor(
    readonly person: Person,
    private readonly pages: readonly string[],
    private readonly outcome: TalkOutcome = {},
  ) {}

  /** The whole text of this page. */
  get text(): string {
    return this.pages[this.page] ?? '';
  }

  /** How many letters of it you see. */
  get letters(): number {
    return Math.min(this.text.length, Math.floor(this.age * LETTERS_PER_SECOND));
  }

  get complete(): boolean {
    return this.letters >= this.text.length;
  }

  get isLast(): boolean {
    return this.page >= this.pages.length - 1 && !this.outcome.gives;
  }

  /** On the page after the last text: what you got. */
  get gift(): Keepsake | null {
    return this.page >= this.pages.length ? (this.outcome.gives ?? null) : null;
  }

  /** True while it waits for a yes or a no. */
  get asks(): boolean {
    return this.isLast && this.outcome.asks !== undefined;
  }

  step(dt: number): void {
    this.age += dt;
  }

  /** Shows the whole page, or goes on to the next one. At the end this is a yes. */
  goOn(): void {
    if (this.over) return;
    if (!this.complete) {
      this.age = Infinity;
      return;
    }
    const last = this.pages.length - (this.outcome.gives ? 0 : 1);
    if (this.page < last) {
      this.page++;
      this.age = 0;
      return;
    }
    this.over = true;
    this.outcome.asks?.();
    this.outcome.ends?.();
  }

  /** Not now. Does nothing if there is no question. */
  refuse(): void {
    if (this.asks) this.over = true;
  }
}
