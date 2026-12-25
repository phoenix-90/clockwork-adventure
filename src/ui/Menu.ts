import type { Action, Bindings } from '../core/Input';
import type { Settings } from '../core/Settings';
import { element } from './dom';
import { keyName } from './keyName';
import { createCrosshairPreview } from './crosshairPreview';
import { CHARACTER_CONTROLS, createSettingControls, CROSSHAIR_CONTROLS, GENERAL_CONTROLS } from './settingControls';

export interface MenuHandlers {
  onPlay(): void;
  onRestart(): void;
}

const ACTION_LABELS: Record<Action, string> = {
  forward: 'Forward',
  back: 'Back',
  left: 'Left',
  right: 'Right',
  sprint: 'Sprint (hold)',
  crouch: 'Crouch (hold). While sprinting: slide',
  jump: 'Jump, or kick off a wall',
  hookFire: 'Grapple: hold to fire, release to let go',
  hookReel: 'Reel in while grappling (hold)',
  attack: 'Sword: swing. Rifle: shoot, hold to power up',
  secondary: 'Sword: block. Rifle: scope (hold)',
  reload: 'Reload the rifle',
  sword: 'Laser sword',
  rifle: 'Steam rifle',
  switchWeapon: 'Next weapon',
  toggleView: 'First / third person',
};

/** Start and pause menu with controls and settings. */
export class Menu {
  private readonly root = element('div', 'menu');
  private readonly playButton = element('button', 'primary', 'Play');
  private readonly notice = element('p', 'notice');

  constructor(
    parent: HTMLElement,
    settings: Settings,
    bindings: Bindings,
    characterPreview: HTMLElement,
    handlers: MenuHandlers,
  ) {
    const restartButton = element('button', '', 'Back to start');
    const resetButton = element('button', '', 'Reset settings');
    this.playButton.addEventListener('click', handlers.onPlay);
    restartButton.addEventListener('click', handlers.onRestart);
    resetButton.addEventListener('click', () => settings.reset());

    this.root.append(
      element(
        'div',
        'panel',
        '',
        element('h1', '', 'Movement playground'),
        element('div', 'buttons', '', this.playButton, restartButton, resetButton),
        this.notice,
        element(
          'div',
          'columns',
          '',
          element(
            'div',
            'stack',
            '',
            element('section', '', '', element('h2', '', 'Controls'), createControlsList(bindings)),
            element(
              'section',
              '',
              '',
              element('h2', '', 'Crosshair'),
              createCrosshairPreview(settings),
              createSettingControls(settings, CROSSHAIR_CONTROLS),
            ),
          ),
          element(
            'div',
            'stack',
            '',
            element('section', '', '', element('h2', '', 'Settings'), createSettingControls(settings, GENERAL_CONTROLS)),
            element(
              'section',
              '',
              '',
              element('h2', '', 'Your character'),
              characterPreview,
              createSettingControls(settings, CHARACTER_CONTROLS),
            ),
          ),
        ),
      ),
    );
    parent.append(this.root);
  }

  set visible(visible: boolean) {
    this.root.hidden = !visible;
    this.showNotice('');
  }

  showNotice(text: string): void {
    this.notice.textContent = text;
  }

  /** Once the game has started, the same menu is the pause menu. */
  markStarted(): void {
    this.playButton.textContent = 'Continue';
  }
}

function createControlsList(bindings: Bindings): HTMLElement {
  const list = element('dl', 'controls');
  for (const [action, label] of Object.entries(ACTION_LABELS) as [Action, string][]) {
    list.append(element('dt', '', keyName(bindings[action][0])), element('dd', '', label));
  }
  list.append(element('dt', '', 'Esc'), element('dd', '', 'Pause'));
  return list;
}
