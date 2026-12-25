import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NO_BUTTONS } from '../src/combat/Weapon';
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
    const strongest = Math.max(arsenal.rifle.damage[0], arsenal.sword.swing.damage);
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
    arena.wait(10);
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

  it('is pushed away by the sword', () => {
    const { swing } = arsenal.sword;
    /** Without a speed of its own, only the push moves it. */
    const hovering = { drone: { ...drone, speed: 0, strafeSpeed: 0 } };
    arena.setUp([{ kind: 'drone', at: [0, 3.5, -1.5] }], hovering);
    arena.wait(swing.time, new Vector3(), undefined, { ...NO_BUTTONS, attack: true });
    arena.wait(0.5);
    expect(arena.enemies.drones[0].position.y).toBeCloseTo(3.5);
    expect(distance() - 1.5).toBeGreaterThan(0.2);
  });

  it('shoots with its two guns in turns, from the muzzles', () => {
    arena.setUp([{ kind: 'drone', at: [0, 3, -10] }], { drone: { ...drone, speed: 0, strafeSpeed: 0 } });
    const shots = vi.spyOn(arena.combat.bolts, 'shoot');
    arena.wait(10);
    const sides = shots.mock.calls.map(([{ origin }]) => Math.sign(origin.x));
    expect(sides.length).toBeGreaterThan(2);
    sides.slice(1).forEach((side, i) => expect(side).toBe(-sides[i]));
    // They point down at the player.
    expect(arena.enemies.drones[0].gunPitch).toBeLessThan(-0.1);
  });

  it('has a model with every part that the game moves', () => {
    const model = readFileSync(`assets/models/${drone.model}.glb`, 'latin1');
    for (const part of ['rotor_left', 'rotor_right', 'gun_left', 'gun_right', 'muzzle_left', 'muzzle_right', 'furnace', 'flame']) {
      expect(model).toContain(`"name":"${part}"`);
    }
  });

  it('can hardly hurt a player who blocks and faces it', () => {
    arena.setUp([{ kind: 'drone', at: [0, 3, -10] }], { drone: { ...drone, strafeSpeed: 0 } });
    arena.wait(8, new Vector3(), undefined, { ...NO_BUTTONS, secondary: true });
    const events = arena.combat.events.take();
    const blocked = events.filter(({ type }) => type === 'blocked').length;
    expect(blocked).toBeGreaterThan(1);
    expect(arena.damageTaken).toBe(2 * blocked);
  });

  it('keeps shooting at a player who follows it and never stops swinging', () => {
    arena.setUp([{ kind: 'drone', at: [0, 3, -2] }], { drone: { ...drone, health: 1e6 } });
    const { position } = arena.enemies.drones[0];
    for (let t = 0; t < 10; t += 0.05) {
      const player = position.clone().add(new Vector3(0, 0, 2)).setY(0);
      arena.wait(0.05, player, undefined, { ...NO_BUTTONS, attack: true });
    }
    const shots = arena.combat.events.take().filter(({ type }) => type === 'droneShoots');
    expect(shots.length).toBeGreaterThanOrEqual(3);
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
