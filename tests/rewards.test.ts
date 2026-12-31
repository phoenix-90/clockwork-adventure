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
import type { RewardsTuning } from '../src/rewards/Drops';
import { Progress } from '../src/rewards/Progress';
import type { ShopTuning } from '../src/rewards/Shops';
import { completeRoom, type EnemyPlacement, type RoomFile } from '../src/world/roomData';
import { LEVELS, readAsset, readRoom, SANDBOX } from './rooms';

const tuning: LevelTuning = {
  playerTuning: readAsset<PlayerTuning>('data/player.json'),
  grappleTuning: readAsset<GrappleTuning>('data/grapple.json'),
  arsenalTuning: readAsset<ArsenalTuning>('data/weapons.json'),
  enemiesTuning: readAsset<EnemiesTuning>('data/enemies.json'),
  rewardsTuning: readAsset<RewardsTuning>('data/rewards.json'),
  shopTuning: readAsset<ShopTuning>('data/shop.json'),
  targetsTuning: {},
};
const { levels, drops: dropsTuning } = tuning.rewardsTuning;

describe('progress', () => {
  it('needs a little more EXP for every level', () => {
    const progress = new Progress(levels);
    const needed = Array.from({ length: 5 }, () => {
      const { expNeeded } = progress;
      expect(progress.addExp(expNeeded - 1)).toBe(false);
      expect(progress.addExp(1)).toBe(true);
      expect(progress.exp).toBe(0);
      return expNeeded;
    });
    expect(progress.level).toBe(6);
    expect(needed).toEqual([10, 12, 14, 16, 18]);
  });

  it('keeps the EXP that is left over, also after several levels at once', () => {
    const progress = new Progress(levels);
    expect(progress.addExp(10 + 12 + 3)).toBe(true);
    expect(progress).toMatchObject({ level: 3, exp: 3 });
  });
});

describe('what enemies drop', () => {
  let progress: Progress;
  let level: Level;

  beforeAll(() => PhysicsWorld.prepare());
  beforeEach(() => {
    progress = new Progress(levels);
  });

  /** The player stands at the origin, on a floor that ends 30 m away. */
  const setUp = (enemies: EnemyPlacement[], more: Partial<RoomFile> = {}) => {
    const floor = { at: [0, -1, 0], size: [60, 1, 60], material: 'iron' };
    const room = { name: 'Test', spawn: { at: [0, 0, 0], yaw: 0 }, killHeight: -8, boxes: [floor], enemies, ...more };
    level = new Level(completeRoom(room as unknown as RoomFile), tuning, progress);
  };
  const wait = (seconds: number) => {
    const aim = { origin: new Vector3(0, 1.6, 0), direction: new Vector3(0, 0, 1) };
    const intent = { forward: 0, right: 0, yaw: 0, sprint: false, slowdown: 0, crouch: false, jump: false };
    for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
      level.step(STEP_SECONDS, { ...intent, hookFire: false, hookReel: false, aim }, NO_BUTTONS);
    }
  };
  const defeat = () => {
    for (const enemy of [...level.enemies.spiders, ...level.enemies.drones]) enemy.takeHit(9999, new Vector3());
  };
  const count = (kind: string) => level.drops.lying.filter((drop) => drop.kind === kind).length;

  it('is 10 cogs and 5 EXP for big enemies, and 5 cogs and 2 EXP for small ones', () => {
    const { spider, harpooner, samurai, diver, tallClock, drone, balloonMine, ninja, gull, mouse, inspector, suitcase } = tuning.enemiesTuning;
    for (const { small, drops } of [spider, harpooner, samurai, diver, tallClock, drone, balloonMine, ninja, gull, mouse, inspector, suitcase]) {
      expect(drops).toEqual(small ? { cogs: 5, exp: 2 } : { cogs: 10, exp: 5 });
    }
  });

  it.each([['spider', 10, 5], ['drone', 5, 2]] as const)('of a %s is %i cogs and %i EXP, once', (kind, cogs, exp) => {
    setUp([{ kind, at: [0, kind === 'drone' ? 3 : 0, -20] }]);
    expect(level.drops.lying).toHaveLength(0);
    defeat();
    defeat();
    expect([count('cog'), count('exp')]).toEqual([cogs, exp]);
    expect(progress).toMatchObject({ cogs: 0, exp: 0 });
  });

  it('is only EXP in a room without cogs', () => {
    setUp([{ kind: 'spider', at: [0, 0, -20] }, { kind: 'drone', at: [0, 3, -20] }], { noCogs: true });
    defeat();
    expect([count('cog'), count('exp')]).toEqual([0, 7]);
  });

  it('has no cogs in the sandbox, but in all levels', () => {
    expect(readRoom(SANDBOX).noCogs).toBe(true);
    for (const name of LEVELS) expect(readRoom(name).noCogs).toBeFalsy();
  });

  it.each([true, false])('is all you get in a round, unless enemies come back: %s', (enemiesReturn) => {
    const far: EnemyPlacement[] = [{ kind: 'spider', at: [0, 0, -20] }, { kind: 'drone', at: [0, 3, -20] }];
    setUp(far, { enemiesReturn });
    const { spider, drone } = tuning.enemiesTuning;
    const alive = () => level.enemies.machines.map((enemy) => enemy.alive);
    defeat();
    wait(Math.max(spider.respawnTime, drone.respawnTime) + 1);
    expect(alive()).toEqual([enemiesReturn, enemiesReturn]);
    level.restart();
    expect(alive()).toEqual([true, true]);
  });

  it('comes to a player who is near', () => {
    setUp([{ kind: 'drone', at: [0, 2.6, -1.5] }]);
    defeat();
    wait(2);
    expect(level.drops.lying).toHaveLength(0);
    expect(progress).toMatchObject({ cogs: 5, exp: 2 });
  });

  it('lies on the floor when the player is far away, and comes after a while', () => {
    setUp([{ kind: 'drone', at: [0, 3, -22] }]);
    defeat();
    wait(dropsTuning.comesAfter - 1);
    expect(progress.cogs).toBe(0);
    for (const { resting, position } of level.drops.lying) {
      expect(resting).toBe(true);
      expect(position.y).toBeGreaterThan(0);
      expect(position.y).toBeLessThan(0.4);
    }
    wait(4);
    expect(progress).toMatchObject({ cogs: 5, exp: 2 });
  });

  it('is not lost in a pit', () => {
    setUp([{ kind: 'drone', at: [0, 3, -45] }]);
    defeat();
    wait(5);
    expect(progress).toMatchObject({ cogs: 5, exp: 2 });
  });

  it('comes along through the exit', () => {
    setUp([{ kind: 'drone', at: [0, 3, -22] }], { exit: { at: [0, 0, 0], size: [3, 3, 3] } } as Partial<RoomFile>);
    defeat();
    wait(STEP_SECONDS);
    expect(level.finished).toBe(true);
    expect(progress).toMatchObject({ cogs: 5, exp: 2 });
  });

  it('is not what lies hidden in a room: that waits until somebody finds it, and is there again in the next round', () => {
    setUp([], { cogPiles: [{ at: [0, 1, -12], cogs: 4 }] });
    expect(count('cog')).toBe(4);
    wait(dropsTuning.comesAfter + 3);
    expect(progress.cogs).toBe(0);
    expect(count('cog')).toBe(4);
    level.player.teleport(new Vector3(0, 0.05, -11));
    wait(2);
    expect(progress.cogs).toBe(4);
    level.restart();
    expect(count('cog')).toBe(4);
  });

  it('is gone when the level starts again, but what you have is kept for the round to decide', () => {
    setUp([{ kind: 'drone', at: [0, 3, -22] }]);
    progress.cogs = 7;
    defeat();
    level.restart();
    expect(level.drops.lying).toHaveLength(0);
    expect(progress.cogs).toBe(7);
  });

  it('tells about a level-up', () => {
    setUp([{ kind: 'drone', at: [0, 2.6, -1.5] }]);
    progress.addExp(levels.firstExp - 1);
    defeat();
    wait(2);
    expect(progress).toMatchObject({ level: 2, exp: 1 });
    expect(level.combat.events.take().filter(({ type }) => type === 'levelUp')).toHaveLength(1);
  });
});
