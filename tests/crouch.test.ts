import { readFileSync } from 'node:fs';
import { Quaternion, Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import { Combat } from '../src/combat/Combat';
import { STEP_SECONDS } from '../src/core/GameLoop';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import {
  PlayerController,
  type PlayerIntent,
  type PlayerTuning,
} from '../src/player/PlayerController';
import { Puzzles } from '../src/puzzles/Puzzles';
import { addRoomColliders } from '../src/world/roomColliders';
import type { Triple } from '../src/world/roomData';

import { readRoom, SANDBOX } from './rooms';

const readAsset = <T>(path: string) => JSON.parse(readFileSync(`assets/${path}`, 'utf8')) as T;
const tuning = readAsset<PlayerTuning>('data/player.json');
const grapple = readAsset<GrappleTuning>('data/grapple.json');
const arsenal = readAsset<ArsenalTuning>('data/weapons.json');
const room = readRoom(SANDBOX);

const SPRINT = { forward: 1, sprint: true };
const SLIDE = { ...SPRINT, crouch: true };
const CRAWL = { forward: 1, crouch: true };

let physics: PhysicsWorld;
let player: PlayerController;

function step(intent: Partial<PlayerIntent>): void {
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
    aim: { origin: player.eyes, direction: new Vector3(0, 0, -1) },
    ...intent,
  });
}

/** Plays for some seconds. Returns how long it took until `until` was true. */
function play(seconds: number, intent: Partial<PlayerIntent> = {}, until?: () => boolean | void): number {
  const steps = Math.round(seconds / STEP_SECONDS);
  for (let i = 0; i < steps; i++) {
    step({ ...intent, jump: intent.jump && i === 0 });
    if (until?.()) return (i + 1) * STEP_SECONDS;
  }
  return seconds;
}

function addBox(at: Triple, size: Triple): void {
  physics.addBox(new Vector3(at[0], at[1] + size[1] / 2, at[2]), new Vector3(...size), new Quaternion());
}

const fallSpeed = () => player.velocity.y;

describe('on a long floor', () => {
  beforeEach(async () => {
    physics = await PhysicsWorld.create();
    addBox([0, -1, -90], [40, 1, 220]);
    // A low roof from z = -20 on. It leaves a gap of 1 m.
    addBox([10, 1, -40], [6, 3, 40]);
    physics.step();
    player = new PlayerController(tuning, grapple, physics);
    player.armor = ['grapple'];
    startAt(0, 0);
  });

  function startAt(x: number, z: number): void {
    player.teleport(new Vector3(x, 0, z));
    play(0.3);
  }

  describe('crouching', () => {
    it('is slow and low, and ends when you let go', () => {
      play(0.5, CRAWL);
      expect(player.crouched).toBe(true);
      expect(player.speed).toBeCloseTo(tuning.crouchSpeed, 1);
      expect(player.eyes.y - player.position.y).toBeCloseTo(tuning.crouchEyeHeight);
      play(0.5, { forward: 1 });
      expect(player.crouched).toBe(false);
      expect(player.speed).toBeCloseTo(tuning.walkSpeed, 1);
      expect(player.eyes.y - player.position.y).toBeCloseTo(tuning.eyeHeight);
    });

    it('stays slow when you press sprint after crouching', () => {
      play(0.5, CRAWL);
      play(0.5, SLIDE);
      expect(player.sliding).toBe(false);
      expect(player.speed).toBeCloseTo(tuning.crouchSpeed, 1);
    });

    it('fits through a gap that stops you when standing', () => {
      startAt(10, -17);
      play(2, { forward: 1 });
      expect(player.position.z).toBeGreaterThan(-20);
      play(3, CRAWL);
      expect(player.position.z).toBeLessThan(-22);
    });

    it('keeps you low under a roof, without jumping, until there is space', () => {
      startAt(10, -19);
      play(1.5, CRAWL);
      play(0.5);
      expect(player.crouched).toBe(true);
      play(0.2, { jump: true });
      expect(player.position.y).toBeLessThan(0.1);
      play(3, { forward: -1 }, () => !player.crouched);
      expect(player.crouched).toBe(false);
      expect(player.position.z).toBeGreaterThan(-20);
    });

    it('does not happen while you hang on the rope', () => {
      startAt(4, -10);
      const aim = { origin: player.eyes, direction: new Vector3(0.55, 0.05, -1).normalize() };
      play(2, { hookFire: true, aim }, () => player.hook.attached);
      expect(player.hook.attached).toBe(true);
      play(0.2, { hookFire: true, crouch: true, aim });
      expect(player.crouched).toBe(false);
    });
  });

  describe('while something slows you down', () => {
    it('walks, sprints and crawls slower by that share', () => {
      for (const [intent, speed] of [
        [{ forward: 1 }, tuning.walkSpeed],
        [SPRINT, tuning.sprintSpeed],
        [CRAWL, tuning.crouchSpeed],
      ] as const) {
        startAt(0, 0);
        play(0.5, { ...intent, slowdown: 0.4 });
        expect(player.speed).toBeCloseTo(speed * 0.6, 1);
      }
    });

    it('cannot slide, and stops sliding', () => {
      play(0.5, SPRINT);
      play(0.1, { ...SLIDE, slowdown: 0.2 });
      expect(player.sliding).toBe(false);
      startAt(0, 0);
      play(0.5, SPRINT);
      play(0.1, SLIDE);
      expect(player.sliding).toBe(true);
      play(0.1, { ...SLIDE, slowdown: 0.2 });
      expect(player.sliding).toBe(false);
    });
  });

  describe('an enemy in your way', () => {
    // As big as a spider.
    const REACH = 0.75 + tuning.radius;
    const enemyAt = (x: number, z: number) => {
      const enemy = physics.addHitBox(new Vector3(1.5, 1.2, 1.5), true);
      enemy.moveTo(new Vector3(x, 0.6, z));
      physics.step();
      return enemy;
    };
    const distanceTo = (x: number, z: number) => Math.hypot(player.position.x - x, player.position.z - z);

    it('lets you in a little, holds you off, and pushes you out when you stop', () => {
      enemyAt(0, -5);
      let deepest = Infinity;
      play(0.8, { forward: 1 }, () => void (deepest = Math.min(deepest, distanceTo(0, -5))));
      expect(deepest).toBeLessThan(REACH - 0.2);
      expect(deepest).toBeGreaterThan(REACH / 3);
      expect(player.speed).toBeLessThan(0.5);
      play(1);
      expect(distanceTo(0, -5)).toBeGreaterThan(REACH - 0.05);
    });

    it('is easy to glide around', () => {
      enemyAt(0.2, -5);
      play(2, { forward: 1 });
      expect(player.position.z).toBeLessThan(-8);
    });

    it('never moves you suddenly, not even when you land on it', () => {
      enemyAt(0, 0);
      for (const height of [0, 2, 6]) {
        player.teleport(new Vector3(0.1, height, 0));
        const last = player.position.clone();
        play(2, {}, () => {
          const moved = player.position.clone().sub(last).setY(0).length();
          expect(moved).toBeLessThan(0.4);
          last.copy(player.position);
        });
        expect(distanceTo(0, 0)).toBeGreaterThan(REACH - 0.05);
        expect(player.position.y).toBeCloseTo(0, 1);
      }
    });

    it('does not push you through walls, and not at all when it is broken', () => {
      addBox([0, 0, 2.5], [10, 4, 1]);
      const enemy = enemyAt(0, 1);
      startAt(0, 1.6);
      play(1);
      expect(player.position.z).toBeLessThan(2 - tuning.radius + 0.01);
      enemy.setSolid(false);
      startAt(0, 1);
      expect(distanceTo(0, 1)).toBeLessThan(0.01);
    });
  });

  describe('sliding', () => {
    const sprintAndSlide = (seconds: number) => {
      play(0.5, SPRINT);
      play(seconds, SLIDE);
    };

    it('gives a small boost, then slowly gets slower', () => {
      sprintAndSlide(0.1);
      expect(player.sliding).toBe(true);
      expect(player.speed).toBeGreaterThan(tuning.sprintSpeed * 1.2);
      expect(player.speed).toBeLessThanOrEqual(tuning.slideSpeed);
      play(3, SLIDE);
      expect(player.speed).toBeCloseTo(tuning.slideSpeed - 3.1 * tuning.slideDrag, 0);
    });

    it('ends when you let go', () => {
      sprintAndSlide(1);
      play(0.3, SPRINT);
      expect(player.sliding).toBe(false);
      expect(player.crouched).toBe(false);
      expect(player.speed).toBeCloseTo(tuning.sprintSpeed, 1);
    });

    it('ends after 5 seconds, and does not start again while you hold the key', () => {
      play(0.5, SPRINT);
      expect(play(10, SLIDE, () => player.sliding)).toBeCloseTo(STEP_SECONDS);
      expect(play(10, SLIDE, () => !player.sliding)).toBeCloseTo(5, 1);
      play(1, SLIDE);
      expect(player.sliding).toBe(false);
      expect(player.speed).toBeCloseTo(tuning.crouchSpeed, 1);
    });

    it('does not start from walking', () => {
      play(0.5, { forward: 1 });
      play(0.1, SLIDE);
      expect(player.sliding).toBe(false);
    });

    it('starts on landing when you hold the key in a sprinting jump', () => {
      play(0.5, SPRINT);
      play(0.2, { ...SPRINT, jump: true });
      play(2, SLIDE, () => player.grounded);
      play(0.05, SLIDE);
      expect(player.sliding).toBe(true);
    });

    it('is not faster than sprinting when you tap the key again and again', () => {
      play(0.5, SPRINT);
      play(0.1, SLIDE);
      play(0.3, SPRINT);
      play(0.1, SLIDE);
      expect(player.sliding).toBe(true);
      expect(player.speed).toBeLessThanOrEqual(tuning.sprintSpeed + 0.01);
    });

    it('ends at a wall', () => {
      addBox([0, 0, -12], [10, 4, 1]);
      physics.step();
      sprintAndSlide(1.5);
      expect(player.sliding).toBe(false);
    });

    it('can end in a jump that keeps the speed', () => {
      sprintAndSlide(0.2);
      play(0.1, { ...SLIDE, jump: true });
      expect(player.sliding).toBe(false);
      expect(fallSpeed()).toBeGreaterThan(5);
      expect(player.speed).toBeGreaterThan(10);
    });

    it('goes under a low roof, with the eyes below it', () => {
      startAt(10, -14);
      play(0.3, SPRINT);
      expect(player.position.z).toBeGreaterThan(-19.6);
      while (player.position.z > -21) {
        step(SLIDE);
        if (player.position.z < -20.05) expect(player.eyes.y).toBeLessThan(0.95);
      }
      expect(player.sliding).toBe(true);
    });
  });
});

describe('the crawl hall of the test level', () => {
  let puzzles: Puzzles;
  const door = (note: string) => puzzles.doors.find(({ data }) => data.note === note)!;
  /** Goes to a place in a straight line. Returns the seconds it took, or Infinity. */
  function goTo(x: number, z: number, intent: Partial<PlayerIntent>, longest = 12): number {
    let near = false;
    const seconds = () => {
      const to = new Vector3(x, player.position.y, z).sub(player.position);
      near = to.length() < 0.3;
      step({ ...intent, yaw: Math.atan2(-to.x, -to.z) });
      puzzles.step(STEP_SECONDS, player.position);
    };
    let time = 0;
    while (!near && time < longest) {
      seconds();
      time += STEP_SECONDS;
    }
    return near ? time : Infinity;
  }

  beforeEach(async () => {
    physics = await PhysicsWorld.create();
    addRoomColliders(room, physics);
    player = new PlayerController(tuning, grapple, physics);
    player.armor = ['grapple'];
    puzzles = new Puzzles(room, new Combat(physics, arsenal, {}, []).battlefield);
    physics.step();
  });

  it('has a tunnel that you can only crawl through', () => {
    player.teleport(new Vector3(22, 0, 92));
    expect(goTo(22, 85.5, { forward: 1 }, 4)).toBe(Infinity);
    expect(goTo(22, 85.5, CRAWL)).toBeLessThan(4);
    expect(goTo(26, 85.5, CRAWL)).toBeLessThan(3);
    expect(goTo(26, 81, CRAWL)).toBeLessThan(3);
  });

  it('lets you slide to the door in time', () => {
    player.teleport(new Vector3(25.5, 0, 79.5));
    goTo(25.5, 76, SPRINT);
    expect(goTo(25.5, 57, SLIDE)).toBeLessThan(3);
    expect(player.position.z).toBeLessThan(58);
  });

  it('closes the door before you can crawl to it', () => {
    player.teleport(new Vector3(25.5, 0, 79.5));
    goTo(25.5, 76, SPRINT);
    expect(goTo(25.5, 57, CRAWL)).toBe(Infinity);
    expect(player.position.z).toBeGreaterThan(58.5);
    expect(door('end of the slide passage').drawPosition(1).y).toBeCloseTo(1.2);
  });
});
