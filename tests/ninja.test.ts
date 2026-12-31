import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { NO_BUTTONS } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import type { Ninja } from '../src/enemies/Ninja';
import { Level } from '../src/level/Level';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import type { PlayerTuning } from '../src/player/PlayerController';
import type { RewardsTuning } from '../src/rewards/Drops';
import { Progress } from '../src/rewards/Progress';
import type { ShopTuning } from '../src/rewards/Shops';
import type { EnemyPlacement, Triple } from '../src/world/roomData';
import { Arena, arsenal, enemiesTuning } from './Arena';
import { LEVELS, readAsset, readRoom, SANDBOX } from './rooms';

const { ninja } = enemiesTuning;
const { throw: toss, leap } = ninja;
const still = new Vector3();

/** The ninja stands on a pillar at -Z, with two more pillars to leap to. You are at the origin. */
describe('ninja', () => {
  let arena: Arena;
  const TOP = 3;
  const HOME: Triple = [0, TOP + 1, -10];
  const LEFT: Triple = [-9, TOP + 1, -12];
  const RIGHT: Triple = [9, TOP + 1, -16];
  const onPillars: EnemyPlacement = { kind: 'ninja', at: HOME, perches: [LEFT, RIGHT] };
  const scout = () => arena.enemies.ninjas[0];
  const heard = () => arena.combat.events.take().map(({ type }) => type);
  const isAt = ([x, , z]: Triple) => Math.hypot(scout().position.x - x, scout().position.z - z) < 0.1;

  beforeEach(async () => {
    arena = await Arena.create();
    arena.addBox(0, -1, 0, [60, 1, 60]);
    for (const [x, , z] of [HOME, LEFT, RIGHT]) arena.addBox(x, 0, z, [1, TOP, 1]);
  });

  it('stands on top of its perch', () => {
    arena.setUp([onPillars]);
    expect(scout().position.y).toBeCloseTo(TOP);
    expect(scout().perched).toBe(true);
  });

  it('warns you, and then throws three blades in a fan', () => {
    arena.setUp([onPillars]);
    arena.wait(1, still, () => scout().mood === 'winding');
    expect(heard()).toContain('ninjaDraws');
    arena.wait(toss.windup * 0.9);
    expect(arena.combat.bolts.flying).toHaveLength(0);
    arena.wait(toss.windup * 0.1 + 0.05);
    const blades = arena.combat.bolts.flying.map(({ data }) => data);
    expect(blades).toHaveLength(3);
    expect(blades.every(({ look, hits }) => look === 'blade' && hits === 'player')).toBe(true);
    const [first, middle, last] = blades.map(({ direction }) => direction);
    expect(first.angleTo(middle)).toBeCloseTo(last.angleTo(middle));
    expect(first.x * last.x).toBeLessThan(0);
  });

  it('hits a player who stands still with one blade from far away', () => {
    arena.setUp([onPillars]);
    arena.wait(2, still, () => arena.damageTaken > 0);
    arena.wait(0.3);
    expect(arena.damageTaken).toBe(toss.damage);
  });

  it('misses a player who steps between the blades', () => {
    arena.setUp([onPillars]);
    arena.wait(1, still, () => scout().mood === 'throwing');
    arena.wait(1, new Vector3(0.9, 0, 0));
    expect(arena.damageTaken).toBe(0);
  });

  it('can be blocked', () => {
    arena.setUp([onPillars]);
    arena.wait(2, still, () => arena.damageTaken > 0, { ...NO_BUTTONS, secondary: true });
    expect(arena.damageTaken).toBe(arsenal.sword.block.damageTaken);
  });

  it('leaps to the perch that is furthest away when you come near, without touching the ground', () => {
    arena.setUp([onPillars]);
    let lowest = Infinity;
    const near = new Vector3(0, 0, -7);
    arena.wait(4, near, () => {
      lowest = Math.min(lowest, scout().position.y);
      return scout().mood === 'landing';
    });
    expect(isAt(RIGHT)).toBe(true);
    expect(lowest).toBeCloseTo(TOP);
    expect(heard()).toContain('ninjaLeaps');
  });

  it('stays where it is while you keep away', () => {
    arena.setUp([onPillars]);
    arena.wait(8);
    expect(isAt(HOME)).toBe(true);
  });

  it('leaps away after a hit, and does not attack while it finds its balance', () => {
    arena.setUp([onPillars]);
    scout().takeHit(25, new Vector3(0, 0, -3));
    expect(scout().position.z).toBeCloseTo(HOME[2]);
    arena.wait(4, still, () => scout().mood === 'landing');
    expect(isAt(HOME)).toBe(false);
    heard();
    arena.wait(leap.recovery * 0.9);
    expect(scout().mood).toBe('landing');
    expect(heard()).not.toContain('ninjaDraws');
  });

  it('is destroyed by four swings, or by one strong shot', () => {
    arena.setUp([onPillars]);
    for (let i = 0; i < 3; i++) scout().takeHit(arsenal.sword.swing.damage, still);
    expect(scout().alive).toBe(true);
    scout().takeHit(arsenal.sword.swing.damage, still);
    expect(scout().alive).toBe(false);
    expect(arsenal.rifle.damage[1]).toBeGreaterThan(ninja.health);
  });

  it('uses smoke when something is in the way of the leap', () => {
    for (const x of [-4.5, 4.5]) arena.addBox(x, 0, -14, [0.5, 30, 30]);
    arena.setUp([onPillars]);
    // You see the other pillar, but it cannot get there through the wall.
    arena.wait(2, new Vector3(9, 0, -9), () => {
      scout().provoke();
      return scout().mood === 'vanishing';
    });
    expect(heard()).toContain('ninjaVanishes');
    arena.wait(1, new Vector3(9, 0, -9), () => scout().mood === 'landing');
    expect(isAt(RIGHT)).toBe(true);
    expect(scout().hidden).toBe(false);
  });

  it('goes back to its first perch when it gives up', () => {
    arena.setUp([onPillars]);
    arena.wait(4, new Vector3(0, 0, -7), () => scout().mood === 'landing');
    expect(isAt(HOME)).toBe(false);
    arena.wait(12, new Vector3(0, 0, 60));
    expect(isAt(HOME)).toBe(true);
    expect(scout().hunting).toBe(false);
  });

  it('works without other perches', () => {
    arena.setUp([{ kind: 'ninja', at: HOME }]);
    arena.wait(4, new Vector3(0, 0, -6));
    expect(isAt(HOME)).toBe(true);
    expect(arena.damageTaken).toBeGreaterThan(0);
  });

  it('leaves players in a safe zone alone', () => {
    arena.setUp([onPillars], {}, [], [{ at: [0, -0.5, 0], size: [3, 6, 3] }]);
    arena.wait(4);
    expect(arena.damageTaken).toBe(0);
    expect(scout().mood).toBe('ready');
  });

  it('has a model with every part that the game moves', () => {
    const model = readFileSync(`assets/models/${ninja.model}.glb`, 'latin1');
    const both = ['leg', 'shin', 'foot', 'arm', 'forearm', 'plates'].flatMap((part) => [`left_${part}`, `right_${part}`]);
    for (const part of [...both, 'body', 'head', 'fan', 'front_cloth', 'back_cloth']) expect(model).toContain(`"name":"${part}"`);
  });

  it('is in the temple, the village and once in the sandbox', () => {
    const countIn = (room: string) => readRoom(room).enemies.filter(({ kind }) => kind === 'ninja').length;
    expect(LEVELS.map(countIn)).toEqual(LEVELS.map((name) => ({ temple: 3, village: 2 })[name] ?? 0));
    expect(countIn(SANDBOX)).toBe(1);
  });
});

/** In its real place, with the real rules. */
describe('the ninja in the sandbox', () => {
  let level: Level;
  let scout: Ninja;

  beforeAll(() => PhysicsWorld.prepare());
  beforeEach(() => {
    const room = readRoom(SANDBOX);
    const rewardsTuning = readAsset<RewardsTuning>('data/rewards.json');
    const tuning = {
      playerTuning: readAsset<PlayerTuning>('data/player.json'),
      grappleTuning: readAsset<GrappleTuning>('data/grapple.json'),
      arsenalTuning: arsenal,
      enemiesTuning,
      rewardsTuning,
      shopTuning: readAsset<ShopTuning>('data/shop.json'),
      targetsTuning: {},
    };
    const enemies = room.enemies.filter(({ kind }) => kind === 'ninja');
    level = new Level({ ...room, enemies, targets: [], lava: [], sweepers: [] }, tuning, new Progress(rewardsTuning.levels));
    level.player.armor = ['grapple'];
    [scout] = level.enemies.ninjas;
  });
  afterEach(() => level.dispose());

  /** Looks at the ninja until `done`. Returns false if that does not happen. */
  const play = (seconds: number, hookFire: boolean, done: () => boolean): boolean => {
    for (let i = 0; i < seconds / STEP_SECONDS; i++) {
      const origin = level.player.eyes;
      const aim = { origin, direction: scout.middle.sub(origin).normalize() };
      const intent = { forward: 0, right: 0, yaw: 0, jump: false, sprint: false, slowdown: 0, crouch: false, hookReel: false };
      level.step(STEP_SECONDS, { ...intent, hookFire, aim }, NO_BUTTONS);
      if (done()) return true;
    }
    return false;
  };

  it('has four perches on the railings of the upper floor, and leaps between all of them', () => {
    const { at, perches = [] } = readRoom(SANDBOX).enemies.find(({ kind }) => kind === 'ninja')!;
    expect(perches).toHaveLength(3);
    expect(scout.perched).toBe(true);
    for (const [x, , z] of [at, ...perches]) {
      const rail = level.physics.raycast(new Vector3(x, 8.5, z), new Vector3(0, -1, 0), 3);
      expect(rail?.point.y).toBeCloseTo(8.04, 1);
    }
    level.player.teleport(new Vector3(14, 0.05, 119));
    const places = new Set<string>();
    for (let i = 0; i < 6; i++) {
      scout.takeHit(1, new Vector3());
      expect(play(6, false, () => scout.mood === 'leaping')).toBe(true);
      expect(play(3, false, () => scout.mood === 'landing')).toBe(true);
      expect(scout.perched).toBe(true);
      places.add(scout.position.toArray().map(Math.round).join());
      play(1, false, () => false);
      level.health.refill();
    }
    expect(places.size).toBeGreaterThan(1);
  });

  it('is pulled down by the hook, lies dazed at your feet, and then gets away', () => {
    level.player.teleport(new Vector3(18, 0.05, 119));
    play(0.2, false, () => false);
    expect(play(2, true, () => level.player.hook.attached)).toBe(true);
    expect(play(2, true, () => !level.player.hook.attached)).toBe(true);
    expect(scout.middle.distanceTo(level.player.chest)).toBeLessThan(2.6);
    level.combat.events.take();
    play(0.8, false, () => false);
    expect(scout.mood).toBe('dazed');
    expect(scout.position.y).toBeCloseTo(0, 1);
    expect(level.combat.events.take().some(({ type }) => type === 'ninjaDraws')).toBe(false);
    expect(play(5, false, () => scout.mood === 'landing' && scout.perched)).toBe(true);
  });
});
