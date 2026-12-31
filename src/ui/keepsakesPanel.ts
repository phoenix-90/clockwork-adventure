import type { Quests } from '../people/Quests';
import { element } from './dom';
import { keepsakePicture } from './keepsakeIcons';

/** What you got for quests. Nothing to click: all of it works all the time. */
export function createKeepsakes(quests: Quests): { help: HTMLElement; cards: HTMLElement } {
  const cards = quests.ids.map((id) => {
    const { keepsake, where } = quests.questOf(id);
    const name = element('strong');
    const text = element('span', 'keepsake-text');
    const card = element('div', 'weapon-card keepsake', '', keepsakePicture(keepsake.name), name, text);
    const refresh = () => {
      const yours = quests.stateOf(id) === 'done';
      card.dataset.empty = String(!yours);
      name.textContent = yours ? keepsake.name : '?';
      text.textContent = yours ? keepsake.text : `Help somebody ${where}`;
    };
    return { card, refresh };
  });
  const help = element('p', 'key-help', 'People around the open field of the sandbox give you these for small quests. You keep them forever, and all of them work at once, everywhere.');
  quests.watch(() => cards.forEach(({ refresh }) => refresh()));
  return { help, cards: element('div', 'weapon-cards', '', ...cards.map(({ card }) => card)) };
}
