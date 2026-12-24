import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_SECONDS } from '../src/core/GameLoop';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import {
  PlayerController,
  type PlayerIntent,
  type PlayerTuning,
} from '../src/player/PlayerController';
import { addRoomColliders } from '../src/world/roomColliders';
import type { RoomData } from '../src/world/roomData';

// These tests play the real playground with the real tuning files.
const readAsset = <T>(path: string) => JSON.parse(readFileSync(`assets/${path}`, 'utf8')) as T;
const tuning = readAsset<PlayerTuning>('data/player.json');
const grapple = readAsset<GrappleTuning>('data/grapple.json');
const room = readAsset<RoomData>('rooms/playground.json');

let player: PlayerController;

beforeEach(() => createPlayer(tuning));

async function createPlayer(playerTuning: PlayerTuning): Promise<void> {
  const physics = await PhysicsWorld.create();
  addRoomColliders(room, physics);
  player = new PlayerController(playerTuning, grapple, physics);
}

/** Plays for some seconds. `target` is the point the crosshair is on. */
function play(seconds: number, intent: Partial<PlayerIntent> = {}, target?: Vector3): void {
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
    const origin = player.chest;
    const direction = target ? target.clone().sub(origin).normalize() : new Vector3(0, 0, -1);
    player.step(STEP_SECONDS, {
      forward: 0,
      right: 0,
      yaw: 0,
      sprint: false,
      jump: false,
      hookFire: false,
      hookReel: false,
      aim: { origin, direction },
      ...intent,
      ...(i > 0 && { jump: false }),
    });
  }
}

function standAt(x: number, y: number, z: number): void {
  player.teleport(new Vector3(x, y, z));
  play(0.3);
}

const speed = () => player.speed;

describe('walking', () => {
  it('stands still on the floor', () => {
    standAt(0, 0.5, 27);
    expect(player.grounded).toBe(true);
    expect(player.position.y).toBeCloseTo(0, 1);
  });

  it('sprints faster than it walks', () => {
    standAt(0, 0, 27);
    play(0.5, { forward: 1 });
    expect(speed()).toBeCloseTo(tuning.walkSpeed, 1);
    play(0.5, { forward: 1, sprint: true });
    expect(speed()).toBeCloseTo(tuning.sprintSpeed, 1);
  });

  it('walks up the stairs onto the gallery', () => {
    standAt(18.5, 0, 14.7);
    play(2.4, { forward: -1 });
    expect(player.position.y).toBeGreaterThan(2.9);
  });

  it('walks up the ramp onto the gallery', () => {
    standAt(13, 0, 14.7);
    play(2.6, { forward: -1 });
    expect(player.position.y).toBeGreaterThan(2.9);
  });

  it('is stopped by walls', () => {
    standAt(-18, 0, 27);
    play(2, { right: -1, sprint: true });
    expect(player.position.x).toBeGreaterThan(-20);
    expect(speed()).toBeLessThan(0.5);
  });
});

describe('jumping', () => {
  /** Runs at the first pit and jumps just before the edge. */
  function jumpOverPit(sprint: boolean): void {
    standAt(3, 0, 20);
    while (player.position.z > 14.3) play(STEP_SECONDS, { forward: 1, sprint });
    play(1.5, { forward: 1, sprint, jump: true });
  }

  it('clears the brass jump steps but not the tower', () => {
    standAt(0, 0, 27);
    let highest = 0;
    play(STEP_SECONDS, { jump: true });
    for (let i = 0; i < 60; i++) {
      play(STEP_SECONDS);
      highest = Math.max(highest, player.position.y);
    }
    expect(highest).toBeGreaterThan(1.4);
    expect(highest).toBeLessThan(2);
  });

  it('crosses the first pit when sprinting', () => {
    jumpOverPit(true);
    expect(player.position.y).toBeCloseTo(0, 1);
    expect(player.position.z).toBeLessThan(9);
  });

  it('falls into the first pit when only walking', () => {
    jumpOverPit(false);
    expect(player.position.y).toBeLessThan(-2);
  });
});

describe('wall jump', () => {
  /** Runs at the tall practice wall, jumps, and kicks off it near the top. */
  function kickOffPracticeWall(): void {
    standAt(7.2, 0, 27);
    play(0.08, { right: -1 });
    play(0.36, { right: -1, jump: true });
  }

  it('pushes away from the wall and up onto the ledge behind', () => {
    kickOffPracticeWall();
    play(STEP_SECONDS, { jump: true });
    expect(player.velocity.x).toBeCloseTo(tuning.wallJumpPushSpeed, 0);
    expect(player.velocity.y).toBeGreaterThan(5);
    play(0.7, { right: 1 });
    expect(player.grounded).toBe(true);
    expect(player.position.y).toBeCloseTo(2.5, 1);
  });

  it('cannot reach the ledge with a normal jump', () => {
    standAt(6.2, 0, 27);
    play(0.7, { right: 1, jump: true });
    expect(player.position.y).toBeLessThan(1);
  });

  /** Stays at the wall by running into it, and counts the kicks that work. */
  function countKicks(): number {
    standAt(-19, 0, 27);
    play(0.3, { right: -1, jump: true });
    let kicks = 0;
    for (let i = 0; i < 3; i++) {
      play(STEP_SECONDS, { right: -1, jump: true });
      if (player.velocity.x > 3) kicks += 1;
      for (let j = 0; j < 60 && player.position.x > -19.6; j++) play(STEP_SECONDS, { right: -1 });
      if (player.grounded) break;
    }
    return kicks;
  }

  it('works once per jump, and more often with a power-up', async () => {
    expect(countKicks()).toBe(1);
    await createPlayer({ ...tuning, maxWallJumps: 2, airAcceleration: 60 });
    expect(countKicks()).toBe(2);
  });

  it('works again after landing', () => {
    kickOffPracticeWall();
    play(STEP_SECONDS, { jump: true });
    play(1.5);
    expect(player.grounded).toBe(true);
    expect(countKicks()).toBe(1);
  });

  it('slows down a hard fall instead of undoing it', () => {
    player.teleport(new Vector3(-19.6, 15, 27));
    play(0.6);
    const falling = player.velocity.y;
    play(STEP_SECONDS, { jump: true });
    expect(player.velocity.y).toBeLessThan(0);
    expect(player.velocity.y).toBeGreaterThan(falling + 6);
  });
});

describe('grappling hook', () => {
  const HOLD = { hookFire: true };
  const REEL = { hookFire: true, hookReel: true };
  const startBeam = new Vector3(0, 14.5, 16.7);

  /** Plays until the condition holds, and returns the seconds it took. */
  function playUntil(done: () => boolean, intent: Partial<PlayerIntent>, target?: Vector3): number {
    for (let steps = 1; steps <= 300; steps++) {
      play(STEP_SECONDS, intent, target);
      if (done()) return steps * STEP_SECONDS;
    }
    throw new Error('This did not happen within 5 seconds');
  }

  it('takes time to fly, longer for far targets', () => {
    standAt(0, 0, 27);
    const near = playUntil(() => player.hook.attached, HOLD, new Vector3(0, -0.1, 23));
    standAt(0, 0, 27);
    const far = playUntil(() => player.hook.attached, HOLD, startBeam);
    expect(near).toBeLessThan(0.15);
    expect(far).toBeGreaterThan(0.2);
  });

  it('hits what the crosshair is on, even while sprinting sideways', () => {
    standAt(-10, 0, 27);
    play(0.5, { right: 1, sprint: true });
    playUntil(() => player.hook.attached, { ...HOLD, right: 1, sprint: true }, startBeam);
    expect(player.hook.position.distanceTo(startBeam)).toBeLessThan(0.3);
  });

  it('needs time to come back and cool down before the next shot', () => {
    standAt(0, 0, 27);
    playUntil(() => player.hook.attached, HOLD, startBeam);
    play(STEP_SECONDS);
    expect(player.hook.phase).toBe('returning');
    const wait = playUntil(() => player.hook.phase === 'flying', HOLD, startBeam);
    expect(wait).toBeGreaterThan(grapple.cooldown + 0.2);
    expect(wait).toBeLessThan(1.2);
  });

  it('comes back after a miss and does not fire again by itself', () => {
    standAt(0, 0, 27);
    const sky = new Vector3(0, 60, 20);
    playUntil(() => player.hook.phase === 'returning', HOLD, sky);
    expect(player.hook.position.distanceTo(player.chest)).toBeGreaterThan(grapple.range - 2);
    playUntil(() => player.hook.phase === 'stowed', HOLD, sky);
    play(1, HOLD, sky);
    expect(player.hook.phase).toBe('stowed');
  });

  it('only reels in while the hook is held', () => {
    standAt(0, 0, 27);
    play(1, { hookReel: true }, startBeam);
    expect(player.hook.phase).toBe('stowed');
    play(0.6, HOLD, startBeam);
    expect(player.position.y).toBeLessThan(0.1);
    play(0.4, REEL, startBeam);
    expect(player.position.y).toBeGreaterThan(2);
  });

  it('does not allow jumping while attached', () => {
    standAt(0, 0, 27);
    playUntil(() => player.hook.attached, HOLD, startBeam);
    play(0.3, { ...HOLD, jump: true }, startBeam);
    expect(player.position.y).toBeLessThan(0.1);
    expect(player.hook.attached).toBe(true);
  });

  it('carries the player onto the tower by letting go in time', () => {
    standAt(14, 0, 8);
    const edge = new Vector3(14, 11.3, 5);
    playUntil(() => player.position.y > 7, REEL, edge);
    play(1.6, { forward: 1 });
    expect(player.grounded).toBe(true);
    expect(player.position.y).toBeCloseTo(11.5, 1);
  });

  it('swings across the big pit', () => {
    standAt(0, 0, -3.2);
    const beam = new Vector3(0, 12.2, -14.3);
    playUntil(() => player.hook.attached, HOLD, beam);
    play(0.35, { ...REEL, forward: 1 }, beam);
    playUntil(() => player.position.z < -18, { ...HOLD, forward: 1 }, beam);
    play(2, { forward: 1 });
    expect(player.grounded).toBe(true);
    expect(player.position.y).toBeCloseTo(0, 1);
    expect(player.position.z).toBeLessThan(-20);
  });

  it('keeps the rope length and does not gain energy while swinging', () => {
    const beam = new Vector3(0, 12.2, -7.3);
    player.teleport(new Vector3(0, 6, -13));
    playUntil(() => player.hook.attached, HOLD, beam);
    play(0.5, HOLD, beam);
    const ropeLength = player.chest.distanceTo(player.hook.position);
    const energy = () => tuning.gravity * player.position.y + player.velocity.lengthSq() / 2;
    const before = energy();
    play(6, HOLD, beam);
    expect(player.chest.distanceTo(player.hook.position)).toBeLessThan(ropeLength + 0.1);
    expect(energy()).toBeLessThan(before + tuning.gravity * 0.2);
  });

  it('keeps its speed after letting go', () => {
    standAt(0, 0, 27);
    playUntil(() => player.hook.attached, HOLD, startBeam);
    play(0.4, REEL, startBeam);
    const flying = speed();
    expect(flying).toBeGreaterThan(tuning.sprintSpeed);
    play(0.2, { forward: 1 });
    expect(speed()).toBeCloseTo(flying, 0);
  });
});
