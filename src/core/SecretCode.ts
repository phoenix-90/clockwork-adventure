/** What the secret code gives you until the round ends. */
export interface Strength {
  /** Health of the player afterwards. */
  health: number;
  /** Damage of every weapon in your own hands afterwards. */
  damage: number;
  /** How many times as fast you attack and reload on foot afterwards. 3 is a boost of 200%. */
  attackSpeed: number;
  /** Damage of every hit of the mech afterwards. */
  mechDamage: number;
}

/** The format of assets/data/secret-code.json. */
export interface SecretCodeData extends Strength {
  /** The keys to press one after another, by their names in the browser. */
  keys: string[];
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
