import { element } from './dom';

export interface TitleHandlers {
  /** Starts with the first level. */
  onPlay(): void;
  /** Starts the level for trying things out. */
  onSandbox(): void;
  onSettings(): void;
}

/** The first thing you see: the name of the game and its buttons, in front of `TitleScene`. */
export class TitleScreen {
  private readonly notice = element('p', 'notice');
  private readonly root: HTMLElement;

  constructor(parent: HTMLElement, name: string, handlers: TitleHandlers) {
    const play = element('button', 'primary', 'Play');
    const sandbox = element('button', '', 'Sandbox');
    const settings = element('button', '', 'Settings');
    play.addEventListener('click', handlers.onPlay);
    sandbox.addEventListener('click', handlers.onSandbox);
    settings.addEventListener('click', handlers.onSettings);
    this.root = element(
      'div',
      'title-screen',
      '',
      element('h1', '', name),
      element('div', 'title-buttons', '', play, sandbox, settings),
      this.notice,
    );
    parent.append(this.root);
  }

  get visible(): boolean {
    return !this.root.hidden;
  }

  set visible(visible: boolean) {
    this.root.hidden = !visible;
    this.showNotice('');
  }

  /** Hides the texts while a menu is in front of them. The scene stays. */
  set covered(covered: boolean) {
    this.root.classList.toggle('covered', covered);
  }

  showNotice(text: string): void {
    this.notice.textContent = text;
  }
}
