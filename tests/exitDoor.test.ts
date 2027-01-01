import { Box3, Vector3 } from 'three';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import { NO_BUTTONS } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import type { EnemiesTuning } from '../src/enemies/Enemies';
import { DOOR_AHEAD, DOOR_DEPTH } from '../src/level/ExitDoor';
import { Level } from '../src/level/Level';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import type { PlayerIntent, PlayerTuning } from '../src/player/PlayerController';
import type { RewardsTuning } from '../src/rewards/Drops';
import { Progress } from '../src/rewards/Progress';
import type { ShopTuning } from '../src/rewards/Shops';
import { centreOf, toVector } from '../src/world/roomData';
import { LEVELS, mixWith, readAsset, readRoom, SANDBOX } from './rooms';

const rewardsTuning = readAsset<RewardsTuning>('data/rewards.json');
const tuning = {
  playerTuning: readAsset<PlayerTuning>('data/player.json'),
  grappleTuning: readAsset<GrappleTuning>('data/grapple.json'),
  arsenalTuning: readAsset<ArsenalTuning>('data/weapons.json'),
  enemiesTuning: readAsset<EnemiesTuning>('data/enemies.json'),
  rewardsTuning,
  shopTuning: readAsset<ShopTuning>('data/shop.json'),
  targetsTuning: {},
};

let level: Level;
beforeAll(() => PhysicsWorld.prepare());
afterEach(() => level.dispose());

/** Gets on, and pulls the brake at once. */
const stopTheTrain = () => {
  level.player.teleport(new Vector3(0, 0.05, level.train!.data.departs - 1));
  play(0.1);
  level.puzzles.switches.find(({ name }) => name === level.train!.data.brake)!.on = true;
  play(level.train!.data.stopTime + 0.1);
  expect(level.train!.arrived).toBe(true);
};
const load = (name: string, withEnemies = false, stops = true, mix?: string[]) => {
  const room = readRoom(name, mix);
  level = new Level({ ...room, enemies: withEnemies ? room.enemies : [] }, tuning, new Progress(rewardsTuning.levels));
  if (level.train && stops) stopTheTrain();
  return room.exit!;
};
/** Which way you walk through the door, along z. */
const wayIn = ({ turn = 0 }) => (turn === 180 ? 1 : -1);
/** Puts the player this far in front of the door. */
const standBefore = (distance: number) => {
  const { data } = level.exit!;
  const [x, y, z] = data.at;
  level.player.teleport(new Vector3(x, y + 0.05, z - wayIn(data) * (DOOR_AHEAD + distance)));
};
/** Plays until `done`, looking at the door. Returns whether that happened. */
const play = (seconds: number, move: Partial<PlayerIntent> = {}, done?: () => boolean): boolean => {
  const way = wayIn(level.exit!.data);
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
    const aim = { origin: level.player.eyes, direction: new Vector3(0, 0, way) };
    const still = { forward: 0, right: 0, yaw: way > 0 ? Math.PI : 0, sprint: false, slowdown: 0, crouch: false, jump: false, hookFire: false, hookReel: false };
    level.step(STEP_SECONDS, { ...still, aim, ...move }, NO_BUTTONS);
    if (done?.()) return true;
  }
  return false;
};
const share = () => level.exit!.drawShare(1);

it('the sandbox has no exit door', () => {
  level = new Level({ ...readRoom(SANDBOX), enemies: [], targets: [] }, tuning, new Progress(rewardsTuning.levels));
  expect(level.exit).toBeNull();
});

describe.each(LEVELS)('the exit door of "%s"', (name) => {
  it('has walls beside it that hide it when it is open, and a wall above it', () => {
    const { at, size, turn = 0 } = load(name);
    const [width, height] = size;
    const solids = level.room.boxes
      .filter((box) => box.solid !== false && !box.turn)
      .map((box) => new Box3().setFromCenterAndSize(centreOf(box.at, box.size[1]), toVector(box.size)));
    const middle = centreOf(at, height).setZ(at[2] - wayIn({ turn }) * DOOR_AHEAD);
    const half = width / 2;
    const depth = DOOR_DEPTH / 2;
    for (const along of [-depth, depth]) {
      for (const side of [-1, 1]) {
        for (const x of [half + 0.05, width - 0.02]) {
          for (const y of [0.05 - height / 2, height / 2 - 0.05]) {
            const point = middle.clone().add(new Vector3(side * x, y, along));
            expect(solids.some((solid) => solid.containsPoint(point)), `${point.toArray()}`).toBe(true);
          }
        }
      }
      const above = middle.clone().add(new Vector3(0, height / 2 + 0.1, along));
      expect(solids.some((solid) => solid.containsPoint(above))).toBe(true);
    }
  });

  it.each([['walking', false], ['sprinting', true]])('opens for somebody %s, and leads to the next level', (_, sprint) => {
    load(name);
    standBefore(name === 'factory' ? 3 : 4.5);
    level.exit!.reset();
    expect(share()).toBe(0);
    expect(level.finished).toBe(false);
    const { at, turn } = level.exit!.data;
    const passed = () => (level.player.position.z - at[2]) * wayIn({ turn }) > -DOOR_AHEAD - DOOR_DEPTH / 2;
    expect(play(2, { forward: 1, sprint }, passed)).toBe(true);
    expect(share()).toBeGreaterThan(0.3);
    expect(play(1, { forward: 1, sprint }, () => level.finished)).toBe(true);
  });

  it('shuts again when you go away', () => {
    load(name);
    standBefore(2);
    expect(play(1.5, {}, () => share() === 1)).toBe(true);
    level.player.teleport(level.checkpoints.spawn);
    expect(play(1.5, {}, () => share() === 0)).toBe(true);
  });
});

it('waits behind a door that is still shut, so that you see how it opens', () => {
  // The door of the boiler hall is right in front of the exit when that hall is the last one.
  const { at } = load('factory', false, true, mixWith('factory', 'boiler-hall', 1));
  const [door] = level.puzzles.doors.filter(({ key }) => key);
  level.player.teleport(new Vector3(0, 0.05, door.data.at[2] + 0.8));
  expect(level.player.position.z - at[2]).toBeLessThan(6);
  play(1);
  expect(share()).toBe(0);
});

it('stays shut and solid in a train until it has stopped', () => {
  load('express', false, false);
  level.player.teleport(new Vector3(0, 0.05, level.train!.data.departs - 1));
  play(0.1);
  standBefore(1.4);
  expect(play(2, { forward: 1, sprint: true }, () => level.finished)).toBe(false);
  expect(share()).toBe(0);
  expect(level.needsBrake).toBe(true);
  stopTheTrain();
  expect(level.needsBrake).toBe(false);
  standBefore(2);
  expect(play(3, { forward: 1 }, () => level.finished)).toBe(true);
});

it.each(['bridge', 'dial'])('stays shut and solid in %s until the boss is destroyed', (name) => {
  load(name, true);
  standBefore(2);
  play(2, { forward: 1, sprint: true });
  expect(share()).toBe(0);
  expect(level.finished).toBe(false);
  for (const boss of level.enemies.bosses) {
    boss.wake();
    boss.skipScene();
    // The first hit only gets it to its second stage.
    boss.takeHit(100000, new Vector3());
    boss.skipScene();
    boss.takeHit(100000, new Vector3());
    // Its end.
    boss.skipScene();
  }
  expect(play(3, { forward: 1 }, () => level.finished)).toBe(true);
});
