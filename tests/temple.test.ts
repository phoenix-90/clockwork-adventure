import { Vector3 } from 'three';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import { NO_BUTTONS } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import type { EnemiesTuning } from '../src/enemies/Enemies';
import { Level } from '../src/level/Level';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import type { PlayerTuning } from '../src/player/PlayerController';
import type { Button } from '../src/puzzles/Switch';
import type { RewardsTuning } from '../src/rewards/Drops';
import { Progress } from '../src/rewards/Progress';
import type { ShopTuning } from '../src/rewards/Shops';
import type { Triple } from '../src/world/roomData';
import { readAsset, readRoom } from './rooms';

/** Heights of the four floors. */
const [HALL, DOJO, WORKS, LOFT] = [0, 7, 14, 21];
const FEW = ['dojo', 'works'];
const GONGS = ['water gong', 'fire gong', 'wind gong'];

/** With two of its floors only. All others are in the tests of the mixes. */
describe('the way through the temple', () => {
  const room = readRoom('temple', FEW);
  let level: Level;

  beforeAll(() => PhysicsWorld.prepare());
  beforeEach(() => {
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
    level = new Level({ ...room, enemies: [] }, tuning, new Progress(rewardsTuning.levels));
  });
  afterEach(() => level.dispose());

  type Watch = (at: Vector3) => boolean;
  interface Move {
    /** Walks to this place. Without it you stand still. */
    to?: [x: number, z: number];
    sprint?: boolean;
    crouch?: boolean;
    jump?: Watch;
    /** Swings the sword in this direction. */
    hit?: Triple;
  }
  const never: Watch = () => false;

  const step = ({ to, sprint = false, crouch = false, jump = never, hit }: Move) => {
    const { player } = level;
    const way = to ? new Vector3(to[0] - player.position.x, 0, to[1] - player.position.z).normalize() : new Vector3();
    const aim = { origin: player.eyes.clone(), direction: new Vector3(...(hit ?? [0, 0, -1])) };
    const intent = {
      forward: -way.z, right: way.x, yaw: 0, sprint, slowdown: 0, crouch, hookFire: false, hookReel: false, aim,
      jump: player.grounded && jump(player.position),
    };
    level.step(STEP_SECONDS, intent, hit ? { ...NO_BUTTONS, attack: true } : NO_BUTTONS);
  };
  /** Does something until `done`, or fails after `seconds`. */
  const go = (move: Move, seconds: number, done: Watch) => {
    for (let i = 0; i < seconds / STEP_SECONDS; i++) {
      step(move);
      if (done(level.player.position)) return;
    }
    const at = level.player.position.toArray().map((value) => value.toFixed(1));
    throw new Error(`Still at ${at} after ${seconds} seconds`);
  };
  const walk = (x: number, z: number, move: Move = {}, seconds = 6) =>
    go({ ...move, to: [x, z] }, seconds, (at) => Math.hypot(at.x - x, at.z - z) < 0.4);
  /** Jumps up to a place that is this high. */
  const climb = (x: number, z: number, top: number) =>
    go({ to: [x, z], jump: ({ y }) => y < top - 0.1 }, 4, ({ y }) => level.player.grounded && Math.abs(y - top) < 0.1);
  const wait = (seconds: number) => {
    for (let i = 0; i < seconds / STEP_SECONDS; i++) step({});
  };
  const standAt = (...at: Triple) => {
    level.player.teleport(new Vector3(...at));
    land();
  };
  const height = () => level.player.position.y;
  const find = (name: string) => level.puzzles.switches.find((each) => each.name === name) as Button;
  const isOn = (name: string) => find(name).on;
  const ring = (name: string) => find(name).takeHit(1, new Vector3());
  const land = () => go({}, 1, () => level.player.grounded);
  const unhurt = () => expect(level.health.current).toBe(level.health.max);

  it('has four floors, and a checkpoint on each of them', () => {
    const heights = new Set(room.checkpoints.map(({ at }) => at[1]));
    expect([...heights].sort((a, b) => a - b)).toEqual([HALL, DOJO, WORKS, LOFT]);
  });

  it('has ground under every checkpoint', () => {
    for (const { at } of room.checkpoints) {
      const ground = level.physics.raycast(new Vector3(at[0], at[1] + 1, at[2]), new Vector3(0, -1, 0), 1.5);
      expect(ground?.point.y, `${at}`).toBeCloseTo(at[1], 1);
    }
  });

  it('leads from the island over the bridge into the hall', () => {
    standAt(...room.spawn.at);
    walk(0, 15, {}, 9);
    unhurt();
  });

  it('has balconies that you can walk onto, and that a railing keeps you on', () => {
    for (const [side, y, z] of [[-1, DOJO, 16.5], [1, DOJO, -16.5], [1, WORKS, 16.5], [-1, LOFT, -16.5]]) {
      standAt(side * 18, y + 0.05, z);
      walk(side * 22.5, z);
      expect(() => walk(side * 27, z, {}, 1)).toThrow();
      expect(height()).toBeCloseTo(y, 1);
    }
  });

  it('hall: a jump takes you to the last stone, and from there you get to the gong', () => {
    standAt(-0.75, 0.05, 15);
    walk(-0.75, 0.2, { jump: ({ z }) => z < 12.3 && z > 11.9 });
    walk(1.2, 0.6);
    go({ hit: [0, 0, 1] }, 1, () => isOn('water gong'));
    unhurt();
  });

  it('hall: the gong cannot be hit from outside its shrine', () => {
    const { at } = room.switches.find(({ name }) => name === 'water gong')!;
    for (const from of [[0, 1.6, 13], [6, 1.6, 13], [-6, 1.6, 13], [0, 1.6, -13], [9, 1.6, 0], [-9, 1.6, 0]] as Triple[]) {
      const eyes = new Vector3(...from);
      // Just in front of the gong, which hangs on the inside.
      const way = new Vector3(at[0], at[1], at[2] - 0.3).sub(eyes);
      expect(level.physics.raycast(eyes, way.clone().normalize(), way.length()), `${from}`).not.toBeNull();
    }
  });

  it('brings you back to the hall after a fall into the hot spring', () => {
    standAt(0, 0.05, 15.5);
    wait(0.1);
    level.player.teleport(new Vector3(6, 0, 10));
    go({}, 4, (at) => at.z > 14);
    expect(level.health.max - level.health.current).toBe(readAsset<PlayerTuning>('data/player.json').pitDamage);
  });

  it.each([
    ['hall to dojo', 'water gong', [17.5, HALL, -21], [17.5, -27.5], [2, -27.5], DOJO],
    ['dojo to works', 'fire gong', [-17.5, DOJO, 21], [-17.5, 27.5], [-2, 27.5], WORKS],
  ] as const)('%s: the gong opens the stairs', (_, gong, start, foot, top, upstairs) => {
    standAt(start[0], start[1] + 0.05, start[2]);
    expect(() => walk(foot[0], foot[1], {}, 2)).toThrow();
    ring(gong);
    wait(1.5);
    walk(foot[0], foot[1]);
    walk(top[0], top[1]);
    expect(height()).toBeCloseTo(upstairs, 1);
    unhurt();
  });

  it('works to bell loft: the key is on the highest shelf and opens the stairs', () => {
    standAt(-4.6, WORKS + 0.05, -24.6);
    const [key] = level.puzzles.keys;
    climb(-4.6, -28.4, WORKS + 1.4);
    climb(-8.4, -28.4, WORKS + 2.7);
    climb(-13, -28.4, WORKS + 4);
    walk(-13, -28.4);
    expect(key.taken).toBe(true);
    standAt(17.5, WORKS + 0.05, -21);
    wait(1.5);
    walk(17.5, -27.5);
    walk(2, -27.5);
    expect(height()).toBeCloseTo(LOFT, 1);
    unhurt();
  });

  it('dojo: the gong hangs at the end of the left hall, behind the wall', () => {
    standAt(-19, DOJO + 0.05, -9.8);
    walk(-14.3, -10.9);
    go({ hit: [0, 0, -1] }, 1, () => isOn('fire gong'));
    unhurt();
  });

  it('works: the lantern takes you to the hanging gong', () => {
    standAt(0, WORKS + 0.05, 10.4);
    go({}, 9, (at) => at.z < 1.3);
    walk(-0.75, -1.6, {}, 1);
    walk(-0.75, -4.6);
    walk(1.2, -4.5);
    go({ hit: [0, 0, 1] }, 1, () => isOn('wind gong'));
    unhurt();
  });

  it('works: the planks hold if you keep going, and drop you into the dojo if you do not', () => {
    standAt(-14.35, WORKS + 0.05, 9);
    walk(-14.35, -9.5);
    expect(height()).toBeCloseTo(WORKS, 1);
    wait(6);
    standAt(-14.35, WORKS + 0.05, 0);
    go({}, 4, (at) => level.player.grounded && Math.abs(at.y - DOJO) < 0.1);
  });

  it('works: the belt can be crossed on foot', () => {
    standAt(14, WORKS + 0.05, 10.5);
    walk(14, -10.5, { sprint: true });
  });

  it('bell loft: the shrine with the exit opens after all three gongs', () => {
    const intoLight: Move = { to: [0, 28.4] };
    standAt(0, LOFT + 0.05, 15.4);
    GONGS.slice(0, 2).forEach(ring);
    wait(2);
    expect(() => go(intoLight, 2, () => level.finished)).toThrow();
    ring(GONGS[2]);
    wait(2);
    go(intoLight, 4, () => level.finished);
  });
});

describe('the enemies of the temple', () => {
  const room = readRoom('temple', FEW);
  let level: Level;

  beforeAll(() => PhysicsWorld.prepare());
  beforeEach(() => {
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
    const enemies = room.enemies.filter(({ kind }) => kind !== 'spider');
    level = new Level({ ...room, enemies }, tuning, new Progress(rewardsTuning.levels));
  });
  afterEach(() => level.dispose());

  /** Stands still until `done`. Returns false if that does not happen. */
  const wait = (seconds: number, done: () => boolean) => {
    for (let i = 0; i < seconds / STEP_SECONDS; i++) {
      level.health.refill();
      const aim = { origin: level.player.eyes, direction: new Vector3(0, 0, -1) };
      const intent = { forward: 0, right: 0, yaw: 0, jump: false, sprint: false, slowdown: 0, crouch: false, hookFire: false, hookReel: false, aim };
      level.step(STEP_SECONDS, intent, NO_BUTTONS);
      if (done()) return true;
    }
    return false;
  };

  it('has no drones, and none in its piece in the sandbox', () => {
    expect(room.enemies.filter(({ kind }) => kind === 'drone')).toEqual([]);
    const isInside = ({ at: [x, , z] }: { at: Triple }) => x > -7 && x < 35 && z > 107;
    expect(readRoom('sandbox').enemies.filter(({ kind, at }) => kind === 'drone' && isInside({ at }))).toEqual([]);
  });

  it.each([
    ['hall', 0, [3, HALL, -17]],
    ['dojo', 1, [12, DOJO, 17]],
    ['shrine', 2, [0, LOFT, 18.5]],
  ] as [string, number, Triple][])('has a samurai that comes for you: %s', (_, index, [x, y, z]) => {
    const guard = level.enemies.samurai[index];
    expect(guard.position.y).toBeCloseTo(y, 1);
    level.player.teleport(new Vector3(x, y + 0.05, z));
    expect(wait(5, () => guard.mood === 'winding')).toBe(true);
  });

  it('has no samurai right next to a checkpoint', () => {
    for (const { position } of level.enemies.samurai) {
      for (const { at } of room.checkpoints) expect(position.distanceTo(new Vector3(...at))).toBeGreaterThan(8);
    }
  });

  it.each([
    ['dojo', 0, [2, DOJO, -20]],
    ['works', 1, [0, WORKS, 16]],
    ['bell loft', 2, [0, LOFT, -17]],
  ] as [string, number, Triple][])('has a ninja on the railings that throws and leaps: %s', (_, index, [x, y, z]) => {
    const scout = level.enemies.ninjas[index];
    const { at, perches = [] } = room.enemies.filter(({ kind }) => kind === 'ninja')[index];
    expect(perches).toHaveLength(3);
    for (const [perchX, perchY, perchZ] of [at, ...perches]) {
      const rail = level.physics.raycast(new Vector3(perchX, perchY, perchZ), new Vector3(0, -1, 0), 3);
      // On the bar, and not on one of the posts, which are higher.
      expect(rail?.point.y).toBeCloseTo(y + 1.04, 1);
    }
    level.player.teleport(new Vector3(x, y + 0.05, z));
    expect(wait(3, () => scout.mood === 'throwing')).toBe(true);
    const before = scout.position.clone();
    scout.takeHit(1, new Vector3());
    expect(wait(4, () => scout.mood === 'landing')).toBe(true);
    expect(scout.perched).toBe(true);
    expect(scout.position.distanceTo(before)).toBeGreaterThan(5);
  });
});
