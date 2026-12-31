import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { NO_BUTTONS } from '../src/combat/Weapon';
import { BEAK } from '../src/enemies/Gull';
import type { EnemyPlacement } from '../src/world/roomData';
import { Arena, arsenal, enemiesTuning } from './Arena';

const { gull: tuning } = enemiesTuning;
const { dive } = tuning;
const ABOVE: EnemyPlacement = { kind: 'gull', at: [0, 6, -7] };

describe('gull', () => {
  let arena: Arena;
  const gull = () => arena.enemies.gulls[0];
  const until = (mood: string, player?: Vector3) => {
    arena.wait(12, player, () => gull().mood === mood);
    expect(gull().mood).toBe(mood);
  };
  beforeEach(async () => {
    arena = await Arena.create();
    arena.addBox(0, -1, 0, [60, 1, 60]);
  });

  it('flies in small circles around its home until it sees you', () => {
    arena.setUp([{ kind: 'gull', at: [0, 6, -29] }]);
    arena.wait(8, new Vector3(0, 0, 25), () => {
      expect(gull().position.distanceTo(gull().home)).toBeLessThan(tuning.calm.radius + 0.5);
    });
    expect(gull().speed).toBeGreaterThan(1);
  });

  it('circles above you, screeches, and hits a player who stands still', () => {
    arena.setUp([ABOVE]);
    until('screeching');
    expect(gull().position.y).toBeGreaterThan(3);
    expect(arena.damageTaken).toBe(0);
    arena.wait(3, undefined, () => arena.damageTaken > 0);
    expect(arena.damageTaken).toBe(dive.damage);
    arena.wait(1);
    expect(gull().position.y).toBeGreaterThan(2);
  });

  it('gets stuck with its beak in the floor when you step aside, and then pulls free', () => {
    arena.setUp([ABOVE]);
    until('diving');
    const aside = new Vector3(1.6, 0, 1);
    until('stuck', aside);
    expect(arena.damageTaken).toBe(0);
    expect(gull().mind).toBe('stunned');
    const beak = new Vector3(0, 0, -BEAK).applyQuaternion(gull().rotation).add(gull().position);
    expect(beak.y).toBeLessThan(0);
    expect(gull().position.y).toBeGreaterThan(0.1);
    const place = gull().position.clone();
    gull().takeHit(1, new Vector3(8, 0, 0));
    arena.wait(dive.stuck * 0.9, aside);
    expect(gull().position.distanceTo(place)).toBeLessThan(0.01);
    arena.wait(1.2, aside);
    expect(gull().mood).toBe('circling');
    expect(gull().position.y).toBeGreaterThan(1.5);
  });

  it('is stopped by the sword when you look at it', () => {
    arena.setUp([ABOVE]);
    arena.lookAt = () => gull().middle;
    arena.wait(12, undefined, () => arena.damageTaken > 0, { ...NO_BUTTONS, secondary: true });
    expect(arena.damageTaken).toBe(arsenal.sword.block.damageTaken);
  });

  it('pulls up when there is only water behind you', async () => {
    arena = await Arena.create();
    arena.addBox(0, -0.4, 0, [2, 0.4, 2]);
    arena.setUp([ABOVE]);
    until('diving');
    let lowest = Infinity;
    arena.wait(4, new Vector3(5, 0, 5), () => void (lowest = Math.min(lowest, gull().position.y)));
    expect(lowest).toBeGreaterThan(-2);
    expect(gull().position.y).toBeGreaterThan(2);
  });

  it('is not stopped for long by a roof, and never flies through walls', () => {
    arena.addBox(0, 3, 0, [6, 0.4, 6]);
    arena.setUp([ABOVE]);
    arena.wait(20, undefined, () => {
      const { x, y, z } = gull().position;
      expect(y).toBeGreaterThan(0);
      expect(Math.abs(x) < 3 && Math.abs(z) < 3 && y > 3 && y < 3.4).toBe(false);
    });
  });

  it('finds its way out from under a pier', async () => {
    arena = await Arena.create();
    arena.addBox(0, -0.4, 0, [12, 0.4, 12]);
    arena.setUp([{ kind: 'gull', at: [2, -2.5, 0] }]);
    gull().provoke();
    arena.wait(6, undefined, () => {
      gull().provoke();
      return gull().position.y > 2;
    });
    expect(gull().position.y).toBeGreaterThan(2);
  });

  it('leaves players in a safe zone alone', () => {
    arena.setUp([ABOVE], {}, [], [{ at: [0, -0.5, 0], size: [4, 6, 4] }]);
    arena.wait(8);
    expect(arena.damageTaken).toBe(0);
  });

  it('has a model with every part that the game moves', () => {
    const model = readFileSync(`assets/models/${tuning.model}.glb`, 'latin1');
    for (const part of ['body', 'left_wing', 'right_wing', 'left_tip', 'right_tip', 'rotor_key', 'eyes']) expect(model).toContain(`"name":"${part}"`);
  });
});
