import type { Upgrade } from '../rewards/Upgrades';
import { cardOf } from './cardKeys';
import { element } from './dom';

export interface UpgradeCard {
  upgrade: Upgrade;
  /** How many of it the player already has. */
  count: number;
}

/** 1 and 2 also switch weapons, so a key that was meant for the fight must not choose. */
const DEAF_MILLISECONDS = 500;

/**
 * Lets you choose an upgrade after a level-up. You choose with keys, because the game keeps the
 * mouse: handing it back and forth in the middle of a fight would take too long.
 */
export class UpgradeChoice {
  private readonly root = element('div', 'upgrade-choice');
  private readonly hint = element('p');
  private readonly cards = element('div', 'upgrade-cards');
  private shownAt = 0;

  constructor(parent: HTMLElement) {
    this.root.append(element('h1', '', 'Level up! Choose an upgrade'), this.hint, this.cards);
    this.root.hidden = true;
    parent.append(this.root);
  }

  get visible(): boolean {
    return !this.root.hidden;
  }

  show(cards: readonly UpgradeCard[]): void {
    const keys = cards.map((_, i) => `${i + 1}`);
    this.hint.textContent = `Press ${keys.join(', ').replace(/, (\d)$/, ' or $1')}. It lasts until the round ends.`;
    this.cards.replaceChildren(...cards.map(createCard));
    this.root.hidden = false;
    this.shownAt = performance.now();
  }

  hide(): void {
    this.root.hidden = true;
  }

  /** Which card a key chooses, or null if none. */
  cardFor(key: string): number | null {
    if (!this.visible || performance.now() - this.shownAt < DEAF_MILLISECONDS) return null;
    return cardOf(key, this.cards.childElementCount);
  }
}

function createCard({ upgrade, count }: UpgradeCard, index: number): HTMLElement {
  const card = element(
    'div',
    'upgrade-card',
    '',
    element('div', 'upgrade-key', `${index + 1}`),
    element('div', 'upgrade-for', upgrade.for),
    element('h2', '', upgrade.name),
    element('p', '', upgrade.text),
    element('div', 'upgrade-count', count > 0 ? `You have ${count} of ${upgrade.most}` : 'New'),
  );
  card.dataset.for = upgrade.for;
  return card;
}
