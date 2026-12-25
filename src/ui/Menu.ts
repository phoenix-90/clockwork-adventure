import type { Action, Bindings } from '../core/Input';
import type { Settings } from '../core/Settings';
import { element } from './dom';
import { keyName } from './keyName';
import { createCrosshairPreview } from './crosshairPreview';
import { CHARACTER_CONTROLS, createSettingControls, CROSSHAIR_CONTROLS, GENERAL_CONTROLS } from './settingControls';

export interface MenuHandlers {
  onPlay(): void;
  onRestart(): void;
  /** Leaves the round and shows the title screen. */
  onTitle(): void;
  /** Closes the settings that were opened from the title screen. */
  onBack(): void;
}

/** `pause` is the menu during a round, `settings` is the one you open from the title screen. */
export type MenuKind = 'pause' | 'settings';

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

/** Controls and settings. During a round it is also the pause menu. */
export class Menu {
  private readonly root = element('div', 'menu');
  private readonly heading = element('h1');
  private readonly backButton = element('button', 'primary', 'Back');
  private readonly pauseButtons: HTMLElement[];
  private readonly notice = element('p', 'notice');

  constructor(
    parent: HTMLElement,
    settings: Settings,
    bindings: Bindings,
    characterPreview: HTMLElement,
    handlers: MenuHandlers,
  ) {
    const playButton = element('button', 'primary', 'Continue');
    const restartButton = element('button', '', 'Back to start');
    const titleButton = element('button', '', 'Title screen');
    const resetButton = element('button', '', 'Reset settings');
    this.pauseButtons = [playButton, restartButton, titleButton];
    playButton.addEventListener('click', handlers.onPlay);
    titleButton.addEventListener('click', handlers.onTitle);
    this.backButton.addEventListener('click', handlers.onBack);
    window.addEventListener('keydown', ({ code }) => {
      if (code === 'Escape' && !this.root.hidden && !this.backButton.hidden) handlers.onBack();
    });
    restartButton.addEventListener('click', handlers.onRestart);
    resetButton.addEventListener('click', () => settings.reset());

    this.root.append(
      element(
        'div',
        'panel',
        '',
        this.heading,
        element('div', 'buttons', '', this.backButton, ...this.pauseButtons, resetButton),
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
    this.close();
  }

  open(kind: MenuKind): void {
    this.heading.textContent = kind === 'pause' ? 'Paused' : 'Settings';
    this.backButton.hidden = kind === 'pause';
    for (const button of this.pauseButtons) button.hidden = kind !== 'pause';
    this.root.hidden = false;
    this.showNotice('');
  }

  close(): void {
    this.root.hidden = true;
  }

  showNotice(text: string): void {
    this.notice.textContent = text;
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
