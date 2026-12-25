import { Quaternion, Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_SECONDS } from '../src/core/GameLoop';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { ArmorId } from '../src/player/armor';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import { PlayerController, type PlayerIntent, type PlayerTuning } from '../src/player/PlayerController';
import { readAsset } from './rooms';

const tuning = readAsset<PlayerTuning>('data/player.json');
const grapple = readAsset<GrappleTuning>('data/grapple.json');
const { legs } = tuning.armor;

let physics: PhysicsWorld;
let player: PlayerController;

/** A wide floor at height 0 that ends at x = 60, and a wall at z = -40. */
async function setUp(...armor: ArmorId[]): Promise<void> {
  physics = await PhysicsWorld.create();
  physics.addBox(new Vector3(0, -0.5, 0), new Vector3(120, 1, 120), new Quaternion());
  physics.addBox(new Vector3(0, 10, -40.5), new Vector3(60, 20, 1), new Quaternion());
  physics.step();
  player = new PlayerController(tuning, grapple, physics);
  player.armor = armor;
  player.teleport(new Vector3());
  play(0.3);
}

/** `jump` and `dash` only count in the first step. Stops early when `until` returns true. */
function play(seconds: number, intent: Partial<PlayerIntent> = {}, until?: () => boolean): void {
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
    const aim = { origin: player.chest, direction: new Vector3(0, 0, -1) };
    player.step(STEP_SECONDS, {
      forward: 0, right: 0, yaw: 0, sprint: false, crouch: false, slowdown: 0, jump: false, hookFire: false, hookReel: false, aim,
      ...intent,
      ...(i > 0 && { jump: false, dash: false }),
    });
    if (until?.()) return;
  }
}

const JUMP = { jump: true };
const DASH = { dash: true };
/** Plays until you stand on the floor again. Returns the highest point. */
function land(intent: Partial<PlayerIntent> = {}): number {
  let highest = player.position.y;
  play(5, intent, () => {
    highest = Math.max(highest, player.position.y);
    return player.grounded;
  });
  return highest;
}
const levelSpeed = () => Math.hypot(player.velocity.x, player.velocity.z);

describe('double jump boots', () => {
  beforeEach(() => setUp('boots'));

  it('take you twice as high', () => {
    play(STEP_SECONDS, JUMP);
    const once = land();
    play(STEP_SECONDS, JUMP);
    play(0.36);
    play(STEP_SECONDS, JUMP);
    expect(player.doubleJumps).toBe(true);
    expect(land()).toBeCloseTo(once * 2, 0);
  });

  it('work once until you land', () => {
    play(STEP_SECONDS, JUMP);
    play(0.3);
    play(STEP_SECONDS, JUMP);
    play(0.3);
    const { y } = player.velocity;
    play(STEP_SECONDS, JUMP);
    expect(player.velocity.y).toBeLessThan(y);
    land();
    play(STEP_SECONDS, JUMP);
    play(0.3);
    play(STEP_SECONDS, JUMP);
    expect(player.velocity.y).toBeCloseTo(tuning.armor.boots.jumpSpeed, 1);
  });

  it('do nothing while you do not wear them', () => {
    player.armor = [];
    play(STEP_SECONDS, JUMP);
    const once = land();
    play(STEP_SECONDS, JUMP);
    play(0.3);
    play(STEP_SECONDS, JUMP);
    expect(player.doubleJumps).toBe(false);
    expect(land()).toBeCloseTo(once, 1);
  });

  it('leave the wall jump as it is, and are still ready after it', () => {
    player.teleport(new Vector3(0, 8, -40 + tuning.radius + 0.1));
    play(0.1);
    play(STEP_SECONDS, JUMP);
    expect(player.kicksWall).toBe(true);
    expect(player.doubleJumps).toBe(false);
    play(0.3);
    play(STEP_SECONDS, JUMP);
    expect(player.kicksWall).toBe(false);
    expect(player.doubleJumps).toBe(true);
  });

  it('are not wasted just above the floor, where the key means the next jump', () => {
    play(STEP_SECONDS, JUMP);
    play(2, {}, () => player.velocity.y < 0 && player.position.y < 0.4);
    play(STEP_SECONDS, JUMP);
    expect(player.doubleJumps).toBe(false);
    play(0.12, {}, () => player.velocity.y > 5);
    expect(player.velocity.y).toBeCloseTo(tuning.jumpSpeed, 0);
    play(0.3);
    play(STEP_SECONDS, JUMP);
    expect(player.doubleJumps).toBe(true);
  });

  it('stop a ground slam high up', () => {
    player.teleport(new Vector3(0, 20, 0));
    play(0.1);
    play(0.05, { crouch: true });
    expect(player.velocity.y).toBe(-tuning.slam.speed);
    play(STEP_SECONDS, JUMP);
    expect(player.doubleJumps).toBe(true);
    expect(player.velocity.y).toBeGreaterThan(5);
  });

  it('leave you the higher jump right after a slam', () => {
    play(STEP_SECONDS, JUMP);
    play(0.35);
    play(0.02, { crouch: true });
    play(STEP_SECONDS, { crouch: true, ...JUMP });
    expect(player.doubleJumps).toBe(false);
    play(0.12, {}, () => player.velocity.y > 0);
    expect(player.velocity.y).toBeCloseTo(tuning.jumpSpeed * tuning.slam.jumpBoost, 0);
  });

  it('take a sprinting jump from 11 m to about 19 m', () => {
    const run = { forward: 1, sprint: true };
    const leap = (second: boolean) => {
      player.teleport(new Vector3(0, 0, 40));
      play(0.5, run);
      const start = player.position.z;
      play(STEP_SECONDS, { ...run, ...JUMP });
      play(0.36, run);
      if (second) play(STEP_SECONDS, { ...run, ...JUMP });
      land(run);
      return start - player.position.z;
    };
    expect(leap(false)).toBeCloseTo(11.3, 0);
    expect(leap(true)).toBeCloseTo(19.3, 0);
  });
});

describe('dash legs', () => {
  beforeEach(() => setUp('legs'));

  it('take you 6 m ahead when you stand still', () => {
    play(legs.time, DASH);
    expect(-player.position.z).toBeCloseTo(6, 1);
    expect(player.dash.active).toBe(true);
    play(STEP_SECONDS);
    expect(player.dash.active).toBe(false);
  });

  it.each([
    ['to the right', { right: 1 }, new Vector3(1, 0, 0)],
    ['backwards', { forward: -1 }, new Vector3(0, 0, 1)],
    ['ahead of a turned view', { forward: 1, yaw: Math.PI / 2 }, new Vector3(-1, 0, 0)],
  ])('go where you move: %s', (_, intent, direction) => {
    play(legs.time, { ...intent, ...DASH });
    expect(player.position.clone().normalize().dot(direction)).toBeCloseTo(1, 3);
  });

  it('do nothing while you do not wear them', () => {
    player.armor = ['boots'];
    play(legs.time, DASH);
    expect(Math.hypot(player.position.x, player.position.z)).toBeLessThan(0.01);
  });

  it('need a while until the next dash', () => {
    play(0.5, DASH);
    const before = player.position.z;
    play(0.5, DASH);
    expect(player.position.z).toBeCloseTo(before, 1);
    expect(player.dash.ready).toBe(false);
    expect(player.dash.charge).toBeCloseTo(1 / legs.wait, 1);
    play(legs.wait - 1 + 2 * STEP_SECONDS);
    expect(player.dash.ready).toBe(true);
    play(0.5, DASH);
    expect(player.position.z).toBeLessThan(before - 5);
  });

  it('work once in the air, and stay at one height', () => {
    player.teleport(new Vector3(0, 60, 0));
    play(0.1);
    const { y } = player.position;
    play(legs.time, DASH);
    expect(player.position.y).toBeCloseTo(y, 2);
    play(legs.wait);
    expect(player.grounded).toBe(false);
    expect(player.dash.ready).toBe(false);
    land();
    play(0.1);
    expect(player.dash.ready).toBe(true);
  });

  it('leave you with the speed that you had, also when you jump out of it', () => {
    const run = { forward: 1, sprint: true };
    play(0.5, run);
    play(0.1, { ...run, ...DASH });
    expect(levelSpeed()).toBeCloseTo(legs.speed, 1);
    play(STEP_SECONDS, { ...run, ...JUMP });
    expect(player.velocity.y).toBeCloseTo(tuning.jumpSpeed, 1);
    expect(levelSpeed()).toBeLessThanOrEqual(tuning.sprintSpeed + 0.01);
  });

  it('do not make a slide faster', () => {
    const slide = { forward: 1, sprint: true, crouch: true };
    play(0.5, { forward: 1, sprint: true });
    play(legs.time, { ...slide, ...DASH });
    play(0.2, slide);
    expect(player.sliding).toBe(true);
    expect(levelSpeed()).toBeLessThanOrEqual(tuning.slideSpeed);
  });

  it('do not slow you down when you are faster already', () => {
    player.teleport(new Vector3(0, 30, 0));
    player.push(new Vector3(0, 0, -38));
    play(0.1, DASH);
    expect(levelSpeed()).toBeCloseTo(38, 0);
    play(0.2);
    expect(levelSpeed()).toBeCloseTo(38, 0);
  });

  it('are stopped by walls', () => {
    player.teleport(new Vector3(0, 0, -37));
    play(0.2);
    play(0.4, DASH);
    expect(player.position.z).toBeGreaterThan(-40 + tuning.radius - 0.05);
  });

  it('do not protect you from being thrown around', () => {
    play(0.05, DASH);
    player.push(new Vector3(9, 4, 0));
    play(STEP_SECONDS);
    expect(player.dash.active).toBe(false);
    expect(player.velocity.x).toBeGreaterThan(5);
  });
});

it('together, both armors take you far over a pit', async () => {
  await setUp('boots', 'legs');
  const run = { forward: 1, sprint: true };
  player.teleport(new Vector3(0, 0, 40));
  play(0.5, run);
  const start = player.position.z;
  play(STEP_SECONDS, { ...run, ...JUMP });
  play(0.36, run);
  play(STEP_SECONDS, { ...run, ...DASH });
  play(0.3, run);
  play(STEP_SECONDS, { ...run, ...JUMP });
  land(run);
  const length = start - player.position.z;
  expect(length).toBeGreaterThan(25);
  expect(length).toBeLessThan(29);
});
