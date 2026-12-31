import { Vector3 } from 'three';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import { NO_BUTTONS } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import type { EnemiesTuning } from '../src/enemies/Enemies';
import type { Enemy } from '../src/enemies/Enemy';
import { Level } from '../src/level/Level';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import type { PlayerIntent, PlayerTuning } from '../src/player/PlayerController';
import type { RewardsTuning } from '../src/rewards/Drops';
import { Progress } from '../src/rewards/Progress';
import type { ShopTuning } from '../src/rewards/Shops';
import { completeRoom, type RoomFile } from '../src/world/roomData';
import { readAsset, readRoom } from './rooms';

const rewardsTuning = readAsset<RewardsTuning>('data/rewards.json');
const grappleTuning = readAsset<GrappleTuning>('data/grapple.json');
const enemiesTuning = readAsset<EnemiesTuning>('data/enemies.json');
const tuning = {
  playerTuning: readAsset<PlayerTuning>('data/player.json'),
  grappleTuning,
  arsenalTuning: readAsset<ArsenalTuning>('data/weapons.json'),
  enemiesTuning,
  rewardsTuning,
  shopTuning: readAsset<ShopTuning>('data/shop.json'),
  targetsTuning: {},
};
const { arrivalDistance } = grappleTuning.enemies;
const FLOOR: RoomFile['boxes'] = [{ at: [0, -1, 0], size: [80, 1, 80], material: 'planks' }];

describe('the hook on enemies', () => {
  let level: Level;

  const start = (file: Partial<RoomFile>): Enemy => {
    const basics = { ...readRoom('airships'), boxes: [], tapers: [], hulls: [], balls: [], cylinders: [], balloons: [], lifts: [], jets: [], doors: [], switches: [], signs: [], targets: [], safeZones: [], exit: undefined };
    level = new Level(completeRoom({ ...basics, boxes: FLOOR, ...file }), tuning, new Progress(rewardsTuning.levels));
    level.player.armor = ['grapple'];
    level.player.teleport(new Vector3(0, 0.05, 0));
    return level.enemies.machines[0];
  };

  /** Plays until `done`, always looking at `target`. Returns the seconds it took, or Infinity. */
  const play = (seconds: number, intent: Partial<PlayerIntent>, target: () => Vector3, done?: () => boolean): number => {
    for (let i = 1; i <= Math.round(seconds / STEP_SECONDS); i++) {
      const origin = level.player.eyes;
      const aim = { origin, direction: target().sub(origin).normalize() };
      const still = { forward: 0, right: 0, yaw: 0, sprint: false, slowdown: 0, crouch: false, hookFire: false, hookReel: false };
      level.step(STEP_SECONDS, { ...still, ...intent, jump: intent.jump === true && i === 1, aim }, NO_BUTTONS);
      if (done?.()) return i * STEP_SECONDS;
    }
    return done ? Infinity : seconds;
  };

  const HOLD = { hookFire: true };
  const hook = () => level.player.hook;
  const distanceTo = (enemy: Enemy) => enemy.middle.distanceTo(level.player.chest);
  const movedAway = () => Math.hypot(level.player.position.x, level.player.position.z);

  beforeAll(() => PhysicsWorld.prepare());
  afterEach(() => level.dispose());

  it.each([8, 11, 14])('pulls a drone to you from %s m away, and dazes it', (distance) => {
    const drone = start({ enemies: [{ kind: 'drone', at: [2, 3, -distance] }] });
    expect(play(1.5, HOLD, () => drone.middle, () => hook().attached)).toBeLessThan(0.6);
    expect(play(2, HOLD, () => drone.middle, () => !hook().attached)).toBeLessThan(1.2);
    expect(distanceTo(drone)).toBeLessThan(arrivalDistance + 0.1);
    expect(distanceTo(drone)).toBeGreaterThan(1.5);
    expect(movedAway()).toBeLessThan(0.3);
    // It stays there for a moment, and does not shoot.
    const shots = () => level.combat.events.take().filter(({ type }) => type === 'droneShoots' || type === 'droneAims');
    shots();
    play(grappleTuning.enemies.dazeTime * 0.8, {}, () => drone.middle);
    expect(shots()).toHaveLength(0);
    expect(distanceTo(drone)).toBeLessThan(arrivalDistance + 0.6);
    // Then it goes on as before.
    play(3, {}, () => drone.middle);
    expect(distanceTo(drone)).toBeGreaterThan(5);
  });

  it('keeps the claw on the drone', () => {
    const drone = start({ enemies: [{ kind: 'drone', at: [0, 3, -14] }] });
    play(1.5, HOLD, () => drone.middle, () => hook().attached);
    play(0.15, HOLD, () => drone.middle);
    expect(hook().attached).toBe(true);
    expect(hook().position.distanceTo(drone.middle)).toBeLessThan(0.8);
  });

  it('lets you walk and jump while a small enemy is on the rope', () => {
    const drone = start({ enemies: [{ kind: 'drone', at: [0, 3, -14] }] });
    expect(play(1.5, HOLD, () => drone.middle, () => hook().attached)).toBeLessThan(0.6);
    play(0.2, { ...HOLD, jump: true, right: 1 }, () => drone.middle);
    expect(level.player.position.y).toBeGreaterThan(0.8);
    expect(level.player.position.x).toBeGreaterThan(0.5);
  });

  it('lets go of the enemy when you do', () => {
    const drone = start({ enemies: [{ kind: 'drone', at: [0, 3, -14] }] });
    expect(play(1.5, HOLD, () => drone.middle, () => hook().attached)).toBeLessThan(0.6);
    play(0.1, HOLD, () => drone.middle);
    play(0.5, {}, () => drone.middle);
    expect(hook().phase).not.toBe('attached');
    expect(distanceTo(drone)).toBeGreaterThan(4);
  });

  it('pulls a gull out of the air, which then does not dive for a moment', () => {
    const gull = start({ enemies: [{ kind: 'gull', at: [0, 5, -11] }] });
    expect(play(1.5, HOLD, () => gull.middle, () => hook().attached)).toBeLessThan(0.8);
    play(2, HOLD, () => gull.middle, () => !hook().attached);
    expect(distanceTo(gull)).toBeLessThan(arrivalDistance + 0.3);
    level.combat.events.take();
    play(grappleTuning.enemies.dazeTime * 0.8, {}, () => gull.middle);
    expect(level.combat.events.take().some(({ type }) => type === 'gullDives')).toBe(false);
    expect(distanceTo(gull)).toBeLessThan(arrivalDistance + 1);
  });

  it('pulls a windup mouse to you, which then does not bite for a moment', () => {
    const mouse = start({ enemies: [{ kind: 'mouse', at: [0, 1, -12] }] });
    expect(play(1.5, HOLD, () => mouse.middle, () => hook().attached)).toBeLessThan(0.8);
    play(2, HOLD, () => mouse.middle, () => !hook().attached);
    expect(distanceTo(mouse)).toBeLessThan(arrivalDistance + 0.3);
    expect(movedAway()).toBeLessThan(0.3);
    const health = level.health.current;
    play(grappleTuning.enemies.dazeTime * 0.9, {}, () => mouse.middle);
    expect(level.health.current).toBe(health);
    expect(distanceTo(mouse)).toBeLessThan(arrivalDistance + 1);
    // It drops to the floor, and goes on as before.
    expect(play(8, {}, () => mouse.middle, () => level.health.current < health)).toBeLessThan(8);
    expect(mouse.position.y).toBeGreaterThan(-0.05);
  });

  it('pulls you to a tall clock, which wakes up', () => {
    const clock = start({ enemies: [{ kind: 'tallClock', at: [0, 1, -13] }] });
    expect(play(1.5, HOLD, () => clock.middle, () => hook().attached)).toBeLessThan(0.8);
    play(3, HOLD, () => clock.middle, () => !hook().attached);
    expect(movedAway()).toBeGreaterThan(6);
    play(2, {}, () => clock.middle);
    expect(clock.hunting).toBe(true);
  });

  it('pulls a balloon mine to you, which then ticks and explodes', () => {
    const mine = start({ enemies: [{ kind: 'balloonMine', at: [0, 2, -14] }] });
    play(1.5, HOLD, () => mine.middle, () => hook().attached);
    play(2, HOLD, () => mine.middle, () => !hook().attached);
    expect(distanceTo(mine)).toBeLessThan(arrivalDistance + 0.1);
    const health = level.health.current;
    play(2, {}, () => mine.middle);
    expect(mine.alive).toBe(false);
    expect(level.health.current).toBeLessThan(health);
  });

  it.each([
    { kind: 'spider', distance: 8 },
    { kind: 'spider', distance: 14 },
    { kind: 'harpooner', distance: 14 },
  ])('pulls you to a $kind from $distance m away', ({ kind, distance }) => {
    const enemy = start({ enemies: [{ kind, at: [0, 0, -distance] }] });
    play(1.5, HOLD, () => enemy.middle, () => hook().attached);
    const before = enemy.middle;
    expect(play(2, HOLD, () => enemy.middle, () => !hook().attached)).toBeLessThan(1.4);
    expect(distanceTo(enemy)).toBeLessThan(arrivalDistance + 0.4);
    expect(movedAway()).toBeGreaterThan(before.distanceTo(new Vector3()) / 2);
    expect(level.player.velocity.length()).toBeLessThan(6);
  });

  it('pulls you up a step to an enemy', () => {
    const enemy = start({
      boxes: [...FLOOR!, { at: [0, 0, -10], size: [20, 0.9, 16], material: 'planks' }],
      enemies: [{ kind: 'harpooner', at: [0, 1, -14] }],
    });
    play(1.5, HOLD, () => enemy.middle, () => hook().attached);
    expect(play(2, HOLD, () => enemy.middle, () => !hook().attached)).toBeLessThan(1.4);
    expect(level.player.position.y).toBeGreaterThan(0.85);
  });

  it('pulls you over a pit to a captain', () => {
    const enemy = start({
      boxes: [
        { at: [0, -1, 0], size: [6, 1, 3], material: 'planks' },
        { at: [0, -1, -14], size: [8, 1, 8], material: 'planks' },
      ],
      enemies: [{ kind: 'harpooner', at: [0, 0, -14] }],
    });
    play(1.5, HOLD, () => enemy.middle, () => hook().attached);
    play(2, HOLD, () => enemy.middle, () => !hook().attached);
    play(0.5, {}, () => enemy.middle);
    expect(level.player.position.y).toBeCloseTo(0, 0);
    expect(level.player.position.z).toBeLessThan(-9);
  });

  it('comes back when the enemy is destroyed', () => {
    const spider = start({ enemies: [{ kind: 'spider', at: [0, 0, -14] }] });
    play(1.5, HOLD, () => spider.middle, () => hook().attached);
    spider.takeHit(spider.tuning.health, new Vector3());
    play(2 * STEP_SECONDS, HOLD, () => spider.middle);
    expect(hook().phase).toBe('returning');
  });

  it('says that it can reach an enemy in the open air, but not through a wall', () => {
    const drone = start({
      boxes: [...FLOOR!, { at: [20, 0, -5], size: [6, 10, 1], material: 'planks' }],
      enemies: [{ kind: 'drone', at: [0, 8, -10] }, { kind: 'drone', at: [20, 3, -10] }],
    });
    const { player, enemies } = level;
    const canHook = (target: Vector3) => {
      const origin = player.eyes;
      return player.hook.findTarget({ origin, direction: target.clone().sub(origin).normalize() }, { body: player.collisionBody, chest: player.chest, velocity: player.velocity });
    };
    expect(canHook(drone.middle)?.distanceTo(drone.middle)).toBeLessThan(1.3);
    player.teleport(new Vector3(20, 0.05, 0));
    expect(canHook(enemies.machines[1].middle)!.z).toBeCloseTo(-4.5, 1);
    expect(canHook(new Vector3(20, 60, 0))).toBeNull();
  });
});
