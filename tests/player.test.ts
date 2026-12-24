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

beforeEach(async () => {
  const physics = await PhysicsWorld.create();
  addRoomColliders(room, physics);
  player = new PlayerController(tuning, grapple, physics);
});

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
      hookPull: false,
      hookSwing: false,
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

describe('grappling hook', () => {
  it('pulls the player from the floor to the top of the tower', () => {
    standAt(14, 0, 8);
    const edge = new Vector3(14, 11.3, 5.5);
    play(1.5, { hookPull: true }, edge);
    expect(player.hook.attached).toBe(true);
    expect(player.position.y).toBeGreaterThan(8);
    play(STEP_SECONDS, { hookPull: true, jump: true, forward: 1 }, edge);
    expect(player.hook.attached).toBe(false);
    play(1, { hookPull: true, forward: 1 }, edge);
    expect(player.grounded).toBe(true);
    expect(player.position.y).toBeCloseTo(11.5, 1);
  });

  it.each([
    ['jumping off the rope', true, -17],
    ['just letting go', false, -19],
  ])('swings across the big pit by %s', (_name, jump, letGoAt) => {
    standAt(0, 0, -3.2);
    const beam = new Vector3(0, 12.2, -14.3);
    for (let i = 0; i < 240 && player.position.z > letGoAt; i++) {
      play(STEP_SECONDS, { hookSwing: true, forward: 1 }, beam);
    }
    play(1.5, { forward: 1, jump });
    expect(player.grounded).toBe(true);
    expect(player.position.y).toBeCloseTo(0, 1);
    expect(player.position.z).toBeLessThan(-20);
  });

  it('keeps the rope length and does not gain energy while swinging', () => {
    standAt(0, 0, -3.2);
    const beam = new Vector3(0, 12.2, -7.3);
    player.teleport(new Vector3(0, 4, -13));
    play(1, { hookSwing: true }, beam);
    const ropeLength = player.chest.distanceTo(player.hook.anchor);
    const energy = () => tuning.gravity * player.position.y + player.velocity.lengthSq() / 2;
    const before = energy();
    play(6, { hookSwing: true }, beam);
    expect(player.chest.distanceTo(player.hook.anchor)).toBeLessThan(ropeLength + 0.1);
    expect(energy()).toBeLessThan(before * 1.05);
  });

  it('keeps its speed after letting go', () => {
    standAt(0, 0, 27);
    play(0.6, { hookPull: true }, new Vector3(0, 14.5, 16.7));
    const flying = speed();
    expect(flying).toBeGreaterThan(tuning.sprintSpeed);
    play(0.2, { forward: 1 });
    expect(speed()).toBeCloseTo(flying, 0);
  });

  it('does not attach to things out of range', () => {
    standAt(0, 0, 27);
    play(0.5, { hookPull: true }, new Vector3(0, 7.3, -30));
    expect(player.hook.attached).toBe(false);
  });
});
