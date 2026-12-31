import { Group, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { ArmorParts } from '../src/player/ArmorParts';
import type { ArmorTuning } from '../src/player/armor';
import { armorFit, type ArmorFit } from '../src/player/outfitLook';
import type { PlayerRig } from '../src/player/PlayerRig';
import type { PlayerTuning } from '../src/player/PlayerController';
import type { ModelLibrary } from '../src/render/ModelLibrary';
import { readFileSync } from 'node:fs';
import { readAsset } from './rooms';

const tuning: ArmorTuning = readAsset<PlayerTuning>('data/player.json').armor;

/** The groups of the real model, without its shapes. */
function groupsOf(model: string): Object3D {
  const file = readFileSync(`assets/models/${model}.glb`);
  const { nodes, scenes } = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12))) as {
    nodes: { name: string; children?: number[] }[];
    scenes: { nodes: number[] }[];
  };
  const build = (i: number): Object3D => {
    const group = new Group();
    group.name = nodes[i].name;
    group.add(...(nodes[i].children ?? []).map(build));
    return group;
  };
  return new Group().add(...scenes[0].nodes.map(build));
}

function setUp(ids?: ConstructorParameters<typeof ArmorParts>[3]) {
  const limb = () => ({ upper: new Group(), lower: new Group(), end: new Group() });
  const fitters: ((fit: ArmorFit) => void)[] = [];
  const watchFit = (fitter: (fit: ArmorFit) => void) => void fitters.push(fitter);
  const rig = { watchFit, body: new Group(), arms: { left: limb(), right: limb() }, legs: { left: limb(), right: limb() } };
  const parts = new ArmorParts(rig as unknown as PlayerRig, { create: groupsOf } as unknown as ModelLibrary, tuning, ids);
  const [launcher] = rig.arms.left.lower.children;
  return { rig, parts, launcher, fitters };
}

describe('armor on the character', () => {
  it('has the launcher on the left forearm, only while you wear the grapple', () => {
    const { rig, parts, launcher } = setUp();
    expect(launcher.name).toBe('armor_left_forearm');
    expect(rig.arms.right.lower.getObjectByName('launcher_claw')).toBeUndefined();
    expect(launcher.visible).toBe(false);
    parts.wear(['boots', 'grapple']);
    expect(launcher.visible).toBe(true);
    parts.wear(['boots', 'legs']);
    expect(launcher.visible).toBe(false);
  });

  it('gets wider over a thick coat, but no taller, and leaves the legs as they are', () => {
    const { rig, launcher, fitters } = setUp();
    const wear = (outfit: 'vest' | 'trench') => fitters.forEach((fitter) => fitter(armorFit(outfit)));
    wear('trench');
    const chest = rig.body.children[0];
    expect(chest.scale.x).toBeGreaterThan(1);
    expect(chest.scale.z).toBeGreaterThan(1);
    expect(chest.scale.y).toBe(1);
    expect(launcher.scale.x).toBeGreaterThan(1);
    for (const part of [...rig.legs.left.upper.children, ...rig.legs.left.lower.children, ...rig.legs.left.end.children]) expect(part.scale.toArray()).toEqual([1, 1, 1]);
    wear('vest');
    expect([chest, launcher].map((part) => part.scale.toArray())).toEqual([[1, 1, 1], [1, 1, 1]]);
  });

  it('takes the claw out of the launcher while the hook is out', () => {
    const { parts, launcher } = setUp();
    const claw = launcher.getObjectByName('launcher_claw')!;
    parts.hookIsOut = true;
    expect(claw.visible).toBe(false);
    parts.hookIsOut = false;
    expect(claw.visible).toBe(true);
  });

  it('lets the rope out of the mouth of the launcher, wherever the arm is', () => {
    const { rig, parts, launcher } = setUp();
    const { lower } = rig.arms.left;
    launcher.getObjectByName('launcher_claw')!.position.set(-0.1, -0.25, -0.08);
    lower.position.set(1, 2, 3);
    lower.rotation.x = Math.PI / 2;
    parts.hookIsOut = true;
    const { x, y, z } = parts.ropeStart;
    expect(x).toBeCloseTo(0.9);
    expect(y).toBeCloseTo(2.08);
    expect(z).toBeCloseTo(2.75);
  });

  it('has a glove on each hand and forearm, but not under the tesla gauntlet', () => {
    const { rig, parts } = setUp();
    const shown = () => (['left', 'right'] as const).map((side) => {
      const { lower, end } = rig.arms[side];
      return [...lower.children, ...end.children].filter(({ visible }) => visible).length;
    });
    expect(shown()).toEqual([0, 0]);
    parts.wear(['gloves', null]);
    expect(shown()).toEqual([2, 2]);
    parts.gauntletOn = true;
    expect(shown()).toEqual([2, 0]);
    parts.wear(['gloves', 'boots']);
    expect(shown()).toEqual([2, 0]);
    parts.gauntletOn = false;
    expect(shown()).toEqual([2, 2]);
    parts.wear([]);
    expect(shown()).toEqual([0, 0]);
  });

  it('has the chest plate on the body, in a shape for each gender', () => {
    const { rig, parts } = setUp();
    const plate = rig.body.children.find((part) => part.getObjectByName('male_cuirass'))!;
    expect(plate.visible).toBe(false);
    parts.wear(['chest']);
    expect(plate.visible).toBe(true);
    expect(plate.children.map(({ name }) => name)).toEqual(['male_cuirass', 'female_cuirass']);
  });

  it('opens the wings while you glide, and folds them again', () => {
    const { rig, parts } = setUp();
    const front = rig.body.getObjectByName('feather_right_0')!;
    const folded = front.rotation.z;
    parts.moveWings(1, true);
    expect(front.rotation.z).toBeGreaterThan(Math.PI / 2);
    expect(rig.body.getObjectByName('feather_left_0')!.rotation.z).toBeCloseTo(-front.rotation.z);
    parts.moveWings(1, false);
    expect(front.rotation.z).toBeCloseTo(folded);
  });

  it('has a coil in the belt that goes dark until it is charged', () => {
    const { rig, parts } = setUp();
    const [lit, dark] = ['coil_charged', 'coil_empty'].map((name) => rig.body.getObjectByName(name)!);
    expect([lit.visible, dark.visible]).toEqual([true, false]);
    parts.beltCharged = false;
    expect([lit.visible, dark.visible]).toEqual([false, true]);
  });

  it('is only the launcher and the gloves in first person', () => {
    const { rig, parts, launcher } = setUp(['grapple', 'gloves']);
    parts.wear(['grapple', 'gloves']);
    expect(launcher.visible).toBe(true);
    expect(rig.arms.right.end.children[0].visible).toBe(true);
    expect(rig.body.children).toHaveLength(0);
    expect(Object.values(rig.legs).flatMap(({ upper, lower, end }) => [upper, lower, end].flatMap(({ children }) => children))).toHaveLength(0);
  });
});
