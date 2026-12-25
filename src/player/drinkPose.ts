import { MathUtils } from 'three';

/** The moments of drinking, as shares of the whole time. */
const FETCHED = 0.14;
const SHOWN = 0.3;
const OPENED = 0.38;
const TIP_START = 0.36;
const AT_MOUTH = 0.5;
const EMPTY = 0.84;
const GULPS = 3;

/** How you move while you drink. Everything goes from 0 to 1. */
export interface DrinkPose {
  /** The hand goes to the belt for the bottle first. You see the bottle from then on. */
  fetched: boolean;
  /** From the belt up to where you see the bottle, and back down when it is empty. */
  raised: number;
  /** The cork flies off. */
  opened: number;
  /** From upright to the mouth. */
  tipped: number;
  drained: number;
  /** Up and back with each gulp. */
  gulp: number;
  /** Your weapon makes room. */
  lowered: number;
}

/** `share` is how much of the time is over. */
export function drinkPose(share: number): DrinkPose {
  const { smoothstep } = MathUtils;
  const drained = MathUtils.clamp((share - AT_MOUTH) / (EMPTY - AT_MOUTH), 0, 1);
  return {
    fetched: share >= FETCHED,
    raised: smoothstep(share, FETCHED, SHOWN) * (1 - smoothstep(share, EMPTY, 1)),
    opened: MathUtils.clamp((share - SHOWN) / (OPENED - SHOWN), 0, 1),
    tipped: smoothstep(share, TIP_START, AT_MOUTH) * (1 - smoothstep(share, EMPTY - 0.02, 0.96)),
    drained,
    gulp: Math.sin(drained * GULPS * Math.PI) ** 2,
    lowered: smoothstep(share, 0, 0.16) * (1 - smoothstep(share, 0.86, 1)),
  };
}
