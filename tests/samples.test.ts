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
import { Walker } from './walker';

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
    for (const x of [-21, 14, 143, 181]) {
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

describe('the samples of the village and the clocktower', () => {
  let you: Walker;
  beforeAll(() => PhysicsWorld.prepare());
  beforeEach(() => void (you = new Walker(room)));
  afterEach(() => you.dispose());

  it('village: leads over the planks and with the raft to the wheel, which takes you up', () => {
    you.standAt(143, 0.05, 112);
    you.walk(143, 126);
    const [raft] = you.level.obstacles.lifts.filter(({ data }) => data.at[2] === 133);
    you.go({}, 12, () => Math.abs(raft.center.x - 143) < 1.5);
    you.go({ to: () => [raft.center.x, 133] }, 3, ({ z }) => z > 132);
    you.go({ to: () => [raft.center.x, 133] }, 8, ({ x }) => Math.abs(x - 143) < 2);
    you.go({ to: [143, 140], jump: ({ z }) => z > 134 }, 3, ({ y, z }) => z > 137 && Math.abs(y) < 0.1);
    you.walk(143, 143.4);
    const [wheel] = you.level.obstacles.wheels.filter(({ data }) => data.at[0] === 143);
    you.rideWheel(wheel, 0, 9.4);
    you.go({ to: [143, 160], jump: () => true }, 3, ({ y, z }) => z > 156.5 && Math.abs(y - 8.2) < 0.1);
    expect(you.lostHealth).toBe(0);
  });

  it('clocktower: leads over the cogs and under the pendulums to the clock, and up with its hand', () => {
    you.standAt(181, 0.05, 112);
    you.leap(179, 118.4, 1, ({ z }) => z > 113);
    you.leap(172.6, 123.6, 2, ({ x }) => x < 177.4);
    you.go({ to: [171, 131], jump: ({ z }) => z > 125 }, 3, ({ y, z }) => z > 129.2 && Math.abs(y - 3) < 0.1);
    for (const gate of [134.4, 141]) {
      const pendulum = you.level.obstacles.pendulums.find(({ data }) => Math.abs(data.at[2] - gate) < 0.1)!;
      you.walk(171, gate - 1.9);
      you.go({}, 5, () => Math.abs(pendulum.drawAngle(0)) < 0.3 && Math.abs(pendulum.drawAngle(1)) > 0.3);
      you.go({ to: [171, gate + 2.6] }, 1, ({ z }) => z > gate + 1.5);
    }
    you.walk(171, 149.6);
    expect(you.at.y).toBeCloseTo(3, 1);
    expect(you.lostHealth).toBe(0);
    const hand = you.level.obstacles.clockHands.find(({ data }) => data.at[0] === 181)!;
    const slope = () => {
      const forward = new Vector3(1, 0, 0).applyQuaternion(hand.drawRotation(1));
      const right = new Vector3(1, 0, 0).applyAxisAngle(new Vector3(0, 1, 0), Math.PI);
      return ((Math.atan2(forward.y, forward.dot(right)) * 180) / Math.PI + 360) % 180;
    };
    you.go({}, 14, () => slope() > 1 && slope() < 14);
    you.go({}, 3, () => slope() < 1 || slope() > 179);
    you.go({ to: [187.6, 150.6] }, 6, ({ y }) => y > 6.3);
    you.go({ to: [190.8, 150.4], jump: ({ y }) => y < 6.9 }, 3, ({ y }) => you.level.player.grounded && Math.abs(y - 7) < 0.1);
    expect(you.lostHealth).toBe(0);
  });
});
