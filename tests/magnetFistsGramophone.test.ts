import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import type { WeaponId } from '../src/combat/Arsenal';
import type { CombatEvent } from '../src/combat/events';
import { NO_BUTTONS, type WeaponButtons } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import type { EnemyPlacement } from '../src/world/roomData';
import { Arena, arsenal, CHEST } from './Arena';

const { magnet, fists, gramophone } = arsenal;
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
/** Big ones come last, whatever kinds they are. */
const machines = () => [...arena.enemies.machines].sort((a, b) => Number(b.small) - Number(a.small));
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
const aimAt = (i: number) => (arena.lookAt = () => machines()[i].hitBox.center.clone());
const lost = () => machines().map(({ health }) => health.max - health.current);
const spiderAt = (x: number, z: number): EnemyPlacement => ({ kind: 'spider', at: [x, 0, z] });
const droneAt = (x: number, z: number, y = 2): EnemyPlacement => ({ kind: 'drone', at: [x, y, z] });
const mouseAt = (x: number, z: number): EnemyPlacement => ({ kind: 'mouse', at: [x, 0, z] });
const ninjaAt = (x: number, z: number): EnemyPlacement => ({ kind: 'ninja', at: [x, 0, z] });

describe('magnet cannon', () => {
  it('is what was asked for', () => {
    expect([magnet.throw.damage, magnet.scrap.damage, magnet.heap.reach, magnet.heap.cooldown]).toEqual([70, 35, 8, 8]);
  });

  it('grabs a small enemy and holds it in front of you', () => {
    setUp('magnet', [droneAt(0, -9)]);
    aimAt(0);
    act(TICK, ATTACK);
    arena.lookAt = null;
    act(1);
    expect(happened('magnetGrabs')).toBe(1);
    expect(mine().magnet.held).not.toBeNull();
    expect(machines()[0].middle.distanceTo(CHEST)).toBeLessThan(4);
    expect(arena.damageTaken).toBe(0);
  });

  it('throws it at somebody, and both are hurt', () => {
    setUp('magnet', [droneAt(0, -6), spiderAt(0, -14)]);
    aimAt(0);
    act(TICK, ATTACK);
    act(0.5);
    aimAt(1);
    act(0.2);
    act(TICK, ATTACK);
    act(1);
    expect(happened('magnetThrows')).toBe(1);
    expect(happened('magnetCrashes')).toBe(1);
    expect(lost()).toEqual([magnet.throw.damage, magnet.throw.damage]);
  });

  it('cannot grab big ones, and shoots scrap at them instead', () => {
    setUp('magnet', [spiderAt(0, -8)]);
    aimAt(0);
    act(TICK, ATTACK);
    act(0.4);
    expect(mine().magnet.held).toBeNull();
    expect(lost()).toEqual([magnet.scrap.damage]);
  });

  it('pulls all small enemies into one heap, and needs a while after it', () => {
    setUp('magnet', [droneAt(-5, -4), droneAt(5, -4), droneAt(0, 6), spiderAt(-3, -4)]);
    machines().forEach((machine) => machine.daze(3));
    const before = machines()[3].middle;
    act(magnet.heap.seconds, SECOND);
    for (let i = 0; i < 3; i++) for (let j = 0; j < i; j++) expect(machines()[i].middle.distanceTo(machines()[j].middle)).toBeLessThan(1.8);
    expect(machines()[3].middle.distanceTo(before)).toBeLessThan(0.5);
    act(0.5);
    act(0.2, SECOND);
    expect(happened('magnetHeaps')).toBe(1);
    act(magnet.heap.cooldown);
    act(0.2, SECOND);
    expect(happened('magnetHeaps')).toBe(2);
  });

  it('drops whoever it holds when you put it away', () => {
    setUp('magnet', [droneAt(0, -6)]);
    aimAt(0);
    act(TICK, ATTACK);
    act(0.3);
    mine().select('sword');
    act(0.1);
    expect(mine().magnet.held).toBeNull();
  });
});

describe('piston fists', () => {
  it('is what was asked for', () => {
    expect([fists.punch.damage, fists.punch.every, fists.punch.times, fists.uppercut.bonus]).toEqual([15, 4, 2, 1.5]);
  });

  it('hits twice as hard with every fourth punch', () => {
    setUp('fists', [spiderAt(0, -2)]);
    aimAt(0);
    const steps: number[] = [];
    let last = 0;
    act(1.6, ATTACK, () => {
      machines()[0].daze(1);
      const [now] = lost();
      if (now > last) steps.push(now - last);
      last = now;
    });
    expect(steps.slice(0, 8)).toEqual([15, 15, 15, 30, 15, 15, 15, 30]);
  });

  it('throws small enemies up, where hits hurt more and keep them longer', () => {
    setUp('fists', [ninjaAt(0, -2)]);
    machines()[0].daze(2);
    aimAt(0);
    const floor = machines()[0].middle.y;
    act(0.5, SECOND);
    expect(lost()).toEqual([fists.uppercut.damage]);
    expect(machines()[0].middle.y).toBeGreaterThan(floor + 0.8);
    act(0.12, ATTACK);
    expect(lost()[0]).toBeCloseTo(fists.uppercut.damage + 15 * 1.5);
    // Without the punch it would be down again by now.
    act(fists.uppercut.airTime - 0.5);
    expect(mine().fists.lifted).toHaveLength(1);
    act(1);
    expect(mine().fists.lifted).toHaveLength(0);
  });

  it('leaves big ones on the floor, and hurts them more', () => {
    setUp('fists', [spiderAt(0, -2.2)]);
    machines()[0].daze(2);
    aimAt(0);
    const { y } = machines()[0].middle;
    act(0.6, SECOND);
    expect(lost()).toEqual([fists.uppercut.bigDamage]);
    expect(machines()[0].middle.y).toBeLessThan(y + 0.3);
  });
});

describe('gramophone', () => {
  it('is what was asked for', () => {
    expect([gramophone.wave.damage, gramophone.tune.charm, gramophone.tune.dance]).toEqual([25, 6, 2]);
  });

  it('goes through everyone, and gets wider', () => {
    // The last two stand beside the way, and only the one far away is hit.
    setUp('gramophone', [spiderAt(0, -4), spiderAt(0, -9), spiderAt(2.5, -18), spiderAt(2.5, -3)]);
    arena.lookAt = () => new Vector3(0, 0.9, -20);
    act(TICK, ATTACK);
    act(1, NO_BUTTONS, () => machines().forEach((machine) => machine.daze(1)));
    expect(lost()).toEqual([25, 25, 25, 0]);
  });

  it('stops at walls', () => {
    arena.addBox(0, 0, -5, [10, 5, 1]);
    setUp('gramophone', [spiderAt(0, -9)]);
    act(TICK, ATTACK);
    act(1);
    expect(lost()).toEqual([0]);
    expect(mine().gramophone.waves).toHaveLength(0);
  });

  it.each<[string, EnemyPlacement]>([
    ['drone', droneAt(0, -5)],
    ['ninja', ninjaAt(0, -5)],
    ['mouse', mouseAt(0, -5)],
    ['suitcase', { kind: 'suitcase', at: [0, 0, -5] }],
    ['balloon mine', { kind: 'balloonMine', at: [0, 1.5, -5] }],
    ['gull', { kind: 'gull', at: [0, 4, -6] }],
  ])('makes a %s fight for you, and it spares you', (_name, small) => {
    setUp('gramophone', [small, spiderAt(4, -9)]);
    machines()[0].provoke();
    act(0.1);
    aimAt(0);
    act(TICK, SECOND);
    expect(machines()[0].charmed).toBe(true);
    expect(machines()[0].mind).toBe('charmed');
    // The spider would hurt you too, so it stays where it is.
    act(gramophone.tune.charm - 0.2, NO_BUTTONS, () => machines()[1].daze(0.5));
    expect(lost()[1]).toBeGreaterThan(0);
    expect(arena.damageTaken).toBe(0);
    act(0.5);
    expect(machines()[0].charmed).toBe(false);
  });

  it('makes a big one dance, and it does nothing else', () => {
    setUp('gramophone', [spiderAt(0, -4)]);
    aimAt(0);
    act(TICK, SECOND);
    expect(machines()[0].mind).toBe('dancing');
    act(gramophone.tune.dance - 0.1);
    expect(arena.damageTaken).toBe(0);
    act(0.2);
    expect(machines()[0].dancing).toBe(false);
  });

  it('does not work on a boss', () => {
    setUp('gramophone', [{ kind: 'colossus', at: [0, 0, -9] }]);
    aimAt(0);
    act(TICK, SECOND);
    expect(machines()[0].dancing).toBe(false);
    expect(machines()[0].charmed).toBe(false);
  });

  it('does nothing without anybody to fight', () => {
    setUp('gramophone', [droneAt(0, -6)]);
    aimAt(0);
    act(TICK, SECOND);
    act(4);
    expect(arena.damageTaken).toBe(0);
  });
});
