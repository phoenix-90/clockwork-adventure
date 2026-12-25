import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { blowOf, hammerAt, hammerPoseAt, strikeOf, type HammerPoses, type HammerState } from '../src/combat/hammerPose';
import { STEP_SECONDS } from '../src/core/GameLoop';
import { arsenal } from './Arena';

const { hammer: tuning } = arsenal;
const { time, hitMoment } = tuning.swing;
const FACE = new Vector3(0, -1, -0.2);
const POSES: HammerPoses = {
  rest: hammerAt(new Vector3(0.3, -0.5, -0.7), new Vector3(0.2, 0.7, -0.7), FACE),
  raised: hammerAt(new Vector3(0.4, -0.2, -0.5), new Vector3(0.3, 0.8, 0.3), new Vector3(0, 0.6, -0.8)),
  over: hammerAt(new Vector3(0.3, -0.1, -0.6), new Vector3(0.1, 0.8, -0.5), new Vector3(0, -0.4, -0.9)),
  ahead: hammerAt(new Vector3(0.1, -0.2, -0.7), new Vector3(0, 0.1, -1), FACE),
  struck: hammerAt(new Vector3(0, -0.4, -0.7), new Vector3(0, -0.4, -0.9), FACE),
  steaming: hammerAt(new Vector3(0.3, -0.4, -0.7), new Vector3(0.3, 0.4, -0.8), FACE),
  flying: hammerAt(new Vector3(0.3, -0.3, -0.6), new Vector3(0.2, 0.9, -0.4), FACE),
};

const swinging = (share: number): HammerState => ({ swingAge: share * time, landAge: Infinity, leap: null, tuning });
const landed = (landAge: number): HammerState => ({ swingAge: Infinity, landAge, leap: null, tuning });
const headAt = (state: HammerState) => {
  const { position, turn } = hammerPoseAt(POSES, blowOf(state), POSES.rest);
  return new Vector3(0, 0, -0.9).applyQuaternion(turn).add(position);
};

describe('a swing of the hammer', () => {
  it('begins and ends at rest', () => {
    const rest = headAt(swinging(2));
    expect(headAt(swinging(0)).distanceTo(rest)).toBeCloseTo(0);
    expect(headAt(swinging(0.9999)).distanceTo(rest)).toBeCloseTo(0, 2);
  });

  it('is ahead of you when it hits, and at the floor right after that', () => {
    expect(headAt(swinging(hitMoment)).y).toBeCloseTo(-0.11, 0);
    expect(headAt(swinging(hitMoment)).z).toBeLessThan(-1.4);
    expect(blowOf(swinging(hitMoment))?.strike).toBeLessThan(0.8);
    expect(blowOf(swinging(hitMoment + 0.05))?.strike).toBe(1);
  });

  it('gets faster until it hits', () => {
    const speedAt = (share: number) => headAt(swinging(share)).distanceTo(headAt(swinging(share + 0.01)));
    expect(speedAt(hitMoment)).toBeGreaterThan(2 * speedAt(0.38));
    expect(speedAt(hitMoment)).toBeGreaterThan(3 * speedAt(0.2));
  });

  it('bounces off the floor, less each time', () => {
    const bounces = Array.from({ length: 40 }, (_, i) => blowOf(swinging(hitMoment + 0.035 + i * 0.01))?.bounce ?? 0);
    expect(Math.max(...bounces.slice(0, 15))).toBeGreaterThan(0.4);
    expect(Math.max(...bounces.slice(18))).toBeLessThan(0.2);
  });

  it('never jumps from one step to the next', () => {
    const step = STEP_SECONDS / time;
    for (let share = 0; share < 1; share += step) {
      expect(headAt(swinging(share)).distanceTo(headAt(swinging(share + step)))).toBeLessThan(0.6);
    }
  });

  it('starts from wherever the hammer was', () => {
    const { position } = hammerPoseAt(POSES, blowOf(swinging(0)), POSES.rest, POSES.struck);
    expect(position.distanceTo(POSES.struck.position)).toBeCloseTo(0);
  });
});

describe('the trail of the hammer', () => {
  it('is only there while it comes down', () => {
    expect(strikeOf(swinging(0.2))).toBeNull();
    expect(strikeOf(swinging(hitMoment))?.age).toBeGreaterThan(0);
    expect(strikeOf(swinging(2))).toBeNull();
    expect(strikeOf(landed(0.03))?.age).toBeCloseTo(0.03);
    expect(strikeOf({ ...landed(Infinity), leap: { strength: 1, age: 0.3 } })).toBeNull();
  });
});
