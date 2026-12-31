import { Quaternion, Vector3 } from 'three';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import type { Freeze, Hittable } from '../src/combat/Battlefield';
import { NO_BUTTONS } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import type { EnemiesTuning } from '../src/enemies/Enemies';
import { Level, type LevelTuning } from '../src/level/Level';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import type { PlayerIntent, PlayerTuning } from '../src/player/PlayerController';
import type { RewardsTuning } from '../src/rewards/Drops';
import { Progress } from '../src/rewards/Progress';
import type { ShopTuning } from '../src/rewards/Shops';
import { completeRoom, type RoomFile } from '../src/world/roomData';
import { readAsset } from './rooms';

const tuning: LevelTuning = {
  playerTuning: readAsset<PlayerTuning>('data/player.json'),
  grappleTuning: readAsset<GrappleTuning>('data/grapple.json'),
  arsenalTuning: readAsset<ArsenalTuning>('data/weapons.json'),
  enemiesTuning: readAsset<EnemiesTuning>('data/enemies.json'),
  rewardsTuning: readAsset<RewardsTuning>('data/rewards.json'),
  shopTuning: readAsset<ShopTuning>('data/shop.json'),
  targetsTuning: {},
};
const { wings, belt } = tuning.playerTuning.armor;

let level: Level;

beforeAll(() => PhysicsWorld.prepare());
beforeEach(() => {
  const boxes = [{ at: [0, -1, 0], size: [200, 1, 200], material: 'iron' }];
  const room = { name: 'Test', spawn: { at: [0, 0, 0], yaw: 0 }, killHeight: -8, boxes };
  level = new Level(completeRoom(room as unknown as RoomFile), tuning, new Progress(tuning.rewardsTuning.levels));
  level.physics.step();
});

/** `jump` only counts in the first step. Stops early when `until` returns true. Returns the seconds it took. */
function play(seconds: number, wanted: Partial<PlayerIntent> = {}, until?: () => boolean): number {
  const steps = Math.round(seconds / STEP_SECONDS);
  for (let i = 0; i < steps; i++) {
    const aim = { origin: level.player.eyes, direction: new Vector3(0, 0, -1) };
    const still = { forward: 0, right: 0, yaw: 0, sprint: false, slowdown: 0, crouch: false, jump: false, hookFire: false, hookReel: false, aim };
    level.step(STEP_SECONDS, { ...still, ...wanted, ...(i > 0 && { jump: false }) }, NO_BUTTONS);
    if (until?.()) return (i + 1) * STEP_SECONDS;
  }
  return seconds;
}
const HOLD = { rise: true };

describe('glider wings', () => {
  const dropFrom = (height: number) => level.player.teleport(new Vector3(0, height, 0));
  const landed = () => level.player.grounded;

  beforeEach(() => {
    level.player.armor = ['wings'];
  });

  it('make you sink slowly while you hold the key', () => {
    dropFrom(10);
    play(1, HOLD);
    expect(level.player.glide.active).toBe(true);
    expect(level.player.velocity.y).toBeCloseTo(-wings.sinkSpeed);
  });

  it('do nothing if you do not wear them, or do not hold the key', () => {
    dropFrom(10);
    play(0.6);
    expect(level.player.velocity.y).toBeLessThan(-wings.sinkSpeed * 2);
    level.player.armor = ['boots'];
    dropFrom(10);
    play(0.6, HOLD);
    expect(level.player.velocity.y).toBeLessThan(-wings.sinkSpeed * 2);
  });

  it('never take you higher', () => {
    const highest = (intent: Partial<PlayerIntent>) => {
      play(0.3);
      let top = 0;
      play(6, { jump: true, ...intent }, () => {
        top = Math.max(top, level.player.position.y);
        return landed();
      });
      return top;
    };
    expect(highest(HOLD)).toBeCloseTo(highest({}), 3);
  });

  it('catch you in the middle of a fast fall, but not at once', () => {
    dropFrom(40);
    play(1.2);
    const falling = level.player.velocity.y;
    play(STEP_SECONDS, HOLD);
    expect(level.player.velocity.y).toBeGreaterThan(falling);
    expect(level.player.velocity.y).toBeLessThan(-wings.sinkSpeed * 2);
    play(0.6, HOLD);
    expect(level.player.velocity.y).toBeCloseTo(-wings.sinkSpeed);
  });

  it('carry you much further than a jump', () => {
    const jumpFar = (intent: Partial<PlayerIntent>) => {
      level.player.teleport(new Vector3(0, 0, 90));
      play(0.5, { forward: 1, sprint: true });
      const start = level.player.position.z;
      play(6, { forward: 1, sprint: true, jump: true, ...intent }, landed);
      return start - level.player.position.z;
    };
    const [jump, glide] = [jumpFar({}), jumpFar(HOLD)];
    expect(glide).toBeGreaterThan(jump * 1.4);
  });

  it('fold up for a ground slam, and when you land', () => {
    dropFrom(10);
    play(0.5, HOLD);
    play(0.1, { ...HOLD, crouch: true });
    expect(level.player.glide.active).toBe(false);
    dropFrom(1);
    play(3, HOLD);
    expect(level.player.grounded).toBe(true);
    expect(level.player.glide.active).toBe(false);
  });

  it('are heard once when they open', () => {
    dropFrom(10);
    level.combat.events.take();
    play(1, HOLD);
    expect(level.combat.events.take().filter(({ type }) => type === 'wingsOpen')).toHaveLength(1);
  });
});

describe('shock belt', () => {
  let hits: number[];
  let frozen: Freeze[];

  function addMachine(at: Vector3): void {
    const hitBox = level.physics.addHitBox(new Vector3(1, 1, 1));
    hitBox.moveTo(at);
    const machine: Hittable = {
      hitBox, alive: true, isMachine: true,
      takeHit: (damage) => void hits.push(damage),
      shock: (freeze) => void frozen.push(freeze),
    };
    level.combat.battlefield.add(machine);
    level.physics.step();
  }
  const hurt = (byEnemy = true) => {
    const chest = level.player.chest;
    return level.combat.battlefield.hurtPlayer(5, new Vector3(), chest, chest.clone().setZ(-2), byEnemy);
  };

  beforeEach(() => {
    hits = [];
    frozen = [];
    level.player.armor = ['belt'];
    play(0.3);
  });

  it('zaps and freezes everyone near you when an enemy hurts you', () => {
    addMachine(new Vector3(0, 1, -3));
    addMachine(new Vector3(3, 1, 0));
    addMachine(new Vector3(0, 1, belt.radius + 2));
    hurt();
    play(STEP_SECONDS);
    expect(hits).toEqual([belt.damage, belt.damage]);
    expect(frozen).toEqual(Array(2).fill({ small: belt.freezeSmall, big: belt.freezeBig }));
    expect(level.belt.ready).toBe(false);
  });

  it(`works once in ${belt.wait} seconds`, () => {
    addMachine(new Vector3(0, 1, -3));
    hurt();
    play(1);
    hurt();
    play(belt.wait - 1.5);
    expect(hits).toHaveLength(1);
    play(1);
    expect(level.belt.ready).toBe(true);
    expect(hits).toHaveLength(1);
    hurt();
    play(STEP_SECONDS);
    expect(hits).toHaveLength(2);
  });

  it('stays charged if nobody is near, if no enemy did it, and if you do not wear it', () => {
    hurt();
    play(STEP_SECONDS);
    expect(level.belt.ready).toBe(true);
    addMachine(new Vector3(0, 1, -3));
    hurt(false);
    play(STEP_SECONDS);
    level.player.armor = ['chest'];
    hurt();
    play(STEP_SECONDS);
    level.player.armor = ['belt'];
    play(STEP_SECONDS);
    expect(hits).toEqual([]);
    expect(level.belt.ready).toBe(true);
  });

  it('does not go through walls', () => {
    level.physics.addBox(new Vector3(0, 2, -1.5), new Vector3(8, 4, 0.2), new Quaternion());
    addMachine(new Vector3(0, 1, -3));
    hurt();
    play(STEP_SECONDS);
    expect(hits).toEqual([]);
  });

  it('is ready again after a restart', () => {
    addMachine(new Vector3(0, 1, -3));
    hurt();
    play(STEP_SECONDS);
    level.belt.reset();
    expect(level.belt.charge).toBe(1);
  });
});
