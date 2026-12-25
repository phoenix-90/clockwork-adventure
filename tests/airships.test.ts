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
import type { RewardsTuning } from '../src/rewards/Drops';
import { Progress } from '../src/rewards/Progress';
import type { ShopTuning } from '../src/rewards/Shops';
import type { Triple } from '../src/world/roomData';
import { readAsset, readRoom } from './rooms';

/** The ships have engines, chimneys and pipes on their sides. None of them may block the way. */
describe('the way through the sky fleet', () => {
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
    level = new Level({ ...readRoom('airships'), enemies: [] }, tuning, new Progress(rewardsTuning.levels));
  });
  afterEach(() => level.dispose());

  const { abs } = Math;
  /** Goes forward (-Z) and right (+X) until `done`, or fails after `seconds`. Returns where that was. */
  const go = (move: { forward?: number; right?: number; jump?: boolean; sprint?: boolean }, seconds: number, done: (at: Vector3) => boolean) => {
    const aim = { origin: new Vector3(), direction: new Vector3(0, 0, -1) };
    const still = { forward: 0, right: 0, yaw: 0, sprint: false, slowdown: 0, crouch: false, jump: false, hookFire: false, hookReel: false, aim };
    const { player } = level;
    for (let i = 0; i < seconds / STEP_SECONDS; i++) {
      level.step(STEP_SECONDS, { ...still, ...move, jump: Boolean(move.jump) && i === 0 }, NO_BUTTONS);
      if (done(player.position)) return;
    }
    const at = player.position.toArray().map((value) => value.toFixed(1));
    throw new Error(`Still at ${at} after ${seconds} seconds`);
  };
  const standAt = (at: Triple) => level.player.teleport(new Vector3(...at));
  const onDeck = (height: number) => (at: Vector3) => level.player.grounded && abs(at.y - height) < 0.1;

  it('leads over the plank to the first ship', () => {
    standAt([0, 0.05, 36]);
    go({ forward: 1 }, 3, (at) => at.z < 29 && onDeck(0)(at));
  });

  it('goes up with the lift to the second ship', () => {
    standAt([8, 0.05, 18]);
    go({}, 8, (at) => at.x > 19.9);
    go({ right: 1 }, 2, (at) => at.x > 23 && onDeck(5)(at));
  });

  it('goes up with the wind to the third ship', () => {
    standAt([28, 5.05, 0]);
    go({ forward: 1 }, 6, (at) => at.z < -14 && onDeck(15)(at));
  });

  it('goes down from the last raft to the flagship', () => {
    standAt([13, 12.3, -51]);
    go({}, 1, () => level.player.grounded);
    go({ right: -1, sprint: true, jump: true }, 3, (at) => at.x < 7.5 && onDeck(8)(at));
  });

  it('goes with the lift to the engine ship and back', () => {
    standAt([-10.2, 8.05, -62]);
    go({}, 8, (at) => at.x < -23.3);
    go({ right: -1 }, 2, (at) => at.x < -26.5 && onDeck(10)(at));
    standAt([-23.4, 10.05, -62]);
    go({}, 12, (at) => at.x > -10.3);
    go({ right: 1 }, 2, (at) => at.x > -6.5 && onDeck(8)(at));
  });

  it('goes up with the wind to the crane platform', () => {
    // Already in the wind, just beside the deck.
    standAt([10.5, 8.5, -72]);
    go({}, 5, (at) => at.y > 16.5);
    // Turns back in the air, to land in the middle.
    go({ right: 1 }, 6, (at) => at.x > 14);
    go({ right: -1 }, 3, onDeck(15.5));
  });

  // Whether you got stuck depended on tiny differences, so these try many of them.
  const PLACES = Array.from({ length: 24 }, (_, i) => i / 24);

  it.each([
    ['first', 0, [8, 0.05, 18], 1, 23],
    ['second', 1, [-10.2, 8.05, -62], -1, -26.5],
  ] as const)('never holds you on the %s lift or at its edge', (_, index, [x, y, z], right, goal) => {
    // The other lifts in between are the rafts.
    const lift = level.obstacles.lifts.filter(({ data }) => data.material === 'brass')[index];
    const held: number[] = [];
    for (const place of PLACES) {
      level.restart();
      standAt([x + 0.3 * place, y, z]);
      go({}, 8, () => abs(lift.drawPosition(1).x - lift.data.to[0]) < 0.0001);
      try {
        go({ right }, 0.8, (at) => right * (at.x - goal) > 0);
      } catch {
        held.push(level.player.position.x);
      }
    }
    expect(held).toEqual([]);
  });

  it('never leaves you hanging on the wall with the button of the crane', () => {
    const hanging: number[] = [];
    for (const place of PLACES) {
      level.restart();
      standAt([10.5, 8.5, -72]);
      go({}, 5, (at) => at.y > 15.6 + 3.4 * place);
      try {
        // Lands on the platform or on top of the button.
        go({ right: 1 }, 4, (at) => at.x > 14 && level.player.grounded);
      } catch {
        hanging.push(level.player.position.y);
      }
    }
    expect(hanging).toEqual([]);
  });
});
