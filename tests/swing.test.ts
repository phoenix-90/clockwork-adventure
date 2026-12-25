import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import { leavesTrail, swingAt } from '../src/combat/swing';
import { Unfolding } from '../src/combat/Unfolding';

const tuning = JSON.parse(readFileSync('assets/data/weapons.json', 'utf8')) as ArsenalTuning;
const { swing } = tuning.sword;

describe('a swing', () => {
  it('has the blade in the middle at the moment that it hits', () => {
    expect(swingAt(swing.hitMoment * swing.time, swing).sweep).toBeCloseTo(0.5);
  });

  it('winds up before the slash, and goes back to rest after it', () => {
    expect(swingAt(0, swing)).toEqual({ windUp: 0, sweep: 0, recovery: 0 });
    const wound = swingAt(0.15 * swing.time, swing);
    expect(wound.windUp).toBe(1);
    expect(wound.sweep).toBeLessThan(0.01);
    const done = swingAt(0.7 * swing.time, swing);
    expect(done.sweep).toBeGreaterThan(1);
    expect(done.recovery).toBe(0);
    expect(swingAt(1, swing).recovery).toBe(1);
  });

  it('is at rest when there was none yet', () => {
    expect(swingAt(Infinity, swing).recovery).toBe(1);
    expect(leavesTrail(Infinity, swing)).toBe(false);
  });

  it('leaves a trail only around the slash', () => {
    expect(leavesTrail(0, swing)).toBe(false);
    expect(leavesTrail(swing.hitMoment * swing.time, swing)).toBe(true);
    expect(leavesTrail(swing.time, swing)).toBe(false);
  });
});

describe('unfolding', () => {
  it('takes its time in the hand, hurries in use, and starts over when put away', () => {
    const unfolding = new Unfolding(1);
    unfolding.update(0.4, true, false);
    expect(unfolding.progress).toBeCloseTo(0.4);
    expect(unfolding.share([0.5, 1])).toBe(0);
    unfolding.update(0.1, true, true);
    expect(unfolding.progress).toBeCloseTo(0.9);
    expect(unfolding.passed(0.5)).toBe(true);
    unfolding.update(0, true, true);
    expect(unfolding.passed(0.5)).toBe(false);
    unfolding.update(0.1, false, false);
    expect(unfolding.progress).toBe(0);
  });
});
