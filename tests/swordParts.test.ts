import { Group, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import type { Arsenal } from '../src/combat/Arsenal';
import { SwordParts } from '../src/combat/SwordParts';

function setUp() {
  const add = (parent: Object3D, name: string) => {
    const part = new Group();
    part.name = name;
    parent.add(part);
    return part;
  };
  const model = new Group();
  const blade = add(model, 'blade');
  const front = add(blade, 'blade_front');
  const feathers = [1, 2, 3].map((number) => add(model, `feather_${number}`));
  const sword = { progress: null as number | null, blocking: false, catchAge: Infinity, tuning: { model: 'test' } };
  const arsenal = { currentId: 'rifle', sword };
  const parts = new SwordParts(model, arsenal as unknown as Arsenal);
  const play = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) parts.update(1 / 60);
  };
  return { arsenal, sword, parts, blade, front, feathers, play };
}

describe('the parts of the sword', () => {
  it('unfold when you take the sword: first the blade, then the feathers', () => {
    const { arsenal, blade, front, feathers, play } = setUp();
    play(1);
    expect(blade.visible).toBe(false);
    arsenal.currentId = 'sword';
    play(0.35);
    expect(blade.scale.z).toBe(1);
    expect(front.position.z).toBeGreaterThan(0);
    expect(feathers[0].rotation.y).not.toBeCloseTo(0);
    play(0.4);
    expect(front.position.z).toBeCloseTo(0);
    for (const feather of feathers) expect(feather.rotation.y).toBeCloseTo(0);
  });

  it('fold again when you put the sword away', () => {
    const { arsenal, parts, play } = setUp();
    arsenal.currentId = 'sword';
    play(1);
    expect(parts.unfolding.progress).toBe(1);
    arsenal.currentId = 'rifle';
    play(0.1);
    expect(parts.unfolding.progress).toBe(0);
  });

  it('hurry when you already swing', () => {
    const { arsenal, sword, parts, play } = setUp();
    arsenal.currentId = 'sword';
    play(0.2);
    sword.progress = 0.1;
    play(0.12);
    expect(parts.unfolding.progress).toBe(1);
  });
});
