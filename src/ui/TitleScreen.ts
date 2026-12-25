import { element } from './dom';

export interface TitleHandlers {
  onPlay(): void;
  onSettings(): void;
}

/** The first thing you see: the name of the game and two buttons, in front of `TitleScene`. */
export class TitleScreen {
  private readonly notice = element('p', 'notice');
  private readonly root: HTMLElement;

  constructor(parent: HTMLElement, name: string, handlers: TitleHandlers) {
    const play = element('button', 'primary', 'Play');
    const settings = element('button', '', 'Settings');
    play.addEventListener('click', handlers.onPlay);
    settings.addEventListener('click', handlers.onSettings);
    this.root = element(
      'div',
      'title-screen',
      '',
      element('h1', '', name),
      element('div', 'title-buttons', '', play, settings),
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
