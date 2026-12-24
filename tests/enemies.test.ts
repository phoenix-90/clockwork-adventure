import { readFileSync } from 'node:fs';
import { Quaternion, Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import { Combat } from '../src/combat/Combat';
import { NO_BUTTONS } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import { Enemies, type EnemiesTuning } from '../src/enemies/Enemies';
import { PhysicsWorld, type CharacterBody } from '../src/physics/PhysicsWorld';
import type { EnemyPlacement } from '../src/world/roomData';

const readAsset = <T>(path: string) => JSON.parse(readFileSync(`assets/${path}`, 'utf8')) as T;
const arsenal = readAsset<ArsenalTuning>('data/weapons.json');
const tuning = readAsset<EnemiesTuning>('data/enemies.json');
const DANGER_HEIGHT = -6;
const CHEST = new Vector3(0, 1.17, 0);

let physics: PhysicsWorld;
let body: CharacterBody;
let combat: Combat;
let enemies: Enemies;
let damageTaken: number;

const addBox = (x: number, bottom: number, z: number, size: [number, number, number]) =>
  physics.addBox(new Vector3(x, bottom + size[1] / 2, z), new Vector3(...size), new Quaternion());

function setUp(...placements: EnemyPlacement[]): void {
  combat = new Combat(physics, arsenal, {}, []);
  enemies = new Enemies(combat, tuning, placements, DANGER_HEIGHT);
  damageTaken = 0;
  combat.battlefield.player = { takeHit: (damage) => (damageTaken += damage) };
}

beforeEach(async () => {
  physics = await PhysicsWorld.create();
  body = physics.addCharacter({ height: 1.8, radius: 0.35, stepHeight: 0.4, maxSlopeDegrees: 50 });
});

/** Lets time pass with the player standing at a point. Calls `watch` after every step. */
function wait(seconds: number, player = new Vector3(), watch?: () => void): void {
  body.teleport(player);
  const chest = player.clone().add(CHEST);
  const aim = { origin: chest.clone(), direction: new Vector3(0, 0, -1) };
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
    enemies.step(STEP_SECONDS, { chest, velocity: new Vector3() });
    combat.step(STEP_SECONDS, NO_BUTTONS, { body, eyes: chest.clone(), aim }, player);
    watch?.();
  }
}

describe('steam spider', () => {
  const { spider } = tuning;

  it('is tanky', () => {
    expect(spider.health).toBeGreaterThan(arsenal.rifle.damage[1]);
  });

  it('comes to the player and bites', () => {
    addBox(0, -1, 0, [100, 1, 100]);
    setUp({ kind: 'spider', at: [0, 0, -12] });
    wait(12 / spider.speed + spider.biteWindup);
    expect(damageTaken).toBe(spider.biteDamage);
    expect(enemies.spiders[0].middle.distanceTo(CHEST)).toBeGreaterThan(1);
  });

  it('misses if you step away while it rears up', () => {
    addBox(0, -1, 0, [100, 1, 100]);
    setUp({ kind: 'spider', at: [0, 0, -8] });
    let reared = false;
    wait(4, new Vector3(), () => (reared ||= enemies.spiders[0].mood === 'rearing'));
    expect(reared).toBe(true);
    enemies.reset();
    damageTaken = 0;
    const [spiderBeast] = enemies.spiders;
    for (let i = 0; i < 300 && spiderBeast.mood !== 'rearing'; i++) wait(STEP_SECONDS);
    wait(spider.biteWindup + 0.1, new Vector3(0, 0, 4));
    expect(spiderBeast.mood).toBe('recovering');
    expect(damageTaken).toBe(0);
  });

  it('climbs over a wall that is in the way', () => {
    addBox(0, -1, 0, [100, 1, 100]);
    addBox(0, 0, -6, [60, 4, 1]);
    setUp({ kind: 'spider', at: [0, 0, -12] });
    let highest = 0;
    let steepest = 1;
    enemies.spiders[0].takeHit(1, new Vector3()); // Makes it angry: it cannot see over the wall.
    wait(9, new Vector3(), () => {
      highest = Math.max(highest, enemies.spiders[0].position.y);
      steepest = Math.min(steepest, enemies.spiders[0].up.y);
    });
    expect(highest).toBeGreaterThan(3.8);
    expect(steepest).toBeLessThan(0.1);
    expect(damageTaken).toBeGreaterThan(0);
  });

  it('climbs up to a player on a tower', () => {
    addBox(0, -1, 0, [100, 1, 100]);
    addBox(0, 0, 0, [6, 8, 6]);
    setUp({ kind: 'spider', at: [0, 0, -10] });
    enemies.spiders[0].takeHit(1, new Vector3());
    wait(8, new Vector3(0, 8, 0));
    expect(damageTaken).toBeGreaterThan(0);
  });

  it('finds a way up to a player on a balcony above it', () => {
    addBox(0, -1, 0, [100, 1, 100]);
    addBox(0, 0, -8.5, [100, 20, 1]);
    addBox(0, 7, -6, [20, 0.6, 4]);
    setUp({ kind: 'spider', at: [0, 0, -2] });
    enemies.spiders[0].takeHit(1, new Vector3());
    wait(5, new Vector3(1.4, 7.6, -5));
    enemies.spiders[0].takeHit(1, new Vector3());
    wait(5, new Vector3(1.4, 7.6, -6));
    expect(damageTaken).toBeGreaterThan(0);
  });

  it('gets out from under a balcony that it reached along a post', () => {
    addBox(0, -1, 0, [100, 1, 100]);
    addBox(0, 0, -8.5, [100, 20, 1]);
    addBox(0, 7, -6, [20, 0.6, 4]);
    addBox(-9, 0, -7, [1, 7, 1]);
    addBox(9, 0, -7, [1, 7, 1]);
    setUp({ kind: 'spider', at: [-9, 0, 0] });
    enemies.spiders[0].takeHit(1, new Vector3());
    wait(5, new Vector3(9, 7.6, -7));
    enemies.spiders[0].takeHit(1, new Vector3());
    wait(6, new Vector3(9, 7.6, -7));
    expect(damageTaken).toBeGreaterThan(0);
  });

  it('walks around thin posts', () => {
    addBox(0, -1, 0, [100, 1, 100]);
    addBox(0, 0, -6, [0.6, 9, 0.6]);
    setUp({ kind: 'spider', at: [0, 0, -12] });
    enemies.spiders[0].takeHit(1, new Vector3());
    let highest = 0;
    wait(5, new Vector3(), () => (highest = Math.max(highest, enemies.spiders[0].position.y)));
    expect(highest).toBeLessThan(0.1);
    expect(damageTaken).toBeGreaterThan(0);
  });

  it('does not walk into deadly pits', () => {
    addBox(0, -10, 0, [100, 1, 100]);
    addBox(0, -10, 5, [100, 10, 10]);
    addBox(0, -10, -12, [100, 10, 14]);
    setUp({ kind: 'spider', at: [0, 0, -12] });
    let lowest = 0;
    wait(8, new Vector3(0, 0, 3), () => (lowest = Math.min(lowest, enemies.spiders[0].position.y)));
    expect(lowest).toBeGreaterThan(-0.1);
    expect(enemies.spiders[0].position.z).toBeCloseTo(-5, 0);
    expect(damageTaken).toBe(0);
  });

  it('leaves you alone when you are far from its home', () => {
    addBox(0, -1, 0, [200, 1, 200]);
    setUp({ kind: 'spider', at: [0, 0, -12] });
    wait(1);
    expect(enemies.spiders[0].hunting).toBe(true);
    wait(1, new Vector3(0, 0, spider.leash));
    expect(enemies.spiders[0].hunting).toBe(false);
  });
});

describe('laser drone', () => {
  const { drone } = tuning;
  const [near, far] = drone.keepDistance;
  const distance = () => {
    const { x, z } = enemies.drones[0].position;
    return Math.hypot(x, z);
  };
  beforeEach(() => addBox(0, -1, 0, [200, 1, 200]));

  it('has little health, but survives a normal hit from both weapons', () => {
    const strongest = Math.max(arsenal.rifle.damage[0], arsenal.sword.swing.damage, arsenal.sword.spin.damage);
    expect(drone.health).toBeGreaterThan(strongest);
    expect(drone.health).toBeLessThan(tuning.spider.health / 3);
  });

  it.each([
    ['backs off when it is too close', 3],
    ['comes closer when it is too far away', 20],
  ])('%s', (_, start) => {
    setUp({ kind: 'drone', at: [0, 3, -start] });
    wait(5);
    expect(distance()).toBeGreaterThan(near - 1.5);
    expect(distance()).toBeLessThan(far + 1.5);
    expect(enemies.drones[0].position.y).toBeGreaterThan(2);
  });

  it('shoots lasers that hurt a player who stands still', () => {
    setUp({ kind: 'drone', at: [0, 3, -10] });
    wait(8);
    expect(damageTaken).toBeGreaterThanOrEqual(drone.shotDamage * 2);
  });

  it('cannot shoot through walls', () => {
    addBox(0, 0, -4, [100, 30, 1]);
    setUp({ kind: 'drone', at: [0, 3, -10] });
    enemies.drones[0].takeHit(1, new Vector3());
    wait(5);
    expect(damageTaken).toBe(0);
    expect(enemies.drones[0].position.z).toBeLessThan(-4.5);
  });

  it('comes back after a while, but not near the player', () => {
    setUp({ kind: 'drone', at: [0, 3, -10] });
    enemies.drones[0].takeHit(1000, new Vector3());
    wait(drone.respawnTime + 1);
    expect(enemies.drones[0].alive).toBe(false);
    wait(0.1, new Vector3(0, 0, 10));
    expect(enemies.drones[0].health.share).toBe(1);
  });
});
