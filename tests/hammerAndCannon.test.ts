import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ArsenalTuning, WeaponId } from '../src/combat/Arsenal';
import type { CombatEvent } from '../src/combat/events';
import { NO_BUTTONS, type WeaponButtons } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import type { EnemiesTuning } from '../src/enemies/Enemies';
import { Level, type LevelTuning } from '../src/level/Level';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import type { PlayerTuning } from '../src/player/PlayerController';
import type { RewardsTuning } from '../src/rewards/Drops';
import { Progress } from '../src/rewards/Progress';
import type { ShopTuning } from '../src/rewards/Shops';
import { completeRoom, type EnemyPlacement, type RoomFile } from '../src/world/roomData';
import { Arena, arsenal, enemiesTuning } from './Arena';
import { readAsset } from './rooms';

const { swing, rocket } = arsenal.hammer;
const { pellet, pellets, reloadTime, shotInterval } = arsenal.cannon;
const ATTACK = { ...NO_BUTTONS, attack: true };
const SECOND = { ...NO_BUTTONS, secondary: true };
const RELOAD = { ...NO_BUTTONS, reload: true };
const TICK = STEP_SECONDS;

let arena: Arena;
let events: CombatEvent[];

// A new one each time, because enemies of the test before would still be in the way of the pellets.
beforeEach(async () => {
  arena = await Arena.create();
  arena.addBox(0, -1, 0, [80, 1, 80]);
  events = [];
});

const setUp = (weapon: WeaponId, ...enemies: EnemyPlacement[]) => {
  arena.setUp(enemies);
  arena.combat.arsenal.carry(['sword', weapon]);
  arena.combat.arsenal.currentId = weapon;
};
const act = (seconds: number, buttons: WeaponButtons = NO_BUTTONS) => {
  arena.wait(seconds, new Vector3(), undefined, buttons);
  events.push(...arena.combat.events.take());
};
const count = (type: CombatEvent['type']) => events.filter((event) => event.type === type).length;
const lost = () => arena.enemies.machines.map(({ health }) => health.max - health.current);
/** As tall as you, so that pellets at the height of your chest hit them. */
const harpoonerAt = (z: number): EnemyPlacement => ({ kind: 'harpooner', at: [0, 0, z] });
const spiderAt = (x: number, z: number): EnemyPlacement => ({ kind: 'spider', at: [x, 0, z] });

/** A floor in an open space, with a player who really moves. */
function enterLevel(more: Partial<RoomFile> = {}): Level {
  const tuning: LevelTuning = {
    playerTuning: readAsset<PlayerTuning>('data/player.json'),
    grappleTuning: readAsset<GrappleTuning>('data/grapple.json'),
    arsenalTuning: readAsset<ArsenalTuning>('data/weapons.json'),
    enemiesTuning: readAsset<EnemiesTuning>('data/enemies.json'),
    rewardsTuning: readAsset<RewardsTuning>('data/rewards.json'),
    shopTuning: readAsset<ShopTuning>('data/shop.json'),
    targetsTuning: {},
  };
  const boxes = [{ at: [0, -1, 0], size: [80, 1, 80], material: 'iron' }];
  const room = { name: 'Test', spawn: { at: [0, 0, 0], yaw: 0 }, killHeight: -8, boxes, ...more };
  return new Level(completeRoom(room as unknown as RoomFile), tuning, new Progress(tuning.rewardsTuning.levels));
}

/** Lets time pass in a level, and returns how high the player got. */
function play(level: Level, seconds: number, buttons: WeaponButtons = NO_BUTTONS, direction = new Vector3(0, 0, -1), jump = false): number {
  const intent = { forward: 0, right: 0, yaw: 0, sprint: false, slowdown: 0, crouch: false, hookFire: false, hookReel: false };
  let highest = -Infinity;
  for (let i = 0; i < Math.round(seconds / TICK); i++) {
    const aim = { origin: level.player.eyes.clone(), direction: direction.clone().normalize() };
    level.step(TICK, { ...intent, jump: jump && i === 0, aim }, buttons);
    highest = Math.max(highest, level.player.position.y);
  }
  return highest;
}

const take = (level: Level, weapon: WeaponId) => {
  level.combat.arsenal.carried = ['sword', weapon];
  level.combat.arsenal.currentId = weapon;
  play(level, 0.2);
};

describe('steam hammer', () => {
  it('hits everyone in front with a slow smash, once', () => {
    setUp('hammer', spiderAt(-1.4, -2.2), spiderAt(1.4, -2.2), spiderAt(0, 4));
    act(TICK, ATTACK);
    act(swing.time * swing.hitMoment - 0.05);
    expect(lost()).toEqual([0, 0, 0]);
    act(swing.time);
    expect(lost()).toEqual([swing.damage, swing.damage, 0]);
    expect(count('hammerSwings')).toBe(1);
  });

  it('needs its whole time between two smashes', () => {
    setUp('hammer');
    act(3 * swing.time - 0.05, ATTACK);
    expect(count('hammerSwings')).toBe(3);
  });

  it('breaks the guard of a samurai', () => {
    setUp('hammer', { kind: 'samurai', at: [0, 0, -2.2] });
    act(swing.time * swing.hitMoment + 0.05, ATTACK);
    expect(count('samuraiStunned')).toBe(1);
    expect(lost()[0]).toBeCloseTo(swing.damage * enemiesTuning.samurai.guard.breakShare);
  });

  it('builds up steam, and starts when you let go', () => {
    setUp('hammer');
    act(rocket.buildTime / 2, SECOND);
    expect(arena.combat.arsenal.hammer.status.spending).toBeCloseTo(0.5, 1);
    expect(count('rocketStarts')).toBe(0);
    act(rocket.buildTime, SECOND);
    expect(arena.combat.arsenal.hammer.steam).toBe(1);
    act(TICK);
    expect(count('rocketStarts')).toBe(1);
    expect(arena.mover.velocity.z).toBeCloseTo(-rocket.forward[1]);
    expect(arena.mover.velocity.y).toBeCloseTo(rocket.up[1]);
  });

  it('has to wait before the next rocket, and tells you', () => {
    setUp('hammer');
    const { hammer } = arena.combat.arsenal;
    act(0.2, SECOND);
    act(0.2);
    arena.mover.grounded = true;
    act(0.2);
    expect(count('rocketLands')).toBe(1);
    act(0.2, SECOND);
    expect(hammer.steam).toBeNull();
    expect(hammer.status.hint).toBe('cannot-launch');
    // The wait goes on while it is put away.
    arena.combat.arsenal.select('sword');
    act(rocket.cooldown);
    expect(hammer.status.special).toMatchObject({ wait: 0, ready: 1 });
  });

  it('loses its steam when you put it away', () => {
    setUp('hammer');
    act(1, SECOND);
    arena.combat.arsenal.select('sword');
    act(0.5);
    expect(arena.combat.arsenal.hammer.steam).toBeNull();
    expect(count('rocketStarts')).toBe(0);
  });

  it('takes you about 8 metres ahead with full steam', () => {
    const level = enterLevel();
    take(level, 'hammer');
    play(level, rocket.buildTime, SECOND);
    play(level, 1.5);
    expect(-level.player.position.z).toBeGreaterThan(7);
    expect(-level.player.position.z).toBeLessThan(10);
  });

  it('hurts everyone where the rocket lands, less towards the edge', () => {
    setUp('hammer', spiderAt(0, -1.6), spiderAt(0, 20));
    act(rocket.buildTime, SECOND);
    act(0.2);
    expect(lost()[0]).toBe(0);
    arena.mover.grounded = true;
    act(TICK);
    expect(lost()[0]).toBeGreaterThan(rocket.damage[1] * 0.35);
    expect(lost()[0]).toBeLessThanOrEqual(rocket.damage[1]);
    expect(lost()[1]).toBe(0);
  });

  it('goes less far with little steam', () => {
    const level = enterLevel();
    take(level, 'hammer');
    play(level, 0.1, SECOND);
    play(level, 1.5);
    expect(-level.player.position.z).toBeGreaterThan(1.5);
    expect(-level.player.position.z).toBeLessThan(5);
  });
});

describe('scatter cannon', () => {
  const together = pellet.damage * pellets;

  it('hits with all pellets of a barrel up close', () => {
    setUp('cannon', harpoonerAt(-2.5));
    act(TICK, ATTACK);
    expect(lost()[0]).toBeGreaterThan(together * 0.7);
    expect(lost()[0]).toBeLessThanOrEqual(together + 0.01);
    expect(events.filter((event) => event.type === 'blast')).toMatchObject([{ barrels: 1 }]);
  });

  it('hits somebody who stands right in you', () => {
    setUp('cannon', harpoonerAt(0));
    act(TICK, SECOND);
    expect(lost()[0]).toBeGreaterThan(together);
    expect(arena.mover.velocity.z).toBeGreaterThan(10);
  });

  it('hits everyone only once, however many pellets there are', () => {
    setUp('cannon', harpoonerAt(-2.5));
    act(TICK, SECOND);
    const hurt = events.filter((event) => event.type === 'impact' && event.hurt);
    expect(hurt).toHaveLength(1);
    expect(lost()[0]).toBeGreaterThan(together * 1.4);
  });

  it('is weak from far away', () => {
    setUp('cannon', harpoonerAt(-16));
    act(TICK, ATTACK);
    expect(lost()[0]).toBeGreaterThan(0);
    expect(lost()[0]).toBeLessThan(together * 0.25);
  });

  it.each([
    ['does not break the guard of a samurai with one barrel', ATTACK, 0],
    ['breaks the guard of a samurai with both barrels', SECOND, 1],
  ])('%s', (_, buttons, broken) => {
    setUp('cannon', { kind: 'samurai', at: [0, 0, -2.2] });
    act(TICK, buttons);
    expect(count('samuraiStunned')).toBe(broken);
    expect(lost()[0] > 0).toBe(broken === 1);
  });

  it('needs a click for each barrel, and then reloads by itself', () => {
    setUp('cannon');
    const { cannon } = arena.combat.arsenal;
    act(1, ATTACK);
    expect([count('blast'), cannon.loaded]).toEqual([1, 1]);
    act(TICK);
    act(TICK, ATTACK);
    expect([count('blast'), cannon.loaded]).toEqual([2, 0]);
    act(shotInterval + 0.05);
    expect(cannon.status.hint).toBe('reloading');
    act(reloadTime);
    expect([count('cannonOpens'), count('cannonCloses'), cannon.loaded]).toEqual([1, 1, 2]);
  });

  it('can reload one barrel, and shoots the other one in between', () => {
    setUp('cannon');
    const { cannon } = arena.combat.arsenal;
    act(TICK, RELOAD);
    expect(cannon.reload).toBeNull();
    act(TICK, ATTACK);
    act(shotInterval);
    act(TICK, RELOAD);
    act(0.2);
    expect(cannon.reload).not.toBeNull();
    act(TICK, ATTACK);
    expect([count('blast'), cannon.loaded]).toEqual([2, 0]);
  });

  it('throws you back with both barrels, but not with one', () => {
    setUp('cannon');
    act(TICK, ATTACK);
    expect(arena.mover.velocity.length()).toBe(0);
    act(shotInterval + reloadTime, RELOAD);
    act(TICK);
    act(TICK, SECOND);
    expect(arena.mover.velocity.z).toBeGreaterThan(10);
  });

  it('lifts you about 4 metres when you shoot at the floor, but only once in the air', () => {
    const level = enterLevel();
    take(level, 'cannon');
    const down = new Vector3(0, -1, -0.02);
    const highest = play(level, 0.7, SECOND, down);
    expect(highest).toBeGreaterThan(3.3);
    expect(highest).toBeLessThan(4.7);
    level.combat.arsenal.cannon.reset();
    level.combat.arsenal.cannon['kicked'] = true;
    play(level, 0.05, NO_BUTTONS, down);
    const { y } = level.player.velocity;
    play(level, 0.05, SECOND, down);
    expect(level.player.velocity.y).toBeLessThan(y);
  });

  it('does not throw you higher when you jump first', () => {
    const level = enterLevel();
    take(level, 'cannon');
    const down = new Vector3(0, -1, -0.02);
    play(level, 0.05, NO_BUTTONS, down, true);
    expect(play(level, 1, SECOND, down)).toBeLessThan(5.2);
  });
});

describe('changing weapons', () => {
  it('is only possible in a safe zone', () => {
    const level = enterLevel({ safeZones: [{ at: [0, 0, 0], size: [6, 4, 6] }] } as unknown as Partial<RoomFile>);
    play(level, 0.1);
    expect(level.canChangeWeapons).toBe(true);
    level.player.teleport(new Vector3(0, 0, -10));
    play(level, 0.1);
    expect(level.canChangeWeapons).toBe(false);
  });
});
