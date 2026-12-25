import { describe, expect, it } from 'vitest';
import { recoilAt } from '../src/combat/recoil';
import { DEFAULT_SETTINGS } from '../src/core/Settings';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { CameraRig } from '../src/player/CameraRig';

describe('recoil', () => {
  it('jumps up quickly, settles slowly and ends at zero', () => {
    expect(recoilAt(0, 0.5)).toBe(0);
    expect(recoilAt(0.06, 0.5)).toBeCloseTo(1);
    expect(recoilAt(0.25, 0.5)).toBeGreaterThan(0.3);
    expect(recoilAt(0.5, 0.5)).toBe(0);
    expect(recoilAt(Infinity, 0.5)).toBe(0);
  });

  it('throws the aim up, and brings it back to where it was', async () => {
    const rig = new CameraRig(await PhysicsWorld.create());
    const height = () => rig.aimRay().direction.y;
    rig.kick(8, 0.5);
    rig.settle(0.06);
    expect(height()).toBeCloseTo(Math.sin((8 * Math.PI) / 180));
    rig.settle(1);
    expect(height()).toBe(0);
  });

  it('keeps what you do with the mouse in the meantime', async () => {
    const rig = new CameraRig(await PhysicsWorld.create());
    rig.kick(8, 0.5);
    rig.look(0, 100, DEFAULT_SETTINGS);
    rig.settle(1);
    expect(rig.aimRay().direction.y).toBeCloseTo(-Math.sin(0.22));
  });
});
