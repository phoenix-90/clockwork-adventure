export const STEP_SECONDS = 1 / 60;

/** After a long pause (a hidden tab, say) skip time instead of catching up. */
const MAX_FRAME_SECONDS = 0.1;

export interface LoopHandlers {
  /** Advances the game by exactly STEP_SECONDS. */
  step(dt: number): void;
  /** Draws. `blend` (0 to 1) is how far we are between the last two steps. */
  draw(blend: number, frameSeconds: number): void;
}

/** Runs game logic at a fixed rate and draws as often as the screen allows. */
export class GameLoop {
  paused = true;
  private lastTime = 0;
  private unspent = 0;

  constructor(private readonly handlers: LoopHandlers) {}

  start(): void {
    requestAnimationFrame((time) => {
      this.lastTime = time;
      this.frame(time);
    });
  }

  private readonly frame = (time: number): void => {
    requestAnimationFrame(this.frame);
    const frameSeconds = Math.min((time - this.lastTime) / 1000, MAX_FRAME_SECONDS);
    this.lastTime = time;

    if (!this.paused) {
      this.unspent += frameSeconds;
      while (this.unspent >= STEP_SECONDS && !this.paused) {
        this.handlers.step(STEP_SECONDS);
        this.unspent -= STEP_SECONDS;
      }
      // A step can pause the game. Then the time that is left is skipped.
      this.unspent %= STEP_SECONDS;
    }
    this.handlers.draw(this.unspent / STEP_SECONDS, frameSeconds);
  };
}
