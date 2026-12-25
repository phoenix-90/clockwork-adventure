import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { NO_BUTTONS } from '../src/combat/Weapon';
import { Arena, arsenal, enemiesTuning } from './Arena';

let arena: Arena;

describe('balloon mine', () => {
  const { balloonMine } = enemiesTuning;
  const { blast, fuseTime, triggerRange } = balloonMine;
  /** Without a speed of its own, only hits move it. */
  const still = { balloonMine: { ...balloonMine, speed: 0 } };
  const mine = () => arena.enemies.balloonMines[0];
  const count = (type: string) => arena.combat.events.take().filter((event) => event.type === type).length;

  beforeEach(async () => {
    arena = await Arena.create();
    arena.addBox(0, -1, 0, [200, 1, 200]);
  });

  it('bursts from a single rifle shot, but not from a single sword hit', () => {
    expect(balloonMine.health).toBeLessThanOrEqual(arsenal.rifle.damage[0]);
    expect(balloonMine.health).toBeGreaterThan(arsenal.sword.swing.damage);
  });

  it('drifts to a player who stands still, ticks, and explodes', () => {
    arena.setUp([{ kind: 'balloonMine', at: [0, 4, -12] }]);
    arena.wait(10, new Vector3(), () => !mine().alive);
    expect(mine().alive).toBe(false);
    expect(arena.damageTaken).toBeGreaterThan(blast.damage * 0.4);
    expect(arena.damageTaken).toBeLessThanOrEqual(blast.damage);
    const events = arena.combat.events.take().map(({ type }) => type);
    expect(events.filter((type) => type === 'mineTicks').length).toBeGreaterThan(4);
    expect(events.filter((type) => type === 'mineExplodes')).toHaveLength(1);
  });

  it('ticks long enough to walk out of its reach', () => {
    arena.setUp([{ kind: 'balloonMine', at: [0, 1.5, -triggerRange + 0.2] }]);
    arena.wait(0.3);
    expect(mine().swelling).toBeGreaterThan(0);
    const player = new Vector3();
    // Not even at walking speed, which is 10 m/s.
    for (let t = 0; t < fuseTime; t += 0.05) arena.wait(0.05, player.add(new Vector3(0, 0, 0.3)));
    expect(mine().alive).toBe(false);
    expect(arena.damageTaken).toBe(0);
  });

  it('is harmless when it is shot from far away', () => {
    arena.setUp([{ kind: 'balloonMine', at: [0, 2, -12] }]);
    mine().takeHit(arsenal.rifle.damage[0], new Vector3());
    expect(mine().alive).toBe(false);
    expect(count('mineExplodes')).toBe(1);
    expect(arena.damageTaken).toBe(0);
  });

  it('flies away from a swing of the sword, and then cannot hurt you', () => {
    arena.setUp([{ kind: 'balloonMine', at: [0, 1.5, -2] }], still);
    arena.wait(arsenal.sword.swing.time, new Vector3(), undefined, { ...NO_BUTTONS, attack: true });
    let furthest = 0;
    arena.wait(fuseTime + 0.5, new Vector3(), () => void (furthest = Math.max(furthest, mine().position.length())));
    expect(mine().alive).toBe(false);
    expect(furthest).toBeGreaterThan(blast.radius + 1);
    expect(arena.damageTaken).toBe(0);
  });

  it('destroys drones and hurts spiders near it', () => {
    arena.setUp([
      { kind: 'balloonMine', at: [0, 2, -20] },
      { kind: 'drone', at: [2, 2, -20] },
      { kind: 'spider', at: [-2, 0, -20] },
      { kind: 'drone', at: [0, 2, -40] },
    ]);
    mine().takeHit(1000, new Vector3());
    const [near, far] = arena.enemies.drones;
    expect(near.alive).toBe(false);
    expect(far.health.share).toBe(1);
    expect(arena.enemies.spiders[0].health.share).toBeLessThan(1);
    expect(arena.enemies.spiders[0].alive).toBe(true);
  });

  it('sets off other mines', () => {
    arena.setUp([{ kind: 'balloonMine', at: [0, 2, -20] }, { kind: 'balloonMine', at: [2, 2, -20] }], still);
    mine().takeHit(1000, new Vector3());
    arena.wait(fuseTime + 0.1);
    expect(arena.enemies.balloonMines[1].alive).toBe(false);
  });

  it('does nothing through walls', () => {
    arena.addBox(0, 0, -1.5, [20, 10, 0.4]);
    arena.setUp([{ kind: 'balloonMine', at: [0, 1.5, -3] }]);
    mine().takeHit(1000, new Vector3());
    expect(count('mineExplodes')).toBe(1);
    expect(arena.damageTaken).toBe(0);
  });

  it('does nothing to a player in a safe zone, and does not go in', () => {
    const zone = { at: [0, -0.5, 0] as [number, number, number], size: [4, 6, 4] as [number, number, number] };
    arena.setUp([{ kind: 'balloonMine', at: [0, 1.5, -4] }], {}, [], [zone]);
    arena.wait(4);
    expect(mine().alive).toBe(true);
    mine().takeHit(1000, new Vector3());
    expect(arena.damageTaken).toBe(0);
  });

  it('hardly hurts a player who blocks', () => {
    arena.setUp([{ kind: 'balloonMine', at: [0, 1.5, -2.5] }], still);
    arena.wait(fuseTime + 0.5, new Vector3(), undefined, { ...NO_BUTTONS, secondary: true });
    expect(mine().alive).toBe(false);
    expect(arena.damageTaken).toBe(arsenal.sword.block.damageTaken);
  });

  it('comes back after a while', () => {
    arena.setUp([{ kind: 'balloonMine', at: [0, 3, -30] }]);
    mine().takeHit(1000, new Vector3());
    arena.wait(balloonMine.respawnTime + 0.5);
    expect(mine().health.share).toBe(1);
    expect(mine().swelling).toBe(0);
  });

  it('has a model with every part that the game moves', () => {
    const model = readFileSync(`assets/models/${balloonMine.model}.glb`, 'latin1');
    for (const part of ['bag', 'lamps', 'rotor_top']) expect(model).toContain(`"name":"${part}"`);
  });
});
