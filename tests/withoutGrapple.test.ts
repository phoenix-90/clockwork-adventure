import { Vector3 } from 'three';
import { beforeAll, expect, it } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import { STEP_SECONDS } from '../src/core/GameLoop';
import type { EnemiesTuning } from '../src/enemies/Enemies';
import { Level, type LevelTuning } from '../src/level/Level';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import type { PlayerTuning } from '../src/player/PlayerController';
import type { RewardsTuning } from '../src/rewards/Drops';
import { Progress } from '../src/rewards/Progress';
import type { ShopTuning } from '../src/rewards/Shops';
import { readAsset, readRoom } from './rooms';

const tuning: LevelTuning = {
  playerTuning: readAsset<PlayerTuning>('data/player.json'),
  grappleTuning: readAsset<GrappleTuning>('data/grapple.json'),
  arsenalTuning: readAsset<ArsenalTuning>('data/weapons.json'),
  enemiesTuning: readAsset<EnemiesTuning>('data/enemies.json'),
  rewardsTuning: readAsset<RewardsTuning>('data/rewards.json'),
  shopTuning: readAsset<ShopTuning>('data/shop.json'),
  targetsTuning: {},
};

beforeAll(() => PhysicsWorld.prepare());

/** It hangs 6 m up, and these two weapons cannot shoot. Nobody may get stuck there without the grapple. */
it.each(['sword', 'hammer'] as const)('the button in the press hall can be hit with the %s and a jump', (weapon) => {
  const level = new Level({ ...readRoom('factory'), enemies: [], targets: [], lava: [] }, tuning, new Progress(tuning.rewardsTuning.levels));
  const { player, combat, puzzles } = level;
  combat.arsenal.carried = ['sword', 'hammer'];
  combat.arsenal.currentId = weapon;
  const button = puzzles.switches.find(({ name }) => name === 'press button')!;
  player.teleport(new Vector3(8, 0.05, 13.5));
  const jumpAt = Math.round(0.5 / STEP_SECONDS);
  for (let i = 0; i < 3 / STEP_SECONDS && !button.on; i++) {
    const origin = player.eyes;
    const aim = { origin, direction: new Vector3(8, 6, 13.2).sub(origin).normalize() };
    const still = { forward: 0, right: 0, yaw: 0, sprint: false, slowdown: 0, crouch: false, hookFire: false, hookReel: false };
    level.step(STEP_SECONDS, { ...still, forward: 1, jump: i === jumpAt, aim }, { attack: i >= jumpAt, secondary: false, reload: false });
  }
  expect(player.armor).toEqual([]);
  expect(button.on).toBe(true);
  level.dispose();
});
