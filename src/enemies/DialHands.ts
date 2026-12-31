import { MathUtils, Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';
import type { Dial } from '../obstacles/Dial';
import { dialWay, onDial } from '../obstacles/dialShape';

export interface DialHandsTuning {
  damage: number;
  push: number;
  /** Seconds of warning before they move. */
  windup: number;
  /** Seconds for one turn. */
  time: number;
  /** How long the two hands are, in metres. */
  lengths: [long: number, short: number];
  /** Jump higher than this. */
  height: number;
}

const FULL_TURN = 2 * Math.PI;
/** The short hand is this far ahead of the long one. */
const APART = 2.3;
/** Nothing happens this close to the middle. */
const HUB = 1.2;

/** Two hands of light that turn over the dial once, like the clock of a day in a few seconds. */
export class DialHands {
  /** Seconds since they appeared, or null while they are not there. */
  age: number | null = null;
  private start = 0;
  private hasHurt = [false, false];

  constructor(
    readonly dial: Dial,
    readonly tuning: DialHandsTuning,
    private readonly battlefield: Battlefield,
  ) {}

  /** They begin on the other side of the dial, so that you see them come. */
  begin(prey: Vector3): void {
    this.age = 0;
    this.start = onDial(this.dial, prey).angle + Math.PI;
    this.hasHurt = [false, false];
  }

  /** They are never longer than the dial. */
  get lengths(): number[] {
    return this.tuning.lengths.map((length) => Math.min(length, this.dial.outer - 1));
  }

  clear(): void {
    this.age = null;
  }

  /** From 0 to 1 while they only warn you. */
  get winding(): number {
    return Math.min(1, (this.age ?? 0) / this.tuning.windup);
  }

  /** The angles of the long and the short one, some seconds ago. */
  anglesAt(age = this.age ?? 0): [long: number, short: number] {
    const turned = FULL_TURN * MathUtils.smoothstep(age, this.tuning.windup, this.tuning.windup + this.tuning.time);
    return [this.start + turned, this.start + APART + turned];
  }

  step(dt: number): void {
    if (this.age === null) return;
    const before = this.anglesAt();
    this.age += dt;
    const after = this.anglesAt();
    after.forEach((angle, i) => this.sweep(i, before[i], angle));
    if (this.age >= this.tuning.windup + this.tuning.time) this.age = null;
  }

  private sweep(which: number, from: number, to: number): void {
    const { battlefield, dial, tuning } = this;
    const feet = battlefield.player?.position;
    if (!feet || this.hasHurt[which] || to <= from) return;
    const above = feet.y - dial.center.y;
    const { angle, radius } = onDial(dial, feet);
    if (above > tuning.height || above < -0.5 || radius < HUB || radius > this.lengths[which]) return;
    if (MathUtils.euclideanModulo(angle - from, FULL_TURN) > to - from) return;
    this.hasHurt[which] = true;
    const push = dialWay(dial, angle + Math.PI / 2).setY(0.6).normalize().multiplyScalar(tuning.push);
    const point = feet.clone().setY(feet.y + 0.5);
    battlefield.hurtPlayer(tuning.damage, push, point, point.clone().addScaledVector(dialWay(dial, angle - Math.PI / 2), 1));
  }
}
