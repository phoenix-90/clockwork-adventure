import { Group, PointLight, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { LampLights, MOST_LIGHTS, shares } from '../src/world/LampLights';
import type { LampData } from '../src/world/roomData';

describe('the lamps of a room', () => {
  it('all shine if there are only a few of them', () => {
    expect(shares([3, 500], 2)).toEqual([1, 1]);
  });

  it('shine near you, and come on slowly', () => {
    expect(shares([0, 4, 15, 20, 60], 3)).toEqual([1, 1, 0.5, 0, 0]);
  });

  it('never need more lights than there are', () => {
    const lit = shares(Array.from({ length: 50 }, (_, i) => (i * 7) % 11), MOST_LIGHTS).filter((share) => share > 0);
    expect(lit.length).toBeLessThanOrEqual(MOST_LIGHTS);
  });

  it('take their light along to where you are', () => {
    const lamps = Array.from({ length: 40 }, (_, i): LampData => ({ at: [0, 3, -i * 15], color: '#ffffff', brightness: 2, range: 20 }));
    const scene = new Scene();
    const home = new Group();
    const view = new LampLights(lamps, () => home, scene);
    const lights = scene.children.filter((child) => child instanceof PointLight);
    expect(lights).toHaveLength(MOST_LIGHTS);
    view.update(new Vector3(0, 2, -450));
    const near = lights.filter(({ position, intensity }) => intensity > 0 && Math.abs(position.z + 450) < 50);
    expect(near).toHaveLength(7);
    for (const { intensity } of near) expect(intensity).toBe(200);
  });
});
