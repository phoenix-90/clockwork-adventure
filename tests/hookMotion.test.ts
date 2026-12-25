import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import type { HookPhase } from '../src/player/GrapplingHook';
import { HookMotion } from '../src/player/HookMotion';
import { RopeView } from '../src/player/RopeView';

function setUp(rate = 60) {
  const motion = new HookMotion();
  const play = (seconds: number, phase: HookPhase) => {
    const happened = [];
    for (let i = 0; i < Math.round(seconds * rate); i++) happened.push(motion.update(1 / rate, phase));
    return happened.filter((event) => event !== null);
  };
  return { motion, play };
}

describe('the claw of the grappling hook', () => {
  it('springs open when it is shot', () => {
    const { motion, play } = setUp();
    expect(play(0.1, 'flying')).toEqual(['shot']);
    expect(motion.opening).toBeGreaterThan(0.9);
  });

  it('is closed while it is attached, and opens when you let go', () => {
    const { motion, play } = setUp();
    play(0.2, 'flying');
    expect(play(0.15, 'attached')).toEqual(['bite']);
    expect(motion.opening).toBeLessThan(0.02);
    play(2, 'attached');
    expect(motion.opening).toBeCloseTo(0);
    expect(play(0.1, 'returning')).toEqual([]);
    expect(motion.opening).toBeGreaterThan(0.9);
  });

  it('is folded up again for the next shot', () => {
    const { motion, play } = setUp();
    play(0.3, 'flying');
    play(0.3, 'returning');
    play(0.1, 'stowed');
    expect(motion.opening).toBe(0);
    expect(play(0.1, 'flying')).toEqual(['shot']);
  });

  it('moves the same at every frame rate', () => {
    const [slow, fast] = [setUp(30), setUp(240)];
    for (const { play } of [slow, fast]) play(0.1, 'flying');
    expect(slow.motion.opening).toBeCloseTo(fast.motion.opening);
    expect(slow.motion.coil).toBeCloseTo(fast.motion.coil);
  });
});

describe('the rope', () => {
  it('coils while the hook flies, and is straight a moment after the bite', () => {
    const view = new RopeView();
    const [from, to] = [new Vector3(), new Vector3(0, 0, -15)];
    const velocity = new Vector3(0, 0, -60);
    const rope = view.group.children[0] as unknown as { geometry: { getAttribute(name: string): { array: Float32Array } } };
    const width = () => {
      const { array } = rope.geometry.getAttribute('position');
      return Math.max(...array.filter((_, i) => i % 3 !== 2).map(Math.abs));
    };
    const play = (seconds: number, phase: HookPhase) => {
      for (let i = 0; i < seconds * 60; i++) view.update(1 / 60, { phase, from, to, velocity });
    };
    play(0.2, 'flying');
    expect(width()).toBeGreaterThan(0.2);
    play(1, 'attached');
    expect(width()).toBeLessThan(0.05);
  });

  it('does not turn the claw to your eyes when it comes home', () => {
    const view = new RopeView();
    const claw = view.group.children[1];
    const from = new Vector3(0, 0, -0.6);
    const velocity = new Vector3(0, 0, 40);
    for (const z of [-8, -4, -1, -0.5, -0.1]) {
      view.update(1 / 60, { phase: 'returning', from, to: new Vector3(0, 0, z), velocity });
      expect(new Vector3(0, 1, 0).applyQuaternion(claw.quaternion).z).toBeCloseTo(-1);
    }
  });

  it('never points backwards while the hook leaves your chest', () => {
    const view = new RopeView();
    const claw = view.group.children[1];
    const picture = { from: new Vector3(0, 0, -0.6), to: new Vector3(0, 0, -0.2), velocity: new Vector3(0, 0, -60) };
    view.update(1 / 60, { phase: 'flying', ...picture });
    expect(new Vector3(0, 1, 0).applyQuaternion(claw.quaternion).z).toBeCloseTo(-1);
    expect(claw.position.distanceTo(picture.from)).toBeCloseTo(0);
  });
});
