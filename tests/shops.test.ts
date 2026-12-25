import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { STARTING_WEAPONS, WEAPON_IDS } from '../src/combat/Arsenal';
import type { Bindings } from '../src/core/KeyBinds';
import { ARMOR_IDS } from '../src/player/armor';
import { Progress } from '../src/rewards/Progress';
import { STALL_SIZE, type ShopTuning } from '../src/rewards/Shops';
import { standBox, Stands } from '../src/rewards/stands';
import { WORKBENCH_SIZE } from '../src/rewards/Workbench';
import { centreOf, type Triple } from '../src/world/roomData';
import { LEVELS, readAsset, readRoom, SANDBOX } from './rooms';

const tuning = readAsset<ShopTuning>('data/shop.json');
const boxOf = ({ at, size }: { at: Triple; size: Triple }) =>
  new Box3().setFromCenterAndSize(centreOf(at, size[1]), new Vector3(...size));

describe('shops', () => {
  it('sell every weapon that you do not start with', () => {
    const sold = tuning.weapons.map(({ weapon }) => weapon);
    expect([...STARTING_WEAPONS, ...sold].sort()).toEqual([...WEAPON_IDS].sort());
  });

  it('sell all armor, and name keys that exist', () => {
    expect(tuning.armor.map(({ armor }) => armor)).toEqual(ARMOR_IDS);
    const actions = Object.keys(readAsset<Bindings>('data/controls.json'));
    for (const { text } of tuning.armor) {
      for (const [, action] of text.matchAll(/\{(\w+)\}/g)) expect(actions).toContain(action);
    }
  });

  it('are open to who stands at the counter, and not from far away', () => {
    const shops = new Stands([{ at: [0, 0, 0] }], STALL_SIZE);
    expect(shops.distanceTo(new Vector3(0, 0, -2))).toBeLessThan(tuning.reach);
    expect(shops.distanceTo(new Vector3(0, 0, -6))).toBeGreaterThan(tuning.reach);
    expect(new Stands([], STALL_SIZE).distanceTo(new Vector3())).toBe(Infinity);
  });

  it('turn their space along with the stall', () => {
    const straight = standBox({ at: [0, 0, 0] }, STALL_SIZE).getSize(new Vector3());
    const turned = standBox({ at: [0, 0, 0], turn: -90 }, STALL_SIZE).getSize(new Vector3());
    expect(turned.x).toBeCloseTo(straight.z);
    expect(turned.z).toBeCloseTo(straight.x);
  });

  const rooms = [...LEVELS, SANDBOX];
  it.each(rooms.flatMap((name) => [[name, 'shops'], [name, 'workbenches']] as const))('stand in every safe zone of %s, with nothing else in their place: %s', (name, kind) => {
    const { safeZones, boxes, cylinders, ...room } = readRoom(name);
    const stalls = new Stands(room[kind], kind === 'shops' ? STALL_SIZE : WORKBENCH_SIZE).boxes;
    const others = new Stands(room[kind === 'shops' ? 'workbenches' : 'shops'], kind === 'shops' ? WORKBENCH_SIZE : STALL_SIZE).boxes;
    expect(safeZones.length).toBeGreaterThan(0);
    for (const zone of safeZones) {
      expect(stalls.filter((stall) => boxOf(zone).containsBox(stall))).toHaveLength(1);
    }
    for (const stall of stalls) {
      const inside = stall.clone().expandByScalar(-0.03);
      const inTheWay = boxes.filter((box) => box.solid !== false && !box.turn && boxOf(box).intersectsBox(inside));
      expect(inTheWay).toEqual([]);
      expect(others.filter((other) => other.intersectsBox(stall))).toEqual([]);
      // A thin rope of the airship runs down behind its shop.
      const postsInTheWay = cylinders.filter(({ at, radius, height, solid, turn }) => solid !== false && radius > 0.1 && !turn && boxOf({ at, size: [radius * 2, height, radius * 2] }).intersectsBox(inside));
      expect(postsInTheWay).toEqual([]);
      // It stands on something.
      const below = new Box3().setFromCenterAndSize(stall.getCenter(new Vector3()).setY(stall.min.y - 0.02), new Vector3(0.1, 0.02, 0.1));
      expect(boxes.some((box) => boxOf(box).intersectsBox(below))).toBe(true);
    }
  });
});

describe('paying', () => {
  it('takes cogs only if there are enough', () => {
    const progress = new Progress(readAsset<{ levels: ConstructorParameters<typeof Progress>[0] }>('data/rewards.json').levels);
    progress.cogs = 50;
    expect(progress.spend(80)).toBe(false);
    expect(progress.cogs).toBe(50);
    progress.cogs = 100;
    expect(progress.spend(80)).toBe(true);
    expect(progress.cogs).toBe(20);
  });
});
