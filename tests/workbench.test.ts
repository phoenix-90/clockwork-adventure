import { Vector3 } from 'three';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import { NO_BUTTONS } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import type { EnemiesTuning } from '../src/enemies/Enemies';
import { Level, type LevelTuning } from '../src/level/Level';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import type { PlayerTuning } from '../src/player/PlayerController';
import { kickOffWall, WallImpact } from '../src/player/wallJump';
import type { RewardsTuning } from '../src/rewards/Drops';
import { Progress } from '../src/rewards/Progress';
import type { ShopTuning } from '../src/rewards/Shops';
import { TunedNumbers } from '../src/rewards/TunedNumbers';
import { Upgrades, type UpgradesData } from '../src/rewards/Upgrades';
import { Workbench, type WorkbenchData } from '../src/rewards/Workbench';
import { completeRoom, type RoomFile } from '../src/world/roomData';
import { readAsset } from './rooms';

const data = readAsset<WorkbenchData>('data/workbench.json');
const upgradesData = readAsset<UpgradesData>('data/upgrades.json');

let saved: Map<string, string>;
let tuning: LevelTuning;
let numbers: TunedNumbers;
let progress: Progress;
let workbench: Workbench;

/** The same browser on another day: only what was saved is left. */
const comeBack = () => {
  tuning = {
    playerTuning: readAsset<PlayerTuning>('data/player.json'),
    grappleTuning: readAsset<GrappleTuning>('data/grapple.json'),
    arsenalTuning: readAsset<ArsenalTuning>('data/weapons.json'),
    enemiesTuning: readAsset<EnemiesTuning>('data/enemies.json'),
    rewardsTuning: readAsset<RewardsTuning>('data/rewards.json'),
    shopTuning: readAsset<ShopTuning>('data/shop.json'),
    targetsTuning: {},
  };
  const { playerTuning: player, grappleTuning: grapple, arsenalTuning: weapons, rewardsTuning: rewards } = tuning;
  numbers = new TunedNumbers({ player, grapple, weapons, rewards });
  const store = { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => void saved.set(key, value) };
  workbench = new Workbench(data, numbers, store);
  progress = new Progress(rewards.levels, () => ({ potions: player.potions.most, cogs: rewards.startingCogs }));
};
const find = (id: string) => workbench.upgrades.find((upgrade) => upgrade.id === id)!;
/** Builds something with just enough cogs. */
const build = (id: string) => {
  const left = progress.cogs;
  progress.cogs += workbench.priceOf(find(id)) ?? 0;
  expect(workbench.build(find(id), progress)).toBe(null);
  expect(progress.cogs).toBe(left);
};

beforeEach(() => {
  saved = new Map();
  comeBack();
});

describe('the workbench', () => {
  it('sells what was asked for', () => {
    const prices = Object.fromEntries(data.upgrades.map((upgrade) => [upgrade.id, upgrade.prices]));
    expect(prices).toEqual({ health: [30, 60, 90], potions: [100], hook: [40, 80], grip: [80], cogs: [50, 100] });
  });

  it('changes nothing until you build something', () => {
    expect(tuning.playerTuning).toEqual(readAsset('data/player.json'));
    expect([progress.cogs, progress.potions]).toEqual([0, 3]);
  });

  it('takes the price, which goes up, and stops at the last one', () => {
    progress.cogs = 100;
    expect(workbench.build(find('health'), progress)).toBe(null);
    expect([progress.cogs, tuning.playerTuning.maxHealth]).toEqual([70, 110]);
    expect(workbench.build(find('health'), progress)).toBe(null);
    expect([progress.cogs, tuning.playerTuning.maxHealth]).toEqual([10, 120]);
    expect(workbench.build(find('health'), progress)).toBe('poor');
    expect([progress.cogs, tuning.playerTuning.maxHealth]).toEqual([10, 120]);
    progress.cogs = 500;
    expect(workbench.build(find('health'), progress)).toBe(null);
    expect(workbench.build(find('health'), progress)).toBe('complete');
    expect([progress.cogs, tuning.playerTuning.maxHealth]).toEqual([410, 130]);
  });

  it('is complete once you have everything', () => {
    for (const { id, prices } of data.upgrades) {
      expect(workbench.complete).toBe(false);
      for (const _ of prices) build(id);
    }
    expect(workbench.complete).toBe(true);
    const { playerTuning: player, grappleTuning: grapple, rewardsTuning: rewards } = tuning;
    expect([player.maxHealth, player.potions.most, grapple.range, rewards.startingCogs]).toEqual([130, 4, 42, 20]);
    expect(player.wallGrip).toBeCloseTo(0.91);
  });

  it('keeps everything on the next visit', () => {
    build('health');
    build('hook');
    comeBack();
    expect(tuning.playerTuning.maxHealth).toBe(110);
    expect(tuning.grappleTuning.range).toBe(37);
    expect(workbench.priceOf(find('health'))).toBe(60);
  });

  it('starts each round with the cogs and the potions that you built', () => {
    build('cogs');
    build('potions');
    progress.cogs = 77;
    progress.reset();
    expect([progress.cogs, progress.potions]).toEqual([10, 4]);
    build('cogs');
    comeBack();
    expect([progress.cogs, progress.potions]).toEqual([20, 4]);
  });

  it.each(['not json', 'null', '[]', '{"health": "3", "hook": -1, "grip": 0.5, "gone": 2}'])('survives broken savings: %s', (text) => {
    saved.set('workbench', text);
    comeBack();
    expect(tuning.playerTuning).toEqual(readAsset('data/player.json'));
    expect(tuning.grappleTuning).toEqual(readAsset('data/grapple.json'));
  });

  it('never gives more than you can build', () => {
    saved.set('workbench', '{"health": 99}');
    comeBack();
    expect(tuning.playerTuning.maxHealth).toBe(130);
  });

  it('lends upgrades in the sandbox, on top of your own, and never saves them', () => {
    build('health');
    expect(workbench.tryOut(find('health'))).toBe(null);
    expect(workbench.tryOut(find('health'))).toBe(null);
    expect(workbench.tryOut(find('health'))).toBe('complete');
    expect(tuning.playerTuning.maxHealth).toBe(130);
    workbench.takeBack();
    expect(tuning.playerTuning.maxHealth).toBe(110);
    comeBack();
    expect(tuning.playerTuning.maxHealth).toBe(110);
  });

  it('makes wall jumps go higher', () => {
    const lift = () => {
      const velocity = new Vector3();
      kickOffWall(velocity, new Vector3(1, 0, 0), new WallImpact(tuning.playerTuning), tuning.playerTuning);
      return velocity.y;
    };
    const before = lift();
    build('grip');
    expect(lift()).toBeGreaterThan(before * 1.2);
  });
});

describe('forever and for the round', () => {
  /** Levels up and takes a certain upgrade of the round. */
  const take = (name: string) => {
    const upgrades = new Upgrades({ choices: 1, upgrades: upgradesData.upgrades.filter((each) => each.name === name) }, numbers, progress);
    progress.addExp(progress.expNeeded - progress.exp);
    expect(upgrades.choose(0)?.name).toBe(name);
    return upgrades;
  };

  it('add up, and only the ones of the round go away', () => {
    build('health');
    const upgrades = take('Iron heart');
    expect(tuning.playerTuning.maxHealth).toBe(135);
    // Built in the middle of a round.
    build('health');
    expect(tuning.playerTuning.maxHealth).toBe(145);
    upgrades.reset();
    expect(tuning.playerTuning.maxHealth).toBe(120);
  });

  it('give the same, whatever you got first', () => {
    build('hook');
    take('Long rope');
    const range = tuning.grappleTuning.range;
    saved.clear();
    comeBack();
    take('Long rope');
    build('hook');
    expect(tuning.grappleTuning.range).toBeCloseTo(range);
  });
});

describe('in a level', () => {
  let level: Level;
  beforeAll(() => PhysicsWorld.prepare());
  beforeEach(() => {
    const room = {
      name: 'Test',
      spawn: { at: [0, 0, 0], yaw: 0 },
      killHeight: -8,
      boxes: [{ at: [0, -1, 0], size: [60, 1, 60], material: 'iron' }],
      safeZones: [{ at: [0, -0.5, 0], size: [20, 6, 20] }],
      shops: [{ at: [-1.5, 0, 3] }],
      workbenches: [{ at: [1.5, 0, 3] }, { at: [20, 0, 20] }],
    };
    level = new Level(completeRoom(room as unknown as RoomFile), tuning, progress);
  });
  const standAt = (x: number, z: number) => {
    level.player.teleport(new Vector3(x, 0, z));
    const aim = { origin: new Vector3(0, 1.6, 0), direction: new Vector3(0, 0, 1) };
    const still = { forward: 0, right: 0, yaw: 0, sprint: false, slowdown: 0, crouch: false, jump: false, hookFire: false, hookReel: false, aim };
    level.step(STEP_SECONDS, still, NO_BUTTONS);
  };

  it('the key uses what is nearer', () => {
    standAt(-1.5, 1.5);
    expect(level.usable).toBe('shop');
    standAt(1.5, 1.5);
    expect(level.usable).toBe('workbench');
    standAt(0, -5);
    expect(level.usable).toBe(null);
  });

  it('works only in a safe zone', () => {
    standAt(20, 18.5);
    expect(level.usable).toBe(null);
  });

  it('gives you the new health and a full new potion at once', () => {
    level.health.damage(50);
    build('health');
    build('potions');
    level.applyUpgrade();
    expect([level.health.current, level.health.max]).toEqual([60, 110]);
    expect(progress.potions).toBe(4);
    // Something else that is built later does not fill the belt again.
    progress.potions = 1;
    build('hook');
    level.applyUpgrade();
    expect(progress.potions).toBe(1);
  });
});
