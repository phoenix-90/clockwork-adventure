import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import type { WeaponId } from '../src/combat/Arsenal';
import type { CombatEvent } from '../src/combat/events';
import { NO_BUTTONS, type WeaponButtons } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import type { EnemyPlacement } from '../src/world/roomData';
import { Arena, arsenal, CHEST } from './Arena';

const { bow, umbrella, lance } = arsenal;
const ATTACK = { ...NO_BUTTONS, attack: true };
const SECOND = { ...NO_BUTTONS, secondary: true };
const TICK = STEP_SECONDS;

let arena: Arena;
let events: CombatEvent[];
let feet: Vector3;

beforeEach(async () => {
  arena = await Arena.create();
  arena.addBox(0, -1, 0, [160, 1, 160]);
  events = [];
  feet = new Vector3();
});

const mine = () => arena.combat.arsenal;
const setUp = (weapon: WeaponId, enemies: EnemyPlacement[] = []) => {
  arena.setUp(enemies);
  mine().carry(['sword', weapon]);
  mine().currentId = weapon;
  mine().findCatch = (hitBox) => arena.enemies.machineAt(hitBox);
};
const act = (seconds: number, buttons: WeaponButtons = NO_BUTTONS, watch?: () => boolean | void) => {
  arena.wait(seconds, feet, watch, buttons);
  events.push(...arena.combat.events.take());
};
const happened = (type: CombatEvent['type']) => events.filter((event) => event.type === type).length;
const aimAtFirst = () => (arena.lookAt = () => arena.enemies.machines[0].hitBox.center.clone());
const lost = () => arena.enemies.machines.map(({ health }) => health.max - health.current);
const spiderAt = (x: number, z: number): EnemyPlacement => ({ kind: 'spider', at: [x, 0, z] });
/** An enemy shot of 10 damage that comes from there. */
const shootAtPlayer = (from: Vector3, isShot = true) => arena.combat.battlefield.hurtPlayer(10, new Vector3(), CHEST.clone(), from, true, isShot);

describe('clockwork bow', () => {
  const shoot = (seconds: number) => {
    act(seconds, ATTACK);
    act(0.6);
  };

  it('is what was asked for', () => {
    expect(bow.arrow.damage).toEqual([25, 90]);
    expect([bow.wire.most, bow.wire.time, bow.wire.share]).toEqual([3, 6, 0.5]);
  });

  it('hits harder the longer you draw', () => {
    setUp('bow', [spiderAt(0, -8)]);
    act(bow.drawTime + 0.1, ATTACK);
    expect(mine().bow.draw).toBe(1);
    expect(lost()).toEqual([0]);
    act(0.6);
    expect(lost()[0]).toBeGreaterThanOrEqual(90);
  });

  it('shoots a weak arrow after a tap', () => {
    setUp('bow', [spiderAt(0, -8)]);
    aimAtFirst();
    shoot(TICK);
    expect(lost()[0]).toBeGreaterThan(20);
    expect(lost()[0]).toBeLessThan(35);
  });

  it('does not shoot if you put it away', () => {
    setUp('bow');
    act(0.5, ATTACK);
    mine().select('sword');
    act(0.3);
    expect(happened('arrowFlies')).toBe(0);
  });

  it('leaves its arrow in the wall for a while', () => {
    arena.addBox(0, 0, -6, [6, 4, 1]);
    setUp('bow');
    shoot(1);
    const [arrow] = mine().bow.arrows;
    expect(arrow.stuckFor).not.toBeNull();
    expect(arrow.position.z).toBeCloseTo(-5.5, 0);
    act(5);
    expect(mine().bow.arrows).toHaveLength(0);
  });

  it('ties three enemies together, who then share the damage', () => {
    setUp('bow', [spiderAt(0, -6), spiderAt(4, -7), spiderAt(-4, -7), spiderAt(0, 25)]);
    act(TICK, SECOND);
    act(0.4);
    expect(happened('wireTies')).toBe(1);
    expect(mine().bow.tie!.victims).toHaveLength(3);
    const [first] = arena.enemies.machines;
    const before = lost();
    arena.combat.battlefield.strike({ damage: 40, knockback: 0, color: '#fff', kind: 'stab' }, first.hitBox.center.clone(), new Vector3(0, 0, -1), first);
    const after = lost().map((damage, i) => damage - before[i]);
    expect(after[0]).toBeGreaterThan(0);
    expect(after[1]).toBeCloseTo(after[0] / 2);
    expect(after[2]).toBeCloseTo(after[0] / 2);
    expect(after[3]).toBe(0);
    act(bow.wire.time);
    expect(mine().bow.tie).toBeNull();
    expect(happened('wireBreaks')).toBe(1);
  });

  it('is soon ready again if the wire tied nobody', () => {
    setUp('bow');
    act(TICK, SECOND);
    act(bow.wire.missCooldown + 0.1);
    act(TICK, SECOND);
    expect(happened('arrowFlies')).toBe(2);
  });
});

describe('steel umbrella', () => {
  it('stabs quickly for 30 damage', () => {
    setUp('umbrella', [spiderAt(0, -3)]);
    act(umbrella.stab.time - 0.05, ATTACK);
    expect(umbrella.stab.damage).toBe(30);
    expect(lost()[0]).toBeGreaterThanOrEqual(30);
    expect(happened('umbrellaStabs')).toBe(1);
  });

  it('stops shots from the front, but not from behind, and no punches', () => {
    setUp('umbrella');
    act(0.2, SECOND);
    shootAtPlayer(new Vector3(0, 1.2, -9));
    expect(arena.damageTaken).toBe(0);
    expect(mine().umbrella.stored).toBe(10);
    shootAtPlayer(new Vector3(0, 1.2, 9));
    expect(arena.damageTaken).toBe(10);
    shootAtPlayer(new Vector3(0, 1.2, -2), false);
    expect(arena.damageTaken).toBe(20);
  });

  it('gives back what it stored when you close it', () => {
    setUp('umbrella', [spiderAt(0, -5)]);
    act(0.1, SECOND);
    for (let i = 0; i < 9; i++) shootAtPlayer(new Vector3(0, 1.2, -9));
    expect(mine().umbrella.stored).toBe(umbrella.shield.most);
    const [before] = lost();
    act(0.1);
    expect(happened('umbrellaBlasts')).toBe(1);
    expect(lost()[0] - before).toBeGreaterThanOrEqual(umbrella.shield.most * umbrella.blast.times);
    expect(mine().umbrella.stored).toBe(0);
  });

  it('closes quietly if it stored nothing, and keeps the rest when you put it away', () => {
    setUp('umbrella');
    act(0.1, SECOND);
    act(0.1);
    expect([happened('umbrellaCloses'), happened('umbrellaBlasts')]).toEqual([1, 0]);
    act(0.1, SECOND);
    shootAtPlayer(new Vector3(0, 1.2, -9));
    mine().select('sword');
    act(0.2);
    expect(happened('umbrellaBlasts')).toBe(0);
    expect(mine().umbrella.stored).toBe(10);
  });
});

describe('drill lance', () => {
  it('climbs from 40 to 120 damage per second', () => {
    expect(lance.drill.damage).toEqual([40, 120]);
    setUp('lance', [spiderAt(0, -3)]);
    const [spider] = arena.enemies.machines;
    aimAtFirst();
    // It would walk away.
    spider.shock({ small: 100, big: 100 }, new Vector3());
    spider.health.max = spider.health.current = 100000;
    act(1, ATTACK);
    const [first] = lost();
    act(2, ATTACK);
    expect(mine().lance.climbed).toBeGreaterThan(0.9);
    const [before] = lost();
    act(1, ATTACK);
    expect(lost()[0] - before).toBeGreaterThan(first * 1.6);
    act(2);
    expect(mine().lance.heat).toBe(0);
  });

  /** The arena holds the player in place, so here they go along by hand. */
  const rush = (metres: number) => {
    act(TICK, SECOND);
    for (let i = 0; i < Math.ceil(metres / (lance.rush.speed * TICK)) && mine().lance.rush; i++) {
      feet.z -= lance.rush.speed * TICK;
      act(TICK);
    }
  };

  it('rushes 8 m ahead', () => {
    setUp('lance');
    rush(30);
    expect(lance.rush.distance).toBe(8);
    expect(-feet.z).toBeGreaterThan(7.5);
    expect(-feet.z).toBeLessThan(8.8);
    act(1);
    act(TICK, SECOND);
    expect(mine().lance.status.hint).toBe('cannot-rush');
    expect(happened('lanceRushes')).toBe(1);
  });

  it('takes a small enemy along and slams it into a wall', () => {
    arena.addBox(0, 0, -9, [8, 4, 1]);
    setUp('lance', [{ kind: 'drone', at: [0, 1.2, -4] }]);
    rush(30);
    expect(happened('lanceSlams')).toBe(1);
    // More than a drone can take.
    expect(lance.rush.damage + lance.rush.wallDamage).toBeGreaterThan(80);
    expect(arena.enemies.machines[0].alive).toBe(false);
    expect(-feet.z).toBeGreaterThan(5);
  });

  it('stops at a big enemy, and hurts it', () => {
    setUp('lance', [spiderAt(0, -6)]);
    rush(30);
    expect(-feet.z).toBeLessThan(6);
    expect(lost()[0]).toBeGreaterThanOrEqual(lance.rush.wallDamage);
  });

  it('forgets a rush when you put it away', () => {
    setUp('lance');
    rush(2);
    mine().select('sword');
    act(TICK);
    expect(mine().lance.rush).toBeNull();
  });
});
