import { Vector3 } from 'three';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import { NO_BUTTONS } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import type { EnemiesTuning } from '../src/enemies/Enemies';
import { DYING, WAKING } from '../src/enemies/colossusScenes';
import { Level } from '../src/level/Level';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import type { PlayerIntent, PlayerTuning } from '../src/player/PlayerController';
import type { RewardsTuning } from '../src/rewards/Drops';
import { Progress } from '../src/rewards/Progress';
import type { ShopTuning } from '../src/rewards/Shops';
import { toVector, type Triple } from '../src/world/roomData';
import { readAsset, readRoom } from './rooms';

const room = readRoom('bridge');
const rewardsTuning = readAsset<RewardsTuning>('data/rewards.json');
const playerTuning = readAsset<PlayerTuning>('data/player.json');
const enemiesTuning = readAsset<EnemiesTuning>('data/enemies.json');
const tuning = {
  playerTuning,
  grappleTuning: readAsset<GrappleTuning>('data/grapple.json'),
  arsenalTuning: readAsset<ArsenalTuning>('data/weapons.json'),
  enemiesTuning,
  rewardsTuning,
  shopTuning: readAsset<ShopTuning>('data/shop.json'),
  targetsTuning: {},
};

describe('the bridge', () => {
  let level: Level;
  const boss = () => level.enemies.colossi[0];
  const [entrance, exit] = ['entrance', 'exit'].map((gate) => () => level.puzzles.doors.find(({ data }) => data.arena === gate)!);
  /** How far a gate is up. */
  const height = (gate: typeof entrance) => gate().drawPosition(1).y - gate().data.size[1] / 2 - gate().data.at[1];
  const standAt = (at: Triple) => level.player.teleport(new Vector3(...at));

  /** Plays until `done`. Returns whether that happened. */
  const play = (seconds: number, intent: Partial<PlayerIntent> = {}, target = () => level.player.eyes.add(new Vector3(0, 0, -1)), done?: () => boolean): boolean => {
    for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
      const origin = level.player.eyes;
      const aim = { origin, direction: target().clone().sub(origin).normalize() };
      const still = { forward: 0, right: 0, yaw: 0, sprint: false, slowdown: 0, crouch: false, jump: false, hookFire: false, hookReel: false };
      level.step(STEP_SECONDS, { ...still, aim, ...intent }, NO_BUTTONS);
      if (done?.()) return true;
    }
    return false;
  };
  /** Walks into the arena and skips the first cut scene. */
  const beginFight = () => {
    standAt([0, 0.05, 6]);
    play(0.6);
    level.skipScene();
    expect(level.scene).toBeNull();
  };
  /** Runs straight to a place on the floor. */
  const runTo = ([x, z]: [number, number]) => {
    const { position } = level.player;
    const near = () => Math.hypot(position.x - x, position.z - z) < 0.6;
    const intent = {
      forward: 1,
      sprint: true,
      get yaw() {
        return Math.atan2(position.x - x, position.z - z);
      },
    };
    expect(play(12, intent, undefined, near), `still at ${position.toArray()}`).toBe(true);
    expect(position.y).toBeGreaterThan(-0.2);
  };

  const build = (withEnemies: boolean) => {
    level = new Level({ ...room, enemies: withEnemies ? room.enemies.filter(({ kind }) => kind === 'colossus') : [] }, tuning, new Progress(rewardsTuning.levels));
    level.health.refill(1e6);
  };

  beforeAll(() => PhysicsWorld.prepare());
  beforeEach(() => build(true));
  afterEach(() => level.dispose());

  it('can be walked from the start to the arena without a jump', () => {
    for (const place of [[0, 79], [-2, 68], [-3, 58], [3, 53], [3.4, 45], [4, 38], [-3, 33], [-3, 24], [0, 15], [0, 8]] as [number, number][]) runTo(place);
    expect(level.fight?.begun).toBe(true);
  });

  it('opens the way in until the fight begins', () => {
    expect(height(entrance)).toBeGreaterThan(6);
    expect(height(exit)).toBe(0);
    standAt([0, 0.05, 20]);
    play(1);
    expect(level.fight?.begun).toBe(false);
    expect(height(entrance)).toBeGreaterThan(6);
    expect(boss().mood).toBe('sleeping');
    beginFight();
    play(2);
    expect(level.fight?.begun).toBe(true);
    expect(boss().hunting).toBe(true);
    expect(height(entrance)).toBe(0);
  });

  it('lets you out only when the boss is destroyed', () => {
    beginFight();
    const cogs = level.progress.cogs;
    standAt([0, 0.05, -94]);
    play(0.1);
    expect(level.finished).toBe(false);
    standAt([0, 0.05, 6]);
    boss().takeHit(enemiesTuning.colossus.health, new Vector3());
    play(0.6);
    expect(level.scene?.name).toBe('breaking');
    level.skipScene();
    boss().takeHit(enemiesTuning.colossus.health, new Vector3());
    play(DYING.gates - 0.1);
    expect(level.scene?.name).toBe('dying');
    expect([height(entrance), height(exit)]).toEqual([0, 0]);
    // You see how they open, and then the cogs come.
    play(DYING.length - DYING.gates - 0.1);
    expect(level.scene).not.toBeNull();
    expect(height(exit)).toBeGreaterThan(3);
    expect(level.drops.lying).toHaveLength(0);
    play(0.3);
    expect(level.scene).toBeNull();
    expect(level.drops.lying.length).toBeGreaterThan(0);
    play(1);
    expect(height(entrance)).toBeGreaterThan(5.9);
    expect(height(exit)).toBeGreaterThan(5.9);
    standAt([0, 0.05, -68]);
    for (const place of [[0, -76], [0, -90]] as [number, number][]) runTo(place);
    expect(play(2, { forward: 1 }, undefined, () => level.finished)).toBe(true);
    expect(level.progress.cogs - cogs).toBeGreaterThanOrEqual(enemiesTuning.colossus.drops.cogs);
  });

  it('gives you everything at once when you skip the end of the boss', () => {
    beginFight();
    for (const scene of ['breaking', 'dying']) {
      boss().takeHit(enemiesTuning.colossus.health, new Vector3());
      play(0.6);
      expect(level.scene?.name).toBe(scene);
      level.skipScene();
      expect(level.scene).toBeNull();
    }
    expect(boss().alive).toBe(false);
    expect(level.fight?.won).toBe(true);
    expect(level.drops.lying.length).toBeGreaterThan(0);
    play(2.5);
    expect(height(exit)).toBeGreaterThan(5.9);
    level.restart();
    expect(level.fight?.won).toBe(false);
    expect(height(exit)).toBe(0);
  });

  it('puts you back into the arena after a fall in the fight', () => {
    beginFight();
    standAt([19, -2, -30]);
    level.health.refill(1000);
    expect(play(4, {}, undefined, () => level.player.position.y > -0.1 && level.player.position.distanceTo(toVector(room.arena!.start)) < 1)).toBe(true);
    expect(level.health.current).toBeGreaterThanOrEqual(1000 - playerTuning.pitDamage);
  });

  it('begins anew after a restart', () => {
    beginFight();
    boss().takeHit(3000, new Vector3());
    level.restart();
    expect(level.scene).toBeNull();
    expect(boss().mood).toBe('sleeping');
    expect(level.fight?.begun).toBe(false);
    expect(height(entrance)).toBeGreaterThan(6);
    expect(height(exit)).toBe(0);
    expect(boss().health.share).toBe(1);
  });

  it('shows a cut scene in which you cannot move and nothing hurts you', () => {
    standAt([0, 0.05, 6]);
    play(0.1);
    expect(level.scene?.name).toBe('waking');
    // Too early to skip it by accident.
    level.skipScene();
    expect(level.scene).not.toBeNull();
    const [before, health] = [level.player.position.clone(), level.health.current];
    play(2, { forward: 1, jump: true });
    expect(level.player.position.distanceTo(before)).toBeLessThan(0.2);
    level.combat.battlefield.hurtPlayer(50, new Vector3(9, 9, 9), before, before.clone().setZ(0));
    expect(level.health.current).toBe(health);
    expect(play(WAKING.length, {}, undefined, () => level.scene === null)).toBe(true);
    play(0.5, { forward: 1 });
    expect(level.player.position.distanceTo(before)).toBeGreaterThan(1);
    level.combat.battlefield.hurtPlayer(50, new Vector3(), before, before.clone().setZ(0));
    expect(level.health.current).toBe(health - 50);
  });

  it.each([1, 2])('keeps the boss on the bridge, and in the arena, in stage %i', (stage) => {
    const places: Triple[] = [[13, 0.05, -5], [-13, 0.05, -40], [13.5, 0.05, -69], [-13.5, 0.05, -20], [0, 0.05, 8]];
    beginFight();
    if (stage === 2) {
      boss().takeHit(enemiesTuning.colossus.health, new Vector3());
      play(0.6);
      level.skipScene();
    }
    for (const place of [...places, ...places]) {
      standAt(place);
      play(7, {}, undefined, () => {
        const { x, y, z } = boss().position;
        if (!boss().leap) expect(y).toBeCloseTo(0, 1);
        expect(Math.abs(x)).toBeLessThan(14);
        expect(z).toBeLessThan(11);
        expect(z).toBeGreaterThan(-71);
        return false;
      });
    }
  });

  it('lets the hook pull you to the boss, and lets go beside its body', () => {
    beginFight();
    const { hook } = level.player;
    level.player.armor = ['grapple'];
    standAt([0, 0.05, -28]);
    const holding = { hookFire: true };
    expect(play(1.5, holding, () => boss().middle, () => hook.attached)).toBe(true);
    expect(play(3, holding, () => boss().middle, () => !hook.attached)).toBe(true);
    const distance = level.player.chest.distanceTo(boss().middle);
    expect(distance).toBeLessThan(8);
    expect(distance).toBeGreaterThan(2);
  });

  it('has a train and towers that are safe from the fire', () => {
    standAt([0, 0.05, 6]);
    play(0.1);
    const behind = [new Vector3(9, 0.9, -21), new Vector3(9, 0.9, -53)];
    for (const chest of behind) {
      const from = chest.clone().add(new Vector3(0, 3.5, 12));
      const way = chest.clone().sub(from);
      expect(level.physics.raycast(from, way.clone().normalize(), way.length())).not.toBeNull();
    }
  });
});
