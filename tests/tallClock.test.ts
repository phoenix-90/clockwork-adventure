import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { Spotter } from '../src/combat/Spotter';
import { LockOn } from '../src/player/LockOn';
import type { EnemyPlacement } from '../src/world/roomData';
import { Arena, enemiesTuning } from './Arena';

const { tallClock: tuning } = enemiesTuning;
const { strike, chime, heart } = tuning;
/** Looks at the player, who stands at the origin. */
const NEAR: EnemyPlacement = { kind: 'tallClock', at: [0, 1, -5] };
const FAR = new Vector3(0, 0, 9);
const EYES = new Vector3(0, 1.6, 0);

describe('tall clock', () => {
  let arena: Arena;
  const clock = () => arena.enemies.tallClocks[0];
  const until = (mood: string, player?: Vector3, seconds = 12) => {
    arena.wait(seconds, player, () => clock().mood === mood);
    expect(clock().mood).toBe(mood);
  };
  const took = () => arena.combat.events.take().map(({ type }) => type);
  /** From the player at the origin, along the way they look. */
  const hit = (damage: number, push: Vector3) => {
    const before = clock().health.current;
    clock().takeHit(damage, push);
    return before - clock().health.current;
  };
  beforeEach(async () => {
    arena = await Arena.create();
    arena.addBox(0, -1, 0, [60, 1, 60]);
  });

  it('stands still like furniture, and nothing on the screen gives it away', () => {
    arena.setUp([NEAR]);
    const place = clock().position.clone();
    arena.wait(10, FAR);
    expect(clock().mood).toBe('asleep');
    expect(clock().position.distanceTo(place)).toBe(0);
    const ahead = clock().middle.sub(EYES).normalize();
    expect(arena.combat.battlefield.seesEnemy(EYES, ahead, 20)).toBe(false);
    const spotter = new Spotter(arena.enemies.machines);
    expect(spotter.update(0.1, clock().hitBox, EYES)).toBeNull();
    const sight = { eyes: EYES, yaw: 0, pitch: 0 };
    const lockOn = new LockOn(arena.physics, arena.enemies.machines);
    expect(lockOn.toggle(sight)).toBe(false);

    until('ready');
    expect(arena.combat.battlefield.seesEnemy(EYES, clock().middle.sub(EYES).normalize(), 20)).toBe(true);
    expect(spotter.update(0.1, clock().hitBox, EYES)?.name).toBe(tuning.name);
    expect(lockOn.toggle(sight)).toBe(true);
  });

  it('wakes up when you come near, which takes a moment', () => {
    arena.setUp([NEAR]);
    until('waking');
    expect(took()).toContain('tallClockWakes');
    arena.wait(tuning.wakeTime * 0.9);
    expect(clock().mood).toBe('waking');
    expect(clock().awake).toBeGreaterThan(0.8);
    expect(arena.damageTaken).toBe(0);
  });

  it('wakes up when you shoot at it from far away', () => {
    arena.setUp([NEAR]);
    arena.wait(1, FAR);
    clock().takeHit(20, new Vector3(0, 0, -5));
    arena.wait(1.2, FAR);
    expect(clock().mood).toBe('ready');
  });

  it('comes up to you and swings its pendulum', () => {
    arena.setUp([NEAR]);
    until('winding');
    expect(arena.damageTaken).toBe(0);
    arena.wait(strike.windup + 0.1);
    expect(arena.damageTaken).toBe(strike.damage);
  });

  it('misses when you step back in time', () => {
    arena.setUp([NEAR]);
    until('winding');
    arena.wait(strike.windup + 0.1, new Vector3(0, 0, 2.5));
    expect(arena.damageTaken).toBe(0);
  });

  it('sends out a ring that hurts on the floor, but not in the air', () => {
    for (const [height, damage] of [[0, chime.damage], [1, 0]]) {
      const you = new Vector3(0, height, 2);
      arena.setUp([NEAR], { tallClock: { ...tuning, speed: 0, noticeRange: 10, chime: { ...chime, firstWait: 0 } } });
      until('chiming', you);
      expect(clock().waves).toHaveLength(0);
      until('open', you);
      expect(clock().waves).toHaveLength(1);
      arena.wait(chime.furthest / chime.speed, you);
      expect(arena.damageTaken).toBe(damage);
      expect(clock().waves).toHaveLength(0);
    }
  });

  it('takes double damage from the front while its door is open, and only then', () => {
    arena.setUp([NEAR]);
    const [front, back] = [() => clock().facing.negate().multiplyScalar(0.01), () => clock().facing.multiplyScalar(0.01)];
    until('ready');
    expect(hit(10, front())).toBe(10);
    took();
    until('open');
    expect(clock().mind).toBe('stunned');
    expect(hit(10, front())).toBe(10 * heart.weakness);
    expect(took()).toContain('tallClockHeart');
    expect(hit(10, back())).toBe(10);
    arena.wait(chime.open + 0.05);
    expect(clock().mood).not.toBe('open');
    expect(hit(10, front())).toBe(10);
  });

  it('chimes again and again, also when you stay close', () => {
    arena.setUp([NEAR]);
    let tolls = 0;
    arena.wait(25, undefined, () => void (tolls += took().filter((type) => type === 'tallClockTolls').length));
    expect(tolls).toBeGreaterThanOrEqual(3);
  });

  it('goes back to its place when you are gone, and looks like furniture again', () => {
    arena.addBox(0, 0, -6, [6, 4, 0.5]);
    arena.setUp([{ ...NEAR, turn: 20 }]);
    const [place, view] = [clock().position.clone(), clock().facing];
    until('resting');
    expect(clock().position.distanceTo(place)).toBeGreaterThan(1);
    until('asleep', new Vector3(0, 0, 28), 25);
    expect(clock().position.distanceTo(place)).toBeLessThan(0.01);
    expect(clock().facing.angleTo(view)).toBeLessThan(0.01);
    until('ready');
  });

  it('leaves players in a safe zone alone', () => {
    arena.setUp([NEAR], {}, [], [{ at: [0, -0.5, 0], size: [4, 6, 4] }]);
    arena.wait(8);
    clock().takeHit(1, new Vector3());
    arena.wait(8);
    expect(arena.damageTaken).toBe(0);
  });

  it('has a model with every part that the game moves', () => {
    const model = readFileSync(`assets/models/${tuning.model}.glb`, 'latin1');
    for (const part of ['body', 'door', 'pendulum', 'heart', 'dial', 'hour_hand', 'minute_hand', 'left_leg', 'right_leg']) expect(model).toContain(`"name":"${part}"`);
  });
});
