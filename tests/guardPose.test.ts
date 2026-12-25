import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { turnSword } from '../src/combat/guardPose';

describe('turning the sword to block', () => {
  it('points the blade and the cutting edge where they should go', () => {
    const blade = new Vector3(-0.88, 0.42, -0.22);
    const turn = turnSword(blade, new Vector3(0, 0.75, -0.65));
    // Models point along -Z, and the sword's edge along +X.
    const pointed = new Vector3(0, 0, -1).applyQuaternion(turn);
    expect(pointed.angleTo(blade)).toBeCloseTo(0);
    const edge = new Vector3(1, 0, 0).applyQuaternion(turn);
    expect(edge.dot(pointed)).toBeCloseTo(0);
    expect(edge.z).toBeLessThan(-0.5);
    expect(edge.y).toBeGreaterThan(0.5);
  });
});
