import { element } from './dom';

/** 'busy' means the hook is flying, coming back or cooling down. */
export type HookState = 'out-of-range' | 'ready' | 'attached' | 'busy';

/** Information on top of the game. Health and weapon join in stage 2. */
export class Hud {
  private readonly root = element('div', 'hud');
  private readonly crosshair = element('div', 'crosshair');
  private readonly speed = element('div', 'speed');

  constructor(parent: HTMLElement) {
    this.root.append(this.crosshair, this.speed);
    parent.append(this.root);
  }

  set visible(visible: boolean) {
    this.root.hidden = !visible;
  }

  update(hook: HookState, metresPerSecond: number): void {
    this.crosshair.dataset.hook = hook;
    this.speed.textContent = `${metresPerSecond.toFixed(0)} m/s`;
  }
}
