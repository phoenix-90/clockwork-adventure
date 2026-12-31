import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { Spotter } from '../src/combat/Spotter';
import type { EnemyPlacement } from '../src/world/roomData';
import { Arena, DANGER_HEIGHT, enemiesTuning } from './Arena';

const { suitcase: tuning } = enemiesTuning;
const { bite, gape } = tuning;
/** Looks at the player, who stands at the origin. */
const NEAR: EnemyPlacement = { kind: 'suitcase', at: [0, 1, -4] };
const FAR = new Vector3(0, 0, 9);
const EYES = new Vector3(0, 1.6, 0);

describe('snapping suitcase', () => {
  let arena: Arena;
  const suitcase = () => arena.enemies.suitcases[0];
  const until = (mood: string, player?: Vector3, seconds = 12) => {
    arena.wait(seconds, player, () => suitcase().mood === mood);
    expect(suitcase().mood).toBe(mood);
  };
  const took = () => arena.combat.events.take().map(({ type }) => type);
  const hit = (damage: number) => {
    const before = suitcase().health.current;
    suitcase().takeHit(damage, new Vector3());
    return before - suitcase().health.current;
  };
  beforeEach(async () => {
    arena = await Arena.create();
    arena.addBox(0, -1, 0, [60, 1, 60]);
  });

  it('lies still like luggage, and nothing on the screen gives it away', () => {
    arena.setUp([NEAR]);
    const place = suitcase().position.clone();
    arena.wait(8, FAR);
    expect(suitcase().mood).toBe('asleep');
    expect(suitcase().position.distanceTo(place)).toBe(0);
    const ahead = suitcase().middle.sub(EYES).normalize();
    expect(arena.combat.battlefield.seesEnemy(EYES, ahead, 20)).toBe(false);
    expect(new Spotter(arena.enemies.machines).update(0.1, suitcase().hitBox, EYES)).toBeNull();
  });

  it('wakes up when you come near or hit it, which takes a moment', () => {
    arena.setUp([NEAR]);
    until('waking');
    expect(took()).toContain('suitcaseWakes');
    arena.wait(tuning.wakeTime * 0.8);
    expect(suitcase().mood).toBe('waking');
    arena.setUp([NEAR]);
    arena.wait(0.5, FAR);
    hit(1);
    until('ready', FAR, 1);
  });

  it('jumps at you and bites once, and then its lid hangs open', () => {
    arena.setUp([NEAR]);
    until('crouching');
    expect(arena.damageTaken).toBe(0);
    until('open');
    expect(arena.damageTaken).toBe(bite.damage);
    expect(suitcase().mind).toBe('stunned');
    arena.wait(gape.time * 0.95);
    expect(suitcase().mood).toBe('open');
    expect(arena.damageTaken).toBe(bite.damage);
  });

  it('misses when you step aside, and hangs open too', () => {
    arena.setUp([NEAR]);
    until('leaping');
    until('open', new Vector3(4, 0, 0));
    expect(arena.damageTaken).toBe(0);
  });

  it('takes double damage only while it is open', () => {
    arena.setUp([NEAR]);
    until('ready');
    expect(hit(5)).toBe(5);
    until('open');
    took();
    expect(hit(5)).toBe(5 * gape.weakness);
    expect(took()).toContain('suitcaseHurts');
  });

  it('finds its way around other luggage', () => {
    arena.addBox(0, 0, -2, [4, 1.6, 0.8]);
    arena.setUp([{ ...NEAR, at: [0, 1, -5] }]);
    suitcase().provoke();
    arena.wait(12, undefined, () => arena.damageTaken > 0);
    expect(arena.damageTaken).toBe(bite.damage);
  });

  it('goes back to its place when you are gone, and looks like luggage again', () => {
    arena.setUp([{ ...NEAR, turn: 30 }]);
    const [place, view] = [suitcase().position.clone(), suitcase().facing];
    until('open');
    until('asleep', new Vector3(0, 0, 28), 25);
    expect(suitcase().position.distanceTo(place)).toBeLessThan(0.01);
    expect(suitcase().facing.angleTo(view)).toBeLessThan(0.01);
  });

  it('breaks when it falls off the train', () => {
    arena.setUp([{ kind: 'suitcase', at: [0, 1, -28] }]);
    suitcase().provoke();
    for (let i = 0; i < 40; i++) {
      suitcase().tow(new Vector3(0, 0, -12));
      arena.wait(1 / 60, FAR);
    }
    expect(suitcase().position.z).toBeLessThan(-30);
    arena.wait(3, FAR, () => !suitcase().alive);
    expect(suitcase().alive).toBe(false);
    expect(suitcase().position.y).toBeLessThan(DANGER_HEIGHT);
  });

  it('leaves players in a safe zone alone', () => {
    arena.setUp([NEAR], {}, [], [{ at: [0, -0.5, 0], size: [3, 6, 3] }]);
    hit(1);
    arena.wait(8);
    expect(arena.damageTaken).toBe(0);
  });

  it('has a model with every part that the game moves', () => {
    const model = readFileSync(`assets/models/${tuning.model}.glb`, 'latin1');
    for (const part of ['body', 'lid', 'eyes', 'tongue', 'front_left_leg', 'front_right_leg', 'back_left_leg', 'back_right_leg']) expect(model).toContain(`"name":"${part}"`);
  });
});
