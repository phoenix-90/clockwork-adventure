import { Quaternion, Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { turnBetween } from '../src/core/angles';
import { DEFAULT_SETTINGS, type SettingsData } from '../src/core/Settings';
import { PhysicsWorld, type CharacterBody } from '../src/physics/PhysicsWorld';
import { CameraRig } from '../src/player/CameraRig';
import { Facing } from '../src/player/Facing';
import { turnHand } from '../src/player/FirstPersonArms';
import { LockOn, type Lockable } from '../src/player/LockOn';

const FRAME = 1 / 60;
const EYES = new Vector3(0, 1.62, 0);
const AHEAD = { eyes: EYES, yaw: 0, pitch: 0 };

function enemyAt(x: number, y: number, z: number): Lockable & { alive: boolean } {
  const position = new Vector3(x, y, z);
  return { alive: true, position, hitBox: { center: position } };
}

let physics: PhysicsWorld;
let body: CharacterBody;
beforeEach(async () => {
  physics = await PhysicsWorld.create();
  body = physics.addCharacter({ height: 1.8, radius: 0.35, stepHeight: 0.4, maxSlopeDegrees: 50 });
  physics.addBox(new Vector3(0, -0.5, 0), new Vector3(200, 1, 200), new Quaternion());
  physics.step();
});

describe('locking on', () => {
  it('takes the one closest to the crosshair, and lets go again', () => {
    const [middle, side] = [enemyAt(1, 1.5, -12), enemyAt(-6, 1.5, -10)];
    const lockOn = new LockOn(physics, [side, middle]);
    expect(lockOn.toggle(AHEAD)).toBe(true);
    expect(lockOn.target).toBe(middle);
    expect(lockOn.toggle(AHEAD)).toBe(true);
    expect(lockOn.target).toBeNull();
  });

  it('finds nobody behind you, too far away, broken, or behind a wall', () => {
    const broken = enemyAt(0, 1.5, -5);
    broken.alive = false;
    physics.addBox(new Vector3(6, 2, -8), new Vector3(6, 4, 0.5), new Quaternion());
    physics.step();
    const lockOn = new LockOn(physics, [enemyAt(0, 1.5, 5), enemyAt(0, 1.5, -60), broken, enemyAt(6, 1.5, -10)]);
    expect(lockOn.toggle(AHEAD)).toBe(false);
  });

  it('goes on to the next one with a flick to that side, but not with a small movement', () => {
    const [left, middle, right] = [enemyAt(-4, 1.5, -10), enemyAt(0, 1.5, -10), enemyAt(4, 1.5, -10)];
    const lockOn = new LockOn(physics, [left, middle, right]);
    lockOn.toggle(AHEAD);
    for (let i = 0; i < 60; i++) lockOn.update(FRAME, AHEAD, 3);
    expect(lockOn.target).toBe(middle);
    lockOn.update(FRAME, AHEAD, 200);
    expect(lockOn.target).toBe(right);
    for (let i = 0; i < 60; i++) lockOn.update(FRAME, AHEAD, 0);
    lockOn.update(FRAME, AHEAD, -200);
    expect(lockOn.target).toBe(middle);
  });

  it('goes on to the next one when an enemy breaks, and then lets go', () => {
    const [first, second] = [enemyAt(0, 1.5, -8), enemyAt(3, 1.5, -12)];
    const lockOn = new LockOn(physics, [first, second]);
    lockOn.toggle(AHEAD);
    first.alive = false;
    lockOn.update(FRAME, AHEAD, 0);
    expect(lockOn.target).toBe(second);
    second.alive = false;
    lockOn.update(FRAME, AHEAD, 0);
    expect(lockOn.target).toBeNull();
  });

  it('lets go of someone who stays behind a wall', () => {
    const enemy = enemyAt(0, 1.5, -10);
    const lockOn = new LockOn(physics, [enemy]);
    lockOn.toggle(AHEAD);
    physics.addBox(new Vector3(0, 2, -5), new Vector3(8, 4, 0.5), new Quaternion());
    physics.step();
    for (let i = 0; i < 60; i++) lockOn.update(FRAME, AHEAD, 0);
    expect(lockOn.target).toBe(enemy);
    for (let i = 0; i < 60; i++) lockOn.update(FRAME, AHEAD, 0);
    expect(lockOn.target).toBeNull();
  });
});

describe('the camera that is locked on', () => {
  const settings: SettingsData = { ...DEFAULT_SETTINGS, view: 'third' };
  const noScope = { raised: 0, zoom: 1 };

  it.each([
    ['ahead', new Vector3(0, 1, -10)],
    ['behind you', new Vector3(3, 1, 9)],
    ['above', new Vector3(-6, 9, -5)],
    ['near', new Vector3(1.5, 0.5, -1.5)],
  ])('puts the crosshair on someone %s', (_, target) => {
    const rig = new CameraRig(physics);
    for (let i = 0; i < 120; i++) {
      rig.track(target, EYES, Math.min(1, i / 20), FRAME);
      rig.follow(EYES, settings, body, noScope);
    }
    const { origin, direction } = rig.aimRay();
    const toTarget = target.clone().sub(origin);
    const missedBy = toTarget.addScaledVector(direction, -toTarget.dot(direction)).length();
    expect(missedBy).toBeLessThan(0.1);
  });
});

describe('which way your character faces', () => {
  const walking = { viewYaw: 0, free: true, aims: false, velocity: new Vector3(5, 0, 0), seconds: FRAME };
  const wait = (facing: Facing, seconds: number, changes = {}) => {
    for (let i = 0; i < Math.round(seconds / FRAME); i++) facing.update({ ...walking, ...changes });
  };

  it('follows the camera behind you at once', () => {
    const facing = new Facing();
    facing.update({ ...walking, free: false, viewYaw: 2 });
    expect([facing.yaw, facing.aiming]).toEqual([2, 1]);
  });

  it('turns to where you walk with the free camera, and stays so when you stop', () => {
    const facing = new Facing();
    wait(facing, 1);
    expect(facing.yaw).toBeCloseTo(-Math.PI / 2, 2);
    wait(facing, 1, { velocity: new Vector3(), viewYaw: 2 });
    expect(facing.yaw).toBeCloseTo(-Math.PI / 2, 2);
    expect(facing.aiming).toBeCloseTo(0);
  });

  it('turns to your aim quickly when you attack, and back to where you walk later', () => {
    const facing = new Facing();
    wait(facing, 1);
    wait(facing, 0.15, { aims: true, viewYaw: 1 });
    expect(facing.yaw).toBeCloseTo(1, 1);
    expect(facing.aiming).toBeGreaterThan(0.9);
    wait(facing, 2);
    expect(facing.yaw).toBeCloseTo(-Math.PI / 2, 2);
  });

  it('turns the shortest way', () => {
    expect(turnBetween(3, -3)).toBeCloseTo(2 * Math.PI - 6);
    expect(turnBetween(0.5, 0.5 + 4 * Math.PI)).toBeCloseTo(0);
  });
});

describe('a hand in first person', () => {
  it('lies around the handle, with the thumb and the fingers where they should be', () => {
    const [thumb, fingers] = [new Vector3(0, 0, -1), new Vector3(1, 0, -0.5)];
    const turn = turnHand(thumb, fingers);
    expect(new Vector3(0, 0, -1).applyQuaternion(turn).distanceTo(thumb)).toBeLessThan(1e-6);
    // The fingers cross the handle at a right angle.
    expect(new Vector3(0, -1, 0).applyQuaternion(turn).distanceTo(new Vector3(1, 0, 0))).toBeLessThan(1e-6);
  });
});
