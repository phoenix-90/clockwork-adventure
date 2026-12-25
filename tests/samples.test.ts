import { Vector3 } from 'three';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import { NO_BUTTONS } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import type { EnemiesTuning } from '../src/enemies/Enemies';
import { Level } from '../src/level/Level';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import type { PlayerTuning } from '../src/player/PlayerController';
import type { Button } from '../src/puzzles/Switch';
import type { RewardsTuning } from '../src/rewards/Drops';
import { Progress } from '../src/rewards/Progress';
import type { ShopTuning } from '../src/rewards/Shops';
import type { Triple } from '../src/world/roomData';
import { LEVELS, readAsset, readRoom, SANDBOX } from './rooms';

const room = readRoom(SANDBOX);
const { abs } = Math;

/** The samples are walked through towards +Z, so `forward` goes there and `right` goes to -X. */
describe('the samples of the levels in the sandbox', () => {
  let level: Level;

  beforeAll(() => PhysicsWorld.prepare());
  beforeEach(() => {
    const rewardsTuning = readAsset<RewardsTuning>('data/rewards.json');
    const tuning = {
      playerTuning: readAsset<PlayerTuning>('data/player.json'),
      grappleTuning: readAsset<GrappleTuning>('data/grapple.json'),
      arsenalTuning: readAsset<ArsenalTuning>('data/weapons.json'),
      enemiesTuning: readAsset<EnemiesTuning>('data/enemies.json'),
      rewardsTuning,
      shopTuning: readAsset<ShopTuning>('data/shop.json'),
      targetsTuning: {},
    };
    level = new Level({ ...room, enemies: [], targets: [], lava: [] }, tuning, new Progress(rewardsTuning.levels));
  });
  afterEach(() => level.dispose());

  interface Move {
    forward?: number;
    right?: number;
    sprint?: boolean;
    /** Jumps whenever this is true. */
    jump?: (at: Vector3) => boolean;
  }
  const go = (move: Move, seconds: number, done: (at: Vector3) => boolean) => {
    const aim = { origin: new Vector3(), direction: new Vector3(0, 0, 1) };
    const still = { forward: 0, right: 0, yaw: Math.PI, sprint: false, slowdown: 0, crouch: false, hookFire: false, hookReel: false, aim };
    const { player } = level;
    for (let i = 0; i < seconds / STEP_SECONDS; i++) {
      const jump = move.jump?.(player.position) ?? false;
      level.step(STEP_SECONDS, { ...still, ...move, jump }, NO_BUTTONS);
      if (done(player.position)) return;
    }
    const at = player.position.toArray().map((value) => value.toFixed(1));
    throw new Error(`Still at ${at} after ${seconds} seconds`);
  };
  const standAt = (at: Triple) => level.player.teleport(new Vector3(...at));
  const onFloor = (height: number) => (at: Vector3) => level.player.grounded && abs(at.y - height) < 0.15;

  it('has a sign for every level', () => {
    for (const name of LEVELS) expect(room.signs.some(({ text }) => text.includes(readRoom(name).name))).toBe(true);
  });

  it('has only checkpoints to stand on', () => {
    for (const { at } of room.checkpoints) {
      const ground = level.physics.raycast(new Vector3(at[0], at[1] + 1, at[2]), new Vector3(0, -1, 0), 1.5);
      expect(ground, `${at}`).not.toBeNull();
    }
  });

  it('are reached from the start, without a fight', () => {
    standAt([-30, 0.05, 75]);
    go({ forward: 1 }, 5, (at) => at.z > 103);
    go({ right: -1, sprint: true }, 10, (at) => at.x > 46);
    go({ forward: 1 }, 2, (at) => at.z > 109 && onFloor(0)(at));
    for (const x of [-21, 14]) {
      standAt([x, 0.05, 103]);
      go({ forward: 1 }, 2, (at) => at.z > 109 && onFloor(0)(at));
    }
  });

  it('factory: leads over both belts and the gap behind them', () => {
    standAt([-21, 0.05, 136]);
    go({ forward: 1, sprint: true }, 6, (at) => at.z > 151 && onFloor(0)(at));
    go({ forward: 1, sprint: true, jump: (at) => at.z > 158.5 }, 4, (at) => at.z > 170 && onFloor(0)(at));
  });

  it('factory: the gap needs a jump', () => {
    standAt([-21, 0.05, 152]);
    expect(() => go({ forward: 1 }, 4, (at) => at.z > 170)).toThrow();
  });

  it('temple: the gong opens the stairs to the upper floor', () => {
    standAt([0.5, 0.05, 136]);
    expect(() => go({ forward: 1 }, 2, (at) => at.z > 140)).toThrow();
    const gong = level.puzzles.switches.find(({ name }) => name === 'sample gong') as Button;
    gong.takeHit(1, new Vector3());
    go({ forward: 1 }, 3, (at) => at.z > 141);
    go({ right: -1 }, 4, (at) => at.x > 13.5 && onFloor(7)(at));
  });

  it('temple: the planks hold if you keep going, and drop you to the lower floor if you do not', () => {
    standAt([14, 7.05, 130]);
    go({ forward: -1 }, 4, (at) => at.z < 115.5 && onFloor(7)(at));
    standAt([14, 7.05, 126]);
    go({}, 4, onFloor(0));
  });

  it('airships: lead over the plank and with the lift to the second ship', () => {
    standAt([46, 0.05, 121]);
    go({ forward: 1 }, 3, (at) => at.z > 127 && onFloor(0)(at));
    standAt([54, 0.05, 132.4]);
    go({}, 8, (at) => at.x > 65.9);
    go({ right: -1 }, 2, (at) => at.x > 69 && onFloor(5)(at));
  });

  it('airships: the wind carries you up to the lookout', () => {
    standAt([74, 5.05, 142]);
    go({ forward: 1 }, 6, (at) => at.z > 161 && onFloor(15)(at));
  });

  it('airships: falling brings you back', () => {
    standAt([46, 0.05, 110]);
    go({}, 1, onFloor(0));
    standAt([50, 0, 118]);
    go({}, 4, (at) => at.z < 111 && onFloor(0)(at));
  });
});
