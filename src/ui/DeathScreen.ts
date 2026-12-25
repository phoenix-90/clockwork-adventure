import { element } from './dom';

export interface DeathHandlers {
  /** Starts a new round: in the sandbox if you died there, else in the first level. */
  onRetry(): void;
  onTitle(): void;
}

/** Shown in front of the stopped level after you lost all your health. */
export class DeathScreen {
  private readonly notice = element('p', 'notice');
  private readonly root: HTMLElement;

  constructor(parent: HTMLElement, handlers: DeathHandlers) {
    const retry = element('button', 'primary', 'Retry');
    const title = element('button', '', 'Title');
    retry.addEventListener('click', handlers.onRetry);
    title.addEventListener('click', handlers.onTitle);
    this.root = element(
      'div',
      'death-screen',
      '',
      element('h1', '', 'You died'),
      element('div', 'death-buttons', '', retry, title),
      this.notice,
    );
    this.root.hidden = true;
    parent.append(this.root);
  }

  get visible(): boolean {
    return !this.root.hidden;
  }

  set visible(visible: boolean) {
    this.root.hidden = !visible;
    this.showNotice('');
  }

  showNotice(text: string): void {
    this.notice.textContent = text;
  }
}
