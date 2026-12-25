import { readFileSync } from 'node:fs';
import { Object3D, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { seenFrom } from '../src/player/BodyMotion';
import { flight, LEG, legPose, legReach, runShare, stepLength } from '../src/player/gait';
import { bendLimb, type Limb } from '../src/player/PlayerRig';
import type { RoomLook } from '../src/world/RoomView';

/** Where the ankle is, seen from the hip: ahead and down. */
function ankle(stride: number, run: number): [number, number] {
  const { hip, knee } = legPose(stride, run);
  return [
    LEG.thigh * Math.sin(hip) + LEG.shin * Math.sin(hip - knee),
    LEG.thigh * Math.cos(hip) + LEG.shin * Math.cos(hip - knee),
  ];
}
const MOMENTS = Array.from({ length: 80 }, (_, i) => i / 80);

describe.each([['walking', 0], ['running', 1]])('%s', (_, run) => {
  it('never bends a knee the wrong way', () => {
    for (const moment of MOMENTS) expect(legPose(moment, run).knee).toBeGreaterThan(0);
  });

  it('moves the foot backwards on the ground and forwards in the air', () => {
    for (let i = 1; i <= 6; i++) expect(ankle(i * 0.05, run)[0]).toBeLessThan(ankle((i - 1) * 0.05, run)[0]);
    expect(ankle(0.9, run)[0]).toBeGreaterThan(ankle(0.6, run)[0] + 0.3);
    // The foot that comes forwards is higher than the one that stands.
    expect(ankle(0.75, run)[1]).toBeLessThan(ankle(0.25, run)[1] - 0.05);
  });

  it('is one smooth movement that repeats', () => {
    expect(legPose(1.3, run).hip).toBeCloseTo(legPose(0.3, run).hip);
    for (const moment of MOMENTS) {
      const [now, next] = [legPose(moment, run), legPose(moment + 1 / 80, run)];
      expect(Math.abs(next.hip - now.hip)).toBeLessThan(0.15);
      expect(Math.abs(next.knee - now.knee)).toBeLessThan(0.2);
    }
  });
});

describe('the stride', () => {
  it('changes from walking to running, with longer steps', () => {
    expect(runShare(2)).toBe(0);
    expect(runShare(10)).toBe(1);
    expect(stepLength(10)).toBeGreaterThan(stepLength(3));
  });

  it('only leaves the ground while running', () => {
    expect(Math.max(...MOMENTS.map((moment) => flight(moment, 0)))).toBe(0);
    expect(Math.max(...MOMENTS.map((moment) => flight(moment, 1)))).toBeGreaterThan(0.05);
  });

  it('stands on the whole sole with a straight leg', () => {
    expect(legReach({ hip: 0, knee: 0, foot: 0 })).toBeCloseTo(LEG.hipHeight);
  });

  it('knows which way you go, seen from yourself', () => {
    const { right, forward } = seenFrom(0, new Vector3(3, 0, -4));
    expect([right, forward]).toEqual([3, 4]);
    // Turned to the left by a quarter, the same way is to the right and back.
    const turned = seenFrom(Math.PI / 2, new Vector3(3, 0, -4));
    expect(turned.right).toBeCloseTo(4);
    expect(turned.forward).toBeCloseTo(-3);
  });
});

describe('an arm or a leg', () => {
  const END = new Vector3(0, -0.3, 0);
  function createLimb(): Limb {
    const [upper, lower, end] = [new Object3D(), new Object3D(), new Object3D()];
    upper.position.set(0.3, 1.4, 0);
    lower.position.set(0, -0.3, 0);
    upper.add(lower);
    lower.add(end);
    return { upper, lower, end };
  }
  const endOf = ({ upper, lower }: Limb) => {
    upper.updateMatrixWorld(true);
    return lower.localToWorld(END.clone());
  };

  it.each([1, -1] as const)('reaches a point, bent to side %i', (direction) => {
    for (const target of [new Vector3(0.1, 1.2, -0.4), new Vector3(0.5, 1, 0.1), new Vector3(0.3, 1.8, -0.2)]) {
      const limb = createLimb();
      bendLimb(limb, END, target, new Vector3(0.4, -1, 0.2), direction);
      expect(endOf(limb).distanceTo(target)).toBeLessThan(1e-6);
    }
  });

  it('points the joint where it should', () => {
    const limb = createLimb();
    bendLimb(limb, END, new Vector3(0.3, 1, 0), new Vector3(0, 0, -1), -1);
    limb.upper.updateMatrixWorld(true);
    expect(limb.lower.getWorldPosition(new Vector3()).z).toBeLessThan(-0.1);
  });

  it('stretches towards a point that is too far away', () => {
    const limb = createLimb();
    const target = new Vector3(0.3, 1.4, -5);
    bendLimb(limb, END, target, new Vector3(0, -1, 0), 1);
    expect(endOf(limb).distanceTo(new Vector3(0.3, 1.4, -0.6))).toBeLessThan(0.01);
  });
});

describe('the title room', () => {
  it('uses only materials that exist', () => {
    const read = (path: string) => JSON.parse(readFileSync(`assets/${path}`, 'utf8')) as unknown;
    const room = read('rooms/title.json') as RoomLook;
    const known = Object.keys(read('data/materials.json') as object);
    for (const { material } of [...room.boxes, ...room.cylinders, ...room.cogs]) expect(known).toContain(material);
  });
});
