import type { WeaponStatus } from '../combat/Weapon';
import { element } from './dom';

/** 'busy' means the hook is flying, coming back or cooling down. */
export type HookState = 'out-of-range' | 'ready' | 'attached' | 'busy';

export interface HudStatus {
  hook: HookState;
  metresPerSecond: number;
  health: number;
  maxHealth: number;
  /** True while nothing can hurt the player. */
  safe: boolean;
  /** One for each door key the player holds. */
  keyColors: readonly string[];
  weaponName: string;
  weapon: WeaponStatus;
  /** True while looking through the scope. */
  scoped: boolean;
}

/** Information on top of the game. */
export class Hud {
  private readonly root = element('div', 'hud');
  private readonly scope = element('div', 'scope');
  private readonly crosshair = element('div', 'crosshair');
  private readonly powerRing = element('div', 'power-ring');
  private readonly hitMarker = element('div', 'hit-marker');
  private readonly hint = element('div', 'hint');
  private readonly message = element('div', 'message');
  private readonly pain = element('div', 'pain');
  private readonly speed = element('div', 'speed');
  private readonly keys = element('div', 'keys');
  private readonly safeLabel = element('div', 'safe-label', 'Safe zone');
  private readonly healthNumber = element('span');
  private readonly healthFill = element('div', 'fill');
  private readonly weaponName = element('div', 'weapon-name');
  private readonly weaponFill = element('div', 'fill');
  private readonly weaponSpending = element('div', 'spending');
  private lastHealthShare = 0;
  private lastKeyColors = '';

  constructor(
    parent: HTMLElement,
    private readonly reloadKey: string,
  ) {
    this.root.append(
      this.scope,
      this.pain,
      this.powerRing,
      this.crosshair,
      this.hitMarker,
      this.hint,
      this.message,
      element(
        'div',
        'health',
        '',
        this.keys,
        this.safeLabel,
        element('div', 'health-label', 'Health ', this.healthNumber),
        element('div', 'bar', '', this.healthFill),
      ),
      element(
        'div',
        'weapon',
        '',
        this.speed,
        this.weaponName,
        element('div', 'bar', '', this.weaponFill, this.weaponSpending),
      ),
    );
    parent.append(this.root);
  }

  set visible(visible: boolean) {
    this.root.hidden = !visible;
  }

  update(status: HudStatus): void {
    this.scope.hidden = !status.scoped;
    this.crosshair.dataset.hook = status.hook;
    this.speed.textContent = `${status.metresPerSecond.toFixed(0)} m/s`;
    this.healthNumber.textContent = `${Math.ceil(status.health)}`;
    this.healthFill.style.scale = `${status.health / status.maxHealth} 1`;
    this.safeLabel.hidden = !status.safe;
    this.weaponName.textContent = status.weaponName;
    this.updateWeapon(status.weapon);
    this.updateKeys(status.keyColors);

    // As a share, because the end of the secret code is not an injury.
    const share = status.health / status.maxHealth;
    if (share < this.lastHealthShare) replay(this.pain);
    this.lastHealthShare = share;
  }

  /** Shows for a moment that an attack did damage. */
  showHit(): void {
    replay(this.hitMarker);
  }

  /** Shows a text in the middle of the screen for a few seconds. */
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

  private updateWeapon({ level, spending, color, hint }: WeaponStatus): void {
    this.root.style.setProperty('--power', color);
    this.weaponFill.style.scale = `${level} 1`;
    this.weaponFill.classList.toggle('waiting', level < 1 && spending === 0);

    // The part that the coming shot will use is the end of what is left.
    this.weaponSpending.style.left = `${(level - spending) * 100}%`;
    this.weaponSpending.style.width = `${spending * 100}%`;
    this.powerRing.hidden = spending === 0;
    this.powerRing.style.setProperty('--share', String(spending));

    const texts = { none: '', reloading: 'Reloading', empty: `Empty: press ${this.reloadKey}` };
    this.hint.textContent = texts[hint];
  }
}

/** Starts an element's CSS animation from the beginning. */
function replay(node: HTMLElement): void {
  node.classList.remove('active');
  void node.offsetWidth; // Makes the browser notice that the class was gone.
  node.classList.add('active');
}
