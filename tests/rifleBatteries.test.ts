import { Group, Mesh, MeshBasicMaterial, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { RifleBatteries } from '../src/combat/RifleBatteries';
import type { SteamRifle } from '../src/combat/SteamRifle';

function setUp(charge: number) {
  const model = new Group();
  const slots: Object3D[] = [1, 2, 3, 4].map((number) => {
    const battery = new Group();
    battery.name = `battery_${number}`;
    battery.add(new Mesh(undefined, new MeshBasicMaterial()));
    model.add(battery);
    return battery;
  });
  const rifle = { charge, reloading: false, color: '#5cc8ff', tuning: { model: 'test' } };
  const batteries = new RifleBatteries(model, rifle as unknown as SteamRifle);
  const show = (change: Partial<typeof rifle>) => {
    Object.assign(rifle, change);
    batteries.update(1 / 60);
    return slots.map((slot) => slot.visible);
  };
  const falling = () => model.children.slice(4).map((spent) => spent.visible);
  const levels = () => slots.map((slot) => (slot.children[0].visible ? slot.children[0].scale.x : 0));
  return { show, falling, levels, batteries };
}

describe('the batteries of the rifle', () => {
  it('show the charge with their liquid', () => {
    const { show, levels } = setUp(1);
    expect(show({ charge: 0.625 })).toEqual([true, true, true, true]);
    expect(levels()).toEqual([1, 1, 0.5, 0]);
  });

  it('are swapped one by one, except the full ones', () => {
    const { show, falling } = setUp(0.3);
    show({});
    expect(show({ reloading: true })).toEqual([true, true, false, false]);
    expect(falling()).toEqual([false, true, true, true]);
    expect(show({ charge: 0.6 })).toEqual([true, true, true, false]);
    expect(show({ charge: 1, reloading: false })).toEqual([true, true, true, true]);
  });

  it('leave their slots open when you stop reloading early', () => {
    const { show, falling } = setUp(0);
    show({ reloading: true });
    expect(show({ charge: 0.5 })).toEqual([true, true, true, false]);
    expect(show({ charge: 0.5, reloading: false })).toEqual([true, true, false, false]);
    for (let i = 0; i < 60; i++) show({});
    // Shot empty, the two that are left stay in, and only those can fall out.
    expect(show({ charge: 0 })).toEqual([true, true, false, false]);
    show({ reloading: true });
    expect(falling()).toEqual([true, true, false, false]);
  });
});
