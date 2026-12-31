import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { sprintArm, sprintLeg } from '../src/mech/sprintPose';
import type { MechTuning } from '../src/mech/tuning';
import { warpAt } from '../src/mech/warp';
import { SpeedWarp } from '../src/render/speedWarp';
import { readAsset } from './rooms';

const tuning = readAsset<MechTuning>('data/mech.json');
const HIP = 11;
const STRIDE = tuning.strideLength[1];
const FRAMES = Array.from({ length: 400 }, (_, i) => i / 400);
const legs = (push = 0, stride = STRIDE) => FRAMES.map((phase) => ({ phase, ...sprintLeg(phase, stride, HIP, push) }));

describe('the sprint of the mech', () => {
  it('has no jumps in it, also from one step to the next', () => {
    for (const push of [0, 0.5, 1]) {
      const all = legs(push, push === 1 ? 13 : STRIDE);
      all.forEach((leg, i) => {
        const next = all[(i + 1) % all.length];
        expect(Math.hypot(next.ahead - leg.ahead, next.below - leg.below)).toBeLessThan(0.45);
        expect(Math.abs(next.pitch - leg.pitch)).toBeLessThan(0.12);
      });
    }
  });

  it('brings the knee up to the hip, and folds the heel up under it', () => {
    const all = legs();
    // The knee is level with the hip if it points straight ahead.
    expect(Math.max(...all.map(({ knee }) => knee.up))).toBeGreaterThan(-0.3);
    const highest = all.reduce((best, leg) => (leg.below < best.below ? leg : best));
    expect(highest.below).toBeLessThan(HIP * 0.55);
    expect(highest.ahead).toBeLessThan(1);
  });

  it('pushes off far behind, and lands in front', () => {
    const all = legs();
    expect(Math.min(...all.map(({ ahead }) => ahead))).toBeLessThan(-5.5);
    expect(all[0].ahead).toBeGreaterThan(0.5);
    // At the start it lands below itself, and only pushes.
    expect(legs(1, 13)[0].ahead).toBeLessThan(0);
  });

  it('has the front knee up when the other foot leaves the ground', () => {
    const highest = legs().reduce((best, leg) => (leg.knee.up > best.knee.up ? leg : best));
    expect(highest.phase).toBeGreaterThan(0.55);
    expect(highest.phase).toBeLessThan(0.75);
  });

  it('bends the elbows about 90 degrees', () => {
    for (const swing of [-1, 0, 1]) {
      const { upper, lower } = sprintArm(swing, 0);
      expect(lower - upper).toBeGreaterThan(1.3);
      expect(lower - upper).toBeLessThan(2.1);
    }
    expect(sprintArm(1, 0).upper).toBeGreaterThan(0);
    expect(sprintArm(-1, 0).upper).toBeLessThan(0);
  });
});

describe('the speed warp', () => {
  const { walkSpeed, runSpeed, dash, fly, warp } = tuning;

  it('starts with the sprint and grows with the speed', () => {
    expect(warpAt(walkSpeed, warp)).toBe(0);
    expect(warpAt(fly.speed, warp)).toBe(0);
    expect(warpAt(runSpeed, warp)).toBeGreaterThan(0.3);
    expect(warpAt(runSpeed, warp)).toBeLessThan(0.5);
    expect(warpAt(fly.boost, warp)).toBeGreaterThan(warpAt(runSpeed, warp));
    expect(warpAt(dash.speed, warp)).toBe(1);
  });

  it('comes softly and goes away completely', () => {
    const camera = new PerspectiveCamera(80, 16 / 9);
    const speedWarp = new SpeedWarp();
    const ahead = new Vector3(0, 0, -70);
    expect(speedWarp.seenFrom(camera, ahead)).toBeNull();
    speedWarp.update(1, false, 1 / 60);
    expect(speedWarp.amount).toBeLessThan(0.2);
    for (let i = 0; i < 120; i++) speedWarp.update(1, false, 1 / 60);
    expect(speedWarp.amount).toBeCloseTo(1, 1);
    for (let i = 0; i < 180; i++) speedWarp.update(0, false, 1 / 60);
    expect(speedWarp.seenFrom(camera, ahead)).toBeNull();
  });

  it('flies away from where you go, and together if you go back', () => {
    const camera = new PerspectiveCamera(80, 16 / 9);
    const speedWarp = new SpeedWarp();
    for (let i = 0; i < 60; i++) speedWarp.update(1, true, 1 / 60);
    const ahead = speedWarp.seenFrom(camera, new Vector3(0, 0, -70))!;
    expect(ahead.center).toEqual({ x: 0.5, y: 0.5 });
    expect(ahead.way).toBeGreaterThan(0);
    expect(speedWarp.seenFrom(camera, new Vector3(30, 0, -70))!.center.x).toBeGreaterThan(0.5);
    expect(speedWarp.seenFrom(camera, new Vector3(0, 0, 70))!.way).toBeLessThan(0);
    expect(speedWarp.seenFrom(camera, new Vector3(70, 0, 0))!.center.x).toBeLessThan(2);
  });
});
