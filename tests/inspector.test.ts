import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import type { EnemyPlacement } from '../src/world/roomData';
import { Arena, enemiesTuning } from './Arena';

const { inspector: tuning, mouse: mouseTuning } = enemiesTuning;
const { snap, whistle } = tuning;
/** Looks at the player, who stands at the origin. */
const NEAR: EnemyPlacement = { kind: 'inspector', at: [0, 1, -5] };
const MOUSE: EnemyPlacement = { kind: 'mouse', at: [4, 1, -8] };
const HARMLESS = { mouse: { ...mouseTuning, bite: { ...mouseTuning.bite, damage: 0 } } };

describe('ticket inspector', () => {
  let arena: Arena;
  const inspector = () => arena.enemies.inspectors[0];
  const mouse = () => arena.enemies.mice[0];
  const until = (mood: string, player?: Vector3, seconds = 12) => {
    arena.wait(seconds, player, () => inspector().mood === mood);
    expect(inspector().mood).toBe(mood);
  };
  const took = () => arena.combat.events.take().map(({ type }) => type);
  beforeEach(async () => {
    arena = await Arena.create();
    arena.addBox(0, -1, 0, [60, 1, 60]);
  });

  it('comes up to you and snaps its pliers', () => {
    arena.setUp([NEAR]);
    until('winding');
    expect(took()).toContain('inspectorSnaps');
    expect(arena.damageTaken).toBe(0);
    arena.wait(snap.windup + 0.1);
    expect(arena.damageTaken).toBe(snap.damage);
  });

  it('misses when you step back in time', () => {
    arena.setUp([NEAR]);
    until('winding');
    arena.wait(snap.windup + 0.1, new Vector3(0, 0, 3));
    expect(arena.damageTaken).toBe(0);
  });

  it('does not whistle when nobody would hear it', () => {
    arena.setUp([NEAR]);
    const heard: string[] = [];
    arena.wait(15, undefined, () => void heard.push(...took()));
    expect(heard).toContain('inspectorSnaps');
    expect(heard).not.toContain('inspectorPulls');
  });

  it('makes the others hurry with its whistle, for a while', () => {
    arena.setUp([NEAR, MOUSE], HARMLESS);
    until('whistling');
    expect(mouse().hurried).toBe(false);
    until('blowing');
    expect(took()).toContain('inspectorWhistles');
    expect(mouse().hurried).toBe(true);
    expect(inspector().hurried).toBe(false);
    arena.wait(whistle.seconds + 0.1);
    expect(mouse().hurried).toBe(false);
  });

  it('makes them as much faster as its tuning says', () => {
    arena.setUp([MOUSE], { mouse: { ...mouseTuning, spring: { time: 100, rewind: 1 } } });
    const far = new Vector3(4, 0, 24);
    const run = () => {
      arena.enemies.reset();
      mouse().provoke();
      if (run.pace > 1) mouse().hurry(run.pace, 5);
      arena.wait(1.5, far);
      return mouse().walked;
    };
    run.pace = 1;
    const normal = run();
    run.pace = whistle.pace;
    expect((run() - normal) / normal).toBeCloseTo(whistle.pace, 1);
  });

  it('is stunned if you hit it hard enough while it warns, and nobody hurries', () => {
    arena.setUp([NEAR, MOUSE], HARMLESS);
    until('whistling');
    const before = arena.damageTaken;
    inspector().takeHit(whistle.breaksAt - 1, new Vector3());
    expect(inspector().mood).toBe('whistling');
    inspector().takeHit(1, new Vector3());
    expect(inspector().mind).toBe('stunned');
    expect(took()).toContain('inspectorStunned');
    arena.wait(whistle.stunTime * 0.95);
    expect(inspector().mood).toBe('stunned');
    expect(arena.damageTaken).toBe(before);
    expect(mouse().hurried).toBe(false);
    arena.wait(whistle.stunTime * 0.1);
    expect(inspector().mood).not.toBe('stunned');
  });

  it('is not stunned by hits at any other time', () => {
    arena.setUp([NEAR]);
    until('winding');
    inspector().takeHit(100, new Vector3());
    expect(inspector().mood).toBe('winding');
  });

  it('gives you a break between two whistles', () => {
    arena.setUp([NEAR, MOUSE], HARMLESS);
    until('blowing');
    let seconds = 0;
    arena.wait(20, undefined, () => {
      seconds += 1 / 60;
      return inspector().mood === 'whistling';
    });
    expect(seconds).toBeGreaterThan(whistle.wait * 0.9);
  });

  it('does not reach anybody behind a wall who has not noticed you', () => {
    arena.addBox(0, 0, -12, [40, 5, 1]);
    arena.setUp([NEAR, { kind: 'mouse', at: [0, 1, -15] }]);
    arena.wait(12);
    expect(mouse().hunting).toBe(false);
    expect(took()).not.toContain('inspectorPulls');
  });

  it('goes back to its place when you are gone', () => {
    arena.setUp([NEAR]);
    const place = inspector().position.clone();
    until('resting');
    arena.wait(15, new Vector3(0, 0, 29));
    expect(inspector().position.distanceTo(place)).toBeLessThan(0.5);
  });

  it('leaves players in a safe zone alone', () => {
    arena.setUp([NEAR], {}, [], [{ at: [0, -0.5, 0], size: [4, 6, 4] }]);
    inspector().takeHit(1, new Vector3());
    arena.wait(8);
    expect(arena.damageTaken).toBe(0);
  });

  it('has a model with every part that the game moves', () => {
    const model = readFileSync(`assets/models/${tuning.model}.glb`, 'latin1');
    for (const part of ['body', 'head', 'lantern', 'left_leg', 'right_leg', 'left_arm', 'right_arm', 'upper_jaw', 'lower_jaw', 'whistle']) expect(model).toContain(`"name":"${part}"`);
  });
});
