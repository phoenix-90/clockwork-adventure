/** How quickly the weapon swings back, in radians per second. */
const STIFFNESS = 13;
/** Below 1 it swings past its place a few times. At 1 it would only sink back. */
const DAMPING = 0.38;
/** How much of a change of your speed the weapon does not follow at once. */
const LOOSENESS = 0.2;
/** The weapon never moves further than this, in metres, however far you fall. */
const LIMIT = 0.13;

/**
 * What you hold hangs in your hands as on a spring. It stays behind when you jump, floats while you
 * fall and sinks when you land. All of that comes from how your speed changes.
 */
export class JumpBounce {
  private height = 0;
  private velocity = 0;
  private lastClimbing = 0;

  /** How far the weapon is above its place, in metres. */
  get offset(): number {
    return LIMIT * Math.tanh(this.height / LIMIT);
  }

  /** `climbing` is your speed upwards, in m/s. */
  update(seconds: number, climbing: number): void {
    this.velocity -= (climbing - this.lastClimbing) * LOOSENESS;
    this.lastClimbing = climbing;
    // The exact movement of a damped spring, so it looks the same at every frame rate.
    const { height, velocity } = this;
    const fading = DAMPING * STIFFNESS;
    const swinging = STIFFNESS * Math.sqrt(1 - DAMPING ** 2);
    const left = Math.exp(-fading * seconds);
    const cos = Math.cos(swinging * seconds);
    const sin = Math.sin(swinging * seconds) / swinging;
    this.height = left * (height * cos + (velocity + fading * height) * sin);
    this.velocity = left * (velocity * cos - (fading * velocity + STIFFNESS ** 2 * height) * sin);
  }
}
