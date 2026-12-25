import type { KeyBinds } from '../core/KeyBinds';
import type { Settings } from '../core/Settings';
import type { Upgrades } from '../rewards/Upgrades';
import { element } from './dom';
import { createCrosshairPreview } from './crosshairPreview';
import { createKeyControls } from './keyControls';
import { CHARACTER_CONTROLS, createSettingControls, CROSSHAIR_CONTROLS, GENERAL_CONTROLS } from './settingControls';

export interface MenuHandlers {
  onPlay(): void;
  onRestart(): void;
  /** Leaves the round and shows the title screen. */
  onTitle(): void;
  /** Closes the settings that were opened from the title screen. */
  onBack(): void;
}

export interface MenuPages {
  characterPreview: HTMLElement;
  inventory: HTMLElement;
}

/** `pause` is the menu during a round, `settings` is the one you open from the title screen. */
export type MenuKind = 'pause' | 'settings';

type Tab = 'settings' | 'inventory';
const TAB_NAMES: Record<Tab, string> = { settings: 'Settings', inventory: 'Inventory' };

/** Settings and inventory. During a round it is also the pause menu. */
export class Menu {
  private readonly root = element('div', 'menu');
  private readonly heading = element('h1');
  private readonly backButton = element('button', 'primary', 'Back');
  private readonly pauseButtons: HTMLElement[];
  private readonly notice = element('p', 'notice');
  private readonly upgrades = element('p', 'owned-upgrades');
  private readonly tabs: { tab: Tab; button: HTMLButtonElement; page: HTMLElement }[];

  constructor(parent: HTMLElement, settings: Settings, keyBinds: KeyBinds, pages: MenuPages, handlers: MenuHandlers) {
    const playButton = element('button', 'primary', 'Continue');
    const restartButton = element('button', '', 'Back to start');
    const titleButton = element('button', '', 'Title screen');
    this.pauseButtons = [playButton, restartButton, titleButton];
    playButton.addEventListener('click', handlers.onPlay);
    titleButton.addEventListener('click', handlers.onTitle);
    this.backButton.addEventListener('click', handlers.onBack);
    window.addEventListener('keydown', ({ code }) => {
      if (code === 'Escape' && !this.root.hidden && !this.backButton.hidden) handlers.onBack();
    });
    restartButton.addEventListener('click', handlers.onRestart);

    this.tabs = [
      this.createTab('settings', createSettingsPage(settings, keyBinds, pages.characterPreview)),
      this.createTab('inventory', pages.inventory),
    ];
    const tabList = element('div', 'tabs', '', ...this.tabs.map(({ button }) => button));
    tabList.setAttribute('role', 'tablist');

    this.root.append(
      element(
        'div',
        'panel',
        '',
        this.heading,
        element('div', 'buttons', '', this.backButton, ...this.pauseButtons),
        this.notice,
        this.upgrades,
        tabList,
        ...this.tabs.map(({ page }) => page),
      ),
    );
    parent.append(this.root);
    this.showTab('settings');
    this.close();
  }

  open(kind: MenuKind): void {
    this.heading.textContent = kind === 'pause' ? 'Paused' : 'Settings';
    this.backButton.hidden = kind === 'pause';
    for (const button of this.pauseButtons) button.hidden = kind !== 'pause';
    this.upgrades.hidden = kind !== 'pause';
    this.root.hidden = false;
    this.showNotice('');
  }

  close(): void {
    this.root.hidden = true;
  }

  showUpgrades(owned: Upgrades['all']): void {
    const names = owned.map(({ upgrade, count }) => (count > 1 ? `${upgrade.name} ×${count}` : upgrade.name));
    this.upgrades.textContent = names.length > 0 ? `Your upgrades: ${names.join(', ')}` : '';
  }

  showNotice(text: string): void {
    this.notice.textContent = text;
  }

  private createTab(tab: Tab, page: HTMLElement): Menu['tabs'][number] {
    const button = element('button', 'tab', TAB_NAMES[tab]);
    button.type = 'button';
    button.setAttribute('role', 'tab');
    page.setAttribute('role', 'tabpanel');
    page.setAttribute('aria-label', TAB_NAMES[tab]);
    button.addEventListener('click', () => this.showTab(tab));
    return { tab, button, page };
  }

  private showTab(shown: Tab): void {
    for (const { tab, button, page } of this.tabs) {
      button.setAttribute('aria-selected', String(tab === shown));
      page.hidden = tab !== shown;
    }
  }
}

function createSettingsPage(settings: Settings, keyBinds: KeyBinds, characterPreview: HTMLElement): HTMLElement {
  const resetButton = element('button', '', 'Reset settings');
  resetButton.addEventListener('click', () => settings.reset());
  const section = (title: string, ...children: HTMLElement[]) => element('section', '', '', element('h2', '', title), ...children);
  return element(
    'div',
    'columns',
    '',
    element(
      'div',
      'stack',
      '',
      section('Controls', createKeyControls(keyBinds)),
      section('Crosshair', createCrosshairPreview(settings), createSettingControls(settings, CROSSHAIR_CONTROLS)),
    ),
    element(
      'div',
      'stack',
      '',
      section('Settings', createSettingControls(settings, GENERAL_CONTROLS)),
      section('Your character', characterPreview, createSettingControls(settings, CHARACTER_CONTROLS)),
      element('div', '', '', resetButton),
    ),
  );
}
