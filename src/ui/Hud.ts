import type { WeaponStatus } from '../combat/Weapon';
import type { SettingsData } from '../core/Settings';
import type { Usable } from '../level/Level';
import { ComboMeter, type ComboStatus } from './ComboMeter';
import { Crosshair, type CrosshairStatus } from './Crosshair';
import { element } from './dom';
import { replay } from './replay';
import type { Silhouette } from './silhouette';
import { WeaponPanel } from './WeaponPanel';

export interface HudStatus extends CrosshairStatus {
  /** Where the enemy is that the camera is locked on to, from 0 to 1 across and down the screen. */
  lock: { x: number; y: number } | null;
  metresPerSecond: number;
  health: number;
  maxHealth: number;
  /** 0 while there is enough health, and up to 1 the closer the player is to dying. */
  danger: number;
  /** Healing potions that you carry, and how many you can carry. */
  potions: number;
  mostPotions: number;
  /** Null without the dash legs. `charge` goes from 0 (just used) to 1. */
  dash: { charge: number; ready: boolean } | null;
  /** True while nothing can hurt the player. */
  safe: boolean;
  /** What the player can use here with the key for the shop. */
  usable: Usable | null;
  cogs: number;
  /** The level of the player, not of the game. */
  level: number;
  /** Collected since the last level-up. */
  exp: number;
  expNeeded: number;
  /** One for each door key the player holds. */
  keyColors: readonly string[];
  combo: ComboStatus;
  weaponName: string;
  silhouette: Silhouette;
}

/** Information on top of the game. */
export class Hud {
  private readonly root = element('div', 'hud');
  private readonly scope = element('div', 'scope');
  private readonly crosshair = new Crosshair();
  private readonly lockMark = element('div', 'lock-mark');
  private readonly hint = element('div', 'hint');
  private readonly message = element('div', 'message');
  private readonly lowHealth = element('div', 'low-health');
  private readonly pain = element('div', 'pain');
  private readonly speed = element('div', 'speed');
  private readonly keys = element('div', 'keys');
  private readonly safeLabel = element('div', 'safe-label', 'Safe zone');
  private readonly cogNumber = element('span');
  private readonly cogs = element('div', 'cogs', '', element('div', 'cog-icon'), this.cogNumber);
  private readonly levelNumber = element('span');
  private readonly expNumber = element('span', 'exp-number');
  private readonly expFill = element('div', 'fill');
  private readonly exp = element(
    'div',
    'exp',
    '',
    element('div', 'exp-line', '', this.levelNumber, this.expNumber),
    element('div', 'bar', '', this.expFill),
  );
  private readonly healing = element('div', 'healing');
  private readonly potionKey = element('span', 'potion-key');
  private readonly bottles = element('div', 'potion-bottles');
  private readonly potions = element('div', 'potions', '', this.potionKey, this.bottles);
  private readonly dashKey = element('span');
  private readonly dashIcon = element('div', 'dash-icon');
  private readonly dash = element('div', 'dash', '', this.dashKey, this.dashIcon);
  private readonly healthNumber = element('span');
  private readonly healthFill = element('div', 'fill');
  private readonly comboMeter = new ComboMeter();
  private readonly weaponPanel = new WeaponPanel();
  private lastHealthShare = 0;
  private lastKeyColors = '';
  private lastCogs = 0;
  private lastLevel = 1;
  private reloadHint = '';
  private useHints: Record<Usable, string> = { shop: '', workbench: '' };

  constructor(parent: HTMLElement) {
    this.root.append(
      this.scope,
      this.lowHealth,
      this.pain,
      this.healing,
      this.lockMark,
      this.crosshair.root,
      element('div', 'captions', '', this.message, this.hint),
      element(
        'div',
        'health',
        '',
        this.keys,
        this.safeLabel,
        this.cogs,
        this.exp,
        element('div', 'health-line', '', element('div', 'health-label', 'Health ', this.healthNumber), this.potions),
        element('div', 'bar', '', this.healthFill),
        this.dash,
      ),
      this.comboMeter.root,
      element('div', 'weapon', '', this.speed, this.weaponPanel.root),
    );
    parent.append(this.root);
  }

  applySettings(settings: Readonly<SettingsData>): void {
    this.crosshair.applySettings(settings);
  }

  /** The names of the keys for these actions, or null if there are none. `shop` also opens a workbench. */
  nameKeys({ reload: reloadKey, shop: shopKey, drink: drinkKey, dash: dashKey }: Record<'reload' | 'shop' | 'drink' | 'dash', string | null>): void {
    this.potionKey.textContent = drinkKey ?? '';
    this.dashKey.textContent = dashKey ?? '';
    const noKey = 'Choose a key for the shop in the settings';
    this.useHints = {
      shop: shopKey ? `Press ${shopKey} to open the shop` : noKey,
      workbench: shopKey ? `Press ${shopKey} to use the workbench` : noKey,
    };
    this.reloadHint = reloadKey ? `Empty: press ${reloadKey}` : 'Empty: choose a key for reloading in the settings';
  }

  set visible(visible: boolean) {
    this.root.hidden = !visible;
    // Browsers replay animations of whatever comes back into view, but an old injury must not flash again.
    if (visible) for (const flash of [this.pain, this.healing]) flash.classList.remove('active');
  }

  update(status: HudStatus): void {
    this.scope.hidden = !status.scoped;
    this.crosshair.update(status);
    this.showLock(status.lock);
    this.speed.textContent = `${status.metresPerSecond.toFixed(0)} m/s`;
    this.healthNumber.textContent = `${Math.ceil(status.health)}`;
    this.healthFill.style.scale = `${status.health / status.maxHealth} 1`;
    this.lowHealth.hidden = status.danger === 0;
    this.lowHealth.style.setProperty('--danger', `${status.danger}`);
    this.safeLabel.hidden = !status.safe;
    this.weaponPanel.update(status.weaponName, status.weapon, status.silhouette);
    this.comboMeter.update(status.combo);
    this.updateHint(status.weapon, status.usable);
    this.updateKeys(status.keyColors);
    this.updateProgress(status);
    this.updatePotions(status);
    this.updateDash(status.dash);

    // As a share, because the end of the secret code is not an injury.
    const share = status.health / status.maxHealth;
    if (share < this.lastHealthShare) replay(this.pain);
    this.lastHealthShare = share;
  }

  /** Shows for a moment that an attack did damage. */
  showHit(): void {
    this.crosshair.showHit();
  }

  showShot(): void {
    this.crosshair.showShot();
  }

  /** Shows for a moment that a potion worked. */
  showHealing(): void {
    replay(this.healing);
  }

  /** Shows a text at the bottom of the screen for a few seconds. */
  showMessage(text: string): void {
    this.message.textContent = text;
    replay(this.message);
  }

  private showLock(lock: HudStatus['lock']): void {
    this.lockMark.hidden = !lock;
    if (!lock) return;
    this.lockMark.style.left = `${lock.x * 100}%`;
    this.lockMark.style.top = `${lock.y * 100}%`;
  }

  private updateProgress({ cogs, level, exp, expNeeded }: HudStatus): void {
    this.cogNumber.textContent = `${cogs}`;
    this.levelNumber.textContent = `Level ${level}`;
    this.expNumber.textContent = `${exp} / ${expNeeded} EXP`;
    this.expFill.style.scale = `${exp / expNeeded} 1`;
    if (cogs > this.lastCogs) replay(this.cogs);
    if (level > this.lastLevel) replay(this.exp);
    this.lastCogs = cogs;
    this.lastLevel = level;
  }

  /** A bottle for each potion that you can carry. Those that you drank are empty. */
  private updatePotions({ potions, mostPotions }: HudStatus): void {
    const { bottles } = this;
    this.potions.title = `${potions} of ${mostPotions} healing potions`;
    this.potions.dataset.empty = String(potions === 0);
    while (bottles.childElementCount > mostPotions) bottles.lastElementChild?.remove();
    while (bottles.childElementCount < mostPotions) bottles.append(element('div', 'potion-bottle'));
    [...bottles.children].forEach((bottle, i) => ((bottle as HTMLElement).dataset.full = String(i < potions)));
  }

  /** The icon fills up again after a dash. It stays pale in the air until you land. */
  private updateDash(dash: HudStatus['dash']): void {
    this.dash.hidden = !dash;
    if (!dash) return;
    this.dash.title = dash.ready ? 'The dash is ready' : 'The dash is not ready yet';
    this.dash.dataset.ready = String(dash.ready);
    this.dashIcon.style.setProperty('--charge', `${dash.charge}`);
  }

  private updateKeys(colors: readonly string[]): void {
    const joined = colors.join();
    if (joined === this.lastKeyColors) return;
    this.lastKeyColors = joined;
    const icons = colors.map((color) => {
      const icon = element('div', 'key');
      icon.style.background = color;
      return icon;
    });
    this.keys.replaceChildren(...icons);
  }

  private updateHint({ hint, block, special }: WeaponStatus, usable: Usable | null): void {
    const wait = Math.ceil(block?.wait ?? special?.wait ?? 0);
    const texts = {
      none: '',
      reloading: 'Reloading',
      empty: this.reloadHint,
      'cannot-block': `You can block again in ${wait} s`,
      'cannot-shock': `You can shock again in ${wait} s`,
      'cannot-launch': `The rocket is ready again in ${wait} s`,
      drained: 'Out of energy: let go for a moment',
    };
    this.hint.textContent = usable ? this.useHints[usable] : texts[hint];
  }
}
