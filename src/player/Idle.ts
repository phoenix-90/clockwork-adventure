import { MathUtils } from 'three';

const { damp, lerp, smoothstep } = MathUtils;

const BREATH_SECONDS = 3.7;
/** From one leg to the other and back. */
const WEIGHT_SECONDS = 9;
/** How long you do nothing before you stand at ease, in seconds. */
const EASE_AFTER = 3;
/** You relax slowly, and are ready again at once. */
const RELAX_SPEED = 3;
const READY_SPEED = 18;
/** At ease, these happen again and again. Seconds from the start of each round. */
const ROUND = 17;
const LOOK_AROUND = [1.5, 7.5] as const;
const CHECK_WEAPON = [10.5, 15] as const;
/** How long each of them takes to begin and to end. */
const BLEND = 0.9;

/** What you do while you stand still. All values change smoothly. */
export class Idle {
  /** From -1 (out) to 1 (in). */
  breath = 0;
  /** The leg you stand on, from -1 (left) to 1 (right). */
  weight = 0;
  /** From 0 (ready to fight) to 1 (at ease). */
  ease = 0;
  /** Where the head turns, from -1 (right) to 1 (left). */
  look = 0;
  /** From 0 to 1 (looking at the weapon in your hands). */
  check = 0;
  /** From -1 to 1: shows one side of the weapon, then the other. */
  turnOver = 0;
  private time = 0;
  private rested = 0;
  /** Seconds at ease. */
  private clock = 0;

  /** `busy` is true while you do anything other than standing. */
  update(seconds: number, busy: boolean): void {
    this.time += seconds;
    this.breath = Math.sin((this.time / BREATH_SECONDS) * 2 * Math.PI);
    // Rests on each leg for a while, instead of swinging like a pendulum.
    this.weight = Math.tanh(2.2 * Math.sin((this.time / WEIGHT_SECONDS) * 2 * Math.PI));

    this.rested = busy ? 0 : this.rested + seconds;
    const relaxing = this.rested > EASE_AFTER;
    this.ease = damp(this.ease, Number(relaxing), relaxing ? RELAX_SPEED : READY_SPEED, seconds);
    // While you get ready the round goes on, so that nothing jumps.
    this.clock = relaxing || this.ease > 0.001 ? this.clock + seconds : 0;
    const moment = this.clock % ROUND;
    const [from, to] = LOOK_AROUND;
    const side = lerp(1, -1, smoothstep(moment, lerp(from, to, 0.42), lerp(from, to, 0.62)));
    this.look = side * during(moment, LOOK_AROUND) * this.ease;
    this.check = during(moment, CHECK_WEAPON) * this.ease;
    this.turnOver = this.check * Math.sin(((moment - CHECK_WEAPON[0]) / (CHECK_WEAPON[1] - CHECK_WEAPON[0])) * 2 * Math.PI);
  }
}

/** 1 between two moments, and 0 outside of them. */
function during(moment: number, [from, to]: readonly [number, number]): number {
  return smoothstep(moment, from, from + BLEND) * (1 - smoothstep(moment, to - BLEND, to));
}
