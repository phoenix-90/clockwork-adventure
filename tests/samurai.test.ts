import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { NO_BUTTONS } from '../src/combat/Weapon';
import { Arena, arsenal, enemiesTuning } from './Arena';
import { LEVELS, readRoom, SANDBOX } from './rooms';

const { samurai } = enemiesTuning;
const { guard, slash } = samurai;
const swing = arsenal.sword.swing;
const [quickPush, fullPush] = arsenal.rifle.knockback;
const [, fullDamage] = arsenal.rifle.damage;

/** The samurai stands at -Z and looks at the player at the origin. */
describe('samurai', () => {
  let arena: Arena;
  const warrior = () => arena.enemies.samurai[0];
  const fromFront = (push: number) => new Vector3(0, 0, -push);
  const fromBehind = (push: number) => new Vector3(0, 0, push);
  const near = { kind: 'samurai', at: [0, 1, -3] as [number, number, number] };
  const still = new Vector3();
  const heard = () => arena.combat.events.take().map(({ type }) => type);

  beforeEach(async () => {
    arena = await Arena.create();
    arena.addBox(0, -1, 0, [60, 1, 60]);
  });

  it('stops the sword and quick shots from the front', () => {
    arena.setUp([{ kind: 'samurai', at: [0, 1, -10] }]);
    warrior().takeHit(swing.damage, fromFront(swing.knockback));
    warrior().takeHit(60, fromFront(quickPush));
    expect(warrior().health.share).toBe(1);
    expect(heard()).toEqual(['samuraiBlocks', 'samuraiBlocks']);
  });

  it('is hurt from behind', () => {
    arena.setUp([{ kind: 'samurai', at: [0, 1, -10] }]);
    warrior().takeHit(swing.damage, fromBehind(swing.knockback));
    expect(warrior().health.current).toBe(samurai.health - swing.damage);
  });

  it('is stunned by a rifle shot at full power, survives it, and is then open', () => {
    arena.setUp([{ kind: 'samurai', at: [0, 1, -10] }]);
    warrior().takeHit(fullDamage, fromFront(fullPush));
    expect(warrior().mood).toBe('stunned');
    const left = samurai.health - fullDamage * guard.breakShare;
    expect(warrior().health.current).toBeCloseTo(left);
    warrior().takeHit(swing.damage, fromFront(swing.knockback));
    expect(warrior().health.current).toBeCloseTo(left - swing.damage);
    arena.wait(guard.stunTime + 0.1);
    expect(warrior().guarding).toBe(true);
  });

  it('is not protected from explosions', () => {
    arena.setUp([{ kind: 'samurai', at: [0, 1, -10] }]);
    warrior().takeHit(50, fromFront(5), 'lava');
    expect(warrior().health.current).toBe(samurai.health - 50);
  });

  it('comes to you, warns you, and cuts once', () => {
    arena.setUp([{ kind: 'samurai', at: [0, 1, -12] }]);
    arena.wait(6, still, () => warrior().mood === 'winding');
    expect(warrior().mood).toBe('winding');
    arena.wait(slash.windup * 0.9);
    expect(arena.damageTaken).toBe(0);
    arena.wait(slash.windup * 0.1 + slash.lungeTime + 0.1);
    expect(arena.damageTaken).toBe(slash.damage);
  });

  it('is open after its slash', () => {
    arena.setUp([near]);
    arena.wait(3, still, () => warrior().mood === 'resting');
    warrior().takeHit(swing.damage, fromFront(swing.knockback));
    expect(warrior().health.current).toBe(samurai.health - swing.damage);
    arena.wait(slash.recovery + 0.1);
    expect(warrior().guarding).toBe(true);
  });

  it.each([
    ['aside', new Vector3(3, 0, -2)],
    ['back', new Vector3(0, 0, 4)],
  ])('misses a player who steps %s right before the slash', (_, escape) => {
    arena.setUp([near]);
    arena.wait(3, still, () => warrior().mood === 'winding');
    arena.wait(slash.windup - 0.1);
    arena.wait(0.1 + slash.lungeTime + 0.1, escape);
    expect(arena.damageTaken).toBe(0);
  });

  it('can be blocked', () => {
    arena.setUp([near]);
    arena.wait(3, still, () => arena.damageTaken > 0, { ...NO_BUTTONS, secondary: true });
    expect(arena.damageTaken).toBe(arsenal.sword.block.damageTaken);
  });

  it('turns slowly enough to run around it', () => {
    arena.setUp([{ kind: 'samurai', at: [0, 1, -3], turn: 180 }]);
    const hits = () => warrior().facing.dot(new Vector3(0, 0, 1));
    expect(hits()).toBeCloseTo(-1);
    arena.wait(0.5);
    expect(hits()).toBeLessThan(0.5);
  });

  it('walks around a pillar', () => {
    arena.addBox(0, 0, -6, [2, 5, 1]);
    arena.setUp([{ kind: 'samurai', at: [0, 1, -12] }]);
    warrior().provoke();
    // You keep it angry, because it cannot see you behind the pillar.
    arena.wait(8, still, () => {
      warrior().provoke();
      return warrior().mood === 'winding';
    });
    expect(warrior().mood).toBe('winding');
  });

  it('never leaves its floor, not even in a lunge', async () => {
    arena = await Arena.create();
    arena.addBox(0, -1, -8, [8, 1, 8]);
    arena.addBox(0, -1, 0, [3, 1, 3]);
    arena.setUp([{ kind: 'samurai', at: [0, 1, -8] }]);
    arena.wait(8, new Vector3(0, 0, -1.2), () => {
      const { x, y, z } = warrior().position;
      expect(y).toBeCloseTo(0);
      expect(Math.abs(x)).toBeLessThan(4);
      expect(Math.abs(z + 8)).toBeLessThan(4);
    });
  });

  it('leaves players in a safe zone alone', () => {
    arena.setUp([near], {}, [], [{ at: [0, -0.5, 0], size: [3, 6, 3] }]);
    arena.wait(4);
    expect(arena.damageTaken).toBe(0);
    expect(warrior().mood).toBe('ready');
  });

  it('has a model with every part that the game moves', () => {
    const model = readFileSync(`assets/models/${samurai.model}.glb`, 'latin1');
    const both = ['leg', 'arm', 'forearm', 'sword', 'plates'].flatMap((part) => [`left_${part}`, `right_${part}`]);
    for (const part of [...both, 'body', 'head', 'front_plate', 'back_plate']) expect(model).toContain(`"name":"${part}"`);
  });

  it('is in the temple, in the clocktower and once in the sandbox', () => {
    const countIn = (room: string) => readRoom(room).enemies.filter(({ kind }) => kind === 'samurai').length;
    expect(LEVELS.map(countIn)).toEqual(LEVELS.map((name) => ({ temple: 7, skyclock: 4 })[name] ?? 0));
    expect(countIn(SANDBOX)).toBe(1);
  });
});
