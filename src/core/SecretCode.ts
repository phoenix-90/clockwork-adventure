/** The format of assets/data/secret-code.json. */
export interface SecretCodeData {
  /** The keys to press one after another, by their names in the browser. */
  keys: string[];
  /** Health of the player afterwards. */
  health: number;
  /** Damage of every weapon afterwards. */
  damage: number;
}

/** Notices when some keys are pressed in the right order. */
export class SecretCode {
  private latest: string[] = [];

  constructor(private readonly keys: readonly string[]) {}

  /** Call for every key that goes down. True when it was the last one of the code. */
  enter(key: string): boolean {
    // Keyboards can have two Enter keys.
    this.latest.push(key === 'NumpadEnter' ? 'Enter' : key);
    this.latest = this.latest.slice(-this.keys.length);
    const complete = this.latest.join() === this.keys.join();
    if (complete) this.latest = [];
    return complete;
  }
}
