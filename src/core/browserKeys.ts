/** Missing in TypeScript, because only Chrome, Edge and Opera have it. */
interface KeyboardLock {
  lock?(keys: string[]): Promise<void>;
}

/**
 * Fills the screen with the game. Browsers only let a page have shortcuts such as Ctrl + W, which
 * closes the tab, in full screen. `keys` are the keys that the game wants for itself.
 */
export async function fillScreen(keys: string[]): Promise<void> {
  try {
    await document.documentElement.requestFullscreen();
    await (navigator as { keyboard?: KeyboardLock }).keyboard?.lock?.(keys);
  } catch {
    // The game also runs in a window. Then `confirmLeaving` is the safety net.
  }
}

/** Makes the browser ask before it closes the page, whenever `isRisky` returns true. */
export function confirmLeaving(isRisky: () => boolean): void {
  window.addEventListener('beforeunload', (event) => {
    if (isRisky()) event.preventDefault();
  });
}
