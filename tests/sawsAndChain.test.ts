import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import type { WeaponId } from '../src/combat/Arsenal';
import type { CombatEvent } from '../src/combat/events';
import { NO_BUTTONS, type WeaponButtons } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import type { EnemyPlacement, SafeZoneData } from '../src/world/roomData';
import { Arena, arsenal, CHEST } from './Arena';

const { saw, comeBack, count, shotInterval } = arsenal.saws;
const { swing, pull } = arsenal.chain;
const ATTACK = { ...NO_BUTTONS, attack: true };
const SECOND = { ...NO_BUTTONS, secondary: true };
const TICK = STEP_SECONDS;

let arena: Arena;
let events: CombatEvent[];

// A new one each time, because enemies of the test before would still be in the way.
beforeEach(async () => {
  arena = await Arena.create();
  arena.addBox(0, -1, 0, [80, 1, 80]);
  events = [];
});

const setUp = (weapon: WeaponId, enemies: EnemyPlacement[] = [], safeZones: SafeZoneData[] = []) => {
  arena.setUp(enemies, {}, [], safeZones);
  arena.combat.arsenal.carry(['sword', weapon]);
  arena.combat.arsenal.currentId = weapon;
  arena.combat.arsenal.chain.findCatch = (hitBox) => arena.enemies.machineAt(hitBox);
};
const act = (seconds: number, buttons: WeaponButtons = NO_BUTTONS, watch?: () => boolean | void) => {
  arena.wait(seconds, new Vector3(), watch, buttons);
  events.push(...arena.combat.events.take());
};
const happened = (type: CombatEvent['type']) => events.filter((event) => event.type === type).length;
const lost = () => arena.enemies.machines.map(({ health }) => health.max - health.current);
const saws = () => arena.combat.arsenal.saws;
const chain = () => arena.combat.arsenal.chain;
/** Tall enough to be in the way of a saw, and big. */
const harpoonerAt = (z: number, x = 0): EnemyPlacement => ({ kind: 'harpooner', at: [x, 0, z] });
const spiderAt = (x: number, z: number): EnemyPlacement => ({ kind: 'spider', at: [x, 0, z] });
/** Small enough to be pulled. */
const droneAt = (z: number): EnemyPlacement => ({ kind: 'drone', at: [0, 1.8, z] });
const lookAtEnemy = () => (arena.lookAt = () => arena.enemies.machines[0].hitBox.center.clone());

describe('saw launcher', () => {
  it('cuts everyone in its way once', () => {
    setUp('saws', [harpoonerAt(-5), harpoonerAt(-9)]);
    act(TICK, ATTACK);
    act(0.45);
    expect(lost()).toEqual([saw.damage, saw.damage]);
    expect(saws().saws[0].phase).toBe('flying');
  });

  it('bounces off three walls, and gets stuck in the next one', () => {
    arena.addBox(0, 0, -6, [12, 6, 1]);
    arena.addBox(0, 0, 6, [12, 6, 1]);
    setUp('saws');
    act(TICK, ATTACK);
    let most = 0;
    act(1.8, NO_BUTTONS, () => {
      most = Math.max(most, saws().saws[0]?.bounces ?? 0);
      return saws().saws[0]?.phase === 'stuck';
    });
    expect(most).toBe(saw.bounces);
    expect(saws().saws[0].phase).toBe('stuck');
    expect(Math.abs(saws().saws[0].position.z)).toBeLessThan(5.5);
  });

  it('leaves a wall at the same angle', () => {
    arena.addBox(0, 0, -6, [40, 6, 1]);
    setUp('saws');
    arena.lookAt = () => new Vector3(5.5, CHEST.y, -5.5);
    act(TICK, ATTACK);
    act(1, NO_BUTTONS, () => saws().saws[0].bounces === 1);
    const { direction } = saws().saws[0];
    expect(direction.x).toBeCloseTo(Math.SQRT1_2);
    expect(direction.z).toBeCloseTo(Math.SQRT1_2);
  });

  it('has four saws, and none after that until they are back', () => {
    setUp('saws');
    act(shotInterval * count - 0.1, ATTACK);
    expect(saws().saws).toHaveLength(count);
    expect(saws().status).toMatchObject({ amount: `0 / ${count}`, level: 0 });
    act(0.3, ATTACK);
    expect(saws().saws).toHaveLength(count);
    expect(saws().status.hint).toBe('saws-out');
    act(1.5, SECOND);
    expect(saws().loaded).toBe(count);
    expect(happened('sawsCalled')).toBe(1);
    expect(happened('sawCaught')).toBe(count);
  });

  it('cuts again on the way back', () => {
    setUp('saws', [harpoonerAt(-5)]);
    act(TICK, ATTACK);
    act(0.4);
    act(1, SECOND);
    expect(lost()).toEqual([saw.damage + comeBack.damage]);
    expect(saws().loaded).toBe(count);
  });

  it('comes back by itself from a wall and from far away', () => {
    setUp('saws');
    act(TICK, ATTACK);
    act(saw.range / saw.speed + saw.range / comeBack.speed + 1);
    expect(saws().loaded).toBe(count);

    saws().tuning.saw.bounces = 0;
    arena.addBox(0, 0, -6, [12, 6, 1]);
    arena.physics.step();
    act(TICK, ATTACK);
    act(1);
    expect(saws().saws[0].phase).toBe('stuck');
    act(saw.stay + 1);
    saws().tuning.saw.bounces = 3;
    expect(saws().loaded).toBe(count);
  });

  it('comes back through a wall, but cuts nobody behind it', () => {
    setUp('saws', [harpoonerAt(-7.5)]);
    act(TICK, ATTACK);
    act(0.4);
    const before = lost()[0];
    // The walls are only there after the saw has passed.
    for (const z of [-4, -11]) arena.addBox(0, 0, z, [12, 6, 0.5]);
    arena.physics.step();
    act(1.5, SECOND);
    expect(saws().loaded).toBe(count);
    expect(lost()[0]).toBe(before);
  });

  it('keeps flying while you hold something else', () => {
    setUp('saws', [harpoonerAt(-9)]);
    act(TICK, ATTACK);
    arena.combat.arsenal.select('sword');
    act(0.4);
    expect(lost()).toEqual([saw.damage]);
  });

  it('turns around at the edge of a safe zone', () => {
    setUp('saws', [], [{ at: [0, 0, -8], size: [6, 4, 4] }]);
    act(TICK, ATTACK);
    let furthest = 0;
    act(1.5, NO_BUTTONS, () => void (furthest = Math.min(furthest, saws().saws[0]?.position.z ?? 0)));
    expect(furthest).toBeGreaterThan(-6.1);
    expect(saws().loaded).toBe(count);
  });
});

describe('chain blade', () => {
  it('hits everyone in a wide arc up to 6 m away, once', () => {
    setUp('chain', [spiderAt(-3, -4), spiderAt(3, -4), spiderAt(0, -9.5), spiderAt(0, 4)]);
    act(TICK, ATTACK);
    act(swing.time * swing.hitMoment - 0.05);
    expect(lost()).toEqual([0, 0, 0, 0]);
    act(0.1);
    expect(lost()).toEqual([swing.damage, swing.damage, 0, 0]);
    expect(happened('chainSwings')).toBe(1);
  });

  it('pulls a small enemy to you', () => {
    setUp('chain', [droneAt(-9)]);
    lookAtEnemy();
    act(TICK, SECOND);
    act(0.9, NO_BUTTONS, () => chain().thrown?.phase === 'back');
    const [drone] = arena.enemies.machines;
    expect(lost()).toEqual([pull.damage]);
    expect(drone.hitBox.center.distanceTo(CHEST)).toBeLessThan(pull.arrivalDistance + 0.7);
    expect(arena.mover.velocity.length()).toBe(0);
  });

  it('takes you to a big enemy instead', () => {
    setUp('chain', [harpoonerAt(-9)]);
    const [big] = arena.enemies.machines;
    const place = big.hitBox.center.clone();
    act(TICK, SECOND);
    act(0.6, NO_BUTTONS, () => chain().thrown?.phase === 'pulling' && arena.mover.velocity.length() > 10);
    expect(lost()).toEqual([pull.damage]);
    expect(big.hitBox.center.distanceTo(place)).toBeLessThan(1);
    expect(arena.mover.velocity.z).toBeLessThan(-10);
  });

  it('lets go when something is in the way, and does not reach through walls', () => {
    arena.addBox(0, 0, -5, [12, 6, 0.5]);
    setUp('chain', [spiderAt(0, -8)]);
    lookAtEnemy();
    act(TICK, SECOND);
    act(1);
    expect(lost()).toEqual([0]);
    expect(chain().thrown).toBeNull();
  });

  it('has to wait after a throw, but only shortly after a miss', () => {
    setUp('chain', [spiderAt(0, -9)]);
    lookAtEnemy();
    act(TICK, SECOND);
    act(1.5);
    expect(chain().thrown).toBeNull();
    act(TICK, SECOND);
    expect(chain().thrown).toBeNull();
    expect(chain().status.hint).toBe('cannot-pull');
    act(pull.cooldown);
    // The spider walks around you by chance, so look away from it, or this would not always be a miss.
    arena.lookAt = () => arena.enemies.machines[0].hitBox.center.clone().setY(0).setLength(20).negate().setY(CHEST.y);
    act(TICK, SECOND);
    expect(chain().thrown).not.toBeNull();
    expect(chain().thrown!.target).toBeNull();
    act(0.9);
    act(TICK, SECOND);
    expect(chain().thrown).not.toBeNull();
  });

  it('drops the chain when you put it away', () => {
    setUp('chain', [spiderAt(0, -9)]);
    lookAtEnemy();
    act(TICK, SECOND);
    arena.combat.arsenal.select('sword');
    expect(chain().isOut).toBe(false);
  });
});
