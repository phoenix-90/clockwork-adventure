import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { LINGER_SECONDS, SPOT_RANGE, Spotter } from '../src/combat/Spotter';
import type { Enemy } from '../src/enemies/Enemy';
import type { TargetsData } from '../src/enemies/dummies';
import type { EnemyPlacement } from '../src/world/roomData';
import { Arena, CHEST, enemiesTuning } from './Arena';

const { samurai, drone } = enemiesTuning;
const GLANCE = 0.1;
const HARMLESS = new Vector3(0, 0, -0.01);

describe('the stats of whoever you look at', () => {
  let arena: Arena;
  let spotter: Spotter;
  const warrior = () => arena.enemies.samurai[0];
  const flyer = () => arena.enemies.drones[0];
  const look = (at: Enemy | null, seconds = GLANCE) => spotter.update(seconds, at && at.hitBox, CHEST);

  function setUp(...placements: EnemyPlacement[]): void {
    arena.setUp(placements);
    spotter = new Spotter(arena.enemies.machines);
  }

  beforeEach(async () => {
    arena = await Arena.create();
    arena.addBox(0, -1, 0, [100, 1, 100]);
    setUp({ kind: 'samurai', at: [0, 1, -10] }, { kind: 'drone', at: [30, 4, -30] });
  });

  it('shows name, health, attack and distance', () => {
    expect(look(warrior())).toMatchObject({
      name: 'Samurai',
      health: samurai.health,
      maxHealth: samurai.health,
      attack: samurai.slash.damage,
      mind: 'calm',
    });
    expect(look(warrior())?.distance).toBeCloseTo(10, 0);
  });

  it('shows nothing before you look at someone', () => {
    expect(look(null)).toBeNull();
  });

  it('follows the health', () => {
    warrior().takeHit(60, new Vector3(), 'lava');
    expect(look(warrior())?.health).toBe(samurai.health - 60);
  });

  it('stays for a moment after you look away', () => {
    look(warrior());
    expect(look(null, LINGER_SECONDS * 0.9)?.name).toBe('Samurai');
    expect(look(null, LINGER_SECONDS * 0.2)).toBeNull();
  });

  it('does not stay when you are suddenly far away', () => {
    look(warrior());
    expect(spotter.update(GLANCE, null, new Vector3(0, 1, SPOT_RANGE))).toBeNull();
  });

  it('goes to the next enemy at once', () => {
    look(warrior());
    expect(look(flyer())).toMatchObject({ name: 'Laser drone', attack: drone.shotDamage });
  });

  it('shows an empty bar for a moment when the enemy is destroyed', () => {
    look(flyer());
    flyer().takeHit(drone.health, HARMLESS);
    expect(look(flyer())).toMatchObject({ health: 0, mind: null });
    expect(look(flyer(), LINGER_SECONDS)).toBeNull();
  });

  it('forgets everyone when the level starts again', () => {
    look(warrior());
    spotter.forget();
    expect(look(null)).toBeNull();
  });

  it('tells what the enemy is up to', () => {
    flyer().takeHit(1, HARMLESS);
    warrior().provoke();
    arena.wait(0.05);
    expect(look(flyer())?.mind).toBe('hunting');
    expect(look(warrior())?.mind).toBe('guarding');
    flyer().shock({ small: 2, big: 1 }, HARMLESS);
    expect(look(flyer())?.mind).toBe('shocked');
  });
});

describe('names', () => {
  it('has one for every enemy and every practice target', () => {
    const targets = JSON.parse(readFileSync('assets/data/targets.json', 'utf8')) as TargetsData;
    const { fireBlob: _, ...machines } = enemiesTuning;
    for (const { name } of [...Object.values(machines), ...Object.values(targets)]) expect(name).toBeTruthy();
  });
});
