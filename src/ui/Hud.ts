import { element } from './dom';

/** 'busy' means the hook is flying, coming back or cooling down. */
export type HookState = 'out-of-range' | 'ready' | 'attached' | 'busy';

export interface HudStatus {
  hook: HookState;
  metresPerSecond: number;
  health: number;
  maxHealth: number;
  weaponName: string;
  /** From 0 (just used) to 1 (ready). */
  weaponReadiness: number;
}

/** Information on top of the game. */
export class Hud {
  private readonly root = element('div', 'hud');
  private readonly crosshair = element('div', 'crosshair');
  private readonly hitMarker = element('div', 'hit-marker');
  private readonly pain = element('div', 'pain');
  private readonly speed = element('div', 'speed');
  private readonly healthNumber = element('span');
  private readonly healthFill = element('div', 'fill');
  private readonly weaponName = element('div', 'weapon-name');
  private readonly weaponFill = element('div', 'fill');
  private lastHealth = 0;

  constructor(parent: HTMLElement) {
    this.root.append(
      this.pain,
      this.crosshair,
      this.hitMarker,
      element(
        'div',
        'health',
        '',
        element('div', 'health-label', 'Health ', this.healthNumber),
        element('div', 'bar', '', this.healthFill),
      ),
      element(
        'div',
        'weapon',
        '',
        this.speed,
        this.weaponName,
        element('div', 'bar', '', this.weaponFill),
      ),
    );
    parent.append(this.root);
  }

  set visible(visible: boolean) {
    this.root.hidden = !visible;
  }

  update(status: HudStatus): void {
    this.crosshair.dataset.hook = status.hook;
    this.speed.textContent = `${status.metresPerSecond.toFixed(0)} m/s`;
    this.healthNumber.textContent = `${Math.ceil(status.health)}`;
    this.healthFill.style.scale = `${status.health / status.maxHealth} 1`;
    this.weaponName.textContent = status.weaponName;
    this.weaponFill.style.scale = `${status.weaponReadiness} 1`;
    this.weaponFill.classList.toggle('waiting', status.weaponReadiness < 1);

    if (status.health < this.lastHealth) replay(this.pain);
    this.lastHealth = status.health;
  }

  /** Shows for a moment that an attack did damage. */
  showHit(): void {
    replay(this.hitMarker);
  }
}

/** Starts an element's CSS animation from the beginning. */
function replay(node: HTMLElement): void {
  node.classList.remove('active');
  void node.offsetWidth; // Makes the browser notice that the class was gone.
  node.classList.add('active');
}
