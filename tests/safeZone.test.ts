import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NO_BUTTONS } from '../src/combat/Weapon';
import { toVector, type EnemyPlacement, type RoomData } from '../src/world/roomData';
import { SafeZones } from '../src/world/SafeZones';
import { Arena, enemiesTuning } from './Arena';

/** The zone starts at z = 0 and goes on behind the player. Enemies come from negative z. */
const ZONE = { at: [0, -1, 10], size: [20, 10, 20] } as const;
const INSIDE = new Vector3(0, 0, 2);
const OUTSIDE = new Vector3(0, 0, -1);

let arena: Arena;

function setUp(...enemies: EnemyPlacement[]): void {
  const zone = { at: [...ZONE.at], size: [...ZONE.size] } as RoomData['safeZones'][number];
  arena.setUp(enemies, {}, [], [zone]);
}

describe('safe zone', () => {
  beforeEach(async () => {
    arena = await Arena.create();
    arena.addBox(0, -1, 0, [200, 1, 200]);
  });

  it.each(['spider', 'drone'])('is ignored by a %s that would attack outside of it', (kind) => {
    setUp({ kind, at: [0, kind === 'drone' ? 3 : 0, -8] });
    arena.wait(10, INSIDE);
    expect(arena.damageTaken).toBe(0);
    arena.wait(10, OUTSIDE);
    expect(arena.damageTaken).toBeGreaterThan(0);
  });

  it('makes an angry enemy give up', () => {
    setUp({ kind: 'drone', at: [0, 3, -8] });
    const [drone] = arena.enemies.drones;
    drone.takeHit(1, new Vector3());
    arena.wait(1, OUTSIDE);
    expect(drone.hunting).toBe(true);
    arena.wait(0.1, INSIDE);
    expect(drone.hunting).toBe(false);
  });

  it('stops every kind of damage, also in the middle of an attack', () => {
    setUp();
    const { battlefield } = arena.combat;
    const hurt = () => battlefield.hurtPlayer(10, new Vector3(), new Vector3());
    arena.wait(0.1, INSIDE);
    hurt();
    expect(arena.damageTaken).toBe(0);
    arena.wait(0.1, OUTSIDE);
    hurt();
    expect(arena.damageTaken).toBe(10);
  });

  it('stops the lasers of drones at its edge', () => {
    setUp();
    const { bolts } = arena.combat;
    bolts.shoot({
      origin: new Vector3(5, 1, -10),
      direction: new Vector3(0, 0, 1),
      speed: 34,
      range: 60,
      strike: { damage: 10, color: '#ff0000', knockback: 0 },
      hits: 'player',
    });
    let furthest = -Infinity;
    arena.wait(1, INSIDE, () => {
      for (const bolt of bolts.flying) furthest = Math.max(furthest, bolt.pointAt(bolt.travelled).z);
    });
    expect(furthest).toBeGreaterThan(-0.1);
    expect(furthest).toBeLessThan(1);
  });

  describe('with an enemy just outside', () => {
    const CLOSE_INSIDE = new Vector3(0, 0, 0.3);
    /** From one attack to the next, so that both weapons really attack. */
    const attack = (button: 'attack' | 'secondary', player: Vector3) => {
      const enemy = arena.enemies.drones[0];
      enemy.reset();
      arena.wait(0.05, player, undefined, { ...NO_BUTTONS, [button]: true });
      arena.wait(0.4, player);
      return enemy.health.max - enemy.health.current;
    };
    beforeEach(() => setUp({ kind: 'drone', at: [0, 1.2, -1.6] }));

    it.each([
      ['rifle shots', 'rifle', 'attack'],
      ['sword swings', 'sword', 'attack'],
      ['sword spins', 'sword', 'secondary'],
    ] as const)('stops %s from inside, but not from outside', (_, weapon, button) => {
      arena.combat.arsenal.select(weapon);
      arena.wait(1, INSIDE);
      expect(attack(button, CLOSE_INSIDE)).toBe(0);
      arena.wait(1, OUTSIDE);
      expect(attack(button, new Vector3(0, 0, -0.1))).toBeGreaterThan(0);
    });
  });

  it.each([
    ['out of it', INSIDE, -1],
    ['into it', new Vector3(0, 0, -6), 1],
  ])('stops a piercing shot on its way %s, but not before', (_, player, towards) => {
    setUp({ kind: 'drone', at: [0, 1.2, -3] }, { kind: 'drone', at: [0, 1.2, 3] });
    // They would not stay where they are.
    const hits = arena.enemies.drones.map((drone) => vi.spyOn(drone, 'takeHit').mockReturnValue());
    const origin = player.clone().add(new Vector3(0, 1.2, towards === 1 ? 0 : 3));
    const strike = { damage: 10, color: '#ffffff', knockback: 0, piercing: true };
    const direction = new Vector3(0, 0, towards);
    const stopped = arena.combat.battlefield.hitAlong(origin, direction, 50, strike, 'enemies');
    expect(stopped?.z).toBeCloseTo(0);
    const [outside, inside] = hits.map(({ mock }) => mock.calls.length);
    expect([outside, inside]).toEqual(towards === 1 ? [1, 0] : [0, 1]);
  });

  it('is never entered by enemies, even when they fight right next to it', () => {
    setUp(
      { kind: 'spider', at: [3, 0, -6] },
      { kind: 'spider', at: [-3, 0, -6] },
      { kind: 'drone', at: [0, 3, -8] },
    );
    let furthest = -Infinity;
    const { spiders, drones } = arena.enemies;
    arena.wait(60, OUTSIDE, () => {
      for (const { middle } of [...spiders, ...drones]) furthest = Math.max(furthest, middle.z);
    });
    expect(arena.damageTaken).toBeGreaterThan(0);
    expect(furthest).toBeLessThan(0);
  });

  it('does not trap spiders next to it', () => {
    setUp({ kind: 'spider', at: [0, 0, -9] });
    const [spider] = arena.enemies.spiders;
    arena.wait(12, OUTSIDE);
    arena.wait(12, INSIDE);
    expect(spider.position.distanceTo(spider.home)).toBeLessThan(2);
  });
});

describe('test level', () => {
  const room = JSON.parse(readFileSync('assets/rooms/playground.json', 'utf8')) as RoomData;
  const zones = new SafeZones(room.safeZones);

  it('starts in a safe zone', () => {
    expect(zones.contains(toVector(room.spawn.at))).toBe(true);
  });

  it('has no enemies or lava in a safe zone, and only enemies that exist', () => {
    for (const { kind, at } of room.enemies) {
      expect(Object.keys(enemiesTuning)).toContain(kind);
      expect(zones.contains(toVector(at), 5)).toBe(false);
    }
    for (const { at, size } of room.lava) {
      expect(zones.contains(toVector(at), Math.max(...size) / 2)).toBe(false);
    }
  });
});
