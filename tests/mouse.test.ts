import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import type { EnemyPlacement } from '../src/world/roomData';
import { Arena, enemiesTuning } from './Arena';

const { mouse: tuning } = enemiesTuning;
const { spring, bite } = tuning;
const NEAR: EnemyPlacement = { kind: 'mouse', at: [0, 1, -9] };
/** In sight, but on something so high that it can neither get there nor jump. */
const HIGH = new Vector3(0, 6, 0);

describe('windup mouse', () => {
  let arena: Arena;
  const mouse = () => arena.enemies.mice[0];
  const until = (mood: string, player?: Vector3, seconds = 12) => {
    arena.wait(seconds, player, () => mouse().mood === mood);
    expect(mouse().mood).toBe(mood);
  };
  beforeEach(async () => {
    arena = await Arena.create();
    arena.addBox(0, -1, 0, [60, 1, 60]);
  });

  it('sits at its home until it sees you', () => {
    arena.setUp([{ kind: 'mouse', at: [0, 1, -25] }]);
    arena.wait(5, new Vector3(0, 0, 20));
    expect(mouse().position.distanceTo(new Vector3(0, 0, -25))).toBeLessThan(0.01);
  });

  it('runs to you in a zigzag, and bites once for each jump', () => {
    arena.setUp([NEAR]);
    let widest = 0;
    arena.wait(6, undefined, () => {
      widest = Math.max(widest, Math.abs(mouse().position.x));
      return arena.damageTaken > 0;
    });
    expect(widest).toBeGreaterThan(0.4);
    expect(arena.damageTaken).toBe(bite.damage);
    arena.wait(0.5);
    expect(arena.damageTaken).toBe(bite.damage);
    arena.wait(20);
    expect(arena.damageTaken).toBeGreaterThan(bite.damage * 3);
  });

  it('warns you before it jumps, and misses when you step aside', () => {
    arena.setUp([NEAR]);
    until('crouching');
    const types = arena.combat.events.take().map(({ type }) => type);
    expect(types).toContain('mouseSqueaks');
    until('leaping');
    const { x, z } = mouse().position;
    const aside = new Vector3(z, 0, -x).normalize().multiplyScalar(2);
    until('landing', aside);
    expect(arena.damageTaken).toBe(0);
    expect(mouse().position.y).toBeCloseTo(0, 2);
  });

  it('stops when its spring has run down, and runs again after a while', () => {
    arena.setUp([NEAR]);
    until('rewinding', HIGH, spring.time + 3);
    expect(mouse().mind).toBe('stunned');
    const place = mouse().position.clone();
    arena.wait(spring.rewind * 0.9, HIGH);
    expect(mouse().position.distanceTo(place)).toBeLessThan(0.01);
    expect(mouse().tension).toBeGreaterThan(0.8);
    let furthest = 0;
    arena.wait(2, HIGH, () => void (furthest = Math.max(furthest, mouse().position.distanceTo(place))));
    // It may be in the middle of a hop.
    expect(['ready', 'falling']).toContain(mouse().mood);
    expect(furthest).toBeGreaterThan(1);
  });

  it('does not run down at the same time as all others', () => {
    arena.setUp(Array.from({ length: 6 }, (_, i) => ({ kind: 'mouse', at: [i * 2 - 5, 1, -9] })));
    const times = new Set<string>();
    arena.wait(spring.time + 0.5, HIGH, () => arena.enemies.mice.forEach((each) => each.mood === 'rewinding' && each.moodAge < 0.01 && times.add(each.home.x.toString() + each.tension)));
    const stopped = arena.enemies.mice.map(({ mood, moodAge }) => (mood === 'rewinding' ? moodAge : 9 + moodAge));
    expect(Math.max(...stopped) - Math.min(...stopped)).toBeGreaterThan(0.15);
  });

  it('stays on its floor and never runs through walls', () => {
    arena.addBox(0, 0, -5, [8, 3, 0.4]);
    arena.setUp([NEAR]);
    mouse().provoke();
    arena.wait(20, undefined, () => {
      mouse().provoke();
      const { x, y, z } = mouse().position;
      expect(y).toBeGreaterThan(-0.05);
      expect(Math.abs(x) < 4 && z > -5.2 && z < -4.8 && y < 3).toBe(false);
    });
    expect(arena.damageTaken).toBeGreaterThan(0);
  });

  it('finds its way out of a corner, and around a railing', () => {
    arena.addBox(0, 0, -5, [10, 1.1, 0.2]);
    arena.addBox(-5, 0, -7, [0.2, 1.1, 4]);
    for (const x of [-4, 0, 3]) {
      arena.setUp([{ kind: 'mouse', at: [x, 1, -8] }]);
      arena.wait(20, undefined, () => {
        mouse().provoke();
        return arena.damageTaken > 0;
      });
      expect(arena.damageTaken).toBe(bite.damage);
    }
  });

  it('goes home when you are gone', () => {
    arena.setUp([NEAR]);
    until('landing');
    arena.wait(15, new Vector3(0, 0, 28));
    expect(mouse().position.distanceTo(new Vector3(0, 0, -9))).toBeLessThan(0.5);
  });

  it('leaves players in a safe zone alone', () => {
    arena.setUp([NEAR], {}, [], [{ at: [0, -0.5, 0], size: [4, 6, 4] }]);
    arena.wait(5);
    mouse().takeHit(1, new Vector3());
    arena.wait(8);
    expect(arena.damageTaken).toBe(0);
  });

  it('has a model with every part that the game moves', () => {
    const model = readFileSync(`assets/models/${tuning.model}.glb`, 'latin1');
    for (const part of ['body', 'head', 'rotor_key', 'tail', 'tail_tip', 'eyes', 'front_left_leg', 'front_right_leg', 'back_left_leg', 'back_right_leg']) expect(model).toContain(`"name":"${part}"`);
  });
});
