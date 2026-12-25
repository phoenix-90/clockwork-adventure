import { MathUtils } from 'three';
import type { HookPhase } from './GrapplingHook';

interface Spring {
  /** In radians per second. */
  stiffness: number;
  /** Below 1 it swings past its place a few times. */
  damping: number;
}

/** The claw springs open with a wobble, and snaps shut without one. */
const OPENS: Spring = { stiffness: 38, damping: 0.4 };
const SHUTS: Spring = { stiffness: 48, damping: 0.9 };

/** How much the rope is coiled up, from 0 (tight) to 1, and how fast that changes. */
const COILS: Record<HookPhase, { amount: number; speed: number }> = {
  stowed: { amount: 0, speed: 0 },
  flying: { amount: 1, speed: 40 },
  attached: { amount: 0, speed: 11 },
  returning: { amount: 0.6, speed: 9 },
};
/** How fast the claw turns around the rope, in radians per second. */
const SPINS: Record<HookPhase, number> = { stowed: 0, flying: 22, attached: 0, returning: 9 };
/** A rope that pulls tight trembles like a string. */
const TREMBLE_SPEED = 48;
const TREMBLE_FADING = 6.5;

/** How the claw and the rope of the grappling hook move. Decoration only. */
export class HookMotion {
  /** 0 is a closed claw, 1 an open one. A bit more while it wobbles. */
  opening = 0;
  coil = 0;
  /** From -1 to 1: where the trembling rope is. */
  tremble = 0;
  spin = 0;
  private openingSpeed = 0;
  private phase: HookPhase = 'stowed';
  private secondsAttached = 0;

  /** Returns what just happened, if anything. */
  update(seconds: number, phase: HookPhase): 'shot' | 'bite' | null {
    const before = this.phase;
    this.phase = phase;
    if (phase === 'stowed' || before === 'stowed') this.fold();
    if (phase !== 'attached' || before !== 'attached') this.secondsAttached = 0;

    this.moveClaw(seconds, phase === 'attached' ? 0 : 1, phase === 'attached' ? SHUTS : OPENS);
    this.coil = MathUtils.damp(this.coil, COILS[phase].amount, COILS[phase].speed, seconds);
    this.spin += SPINS[phase] * seconds;
    this.secondsAttached += seconds;
    const age = this.secondsAttached;
    this.tremble = phase === 'attached' ? Math.sin(TREMBLE_SPEED * age) * Math.exp(-TREMBLE_FADING * age) : 0;

    if (phase === before) return null;
    if (phase === 'attached') return 'bite';
    return phase === 'flying' ? 'shot' : null;
  }

  /** In the launcher, the claw is folded up. */
  private fold(): void {
    this.opening = 0;
    this.openingSpeed = 0;
    this.coil = 0;
  }

  /** The exact movement of a damped spring, so it looks the same at every frame rate. */
  private moveClaw(seconds: number, goal: number, { stiffness, damping }: Spring): void {
    if (this.phase === 'stowed') return;
    const away = this.opening - goal;
    const speed = this.openingSpeed;
    const fading = damping * stiffness;
    const swinging = stiffness * Math.sqrt(1 - damping ** 2);
    const left = Math.exp(-fading * seconds);
    const cos = Math.cos(swinging * seconds);
    const sin = Math.sin(swinging * seconds) / swinging;
    this.opening = Math.max(0, goal + left * (away * cos + (speed + fading * away) * sin));
    this.openingSpeed = left * (speed * cos - (fading * speed + stiffness ** 2 * away) * sin);
  }
}
