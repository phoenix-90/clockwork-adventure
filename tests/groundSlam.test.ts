import { readFileSync } from 'node:fs';
import { Quaternion, Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_SECONDS } from '../src/core/GameLoop';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import { PlayerController, type PlayerIntent, type PlayerTuning } from '../src/player/PlayerController';
import type { EnemyPlacement } from '../src/world/roomData';
import { Arena } from './Arena';

const readAsset = <T>(path: string) => JSON.parse(readFileSync(`assets/${path}`, 'utf8')) as T;
const tuning = readAsset<PlayerTuning>('data/player.json');
const grapple = readAsset<GrappleTuning>('data/grapple.json');
const { slam } = tuning;

describe('the ground slam', () => {
  let player: PlayerController;
  let slams: number;

  /** Plays until `until` is true, and returns the seconds that took. `jump` is only pressed at first. */
  function play(seconds: number, intent: Partial<PlayerIntent> = {}, until?: () => boolean): number {
    const steps = Math.round(seconds / STEP_SECONDS);
    for (let i = 0; i < steps; i++) {
      player.step(STEP_SECONDS, {
        forward: 0, right: 0, yaw: 0, sprint: false, crouch: false, slowdown: 0, hookFire: false, hookReel: false,
        aim: { origin: player.eyes, direction: new Vector3(0, 0, -1) },
        ...intent,
        jump: intent.jump === true && i === 0,
      });
      if (player.slammed) slams++;
      if (until?.()) return (i + 1) * STEP_SECONDS;
    }
    return seconds;
  }

  /** The highest point of a jump that starts now. */
  function jumpHeight(intent: Partial<PlayerIntent> = {}): number {
    let highest = 0;
    play(1, { ...intent, jump: true }, () => {
      highest = Math.max(highest, player.position.y);
      return false;
    });
    return highest;
  }

  const jumpAndSlam = () => {
    play(0.3, { jump: true });
    play(1, { crouch: true }, () => player.slammed);
  };

  beforeEach(async () => {
    const physics = await PhysicsWorld.create();
    physics.addBox(new Vector3(0, -0.5, 0), new Vector3(80, 1, 80), new Quaternion());
    physics.step();
    player = new PlayerController(tuning, grapple, physics);
    player.teleport(new Vector3());
    play(0.3);
    slams = 0;
  });

  it('throws you down when you press crouch in the air, and hits the floor once', () => {
    player.teleport(new Vector3(0, 10, 0));
    play(STEP_SECONDS);
    expect(play(2, { crouch: true }, () => player.slammed)).toBeLessThan(0.4);
    play(1, { crouch: true });
    expect(slams).toBe(1);
    expect(player.position.y).toBeCloseTo(0, 1);
    expect(player.crouched).toBe(true);
  });

  it('goes on when you let go of the key', () => {
    player.teleport(new Vector3(0, 10, 0));
    play(STEP_SECONDS);
    play(2 * STEP_SECONDS, { crouch: true });
    expect(play(2, {}, () => player.slammed)).toBeLessThan(0.4);
  });

  it('does not happen on the floor, just above it, or when you crouched before the jump', () => {
    play(0.5, { crouch: true });
    play(1, { crouch: true, jump: true });
    play(0.3);
    player.teleport(new Vector3(0, slam.minHeight * 0.8, 0));
    play(STEP_SECONDS);
    play(1, { crouch: true });
    expect(slams).toBe(0);
  });

  it('waits until you are high enough when you press it right after jumping', () => {
    play(2 * STEP_SECONDS, { jump: true });
    play(1, { crouch: true });
    expect(slams).toBe(1);
  });

  it('gives a small boost to a jump right after it', () => {
    const normal = jumpHeight();
    play(0.5);
    jumpAndSlam();
    play(0.1);
    const boosted = jumpHeight();
    expect(boosted).toBeGreaterThan(normal * 1.25);
    expect(boosted).toBeLessThan(normal * 1.6);
    expect(jumpHeight()).toBeCloseTo(normal, 1);
  });

  it('boosts the jump as well while you hold the key, or when you press jump a moment too early', () => {
    const normal = jumpHeight();
    jumpAndSlam();
    expect(jumpHeight({ crouch: true })).toBeGreaterThan(normal * 1.25);
    play(0.3);
    play(0.3, { jump: true });
    play(STEP_SECONDS, { crouch: true });
    expect(jumpHeight()).toBeGreaterThan(normal * 1.25);
  });

  it('gives no boost when you wait too long', () => {
    const normal = jumpHeight();
    jumpAndSlam();
    play(slam.jumpBoostTime + 0.1);
    expect(jumpHeight()).toBeCloseTo(normal, 1);
  });
});

describe('enemies near a ground slam', () => {
  let arena: Arena;
  const setUp = (...enemies: EnemyPlacement[]) => {
    arena.addBox(0, -1, 0, [60, 1, 60]);
    arena.setUp(enemies);
    arena.combat.events.take();
  };
  const hit = () => arena.combat.battlefield.slam(new Vector3(), slam);

  beforeEach(async () => {
    arena = await Arena.create();
  });

  it('are hurt a little and pushed away', () => {
    setUp({ kind: 'spider', at: [2, 0, 0] }, { kind: 'harpooner', at: [-2, 0, 0] });
    const [spider, harpooner] = arena.enemies.machines;
    hit();
    for (const { health, tuning: { health: full } } of [spider, harpooner]) {
      expect(health.current).toBeLessThan(full);
      expect(health.current).toBeGreaterThanOrEqual(full - slam.damage);
    }
    arena.wait(0.25);
    expect(spider.position.x).toBeGreaterThan(2.7);
    expect(harpooner.position.x).toBeLessThan(-2.7);
    expect(arena.damageTaken).toBe(0);
  });

  it('are safe further away and behind walls', () => {
    arena.addBox(1.2, 0, 0, [0.3, 4, 8]);
    setUp({ kind: 'spider', at: [2.5, 0, 0] }, { kind: 'spider', at: [-slam.radius - 2, 0, 0] });
    hit();
    for (const { health, tuning: { health: full } } of arena.enemies.machines) expect(health.current).toBe(full);
    expect(arena.combat.events.take().map(({ type }) => type)).toEqual(['groundSlam']);
  });

  it('take the damage of the secret code', () => {
    setUp({ kind: 'spider', at: [2, 0, 0] });
    arena.combat.battlefield.playerDamage = 10000;
    hit();
    expect(arena.enemies.spiders[0].alive).toBe(false);
  });
});
