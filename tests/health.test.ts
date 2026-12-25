import { describe, expect, it } from 'vitest';
import { Health } from '../src/combat/Health';

describe('danger of dying', () => {
  const LOW = 0.3;

  it('is nothing while there is enough health', () => {
    const health = new Health(100);
    expect(health.danger(LOW)).toBe(0);
    health.damage(70);
    expect(health.danger(LOW)).toBeCloseTo(0);
  });

  it('grows with every hit below that', () => {
    const health = new Health(100);
    health.damage(85);
    expect(health.danger(LOW)).toBeCloseTo(0.5);
    health.damage(15);
    expect(health.danger(LOW)).toBe(1);
  });

  it('ends with healing', () => {
    const health = new Health(100);
    health.damage(90);
    health.heal(50);
    expect(health.danger(LOW)).toBe(0);
  });

  it('counts the share, so more health also means a higher limit', () => {
    const health = new Health(200);
    health.damage(150);
    expect(health.danger(LOW)).toBeGreaterThan(0);
  });
});
