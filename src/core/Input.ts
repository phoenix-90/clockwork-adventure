import type { Action, KeyBinds } from './KeyBinds';

/** Turns keyboard and mouse events into game actions. */
export class Input {
  private readonly heldKeys = new Set<string>();
  private readonly pressedKeys = new Set<string>();
  private lookX = 0;
  private lookY = 0;

  constructor(
    private readonly surface: HTMLElement,
    private readonly keyBinds: KeyBinds,
    onCaptureChange: (captured: boolean) => void,
    onKey: (key: string) => void,
    /** The left button of the mouse. Returns true if the click was for a screen, and not for the game. */
    onClick: () => boolean,
  ) {
    window.addEventListener('keydown', (event) => {
      if (!this.captured) return;
      event.preventDefault();
      if (event.repeat) return;
      this.press(event.code);
      onKey(event.code);
    });
    window.addEventListener('keyup', (event) => this.heldKeys.delete(event.code));
    window.addEventListener('mousedown', (event) => {
      if (!this.captured) return;
      // Otherwise the middle button scrolls.
      event.preventDefault();
      if (event.button === 0 && onClick()) return;
      this.press(`Mouse${event.button}`);
    });
    window.addEventListener('mouseup', (event) => {
      // Otherwise the buttons at the side of the mouse leave the page.
      if (this.captured) event.preventDefault();
      this.heldKeys.delete(`Mouse${event.button}`);
    });
    window.addEventListener('wheel', (event) => {
      // The wheel has no "held" state, so it only counts as a press.
      if (this.captured && event.deltaY !== 0) this.pressedKeys.add(event.deltaY < 0 ? 'WheelUp' : 'WheelDown');
    });
    window.addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('blur', () => this.releaseAll());
    window.addEventListener('mousemove', (event) => {
      if (!this.captured) return;
      this.lookX += event.movementX;
      this.lookY += event.movementY;
    });
    document.addEventListener('pointerlockchange', () => {
      this.releaseAll();
      onCaptureChange(this.captured);
    });
  }

  get captured(): boolean {
    return document.pointerLockElement === this.surface;
  }

  /**
   * Hides the mouse pointer and gives its movement to the game.
   * Returns false if the browser refuses, as it does for a second after Esc.
   */
  async capture(): Promise<boolean> {
    try {
      await this.surface.requestPointerLock();
      return true;
    } catch {
      return false;
    }
  }

  /** All keys of the keyboard that do something in the game. */
  get keyboardKeys(): string[] {
    const keys = Object.values(this.keyBinds.values).flat();
    return keys.filter((key) => !/^(Mouse|Wheel)/.test(key));
  }

  /** True while a key is down that turns others into shortcuts of the browser, such as Ctrl + W. */
  get shortcutHeld(): boolean {
    return this.heldKeys.has('ControlLeft') || this.heldKeys.has('ControlRight');
  }

  isHeld(action: Action): boolean {
    return this.keyBinds.values[action].some((key) => this.heldKeys.has(key));
  }

  /** True only in the step right after the key went down. */
  wasPressed(action: Action): boolean {
    return this.keyBinds.values[action].some((key) => this.pressedKeys.has(key));
  }

  /** Call after each game step, so one press counts once. */
  endStep(): void {
    this.pressedKeys.clear();
  }

  /** Returns the mouse movement since the last call. */
  takeLook(): { x: number; y: number } {
    const look = { x: this.lookX, y: this.lookY };
    this.lookX = 0;
    this.lookY = 0;
    return look;
  }

  private press(key: string): void {
    this.heldKeys.add(key);
    this.pressedKeys.add(key);
  }

  private releaseAll(): void {
    this.heldKeys.clear();
    this.pressedKeys.clear();
  }
}
