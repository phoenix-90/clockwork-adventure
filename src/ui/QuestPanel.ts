import type { QuestStatus } from '../people/People';
import { element } from './dom';

/** Only so many quests at a time, or they would cover the view. */
const MOST = 3;

/** The quests that you are at, in the corner of the screen: what to do, and how much of it is done. */
export class QuestPanel {
  readonly root = element('div', 'quests');
  private shown = '';

  update(quests: readonly QuestStatus[]): void {
    const some = quests.slice(0, MOST);
    const now = JSON.stringify(some);
    if (now === this.shown) return;
    this.shown = now;
    this.root.hidden = some.length === 0;
    this.root.replaceChildren(
      ...some.map(({ name, task, done, parts, ready }) => {
        const count = element('span', 'quest-count', ready ? 'Done' : `${done} / ${parts}`);
        const quest = element('div', 'quest', '', element('div', 'quest-line', '', element('strong', '', name), count), element('div', 'quest-task', task));
        quest.dataset.ready = String(ready);
        return quest;
      }),
    );
  }
}
