import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Battlefield, type Hittable } from '../src/combat/Battlefield';
import { CombatEvents } from '../src/combat/events';
import { Health } from '../src/combat/Health';
import { SecretCode, type SecretCodeData } from '../src/core/SecretCode';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { SafeZones } from '../src/world/SafeZones';

const data = JSON.parse(readFileSync('assets/data/secret-code.json', 'utf8')) as SecretCodeData;
const [UP, DOWN, LEFT, RIGHT] = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
const KEYS = [UP, UP, DOWN, DOWN, LEFT, RIGHT, LEFT, RIGHT, 'KeyA', 'KeyB', 'Enter'];

/** Presses all keys, and returns how often the code was complete. */
function enter(code: SecretCode, keys: string[]): number {
  return keys.filter((key) => code.enter(key)).length;
}

describe('the secret code', () => {
  it('is up, up, down, down, left, right, left, right, A, B, Enter', () => {
    expect(data).toEqual({ keys: KEYS, health: 999, damage: 999, attackSpeed: 3, mechDamage: 333333 });
    const code = new SecretCode(data.keys);
    expect(enter(code, KEYS.slice(0, -1))).toBe(0);
    expect(code.enter('Enter')).toBe(true);
  });

  it('works after other keys, again, and with the other Enter key', () => {
    const code = new SecretCode(data.keys);
    expect(enter(code, ['KeyW', UP, ...KEYS])).toBe(1);
    expect(enter(code, [...KEYS.slice(0, -1), 'NumpadEnter'])).toBe(1);
  });

  it('does not work with a wrong key in between or in another order', () => {
    const code = new SecretCode(data.keys);
    expect(enter(code, [...KEYS.slice(0, 5), 'KeyW', ...KEYS.slice(5)])).toBe(0);
    expect(enter(code, [...KEYS].reverse())).toBe(0);
  });
});

describe('its reward', () => {
  it('raises the health, which a new round undoes', () => {
    const health = new Health(100);
    health.refill(999);
    expect([health.current, health.max]).toEqual([999, 999]);
    health.refill(100);
    expect([health.current, health.max]).toEqual([100, 100]);
  });

  it('counts for hits of the player only', async () => {
    const field = new Battlefield(await PhysicsWorld.create(), new CombatEvents(), new SafeZones());
    const hitBox = field.physics.addHitBox(new Vector3(1, 1, 1));
    hitBox.moveTo(new Vector3(0, 0, -2));
    const taken: number[] = [];
    const victim = { hitBox, alive: true, isMachine: true, takeHit: (damage: number) => taken.push(damage) };
    field.add(victim as unknown as Hittable);
    field.physics.step();
    const forward = new Vector3(0, 0, -1);
    const strike = { damage: 25, color: '#ffffff', knockback: 0 };
    field.hitArc(new Vector3(), forward, 3, 90, strike);
    field.playerDamage = 999;
    field.hitArc(new Vector3(), forward, 3, 90, strike);
    field.hitAlong(new Vector3(), forward, 5, strike, 'enemies');
    field.burn(hitBox, 10, new Vector3());
    expect(taken).toEqual([25, 999, 999, 10]);
  });
});
