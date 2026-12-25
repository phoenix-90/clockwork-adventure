import { cardOf } from './cardKeys';
import { element } from './dom';

export interface WorkbenchOffer {
  name: string;
  /** What it makes better. */
  for: string;
  text: string;
  /** How many times you have it, and how many times you can. */
  count: number;
  most: number;
  /** `buy` and `free` can be chosen, `poor` costs more cogs than you have. */
  state: 'buy' | 'poor' | 'free' | 'complete';
  /** The price, or why there is none. */
  footer: string;
}

export interface WorkbenchTexts {
  heading: string;
  hint: string;
}

/** 1 and 2 also switch weapons, so a key that was meant for something else must not buy. */
const DEAF_MILLISECONDS = 300;

/** What you see while you are at a workbench. You choose with keys, like in the shop. */
export class WorkbenchScreen {
  private readonly root = element('div', 'upgrade-choice shop-screen workbench-screen');
  private readonly heading = element('h1');
  private readonly cogNumber = element('span');
  private readonly hint = element('p');
  private readonly cards = element('div', 'upgrade-cards');
  private readonly notice = element('p', 'shop-notice');
  private shownAt = 0;

  constructor(parent: HTMLElement) {
    this.notice.setAttribute('role', 'status');
    const cogs = element('div', 'cogs', '', element('div', 'cog-icon'), this.cogNumber);
    this.root.append(this.heading, cogs, this.hint, this.cards, this.notice);
    this.root.hidden = true;
    parent.append(this.root);
  }

  get visible(): boolean {
    return !this.root.hidden;
  }

  /** False right after it opened. */
  get listens(): boolean {
    return this.visible && performance.now() - this.shownAt >= DEAF_MILLISECONDS;
  }

  show({ heading, hint }: WorkbenchTexts, offers: readonly WorkbenchOffer[], cogs: number): void {
    this.heading.textContent = heading;
    this.hint.textContent = hint;
    this.update(offers, cogs);
    this.cards.classList.remove('still');
    this.showNotice('');
    this.root.hidden = false;
    this.shownAt = performance.now();
  }

  /** Changes the cards after you built something, without bringing them in again. */
  update(offers: readonly WorkbenchOffer[], cogs: number): void {
    this.cards.replaceChildren(...offers.map(createCard));
    this.cards.classList.add('still');
    this.cogNumber.textContent = `${cogs}`;
  }

  showNotice(text: string): void {
    this.notice.textContent = text;
  }

  hide(): void {
    this.root.hidden = true;
  }

  /** Which card a key chooses, or null if none. */
  cardFor(key: string): number | null {
    return cardOf(key, this.cards.childElementCount);
  }
}

function createCard({ name, for: thing, text, count, most, state, footer }: WorkbenchOffer, index: number): HTMLElement {
  const steps = Array.from({ length: most }, (_, i) => {
    const step = element('div', 'cog-icon');
    step.dataset.built = String(i < count);
    return step;
  });
  const built = element('div', 'built-steps', '', ...steps);
  built.setAttribute('role', 'img');
  built.setAttribute('aria-label', `Built ${count} of ${most}`);
  const card = element(
    'div',
    'upgrade-card shop-card',
    '',
    element('div', 'upgrade-key', `${index + 1}`),
    element('div', 'upgrade-for', thing),
    element('h2', '', name),
    element('p', '', text),
    built,
    element('div', 'upgrade-count', footer),
  );
  card.dataset.for = thing;
  card.dataset.state = state;
  return card;
}
