import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { NO_BUTTONS } from '../src/combat/Weapon';
import type { EnemyPlacement } from '../src/world/roomData';
import { Arena, arsenal, enemiesTuning } from './Arena';

const { diver: tuning } = enemiesTuning;
const { blast, strike, climb } = tuning;
const far = (blast.range[0] + blast.range[1]) / 2;
const ON_FLOOR: EnemyPlacement = { kind: 'diver', at: [0, 1, -far] };

describe('diver on a floor', () => {
  let arena: Arena;
  const diver = () => arena.enemies.divers[0];
  beforeEach(async () => {
    arena = await Arena.create();
    arena.addBox(0, -1, 0, [60, 1, 60]);
  });

  it('hisses, shoots, and hits a player who stands still', () => {
    arena.setUp([ON_FLOOR]);
    arena.wait(blast.windup * 0.8);
    expect(diver().charging).toBeGreaterThan(0.5);
    expect(arena.damageTaken).toBe(0);
    arena.wait(2, undefined, () => arena.damageTaken > 0);
    expect(arena.damageTaken).toBe(blast.damage);
  });

  it('pushes the player away and off the floor', () => {
    arena.setUp([ON_FLOOR]);
    const pushes: Vector3[] = [];
    const victim = arena.combat.battlefield.player!;
    arena.combat.battlefield.player = { position: victim.position, takeHit: (_, push) => pushes.push(push.clone()) };
    arena.wait(3, undefined, () => pushes.length > 0);
    expect(pushes[0].z).toBeGreaterThan(blast.push * 0.8);
    expect(pushes[0].y).toBeGreaterThan(2);
  });

  it('misses a player who steps aside, and then only stands there', () => {
    arena.setUp([ON_FLOOR]);
    arena.wait(3, undefined, () => diver().mood === 'refilling');
    arena.wait(blast.refill * 0.8, new Vector3(1.2, 0, 0));
    expect(arena.damageTaken).toBe(0);
    expect(diver().mood).toBe('refilling');
  });

  it('is stopped by the sword', () => {
    arena.setUp([ON_FLOOR]);
    arena.wait(3, undefined, () => arena.damageTaken > 0, { ...NO_BUTTONS, secondary: true });
    expect(arena.damageTaken).toBe(arsenal.sword.block.damageTaken);
  });

  it('swings its anchor when you are near, but you can step back in time', () => {
    const near: EnemyPlacement = { kind: 'diver', at: [0, 1, -1.8] };
    arena.setUp([near]);
    arena.wait(strike.windup + 0.1);
    expect(arena.damageTaken).toBe(strike.damage);
    arena.setUp([near]);
    arena.wait(strike.windup * 0.5);
    arena.wait(strike.windup, new Vector3(0, 0, 2));
    expect(arena.damageTaken).toBe(0);
  });

  it('leaves players in a safe zone alone', () => {
    arena.setUp([ON_FLOOR], {}, [], [{ at: [0, -0.5, 0], size: [4, 6, 4] }]);
    arena.wait(5);
    expect(arena.damageTaken).toBe(0);
    expect(diver().mood).toBe('ready');
  });
});

describe('diver in the water beside a pier', () => {
  let arena: Arena;
  const diver = () => arena.enemies.divers[0];
  const AWAY = new Vector3(0, 0, climb.notice + 6);
  beforeEach(async () => {
    arena = await Arena.create();
    arena.addBox(0, -0.4, 6, [8, 0.4, 24]);
    arena.setUp([{ kind: 'diver', at: [2, 1, 0], hides: [5.2, -2, 0] }]);
  });

  it('hides until you are near, and nothing can hit it there', () => {
    arena.wait(3, AWAY);
    expect(diver().hidden).toBe(true);
    expect(diver().position.y).toBeLessThan(-4);
    diver().takeHit(100, new Vector3());
    diver().shock({ small: 2, big: 1 }, new Vector3());
    expect(diver().health.share).toBe(1);
    expect(diver().shocked).toBe(false);
    expect(diver().wardsOff()).toBe(true);
  });

  it('warns with bubbles, climbs out, and stands on the pier', () => {
    arena.wait(climb.warning * 0.8, new Vector3(-2, 0, 0));
    expect(diver().mood).toBe('bubbling');
    arena.wait(4, new Vector3(-2, 0, 0), () => !['bubbling', 'climbing'].includes(diver().mood));
    expect(arena.damageTaken).toBe(0);
    expect(diver().position.y).toBeCloseTo(0, 1);
    expect(diver().position.x).toBeCloseTo(2, 0);
    diver().takeHit(100, new Vector3());
    expect(diver().health.current).toBe(tuning.health - 100);
  });

  it('never falls off the pier, however hard it is pushed', () => {
    arena.wait(4, new Vector3(-2, 0, 0), () => diver().mood === 'winding' || diver().mood === 'charging');
    for (let i = 0; i < 20; i++) {
      diver().takeHit(1, new Vector3(12, 0, 0));
      arena.wait(0.2, new Vector3(-2, 0, 0));
      expect(diver().position.x).toBeLessThan(4);
      expect(diver().position.y).toBeCloseTo(0, 1);
    }
  });

  it('goes back into the water when you are gone, and comes out again', () => {
    arena.wait(4, new Vector3(-2, 0, 0));
    const gone = new Vector3(0, 0, tuning.leash + 5);
    arena.wait(15, gone, () => diver().hidden);
    expect(diver().hidden).toBe(true);
    expect(diver().position.y).toBeLessThan(-4);
    arena.wait(5, new Vector3(-2, 0, 0), () => !diver().hidden);
    expect(diver().hidden).toBe(false);
  });

  it('is under water again after a restart', () => {
    arena.wait(4, new Vector3(-2, 0, 0));
    arena.enemies.reset();
    expect(diver().hidden).toBe(true);
  });
});

it('has a model with every part that the game moves', () => {
  const model = readFileSync(`assets/models/${tuning.model}.glb`, 'latin1');
  for (const part of ['body', 'left_leg', 'right_leg', 'hose_arm', 'anchor_arm', 'windows']) expect(model).toContain(`"name":"${part}"`);
});
