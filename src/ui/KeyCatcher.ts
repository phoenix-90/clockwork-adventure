import { element } from './dom';

export interface KeyQuestion {
  title: string;
  /** Whether the mouse wheel can be chosen. */
  wheel: boolean;
  /** Whether there is a key that can be taken away instead. */
  removable: boolean;
  accepts(key: string): boolean;
}

export type KeyAnswer = { kind: 'key'; key: string } | { kind: 'remove' } | { kind: 'cancel' };

/**
 * Covers the menu and waits for the next key, mouse button or turn of the wheel. Because it lies
 * on top, clicks that choose a mouse button never press something in the menu.
 */
export class KeyCatcher {
  readonly root = element('div', 'key-catcher');
  private readonly title = element('h2');
  private readonly help = element('p');
  private readonly removeButton = element('button', '', 'Remove key');
  private question: KeyQuestion | null = null;
  private answer: (answer: KeyAnswer) => void = () => {};
  /** The mouse button that went down here. One that was already down does not count. */
  private pressedButton: number | null = null;

  constructor() {
    const cancelButton = element('button', '', 'Cancel');
    cancelButton.addEventListener('click', () => this.finish({ kind: 'cancel' }));
    this.removeButton.addEventListener('click', () => this.finish({ kind: 'remove' }));
    this.root.append(
      element('div', 'panel', '', this.title, this.help, element('div', 'buttons', '', this.removeButton, cancelButton)),
    );
    this.root.hidden = true;
    this.root.tabIndex = -1;
    this.root.setAttribute('role', 'dialog');

    // Before everyone else, or Esc would also close the settings.
    window.addEventListener('keydown', (event) => this.handleKey(event), { capture: true });
    this.root.addEventListener('mousedown', (event) => {
      if (isButton(event.target)) return;
      event.preventDefault();
      this.pressedButton = event.button;
    });
    // Not before the button is up, or the browser would go back a page with the one at the side.
    this.root.addEventListener('mouseup', (event) => {
      if (isButton(event.target) || event.button !== this.pressedButton) return;
      event.preventDefault();
      this.choose(`Mouse${event.button}`);
    });
    this.root.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        if (event.deltaY !== 0) this.choose(event.deltaY < 0 ? 'WheelUp' : 'WheelDown');
      },
      { passive: false },
    );
  }

  ask(question: KeyQuestion): Promise<KeyAnswer> {
    this.question = question;
    this.pressedButton = null;
    this.title.textContent = question.title;
    this.root.setAttribute('aria-label', question.title);
    this.help.textContent = question.wheel
      ? 'Press a key or a mouse button, or turn the mouse wheel. Esc cancels.'
      : 'Press a key or a mouse button. Esc cancels.';
    this.removeButton.hidden = !question.removable;
    this.root.hidden = false;
    this.root.focus();
    return new Promise((resolve) => {
      this.answer = resolve;
    });
  }

  private handleKey(event: KeyboardEvent): void {
    if (!this.question) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    // The key that opened this may still be down.
    if (event.repeat) return;
    if (event.code === 'Escape') this.finish({ kind: 'cancel' });
    else this.choose(event.code);
  }

  private choose(key: string): void {
    if (this.question?.accepts(key)) this.finish({ kind: 'key', key });
  }

  private finish(answer: KeyAnswer): void {
    this.question = null;
    this.root.hidden = true;
    this.answer(answer);
  }
}

const isButton = (target: EventTarget | null): boolean => target instanceof HTMLButtonElement;
