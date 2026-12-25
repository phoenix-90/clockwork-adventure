import { MathUtils } from 'three';
import type { LaserSword, SwordAttack } from './LaserSword';

/** The blade is moved to its starting point during this share of the move. */
const WIND_UP = 0.15;
/** The slash itself takes this share of the move before and after the moment that it hits. */
const SLASH = 0.21;
/** After the slash the blade goes on a little, as a share of the slash. */
const FOLLOW_THROUGH = 0.07;
/** When the sword starts to go back to rest, as a share of the move, and how many seconds that takes. */
const RECOVER_FROM = 0.72;
const RECOVER_SECONDS = 0.32;
/** How long the trail of light stays behind the blade, in seconds. */
export const TRAIL_SECONDS = 0.075;

export interface SwingPose {
  /** 0 to 1: from where the sword was to the start of the slash. */
  windUp: number;
  /** 0 to 1: from one side to the other. A bit above 1 at the end. */
  sweep: number;
  /** 0 to 1: back to the resting pose. */
  recovery: number;
}

/** Where the sword is some time after a swing began. The same for first and third person. */
export function swingAt(age: number, { time, hitMoment }: SwordAttack): SwingPose {
  const share = age / time;
  const slash = MathUtils.smoothstep(share, hitMoment - SLASH, hitMoment + SLASH);
  return {
    windUp: MathUtils.smoothstep(share, 0, WIND_UP),
    sweep: slash + FOLLOW_THROUGH * MathUtils.smoothstep(share, hitMoment, 1),
    recovery: MathUtils.smoothstep(age - RECOVER_FROM * time, 0, RECOVER_SECONDS),
  };
}

/** The age of a swing at which the slash begins. */
export const slashStart = ({ time, hitMoment }: SwordAttack): number => time * (hitMoment - SLASH);

/** Whether the blade moves fast enough to leave a trail, or did a moment ago. */
export function leavesTrail(age: number, attack: SwordAttack): boolean {
  const { time, hitMoment } = attack;
  return age > slashStart(attack) && age < time * (hitMoment + SLASH) + TRAIL_SECONDS;
}

/** Swings alternate: 1 is from the right down to the left, -1 the same way back. */
export const swingSide = (sword: LaserSword): number => (sword.swingCount % 2 === 1 ? 1 : -1);
