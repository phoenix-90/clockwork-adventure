import { MathUtils } from 'three';
import { element } from './dom';
import type { Silhouette } from './silhouette';

/** One thing that you can choose with a click. */
export interface ShopOffer {
  /** Decides the color of its card. */
  kind: 'Weapon' | 'Potion' | 'Armor';
  name: string;
  /** Only there while the pointer is on the card. */
  text: string;
  picture: Silhouette;
  /** `buy` and `free` can be chosen, `poor` costs more cogs than you have, and `owned` can be equipped or put on. */
  state: 'buy' | 'poor' | 'free' | 'owned' | 'soldOut';
  /** The price, or in a word or two why there is none. */
  cost: string;
}

/** A slot in which something new can go, with what is there now. */
export interface SlotOffer {
  name: string;
  picture: Silhouette;
}

/** Asks which of your things the new one replaces. */
export interface SlotQuestion {
  /** The new thing. */
  name: string;
  hint: string;
  slots: readonly SlotOffer[];
}

/** Somewhere that a portal can take you. */
export interface PlaceOffer {
  /** Above the name. */
  label: string;
  name: string;
  text: string;
  picture: Silhouette;
  /** You are there already. */
  here: boolean;
}

/** The weapons for the mech have a stand of their own, without other tabs. */
export type ShopTab = 'weapons' | 'armor' | 'mech';
const TABS: readonly [ShopTab, string][] = [['weapons', 'Weapons and potions'], ['armor', 'Armor']];

/** The names of the keys that work in the shop. */
export interface ShopKeys {
  close: string;
  left: string;
  right: string;
}

/** A second click that comes right after the first must not choose a slot too. */
const DEAF_MILLISECONDS = 300;

/** So near to the top or bottom of the window the pointer scrolls, in pixels, and so far for every picture. */
const SCROLL_EDGE = 30;
const SCROLL_STEP = 8;

/** What you see while you are at a shop or a portal. You choose with the mouse, and with keys you change the tab and leave. */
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
  /** What the thing under the pointer does. Its place stays free, so that nothing moves when it appears. */
  private readonly description = element('p', 'shop-description');
  private readonly details = element('div', 'shop-details', '', this.description);
  private readonly notice = element('p', 'shop-notice');
  private readonly pointer = element('div', 'shop-pointer');
  private readonly pointerAt = { x: 0, y: 0 };
  /** Which card is under the pointer, or null if none. */
  pointedCard: number | null = null;
  /** What the cards show, or nothing while they ask for a slot. */
  private offers: readonly ShopOffer[] = [];
  private shownAt = 0;

  constructor(parent: HTMLElement) {
    this.notice.setAttribute('role', 'status');
    this.root.append(this.heading, this.cogs, this.tabs, this.hint, this.cards, this.details, this.notice, this.pointer);
    this.root.hidden = true;
    parent.append(this.root);
  }

  get visible(): boolean {
    return !this.root.hidden;
  }

  showOffers(tab: ShopTab, offers: readonly ShopOffer[], cogs: number, keys: ShopKeys): void {
    const forMech = tab === 'mech';
    const tabKeys = forMech ? '' : `${keys.left} and ${keys.right} change the tab, `;
    const hint = `Point at something to read about it, and click it to choose it. ${tabKeys}${keys.close} closes the shop.`;
    // Below the cards, so that it does not point at one of them yet. Another tab leaves it where it is.
    if (!this.visible) Object.assign(this.pointerAt, { x: window.innerWidth / 2, y: window.innerHeight * 0.9 });
    this.show(forMech ? 'Weapons for the Eva' : 'Shop', hint, offers.map(createOffer));
    this.offers = offers;
    this.asksForSlot = false;
    this.tabs.hidden = forMech;
    this.leftKey.textContent = keys.left;
    this.rightKey.textContent = keys.right;
    this.tabNames.forEach((name, i) => (name.dataset.open = String(TABS[i][0] === tab)));
    this.cogNumber.textContent = `${cogs}`;
    this.movePointer(0, 0);
  }

  /** Changes the cards after you bought something, without bringing them in again. */
  updateOffers(offers: readonly ShopOffer[], cogs: number): void {
    this.cards.replaceChildren(...offers.map(createOffer));
    this.cards.classList.add('still');
    this.cogNumber.textContent = `${cogs}`;
    this.offers = offers;
    this.movePointer(0, 0);
  }

  /**
   * Moves the pointer by so many pixels, and shows the text of the card under it. The game keeps the mouse
   * while you are in the shop, so the browser's own pointer is not there. Call it for every picture.
   */
  movePointer(x: number, y: number): void {
    if (!this.visible) return;
    const { pointerAt: at, description } = this;
    at.x = MathUtils.clamp(at.x + x, 0, window.innerWidth - 1);
    at.y = MathUtils.clamp(at.y + y, 0, window.innerHeight - 1);
    // Everything must be in reach in a small window too.
    if (at.y < SCROLL_EDGE) this.root.scrollTop -= SCROLL_STEP;
    else if (at.y >= window.innerHeight - SCROLL_EDGE) this.root.scrollTop += SCROLL_STEP;
    this.pointer.style.translate = `${at.x}px ${at.y}px`;

    const cards = [...this.cards.children] as HTMLElement[];
    const pointed = cards.findIndex((card) => this.pointsAt(card));
    cards.forEach((card, i) => card.classList.toggle('pointed', i === pointed));
    this.pointedCard = pointed < 0 ? null : pointed;
    const offer = this.offers[pointed];
    description.hidden = !offer;
    if (!offer) return;
    description.textContent = offer.text;
    // Under the middle of its card, but never over the edge.
    const card = cards[pointed].getBoundingClientRect();
    const place = this.details.getBoundingClientRect();
    const left = (card.left + card.right - description.offsetWidth) / 2 - place.left;
    description.style.left = `${MathUtils.clamp(left, 0, place.width - description.offsetWidth)}px`;
  }

  /** The tab under the pointer, or null if none. */
  get pointedTab(): ShopTab | null {
    if (this.tabs.hidden) return null;
    const index = this.tabNames.findIndex((name) => this.pointsAt(name));
    return TABS[index]?.[0] ?? null;
  }

  private pointsAt(part: HTMLElement): boolean {
    const { x, y } = this.pointerAt;
    const { left, right, top, bottom } = part.getBoundingClientRect();
    return x >= left && x < right && y >= top && y < bottom;
  }

  showSlots({ name: thing, hint, slots }: SlotQuestion): void {
    const cards = slots.map(({ name, picture }, i) =>
      createCard(picture, `Slot ${i + 1}`, name, `Swap it for the ${thing}`, 'It stays in your inventory'),
    );
    this.show(`Where does the ${thing} go?`, hint, cards);
    this.offers = [];
    this.asksForSlot = true;
    this.movePointer(0, 0);
  }

  /** Asks where a portal should take you. */
  showPlaces(places: readonly PlaceOffer[], closeKey: string): void {
    if (!this.visible) Object.assign(this.pointerAt, { x: window.innerWidth / 2, y: window.innerHeight * 0.95 });
    const cards = places.map(({ label, name, text, picture, here }) => createCard(picture, label, name, text, here ? 'You are here' : ''));
    this.show('Where do you want to go?', `Click a place to go there. ${closeKey} closes the portal.`, cards);
    this.offers = [];
    this.asksForSlot = true;
    this.root.dataset.asks = 'place';
    this.movePointer(0, 0);
  }

  /** The question for a slot or a place has nothing to pay, to turn to or to read about. */
  private set asksForSlot(asks: boolean) {
    for (const part of [this.cogs, this.tabs, this.details]) part.hidden = asks;
    this.root.dataset.asks = asks ? 'slot' : 'offer';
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

/** Only the thing, its name and what it costs. */
function createOffer({ kind, name, picture, state, cost }: ShopOffer): HTMLElement {
  const card = element(
    'div',
    'upgrade-card shop-card shop-offer',
    '',
    createSilhouette(picture),
    element('h2', '', name),
    element('div', 'upgrade-count', cost),
  );
  card.dataset.state = state;
  card.dataset.kind = kind;
  return card;
}

function createCard(picture: Silhouette, label: string, name: string, text: string, footer: string): HTMLElement {
  return element(
    'div',
    'upgrade-card shop-card shop-offer',
    '',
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
