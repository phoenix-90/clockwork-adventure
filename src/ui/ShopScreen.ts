import { cardOf } from './cardKeys';
import { element } from './dom';
import type { Silhouette } from './silhouette';

/** One thing that you can choose with a number key. */
export interface ShopOffer {
  /** What it is, above its name. */
  kind: 'Weapon' | 'Potion' | 'Armor';
  name: string;
  text: string;
  picture: Silhouette;
  /** `buy` and `free` can be chosen, `poor` costs more cogs than you have, and `owned` can be equipped or put on. */
  state: 'buy' | 'poor' | 'free' | 'owned' | 'soldOut';
  /** The price, or why there is none. */
  footer: string;
}

/** A slot in which something new can go, with what is there now. */
export interface SlotOffer {
  name: string;
  picture: Silhouette;
}

/** Asks which of two things the new one replaces. */
export interface SlotQuestion {
  /** The new thing. */
  name: string;
  hint: string;
  slots: readonly SlotOffer[];
}

export type ShopTab = 'weapons' | 'armor';
const TABS: readonly [ShopTab, string][] = [['weapons', 'Weapons and potions'], ['armor', 'Armor']];

/** The names of the keys that work in the shop. */
export interface ShopKeys {
  close: string;
  left: string;
  right: string;
}

/** 1 and 2 also switch weapons, so a key that was meant for something else must not buy. */
const DEAF_MILLISECONDS = 300;

/** What you see while you are at a shop. You choose with keys, like the upgrades. */
export class ShopScreen {
  private readonly root = element('div', 'upgrade-choice shop-screen');
  private readonly heading = element('h1');
  private readonly cogNumber = element('span');
  private readonly cogs = element('div', 'cogs', '', element('div', 'cog-icon'), this.cogNumber);
  private readonly hint = element('p');
  private readonly leftKey = element('span', 'tab-key');
  private readonly rightKey = element('span', 'tab-key');
  private readonly tabNames = TABS.map(([, name]) => element('span', 'shop-tab', name));
  private readonly tabs = element('div', 'shop-tabs', '', this.leftKey, ...this.tabNames, this.rightKey);
  private readonly cards = element('div', 'upgrade-cards');
  private readonly notice = element('p', 'shop-notice');
  private shownAt = 0;

  constructor(parent: HTMLElement) {
    this.notice.setAttribute('role', 'status');
    this.root.append(this.heading, this.cogs, this.tabs, this.hint, this.cards, this.notice);
    this.root.hidden = true;
    parent.append(this.root);
  }

  get visible(): boolean {
    return !this.root.hidden;
  }

  showOffers(tab: ShopTab, offers: readonly ShopOffer[], cogs: number, keys: ShopKeys): void {
    const hint = `Press a number to choose something. ${keys.left} and ${keys.right} change the tab, ${keys.close} closes the shop.`;
    this.show('Shop', hint, offers.map(createOffer));
    this.cogs.hidden = false;
    this.tabs.hidden = false;
    this.leftKey.textContent = keys.left;
    this.rightKey.textContent = keys.right;
    this.tabNames.forEach((name, i) => (name.dataset.open = String(TABS[i][0] === tab)));
    this.cogNumber.textContent = `${cogs}`;
  }

  /** Changes the cards after you bought something, without bringing them in again. */
  updateOffers(offers: readonly ShopOffer[], cogs: number): void {
    this.cards.replaceChildren(...offers.map(createOffer));
    this.cards.classList.add('still');
    this.cogNumber.textContent = `${cogs}`;
  }

  showSlots({ name: thing, hint, slots }: SlotQuestion): void {
    const cards = slots.map(({ name, picture }, i) =>
      createCard(i, picture, `Slot ${i + 1}`, name, `Swap it for the ${thing}`, 'It stays in your inventory'),
    );
    this.show(`Where does the ${thing} go?`, hint, cards);
    this.cogs.hidden = true;
    this.tabs.hidden = true;
  }

  showNotice(text: string): void {
    this.notice.textContent = text;
  }

  hide(): void {
    this.root.hidden = true;
  }

  /** False right after the cards changed. */
  get listens(): boolean {
    return this.visible && performance.now() - this.shownAt >= DEAF_MILLISECONDS;
  }

  /** Which card a key chooses, or null if none. */
  cardFor(key: string): number | null {
    return cardOf(key, this.cards.childElementCount);
  }

  private show(heading: string, hint: string, cards: HTMLElement[]): void {
    this.heading.textContent = heading;
    this.hint.textContent = hint;
    this.cards.replaceChildren(...cards);
    this.cards.classList.remove('still');
    this.showNotice('');
    this.root.hidden = false;
    this.shownAt = performance.now();
  }
}

function createOffer({ kind, name, text, picture, state, footer }: ShopOffer, index: number): HTMLElement {
  const card = createCard(index, picture, state === 'owned' ? 'In your inventory' : kind, name, text, footer);
  card.dataset.state = state;
  card.dataset.kind = kind;
  return card;
}

function createCard(index: number, picture: Silhouette, label: string, name: string, text: string, footer: string): HTMLElement {
  return element(
    'div',
    'upgrade-card shop-card',
    '',
    element('div', 'upgrade-key', `${index + 1}`),
    element('div', 'upgrade-for', label),
    createSilhouette(picture),
    element('h2', '', name),
    element('p', '', text),
    element('div', 'upgrade-count', footer),
  );
}

/** A picture of a weapon or a potion, with its lights on. */
export function createSilhouette({ body, light, aspect }: Silhouette): HTMLElement {
  const layers = [body, light].map((url, i) => {
    const layer = element('div', i === 0 ? 'silhouette-body' : 'silhouette-light');
    layer.style.maskImage = `url(${url})`;
    return layer;
  });
  const picture = element('div', 'silhouette', '', ...layers);
  picture.style.aspectRatio = String(aspect);
  return picture;
}
