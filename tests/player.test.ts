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
import { toVector } from '../src/world/roomData';

// These tests play the real sandbox with the real tuning files.
import { readRoom, SANDBOX } from './rooms';

const readAsset = <T>(path: string) => JSON.parse(readFileSync(`assets/${path}`, 'utf8')) as T;
const tuning = readAsset<PlayerTuning>('data/player.json');
const grapple = readAsset<GrappleTuning>('data/grapple.json');
const room = readRoom(SANDBOX);

let player: PlayerController;
let physics: PhysicsWorld;

beforeEach(() => createPlayer(tuning));

async function createPlayer(playerTuning: PlayerTuning): Promise<void> {
  physics = await PhysicsWorld.create();
  addRoomColliders(room, physics);
  player = new PlayerController(playerTuning, grapple, physics);
  player.armor = ['grapple'];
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
      crouch: false,
      slowdown: 0,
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
    play(0.9, { forward: 1, sprint, jump: true });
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

  it.each([['sprinting', true], ['walking', false]])('crosses the first pit when %s', (_, sprint) => {
    jumpOverPit(sprint);
    expect(player.position.y).toBeCloseTo(0, 1);
    expect(player.position.z).toBeLessThan(9);
  });
});

describe('wall jump', () => {
  /** Runs at the tall practice wall, jumps, and kicks off it on impact. */
  function kickOffPracticeWall(): void {
    standAt(7.2, 0, 27);
    play(0.08, { right: -1 });
    play(0.27, { right: -1, jump: true });
  }

  it('pushes away from the wall and up onto the ledge behind', () => {
    kickOffPracticeWall();
    play(STEP_SECONDS, { jump: true });
    expect(player.velocity.x).toBeCloseTo(tuning.wallKickSpeed, 0);
    expect(player.velocity.y).toBeGreaterThan(5);
    play(0.3, { right: 1 });
    play(0.4);
    expect(player.grounded).toBe(true);
    expect(player.position.y).toBeCloseTo(2.5, 1);
  });

  it('cannot reach the ledge with a normal jump', () => {
    standAt(6.2, 0, 27);
    play(0.7, { right: 1, jump: true });
    expect(player.position.y).toBeLessThan(1);
  });

  // The left wall of the room. Your body touches it at this position.
  const AT_WALL = -20 + tuning.radius;
  const KICK = { right: -1, sprint: true, jump: true };

  /** Lets you fly at the left wall from a short distance, and kick when close to it. */
  function kickAtSpeed(intoWall: number): number {
    player.teleport(new Vector3(AT_WALL + 0.25, 10, 27));
    player.push(new Vector3(-intoWall, 0, 0));
    play(STEP_SECONDS, { jump: true });
    return player.velocity.y;
  }

  /** Runs into the left wall and kicks off it again and again. Returns the height of each peak. */
  function climbLeftWall(): number[] {
    standAt(-15, 0, 27);
    while (player.position.x > AT_WALL + 2) play(STEP_SECONDS, { right: -1, sprint: true });
    play(STEP_SECONDS, KICK);
    const peaks = [0];
    while (!player.grounded) {
      const atWall = player.position.x < AT_WALL + 0.2 && player.velocity.y < 4;
      const leaving = player.velocity.x > 1;
      play(STEP_SECONDS, { ...KICK, jump: atWall && !leaving });
      if (player.velocity.x > tuning.wallKickSpeed - 1 && !leaving) peaks.push(0);
      peaks[peaks.length - 1] = Math.max(peaks[peaks.length - 1], player.position.y);
    }
    return peaks;
  }

  it('is always possible in the air next to a wall', () => {
    // In the second hall, where no pipes are in the way.
    player.teleport(new Vector3(AT_WALL + 0.05, 15, -66));
    for (let kick = 0; kick < 3; kick++) {
      expect(player.grounded).toBe(false);
      const falling = player.velocity.y;
      play(STEP_SECONDS, { jump: true });
      expect(player.velocity.x).toBeCloseTo(tuning.wallKickSpeed, 1);
      expect(player.velocity.y).toBeGreaterThan(falling);
      for (let i = 0; i < 60 && player.velocity.x > -1; i++) play(STEP_SECONDS, { right: -1 });
      while (player.position.x > AT_WALL + 0.1) play(STEP_SECONDS, { right: -1 });
    }
  });

  it('gives more height the faster you hit the wall', () => {
    const standing = kickAtSpeed(0);
    const slow = kickAtSpeed(4);
    const walking = kickAtSpeed(tuning.walkSpeed);
    expect(standing).toBeGreaterThan(1);
    expect(slow).toBeGreaterThan(standing + 2);
    expect(walking).toBeGreaterThan(slow + 0.5);
  });

  it('cannot climb a single wall, because each kick has less to work with', () => {
    const [jump, firstKick, ...laterKicks] = climbLeftWall();
    expect(firstKick).toBeGreaterThan(jump + 1);
    expect(laterKicks.length).toBeGreaterThan(0);
    for (const peak of laterKicks) expect(peak).toBeLessThan(firstKick + 0.3);
  });

  it('still uses the impact shortly after hitting the wall, but not later', () => {
    const kickAfter = (seconds: number) => {
      player.teleport(new Vector3(AT_WALL + 0.1, 15, 27));
      player.push(new Vector3(-tuning.sprintSpeed, 0, 0));
      play(0.05);
      expect(player.velocity.x).toBeGreaterThan(-0.5);
      play(seconds);
      const falling = player.velocity.y;
      play(STEP_SECONDS, { jump: true });
      return player.velocity.y - falling;
    };
    const soon = kickAfter(0.03);
    const late = kickAfter(tuning.wallImpactTime * 2);
    expect(soon).toBeGreaterThan(late + 2);
  });

  it('gains nothing from pressing the key again and again', () => {
    kickAtSpeed(tuning.walkSpeed);
    const { y } = player.velocity;
    play(STEP_SECONDS, { jump: true });
    expect(player.velocity.y).toBeLessThan(y);
    expect(player.velocity.x).toBeCloseTo(tuning.wallKickSpeed, 1);
  });

  it('never lifts you faster than a jump from the ground', () => {
    player.teleport(new Vector3(AT_WALL + 0.25, 10, 27));
    player.push(new Vector3(-20, tuning.jumpSpeed - 1, 0));
    play(STEP_SECONDS, { jump: true });
    expect(player.velocity.y).toBeLessThanOrEqual(tuning.jumpSpeed);
  });

  it('slows down a hard fall instead of undoing it', () => {
    player.teleport(new Vector3(AT_WALL + 0.05, 15, 27));
    play(0.6);
    const falling = player.velocity.y;
    play(STEP_SECONDS, { jump: true });
    expect(player.velocity.y).toBeLessThan(0);
    expect(player.velocity.y).toBeGreaterThan(falling + 2);
  });
});

describe('grappling hook', () => {
  const HOLD = { hookFire: true };

  it('stays away while you do not wear it', () => {
    standAt(0, 0, 27);
    const aim = { origin: player.eyes, direction: new Vector3(0, -1, -1).normalize() };
    expect(player.canHook(aim)).toBe(true);
    player.armor = ['boots', 'legs'];
    expect(player.canHook(aim)).toBe(false);
    play(0.5, HOLD, new Vector3(0, -0.1, 23));
    expect(player.hook.phase).toBe('stowed');
  });

  it('lets go and comes back when you take it off', () => {
    standAt(0, 0, 27);
    play(0.5, HOLD, new Vector3(0, -0.1, 23));
    expect(player.hook.attached).toBe(true);
    player.armor = [];
    play(1, HOLD, new Vector3(0, -0.1, 23));
    expect(player.hook.phase).toBe('stowed');
  });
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
    const farWall = new Vector3(0, 8, -34);
    playUntil(() => player.hook.phase === 'returning', HOLD, farWall);
    expect(player.hook.position.distanceTo(player.chest)).toBeGreaterThan(grapple.range - 2);
    playUntil(() => player.hook.phase === 'stowed', HOLD, farWall);
    play(1, HOLD, farWall);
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
    play(0.5, { forward: 1 });
    play(1.1);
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
    expect(flying).toBeGreaterThan(tuning.walkSpeed);
    play(0.2, { forward: 1 });
    expect(speed()).toBeCloseTo(flying, 0);
  });
});

describe('ways through the test level', () => {
  /**
   * Runs to a point, and jumps at the edges on the way there. In the air it brakes when it would
   * fly too far. Returns whether it arrived.
   */
  function runTo(x: number, z: number, height = 0, sprint = false): boolean {
    const goal = new Vector3(x, height, z);
    for (let i = 0; i < 5 / STEP_SECONDS; i++) {
      const way = goal.clone().sub(player.position).setY(0);
      if (way.length() < 0.5 && player.grounded) return Math.abs(player.position.y - height) < 0.2;
      const yaw = Math.atan2(-way.x, -way.z);
      const before = player.position.clone();
      const ahead = way.clone().normalize();
      const tooFar = !player.grounded && player.velocity.dot(ahead) * timeToLand(height) > way.length();
      const stopping = way.length() < (player.grounded ? 0.4 : 0);
      const forward = tooFar ? -1 : Number(!stopping);
      play(STEP_SECONDS, { forward, yaw, sprint, jump: needsJump(way, height) });
      if (player.position.y < before.y - 5) return false;
    }
    return false;
  }

  /** Seconds until it falls to a height. */
  function timeToLand(height: number): number {
    const { y } = player.velocity;
    const above = Math.max(0, player.position.y - height);
    return (y + Math.sqrt(Math.max(0, y * y + 2 * tuning.gravity * above))) / tuning.gravity;
  }

  /** At an edge, or in front of something higher. */
  function needsJump(way: Vector3, height: number): boolean {
    if (!player.grounded) return false;
    const ahead = way.clone().normalize();
    const start = player.position.clone().addScaledVector(ahead, 0.35).setY(player.position.y + 0.3);
    const isEdge = !physics.raycast(start, new Vector3(0, -1, 0), 1);
    const isStep = height > player.position.y + 0.4 && physics.raycast(start, ahead, 1.2) !== null;
    return isEdge || isStep;
  }

  it('leads from the start through the yard and the safe room into the first hall', () => {
    player.teleport(toVector(room.spawn.at));
    expect(runTo(0, 75)).toBe(true);
    expect(runTo(0, 38)).toBe(true);
    expect(runTo(0, 26)).toBe(true);
  });

  it('leads from the first hall into the second', () => {
    standAt(0, 0, -30);
    expect(runTo(0, -38)).toBe(true);
  });

  it('crosses the lava lake on the pillars', () => {
    standAt(0, 0, -39);
    for (const { at, height } of room.cylinders.filter(({ at, radius }) => at[1] === -7 && radius > 1)) {
      expect(runTo(at[0], at[2], at[1] + height)).toBe(true);
    }
    expect(runTo(0, -65)).toBe(true);
  });

  it('crosses the lava lake on the high road from the balcony', () => {
    standAt(7, 7.6, -32);
    expect(runTo(7, -41, 7.6)).toBe(true);
    expect(runTo(7, -46, 7.6)).toBe(true);
    expect(runTo(9, -53.5, 8.2)).toBe(true);
    expect(runTo(7, -61, 7.6)).toBe(true);
  });

  it('climbs the steps around the clock tower', () => {
    standAt(5, 0, -67.5);
    expect(runTo(5, -71.5, 1.4)).toBe(true);
    expect(runTo(5, -76, 2.8)).toBe(true);
    expect(runTo(5, -80.5, 4.2)).toBe(true);
    expect(runTo(0, -80.5, 5.6)).toBe(true);
    expect(runTo(0, -77, 7)).toBe(true);
  });

  it('reaches the top balcony from the clock tower with the hook', () => {
    standAt(0, 7, -76);
    const wallAbove = new Vector3(0, 14, -87);
    for (let i = 0; i < 120 && player.position.z > -83.5; i++) {
      play(STEP_SECONDS, { hookFire: true, hookReel: true, forward: 1 }, wallAbove);
    }
    play(1.5, { forward: 1 });
    expect(player.position.y).toBeCloseTo(9.6, 1);
  });
});