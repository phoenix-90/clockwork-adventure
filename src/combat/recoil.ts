import { MathUtils } from 'three';

/** The share of the time that it takes to jump up. The rest is for settling down. */
const JUMP_SHARE = 0.12;

/** How strong a recoil is at some moment: from 0 quickly up to 1, then slowly back to 0. */
export function recoilAt(age: number, time: number): number {
  const progress = age / time;
  if (progress >= 1) return 0;
  return progress < JUMP_SHARE
    ? MathUtils.smoothstep(progress, 0, JUMP_SHARE)
    : 1 - MathUtils.smoothstep(progress, JUMP_SHARE, 1);
}
