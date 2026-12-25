import { MathUtils } from 'three';

/** The healing potions, in assets/data/player.json. */
export interface PotionsTuning {
  /** File name in assets/models, without ".glb". */
  model: string;
  /** A round starts with this many, and you never carry more. */
  most: number;
  heal: number;
  /** Seconds. The health comes at the end. */
  drinkTime: number;
}

/** The time while you drink a potion. Your hands are busy until it is empty. */
export class Drinking {
  /** Seconds since you began, or null if you are not drinking. */
  private age: number | null = null;
  private previousAge = 0;

  constructor(private readonly tuning: PotionsTuning) {}

  get active(): boolean {
    return this.age !== null;
  }

  start(): void {
    this.age = 0;
    this.previousAge = 0;
  }

  stop(): void {
    this.age = null;
  }

  /** Returns true in the step in which the potion is empty. */
  step(dt: number): boolean {
    if (this.age === null) return false;
    this.previousAge = this.age;
    this.age += dt;
    if (this.age < this.tuning.drinkTime) return false;
    this.stop();
    return true;
  }

  /** For drawing, between the last two steps: from 0 to 1, or null if you are not drinking. */
  share(blend: number): number | null {
    if (this.age === null) return null;
    return MathUtils.lerp(this.previousAge, this.age, blend) / this.tuning.drinkTime;
  }
}
