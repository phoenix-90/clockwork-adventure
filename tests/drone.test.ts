import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { Arena, arsenal, enemiesTuning } from './Arena';

let arena: Arena;

describe('laser drone', () => {
  const { drone } = enemiesTuning;
  const [near, far] = drone.keepDistance;
  const distance = () => {
    const { x, z } = arena.enemies.drones[0].position;
    return Math.hypot(x, z);
  };
  beforeEach(async () => {
    arena = await Arena.create();
    arena.addBox(0, -1, 0, [200, 1, 200]);
  });

  it('has little health, but survives a normal hit from both weapons', () => {
    const strongest = Math.max(arsenal.rifle.damage[0], arsenal.sword.swing.damage, arsenal.sword.spin.damage);
    expect(drone.health).toBeGreaterThan(strongest);
    expect(drone.health).toBeLessThan(enemiesTuning.spider.health / 3);
  });

  it.each([
    ['backs off when it is too close', 3],
    ['comes closer when it is too far away', 20],
  ])('%s', (_, start) => {
    arena.setUp([{ kind: 'drone', at: [0, 3, -start] }]);
    arena.wait(5);
    expect(distance()).toBeGreaterThan(near - 1.5);
    expect(distance()).toBeLessThan(far + 1.5);
    expect(arena.enemies.drones[0].position.y).toBeGreaterThan(2);
  });

  it('shoots lasers that hurt a player who stands still', () => {
    arena.setUp([{ kind: 'drone', at: [0, 3, -10] }]);
    arena.wait(8);
    expect(arena.damageTaken).toBeGreaterThanOrEqual(drone.shotDamage * 2);
  });

  it('cannot shoot through walls', () => {
    arena.addBox(0, 0, -4, [100, 30, 1]);
    arena.setUp([{ kind: 'drone', at: [0, 3, -10] }]);
    arena.enemies.drones[0].takeHit(1, new Vector3());
    arena.wait(5);
    expect(arena.damageTaken).toBe(0);
    expect(arena.enemies.drones[0].position.z).toBeLessThan(-4.5);
  });

  it('comes back after a while, but not near the player', () => {
    arena.setUp([{ kind: 'drone', at: [0, 3, -10] }]);
    arena.enemies.drones[0].takeHit(1000, new Vector3());
    arena.wait(drone.respawnTime + 1);
    expect(arena.enemies.drones[0].alive).toBe(false);
    arena.wait(0.1, new Vector3(0, 0, 10));
    expect(arena.enemies.drones[0].health.share).toBe(1);
  });
});
