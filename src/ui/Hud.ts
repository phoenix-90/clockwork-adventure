import type { WeaponStatus } from '../combat/Weapon';
import type { SettingsData } from '../core/Settings';
import { Crosshair, type CrosshairStatus } from './Crosshair';
import { element } from './dom';
import { replay } from './replay';
import type { Silhouette } from './silhouette';
import { WeaponPanel } from './WeaponPanel';

export interface HudStatus extends CrosshairStatus {
  metresPerSecond: number;
  health: number;
  maxHealth: number;
  /** True while nothing can hurt the player. */
  safe: boolean;
  /** One for each door key the player holds. */
  keyColors: readonly string[];
  weaponName: string;
  silhouette: Silhouette;
}

/** Information on top of the game. */
export class Hud {
  private readonly root = element('div', 'hud');
  private readonly scope = element('div', 'scope');
  private readonly crosshair = new Crosshair();
  private readonly hint = element('div', 'hint');
  private readonly message = element('div', 'message');
  private readonly pain = element('div', 'pain');
  private readonly speed = element('div', 'speed');
  private readonly keys = element('div', 'keys');
  private readonly safeLabel = element('div', 'safe-label', 'Safe zone');
  private readonly healthNumber = element('span');
  private readonly healthFill = element('div', 'fill');
  private readonly weaponPanel = new WeaponPanel();
  private lastHealthShare = 0;
  private lastKeyColors = '';

  constructor(
    parent: HTMLElement,
    private readonly reloadKey: string,
  ) {
    this.root.append(
      this.scope,
      this.pain,
      this.crosshair.root,
      element('div', 'captions', '', this.message, this.hint),
      element(
        'div',
        'health',
        '',
        this.keys,
        this.safeLabel,
        element('div', 'health-label', 'Health ', this.healthNumber),
        element('div', 'bar', '', this.healthFill),
      ),
      element('div', 'weapon', '', this.speed, this.weaponPanel.root),
    );
    parent.append(this.root);
  }

  applySettings(settings: Readonly<SettingsData>): void {
    this.crosshair.applySettings(settings);
  }

  set visible(visible: boolean) {
    this.root.hidden = !visible;
  }

  update(status: HudStatus): void {
    this.scope.hidden = !status.scoped;
    this.crosshair.update(status);
    this.speed.textContent = `${status.metresPerSecond.toFixed(0)} m/s`;
    this.healthNumber.textContent = `${Math.ceil(status.health)}`;
    this.healthFill.style.scale = `${status.health / status.maxHealth} 1`;
    this.safeLabel.hidden = !status.safe;
    this.weaponPanel.update(status.weaponName, status.weapon, status.silhouette);
    this.updateHint(status.weapon);
    this.updateKeys(status.keyColors);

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

  /** Shows a text at the bottom of the screen for a few seconds. */
  showMessage(text: string): void {
    this.message.textContent = text;
    replay(this.message);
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

  private updateHint({ hint, block }: WeaponStatus): void {
    const wait = Math.ceil(block?.wait ?? 0);
    const texts = {
      none: '',
      reloading: 'Reloading',
      empty: `Empty: press ${this.reloadKey}`,
      'cannot-block': `You can block again in ${wait} s`,
    };
    this.hint.textContent = texts[hint];
  }
}
