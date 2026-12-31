import { Object3D, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BladeHold } from '../src/mech/BladeHold';
import { DAGGER_CUTS, DAGGER_GUARD, FLICK, GUARD, KNEELING, poseAt, realityCut, RUSH, SWORD_CUTS, type BladePose } from '../src/mech/bladePoses';
import type { Mech } from '../src/mech/Mech';
import type { Limb } from '../src/render/limb';

/** An arm like the one of the model, seen from the torso. */
function arm(way: number): Limb {
  const [upper, lower, end] = [new Object3D(), new Object3D(), new Object3D()];
  upper.position.set(4.375 * way, 6.125, 0.19);
  const [upperRest, lowerRest] = [new Vector3(0.7 * way, -4.69, 0), new Vector3(0.19 * way, -4.94, -0.3)];
  lower.position.copy(upperRest);
  end.position.copy(lowerRest);
  return { upper: upper.add(lower.add(end)), lower, end, upperRest, lowerRest, bend: new Vector3(way, -0.75, 0.15) };
}

function heldIn(pose: BladePose) {
  const limbs = { left: arm(-1), right: arm(1) };
  const blades = { sword: new Object3D(), dagger: new Object3D() };
  const hold = new BladeHold({} as Mech, limbs, blades);
  Object.assign(hold.pose, pose);
  hold.grips.left = hold.grips.right = 1;
  hold.apply();
  const palmOf = (side: 'left' | 'right') => {
    limbs[side].upper.updateMatrixWorld();
    return limbs[side].end!.localToWorld(new Vector3(side === 'left' ? 0.25 : -0.25, -1.4375, 0));
  };
  return { blade: blades.sword, left: palmOf('left'), right: palmOf('right') };
}

const KEYS = { cut: SWORD_CUTS.flat(), flick: FLICK, rush: RUSH, dagger: DAGGER_CUTS.flat(), reality: realityCut(0.43) };

describe('the blade in both hands', () => {
  it.each(Object.entries(KEYS))('stays in the hands all the time: %s', (_, keys) => {
    for (const { pose } of [...keys, { pose: GUARD }, { pose: DAGGER_GUARD }]) {
      const { blade, left, right } = heldIn(pose);
      expect(blade.position.distanceTo(right)).toBeLessThan(0.01);
      const handle = new Vector3(0, 2.15, 0).applyQuaternion(blade.quaternion).add(blade.position);
      expect(left.distanceTo(handle)).toBeLessThan(0.35);
      // Nearly where it should be, so the arms are long enough.
      expect(blade.position.distanceTo(pose.grip)).toBeLessThan(1.6);
    }
  });

  it('is in front of the body while it waits, with the tip up', () => {
    const { blade } = heldIn(GUARD);
    const tip = new Vector3(0, -18, 0).applyQuaternion(blade.quaternion).add(blade.position);
    expect(blade.position.z).toBeLessThan(-3);
    expect(tip.z).toBeLessThan(blade.position.z - 8);
    expect(tip.y).toBeGreaterThan(blade.position.y + 8);
  });

  it('goes through all keys without a jump', () => {
    for (const keys of [...SWORD_CUTS, ...DAGGER_CUTS, RUSH, FLICK, KEYS.reality]) {
      expect(poseAt(GUARD, keys, 0).grip.distanceTo(GUARD.grip)).toBeLessThan(1e-6);
      for (const { at, pose } of keys) {
        const now = poseAt(GUARD, keys, at);
        expect(now.grip.distanceTo(pose.grip)).toBeLessThan(1e-6);
        expect(now.turn.angleTo(pose.turn)).toBeLessThan(1e-5);
      }
      let before = poseAt(GUARD, keys, 0);
      for (let at = 0.002; at <= 1; at += 0.002) {
        const now = poseAt(GUARD, keys, at);
        expect(now.grip.distanceTo(before.grip)).toBeLessThan(0.6);
        expect(now.turn.angleTo(before.turn)).toBeLessThan(0.25);
        before = now;
      }
    }
  });

  it('begins each cut of the combo near the place where the last one ended', () => {
    for (let i = 1; i < 3; i++) {
      const last = SWORD_CUTS[i - 1].at(-1)!.pose;
      const next = SWORD_CUTS[i][0].pose;
      expect(next.grip.distanceTo(last.grip)).toBeLessThan(3);
      // Only the edge turns around.
      const tipOf = ({ turn }: BladePose) => new Vector3(0, -1, 0).applyQuaternion(turn);
      expect(tipOf(next).angleTo(tipOf(last))).toBeLessThan(0.8);
    }
  });

  it('does not go into the ground when it kneels', () => {
    const tip = new Vector3(0, -18, 1.9).applyQuaternion(new Quaternion().copy(KNEELING.turn)).add(KNEELING.grip);
    // The waist is about 8 m above the ground then.
    expect(tip.y).toBeGreaterThan(-9);
  });
});
