import { Vector3 } from 'three';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { CombatEvent } from '../src/combat/events';
import { NO_BUTTONS } from '../src/combat/Weapon';
import type { EnemyPlacement } from '../src/world/roomData';
import { Arena, arsenal } from './Arena';

const { zap, jumps, shock, recharge } = arsenal.gauntlet;
const ATTACK = { ...NO_BUTTONS, attack: true };
const SHOCK = { ...NO_BUTTONS, secondary: true };

let arena: Arena;
let events: CombatEvent[];

beforeAll(async () => {
  arena = await Arena.create();
  arena.addBox(0, -1, 0, [80, 1, 80]);
});
beforeEach(() => {
  events = [];
});

const setUp = (...enemies: EnemyPlacement[]) => {
  arena.setUp(enemies);
  arena.combat.arsenal.carry(['sword', 'gauntlet']);
  arena.combat.arsenal.currentId = 'gauntlet';
};
const droneAt = (x: number, z: number): EnemyPlacement => ({ kind: 'drone', at: [x, 0.7, z] });
const spiderAt = (x: number, z: number): EnemyPlacement => ({ kind: 'spider', at: [x, 0, z] });
/** Lets time pass, and collects what happens in combat. */
const act = (seconds: number, buttons = NO_BUTTONS) => {
  arena.wait(seconds, new Vector3(), undefined, buttons);
  events.push(...arena.combat.events.take());
};
const strikes = () => events.filter((event) => event.type === 'lightning');
const lost = () => arena.enemies.machines.map(({ health }) => health.max - health.current);

describe('tesla gauntlet', () => {
  it('zaps an enemy near the crosshair', () => {
    setUp(droneAt(0, -8));
    act(0.05, ATTACK);
    expect(strikes()).toHaveLength(1);
    expect(lost()[0]).toBeCloseTo(zap.damage);
  });

  it('does not reach further than its range', () => {
    setUp(droneAt(0, -zap.range - 4));
    act(0.05, ATTACK);
    expect(lost()[0]).toBe(0);
  });

  it('jumps on to others close by, weaker each time', () => {
    setUp(droneAt(0, -8), droneAt(4, -9), droneAt(8, -10));
    act(0.05, ATTACK);
    const damage = lost();
    expect(damage[1]).toBeCloseTo(zap.damage * jumps.damageShare);
    expect(damage[2]).toBeCloseTo(zap.damage * jumps.damageShare ** 2);
  });

  it('does not jump to somebody far away', () => {
    setUp(droneAt(0, -8), droneAt(jumps.range + 6, -8));
    act(0.05, ATTACK);
    expect(lost()[1]).toBe(0);
  });

  it('runs out of energy, and gets it back by itself', () => {
    setUp();
    const { gauntlet } = arena.combat.arsenal;
    act(zap.time * (Math.floor(1 / zap.energy) - 1) + 0.05, ATTACK);
    expect(strikes()).toHaveLength(Math.floor(1 / zap.energy));
    expect(gauntlet.energy).toBeLessThan(zap.energy);
    act(recharge.delay + recharge.time + 0.1);
    expect(gauntlet.energy).toBe(1);
  });

  it('fills up while the other weapon is in hand', () => {
    setUp();
    const { arsenal: weapons } = arena.combat;
    act(1, ATTACK);
    expect(weapons.gauntlet.energy).toBeLessThan(1);
    weapons.select('sword');
    act(recharge.delay + recharge.time);
    expect(weapons.gauntlet.energy).toBe(1);
  });

  it('holds an enemy still with a shock, for a while', () => {
    // A spider is one of the big ones.
    setUp(spiderAt(0, -8));
    const [spider] = arena.enemies.machines;
    act(0.05, SHOCK);
    expect(strikes()).toMatchObject([{ shock: true }]);
    expect(spider.shocked).toBe(true);
    act(0.3);
    const before = spider.position.clone();
    act(shock.freezeBig - 0.5);
    expect(spider.shocked).toBe(true);
    expect(spider.position.distanceTo(before)).toBeLessThan(0.05);
    act(0.6);
    expect(spider.shocked).toBe(false);
  });

  it('has to wait before the next shock, and tells you', () => {
    setUp(droneAt(0, -8));
    act(0.05, SHOCK);
    act(0.05);
    act(0.05, SHOCK);
    expect(strikes()).toHaveLength(1);
    expect(arena.combat.arsenal.gauntlet.status.hint).toBe('cannot-shock');
    act(shock.cooldown);
    act(0.05, SHOCK);
    expect(strikes()).toHaveLength(2);
  });

  it('ends at a wall when nobody is there', () => {
    setUp();
    act(0.05, ATTACK);
    const [strike] = strikes();
    expect(strike.type === 'lightning' && strike.points).toHaveLength(2);
  });
});

describe('two weapons', () => {
  it('switches only between the two that you carry', () => {
    setUp();
    const weapons = arena.combat.arsenal;
    weapons.selectNext();
    expect(weapons.currentId).toBe('sword');
    weapons.selectNext();
    expect(weapons.currentId).toBe('gauntlet');
    weapons.select('rifle');
    expect(weapons.currentId).toBe('gauntlet');
  });

  it('puts away a weapon that you do not carry any more', () => {
    setUp();
    const weapons = arena.combat.arsenal;
    weapons.carry(['sword', 'rifle']);
    expect(['sword', 'rifle']).toContain(weapons.currentId);
  });
});
