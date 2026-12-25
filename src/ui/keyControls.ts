import { canBind, canUseWheel, type Action, type KeyBinds } from '../core/KeyBinds';
import { element } from './dom';
import { KeyCatcher } from './KeyCatcher';
import { keyName } from './keyName';

/** What the actions are called in the menu, and what else there is to know about them. */
const ACTIONS: Record<Action, { name: string; how?: string }> = {
  forward: { name: 'Forward' },
  back: { name: 'Back' },
  left: { name: 'Left' },
  right: { name: 'Right' },
  sprint: { name: 'Sprint', how: 'Hold' },
  crouch: { name: 'Crouch', how: 'Hold. While sprinting: slide. In the air: ground slam' },
  jump: { name: 'Jump', how: 'Or kick off a wall. Again in the air with the double jump boots' },
  dash: { name: 'Dash', how: 'With the dash legs, in the direction you move' },
  hookFire: { name: 'Grappling hook', how: 'Hold to grapple a wall or an enemy, release to let go' },
  hookReel: { name: 'Reel in', how: 'Hold while grappling' },
  attack: { name: 'Attack', how: 'Sword: swing. Rifle: shoot, hold to power up. Gauntlet: hold for lightning. Hammer: smash. Cannon: one barrel' },
  secondary: { name: 'Second attack', how: 'Sword: hold to block. Rifle: hold for the scope. Gauntlet: shock. Hammer: hold for steam, let go to fly. Cannon: both barrels' },
  reload: { name: 'Reload the rifle or the cannon' },
  weapon1: { name: 'Weapon 1', how: 'You choose both weapons in the inventory, in a safe zone' },
  weapon2: { name: 'Weapon 2' },
  switchWeapon: { name: 'Other weapon' },
  toggleView: { name: 'First / third person' },
  lockOn: { name: 'Lock on', how: 'Third person: hold on to an enemy, or let go. Flick the mouse for the next one' },
  shop: { name: 'Open the shop', how: 'While you stand next to one, in a safe zone' },
  drink: { name: 'Drink a healing potion', how: 'You cannot attack until it is empty' },
};

/** The list of all actions with their keys. Click a key to change it. */
export function createKeyControls(keyBinds: KeyBinds): HTMLElement {
  const catcher = new KeyCatcher();
  const notice = element('p', 'notice key-notice');
  notice.setAttribute('role', 'status');
  const list = element('div', 'key-list');

  for (const [action, { name, how }] of Object.entries(ACTIONS) as [Action, (typeof ACTIONS)[Action]][]) {
    const keys = element('div', 'key-buttons');
    const label = element('div', '', '', element('div', '', name));
    if (how) label.append(element('div', 'key-how', how));
    list.append(element('div', 'key-row', '', label, keys));

    /** Without `old` the new key comes on top of the others. */
    const change = async (old?: string) => {
      const answer = await catcher.ask({
        title: old ? `New key for “${name}”` : `Another key for “${name}”`,
        wheel: canUseWheel(action),
        removable: old !== undefined,
        accepts: (key) => canBind(action, key),
      });
      if (answer.kind === 'remove' && old) {
        keyBinds.unbind(action, old);
        notice.textContent = '';
      } else if (answer.kind === 'key') {
        const losers = keyBinds.bind(action, answer.key, old);
        notice.textContent = losers.map((loser) => describeLoss(keyBinds, loser, answer.key)).join(' ');
      }
      keys.querySelector('button')?.focus({ preventScroll: true });
    };

    keyBinds.watch((bindings) => {
      const buttons = bindings[action].map((key) => createKeyButton(keyName(key), `Change this key for ${name}`, () => change(key)));
      const add = createKeyButton(buttons.length > 0 ? '+' : 'No key', `Add a key for ${name}`, () => change());
      add.classList.add(buttons.length > 0 ? 'add' : 'missing');
      keys.replaceChildren(...buttons, add);
    });
  }

  const reset = element('button', '', 'Reset controls');
  reset.type = 'button';
  reset.addEventListener('click', () => {
    keyBinds.reset();
    notice.textContent = '';
  });
  return element(
    'div',
    '',
    '',
    element('p', 'key-help', 'Click a key to change it, or + to add another one. Esc always pauses the game.'),
    notice,
    list,
    reset,
    catcher.root,
  );
}

function createKeyButton(text: string, title: string, onClick: () => void): HTMLButtonElement {
  const button = element('button', 'key-button', text);
  button.type = 'button';
  button.title = title;
  button.addEventListener('click', onClick);
  return button;
}

function describeLoss(keyBinds: KeyBinds, loser: Action, key: string): string {
  const { name } = ACTIONS[loser];
  const left = keyBinds.values[loser].length > 0 ? '' : ', which has no key now';
  return `${keyName(key)} was taken from “${name}”${left}.`;
}
