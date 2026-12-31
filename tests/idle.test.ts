import { Object3D, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { ModelLibrary } from '../src/render/ModelLibrary';
import { BodyMotion } from '../src/player/BodyMotion';
import { Idle } from '../src/player/Idle';
import { PlayerRig, SIDES } from '../src/player/PlayerRig';

const STEP = 1 / 60;

function rest(idle: Idle, seconds: number, busy = false): { ease: number; look: number; check: number }[] {
  return Array.from({ length: Math.round(seconds * 60) }, () => {
    idle.update(STEP, busy);
    const { ease, look, check } = idle;
    return { ease, look, check };
  });
}

describe('standing at ease', () => {
  it('only begins after a few seconds of doing nothing', () => {
    const idle = new Idle();
    expect(rest(idle, 2.9).at(-1)!.ease).toBe(0);
    expect(rest(idle, 3).at(-1)!.ease).toBeGreaterThan(0.95);
  });

  it('never begins while you are busy', () => {
    expect(rest(new Idle(), 30, true).at(-1)).toEqual({ ease: 0, look: 0, check: 0 });
  });

  it('looks to both sides and at the weapon, one after the other', () => {
    const moments = rest(new Idle(), 22);
    expect(Math.max(...moments.map(({ look }) => look))).toBeGreaterThan(0.9);
    expect(Math.min(...moments.map(({ look }) => look))).toBeLessThan(-0.9);
    expect(Math.max(...moments.map(({ check }) => check))).toBeGreaterThan(0.9);
    for (const { look, check } of moments) expect(Math.abs(look) * check).toBeLessThan(0.01);
  });

  it('is ready to fight again at once, without a jump', () => {
    const idle = new Idle();
    // In the middle of looking at the weapon.
    const before = rest(idle, 16).at(-1)!;
    expect(before.check).toBeGreaterThan(0.9);
    const after = rest(idle, 0.25, true);
    expect(after[0].check).toBeGreaterThan(0.6);
    expect(after.at(-1)!.ease).toBeLessThan(0.05);
  });

  it('stands still while the game is paused', () => {
    const idle = new Idle();
    const before = rest(idle, 6).at(-1);
    idle.update(0, false);
    expect({ ease: idle.ease, look: idle.look, check: idle.check }).toEqual(before);
  });
});

describe('the feet', () => {
  /** The joints of the player model, at the same places as in the real one. */
  function createRig(): PlayerRig {
    const part = (name: string, parent: Object3D, at: [number, number, number]) => {
      const object = new Object3D();
      object.name = name;
      object.position.set(...at);
      parent.add(object);
      return object;
    };
    const group = new Object3D();
    const hips = part('hips', group, [0, 0.8, 0]);
    const body = part('body', group, [0, 0.8, 0]);
    part('head', body, [0, 0.65, 0]);
    for (const side of SIDES) {
      const x = side === 'left' ? -0.11 : 0.11;
      part(`${side}_foot`, part(`${side}_shin`, part(`${side}_leg`, hips, [x, 0, 0]), [0, -0.35, 0]), [0, -0.35, 0]);
      for (const place of ['front', 'back']) part(`${side}_coat_${place}`, hips, [x, 0, 0]);
      part(`${side}_hand`, part(`${side}_forearm`, part(`${side}_arm`, body, [2 * x, 0.55, 0]), [0, -0.28, 0]), [0, -0.24, 0]);
    }
    return new PlayerRig({ create: () => group } as unknown as ModelLibrary);
  }

  it('stay on their spots while the hips move from side to side', () => {
    const rig = createRig();
    const motion = new BodyMotion(rig);
    const standing = { right: 0, forward: 0, climbing: 0, grounded: true, crouch: 0, sliding: false, busy: false };
    const hips: number[] = [];
    const feet = { left: [] as Vector3[], right: [] as Vector3[] };
    for (let i = 0; i < 20 * 60; i++) {
      motion.update({ ...standing, seconds: STEP }, 0);
      if (i < 60) continue;
      rig.group.updateMatrixWorld(true);
      hips.push(rig.hips.position.x);
      for (const side of SIDES) feet[side].push(rig.legs[side].end.getWorldPosition(new Vector3()));
    }
    expect(Math.max(...hips) - Math.min(...hips)).toBeGreaterThan(0.04);
    for (const side of SIDES) {
      for (const foot of feet[side]) expect(foot.distanceTo(feet[side][0])).toBeLessThan(0.004);
    }
  });
});
