import type { Talk } from '../people/Talk';
import { element } from './dom';
import { keepsakePicture } from './keepsakeIcons';

/** What somebody says, at the bottom of the screen, letter by letter. */
export class TalkBox {
  private readonly name = element('strong', 'talk-name');
  private readonly job = element('span', 'talk-job');
  /** Both parts are there from the start, so that no word jumps to the next line. */
  private readonly said = element('span');
  private readonly unsaid = element('span', 'talk-unsaid');
  private readonly text = element('p', 'talk-text', '', this.said, this.unsaid);
  private readonly picture = element('div', 'talk-picture');
  private readonly giftName = element('strong');
  private readonly giftText = element('span');
  private readonly gift = element('div', 'talk-gift', '', this.picture, element('div', '', '', element('span', 'talk-job', 'You got something'), this.giftName, this.giftText));
  private readonly keys = element('div', 'talk-keys');
  readonly root = element('div', 'talk', '', element('div', 'talk-head', '', this.name, this.job), this.text, this.gift, this.keys);
  private goOnKey = '';
  private refuseKey = '';
  private shownGift = '';

  constructor() {
    this.root.hidden = true;
    this.root.setAttribute('role', 'status');
  }

  nameKeys(goOn: string | null, refuse: string | null): void {
    this.goOnKey = goOn ?? '(no key)';
    this.refuseKey = refuse ?? '(no key)';
  }

  /** Null hides it. */
  update(talk: Talk | null): void {
    this.root.hidden = !talk;
    if (!talk) return;
    const { person, text, letters, gift, asks, isLast, complete } = talk;
    this.name.textContent = person.data.name;
    this.job.textContent = person.data.job;
    this.text.hidden = gift !== null;
    this.gift.hidden = gift === null;
    this.said.textContent = text.slice(0, letters);
    this.unsaid.textContent = text.slice(letters);
    if (gift && this.shownGift !== gift.name) {
      this.shownGift = gift.name;
      this.picture.replaceChildren(keepsakePicture(gift.name));
      this.giftName.textContent = gift.name;
      this.giftText.textContent = `${gift.text}. You keep it forever.`;
    }
    const goOn = gift ? 'Thank you!' : isLast && complete ? 'Goodbye' : 'Next';
    this.keys.textContent = asks && complete ? `${this.goOnKey}  Yes, I will do it     ${this.refuseKey}  Not now` : `${this.goOnKey}  ${goOn}`;
    this.keys.style.visibility = complete ? 'visible' : 'hidden';
  }
}
