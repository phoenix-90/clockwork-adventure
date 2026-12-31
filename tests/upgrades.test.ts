import { Vector3 } from 'three';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import { NO_BUTTONS } from '../src/combat/Weapon';
import { GameLoop, STEP_SECONDS } from '../src/core/GameLoop';
import type { EnemiesTuning } from '../src/enemies/Enemies';
import { Level, type LevelTuning } from '../src/level/Level';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import type { PlayerTuning } from '../src/player/PlayerController';
import type { RewardsTuning } from '../src/rewards/Drops';
import { Progress } from '../src/rewards/Progress';
import type { ShopTuning } from '../src/rewards/Shops';
import { TunedNumbers } from '../src/rewards/TunedNumbers';
import { helpsWith, Upgrades, type UpgradesData } from '../src/rewards/Upgrades';
import { completeRoom, type RoomFile } from '../src/world/roomData';
import { readAsset } from './rooms';

const data = readAsset<UpgradesData>('data/upgrades.json');

let tuning: LevelTuning;
let progress: Progress;
let upgrades: Upgrades;

const create = (upgradesData = data) => {
  const { playerTuning: player, grappleTuning: grapple, arsenalTuning: weapons, rewardsTuning: rewards } = tuning;
  return new Upgrades(upgradesData, new TunedNumbers({ player, grapple, weapons, rewards }), progress);
};
const levelUp = () => progress.addExp(progress.expNeeded - progress.exp);
/** Levels up and takes a certain upgrade. */
const take = (name: string) => {
  const only = { choices: 1, upgrades: data.upgrades.filter((upgrade) => upgrade.name === name) };
  expect(only.upgrades).toHaveLength(1);
  upgrades = create(only);
  levelUp();
  expect(upgrades.choose(0)?.name).toBe(name);
};

beforeEach(() => {
  tuning = {
    playerTuning: readAsset<PlayerTuning>('data/player.json'),
    grappleTuning: readAsset<GrappleTuning>('data/grapple.json'),
    arsenalTuning: readAsset<ArsenalTuning>('data/weapons.json'),
    enemiesTuning: readAsset<EnemiesTuning>('data/enemies.json'),
    rewardsTuning: readAsset<RewardsTuning>('data/rewards.json'),
    shopTuning: readAsset<ShopTuning>('data/shop.json'),
    targetsTuning: { dummy: { name: 'Dummy', model: '', size: [0.9, 1.8, 0.6], health: 100, respawnTime: 3 } },
  };
  progress = new Progress(tuning.rewardsTuning.levels);
  upgrades = create();
});

describe('choosing upgrades', () => {
  it('offers 3 different ones for a level-up, and only then', () => {
    expect(upgrades.offer).toHaveLength(0);
    levelUp();
    const { offer } = upgrades;
    expect(new Set(offer).size).toBe(3);
    // Looking again, for example after a pause, does not draw new ones.
    expect(upgrades.offer).toBe(offer);
    expect(upgrades.choose(3)).toBeNull();
    expect(upgrades.choose(1)).toBe(offer[1]);
    expect(upgrades.offer).toHaveLength(0);
    expect(upgrades.choose(0)).toBeNull();
    expect(upgrades.all).toEqual([{ upgrade: offer[1], count: 1 }]);
  });

  it('offers one choice after the other for several level-ups at once', () => {
    levelUp();
    levelUp();
    upgrades.choose(0);
    expect(upgrades.offer).toHaveLength(3);
    upgrades.choose(0);
    expect(upgrades.offer).toHaveLength(0);
  });

  it('never gives more of one than allowed, and stops when all are taken', () => {
    const total = data.upgrades.reduce((sum, { most }) => sum + most, 0);
    for (let i = 0; i < total; i++) {
      levelUp();
      expect(upgrades.choose(0)).not.toBeNull();
    }
    for (const upgrade of data.upgrades) expect(upgrades.countOf(upgrade)).toBe(upgrade.most);
    levelUp();
    expect(upgrades.offer).toHaveLength(0);
  });

  it('offers what helps your weapons, and the hook only while you wear the grapple', () => {
    const names = (armor: Parameters<typeof helpsWith>[2]) =>
      data.upgrades.filter((upgrade) => helpsWith(upgrade, ['sword', 'rifle'], armor)).map(({ name }) => name);
    const hook = data.upgrades.filter((upgrade) => upgrade.for === 'Hook').map(({ name }) => name);
    expect(hook).toEqual(['Long rope', 'Strong winch']);
    expect(names(['boots', 'grapple'])).toEqual(expect.arrayContaining(hook));
    const without = names(['boots', 'legs']);
    expect(without.filter((name) => hook.includes(name))).toEqual([]);
    expect(without).toContain('Magnet');
    expect(data.upgrades.filter((upgrade) => without.includes(upgrade.name) && ['Gauntlet', 'Hammer', 'Cannon'].includes(upgrade.for))).toEqual([]);
  });

  it('puts every number back at the end of the round', () => {
    const before = structuredClone(tuning);
    for (let i = 0; i < 100; i++) {
      levelUp();
      upgrades.choose(0);
    }
    expect(tuning).not.toEqual(before);
    progress.reset();
    upgrades.reset();
    expect(tuning).toEqual(before);
    expect(upgrades.all).toHaveLength(0);
    levelUp();
    expect(upgrades.offer).toHaveLength(3);
  });

  it.each(data.upgrades.map((upgrade) => [upgrade.name, upgrade] as const))('%s changes something', (name, { changes }) => {
    const before = structuredClone(tuning);
    take(name);
    expect(changes.length).toBeGreaterThan(0);
    expect(tuning).not.toEqual(before);
  });

  it('says which number in the file does not exist', () => {
    const changes = [{ number: 'weapons.sword.swing.damge', times: 2 }];
    const wrong = { choices: 3, upgrades: [{ ...data.upgrades[0], changes }] };
    expect(() => create(wrong)).toThrow('weapons.sword.swing.damge');
  });
});

describe('upgrades in a level', () => {
  let level: Level;

  beforeAll(() => PhysicsWorld.prepare());
  beforeEach(() => {
    const floor = { at: [0, -1, 0], size: [60, 1, 60], material: 'iron' };
    const enemies = [{ kind: 'spider', at: [0, 0, -20] }, { kind: 'drone', at: [0, 3, -22] }];
    const targets = [{ kind: 'dummy', at: [0, 0, -1.8] }];
    const room = { name: 'Test', spawn: { at: [0, 0, 0], yaw: 0 }, killHeight: -8, boxes: [floor], enemies, targets };
    level = new Level(completeRoom(room as unknown as RoomFile), tuning, progress);
  });

  const step = (more: { forward?: number; jump?: boolean; attack?: boolean } = {}) => {
    const { forward = 0, jump = false, attack = false } = more;
    const aim = { origin: level.player.eyes, direction: new Vector3(0, 0, -1) };
    const intent = { forward, right: 0, yaw: 0, sprint: true, slowdown: 0, crouch: false, jump };
    level.step(STEP_SECONDS, { ...intent, hookFire: false, hookReel: false, aim }, { ...NO_BUTTONS, attack });
  };
  const wait = (steps: number, more?: Parameters<typeof step>[0]) => {
    for (let i = 0; i < steps; i++) step(more);
  };

  it('work at once in a level that has already begun', () => {
    wait(40, { forward: -1 });
    expect(level.player.speed).toBeCloseTo(15, 1);
    take('Light boots');
    wait(20, { forward: -1 });
    expect(level.player.speed).toBeCloseTo(16.5, 1);
  });

  it('make the sword hit harder', () => {
    const [dummy] = level.combat.targets;
    const swing = () => {
      const before = dummy.health.current;
      for (let i = 0; i < 30 && dummy.health.current === before; i++) step({ attack: true });
      return before - dummy.health.current;
    };
    expect(swing()).toBe(25);
    level.combat.arsenal.interrupt();
    take('Sharper blade');
    expect(swing()).toBe(31.25);
  });

  it('make a jump higher', () => {
    const jump = () => {
      let highest = 0;
      wait(10);
      step({ jump: true });
      for (let i = 0; i < 60; i++) {
        step();
        highest = Math.max(highest, level.player.position.y);
      }
      return highest;
    };
    const before = jump();
    take('Spring heels');
    expect(jump() / before).toBeCloseTo(1.21, 1);
  });

  it('add health at once, and lose it when the round ends', () => {
    level.health.damage(60);
    take('Iron heart');
    level.applyUpgrade();
    expect(level.health).toMatchObject({ current: 65, max: 125 });
    // Another upgrade does not add it again.
    level.applyUpgrade();
    expect(level.health.max).toBe(125);
    progress.reset();
    upgrades.reset();
    level.restart();
    expect(level.health).toMatchObject({ current: 100, max: 100 });
  });

  it('heal for destroyed enemies, but not beyond the maximum or after death', () => {
    const [spider] = level.enemies.spiders;
    const [drone] = level.enemies.drones;
    take('Spare parts');
    level.health.damage(3);
    spider.takeHit(9999, new Vector3());
    expect(level.health.current).toBe(100);
    level.health.damage(9999);
    drone.takeHit(9999, new Vector3());
    expect(level.lost).toBe(true);
  });
});

describe('game loop', () => {
  it('stops at once when a step pauses it', () => {
    let frame = (_: number) => {};
    vi.stubGlobal('requestAnimationFrame', (next: (time: number) => void) => (frame = next));
    const blends: number[] = [];
    let steps = 0;
    const loop = new GameLoop({
      step: () => {
        steps++;
        loop.paused = true;
      },
      draw: (blend) => blends.push(blend),
    });
    loop.paused = false;
    loop.start();
    frame(0);
    // Long enough for five steps.
    frame(90);
    frame(180);
    vi.unstubAllGlobals();
    expect(steps).toBe(1);
    expect(Math.max(...blends)).toBeLessThanOrEqual(1);
  });
});

describe('upgrades for a weapon', () => {
  it('are only offered while they are useful', () => {
    const { playerTuning: player, grappleTuning: grapple, arsenalTuning: weapons, rewardsTuning: rewards } = tuning;
    const all = { ...data, choices: data.upgrades.length };
    const numbers = new TunedNumbers({ player, grapple, weapons, rewards });
    upgrades = new Upgrades(all, numbers, progress, (upgrade) => upgrade.for !== 'Gauntlet');
    levelUp();
    expect(upgrades.offer.length).toBeGreaterThan(0);
    expect(upgrades.offer.some((upgrade) => upgrade.for === 'Gauntlet')).toBe(false);
  });
});
