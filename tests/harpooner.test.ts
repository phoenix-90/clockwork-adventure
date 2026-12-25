import { readFileSync } from 'node:fs';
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
import type { RewardsTuning } from '../src/rewards/Drops';
import { Progress } from '../src/rewards/Progress';
import type { ShopTuning } from '../src/rewards/Shops';
import { completeRoom, type EnemyPlacement, type RoomFile } from '../src/world/roomData';
import { Arena, arsenal, enemiesTuning } from './Arena';
import { LEVELS, readAsset, readRoom, SANDBOX } from './rooms';

const { harpooner } = enemiesTuning;
const { harpoon, strike } = harpooner;

describe('harpooner', () => {
  let arena: Arena;
  const sailor = () => arena.enemies.harpooners[0];
  const far = (harpoon.range[0] + harpoon.range[1]) / 2;

  beforeEach(async () => {
    arena = await Arena.create();
    arena.addBox(0, -1, 0, [60, 1, 60]);
  });

  it('stands on the floor below its place in the room file', () => {
    arena.setUp([{ kind: 'harpooner', at: [0, 3, -25] }]);
    expect(sailor().position.y).toBeCloseTo(0);
  });

  it('warns, throws, and then hits a player who stands still', () => {
    arena.setUp([{ kind: 'harpooner', at: [0, 1, -far] }]);
    arena.wait(harpoon.aimTime * 0.8);
    expect(sailor().aiming).toBeGreaterThan(0.5);
    expect(arena.damageTaken).toBe(0);
    arena.wait(3, new Vector3(), () => arena.damageTaken > 0);
    expect(arena.damageTaken).toBe(harpoon.damage);
    expect(sailor().mood).toBe('hauling');
  });

  it('misses a player who steps aside when it throws', () => {
    arena.setUp([{ kind: 'harpooner', at: [0, 1, -far] }]);
    arena.wait(3, new Vector3(), () => sailor().mood === 'throwing');
    const aside = new Vector3(1.2, 0, 0);
    arena.wait(2, aside, () => sailor().mood === 'resting');
    expect(sailor().harpoon).toBeNull();
    expect(arena.damageTaken).toBe(0);
  });

  it('cannot pull a player who blocks', () => {
    arena.setUp([{ kind: 'harpooner', at: [0, 1, -far] }]);
    arena.wait(3, new Vector3(), () => arena.damageTaken > 0, { ...NO_BUTTONS, secondary: true });
    expect(arena.damageTaken).toBe(arsenal.sword.block.damageTaken);
    expect(sailor().mood).toBe('returning');
  });

  it('is stopped by walls', () => {
    arena.setUp([{ kind: 'harpooner', at: [0, 1, -far] }]);
    arena.wait(3, new Vector3(), () => sailor().mood === 'throwing');
    // The player ducks behind a wall right after the throw.
    arena.addBox(0, 0, -2, [6, 5, 0.5]);
    arena.wait(1);
    expect(arena.damageTaken).toBe(0);
  });

  it('hits with its anchor when you are near, but you can step back in time', () => {
    arena.setUp([{ kind: 'harpooner', at: [0, 1, -1.8] }]);
    arena.wait(strike.windup + 0.1);
    expect(arena.damageTaken).toBe(strike.damage);

    arena.setUp([{ kind: 'harpooner', at: [0, 1, -1.8] }]);
    arena.wait(strike.windup * 0.5);
    arena.wait(strike.windup, new Vector3(0, 0, 2));
    expect(arena.damageTaken).toBe(0);
  });

  it('never leaves its deck, not even when it is pushed', async () => {
    arena = await Arena.create();
    arena.addBox(0, -1, 0, [6, 1, 6]);
    arena.addBox(0, -1, -20, [8, 1, 8]);
    arena.setUp([{ kind: 'harpooner', at: [0, 1, -20] }], { harpooner: { ...harpooner, health: 1e6 } });
    const player = new Vector3();
    for (let i = 0; i < 40; i++) {
      sailor().takeHit(1, new Vector3(11, 0, i % 2 ? 11 : -11));
      arena.wait(0.25, player);
      const { x, y, z } = sailor().position;
      expect(y).toBeCloseTo(0);
      expect(Math.abs(x)).toBeLessThan(4);
      expect(Math.abs(z + 20)).toBeLessThan(4);
    }
  });

  it('leaves players in a safe zone alone', () => {
    const zone = { at: [0, -0.5, 0] as [number, number, number], size: [4, 6, 4] as [number, number, number] };
    arena.setUp([{ kind: 'harpooner', at: [0, 1, -far] }], {}, [], [zone]);
    arena.wait(5);
    expect(arena.damageTaken).toBe(0);
    expect(sailor().mood).toBe('ready');
  });

  it('has a model with every part that the game moves', () => {
    const model = readFileSync(`assets/models/${harpooner.model}.glb`, 'latin1');
    const parts = ['body', 'left_leg', 'right_leg', 'gun_arm', 'anchor_arm', 'crank', 'harpoon', 'eyes'];
    for (const part of parts) expect(model).toContain(`"name":"${part}"`);
  });
});

describe('the pull of the harpoon, with a real player', () => {
  let level: Level;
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
  const aim = { origin: new Vector3(), direction: new Vector3(0, 0, -1) };
  const still = { forward: 0, right: 0, yaw: 0, sprint: false, slowdown: 0, crouch: false, jump: false, hookFire: false, hookReel: false, aim };
  const start = (file: Partial<RoomFile>) => {
    const basics = { ...readRoom('airships'), boxes: [], tapers: [], hulls: [], balls: [], cylinders: [], lifts: [], jets: [], doors: [], switches: [], signs: [], targets: [], safeZones: [], exit: undefined };
    level = new Level(completeRoom({ ...basics, ...file }), tuning, new Progress(rewardsTuning.levels));
  };
  const run = (seconds: number, done: () => boolean) => {
    for (let t = 0; t < seconds; t += STEP_SECONDS) {
      level.step(STEP_SECONDS, still, NO_BUTTONS);
      if (done()) return true;
    }
    return false;
  };

  beforeAll(() => PhysicsWorld.prepare());
  afterEach(() => level.dispose());

  it.each([6, 10, 15])('brings you from %s m away over a gap to its deck, right in front of it', (distance) => {
    start({
      boxes: [
        { at: [0, -1, 0], size: [6, 1, 3], material: 'planks' },
        { at: [0, -1, -distance], size: [8, 1, 8], material: 'planks' },
      ],
      enemies: [{ kind: 'harpooner', at: [0, 1, -distance] }],
    });
    level.player.teleport(new Vector3(0, 0.05, 0));
    const [sailor] = level.enemies.harpooners;
    expect(run(4, () => sailor.mood === 'hauling')).toBe(true);
    expect(run(2, () => sailor.mood === 'winding')).toBe(true);
    expect(level.player.position.distanceTo(sailor.position)).toBeLessThan(strike.reach);
    expect(run(1, () => level.player.grounded)).toBe(true);
    expect(level.player.position.y).toBeGreaterThan(-0.1);
  });
});

describe.each([SANDBOX, ...LEVELS])('new enemies in room "%s"', (name) => {
  const placed = (kind: string) => readRoom(name).enemies.filter((enemy: EnemyPlacement) => enemy.kind === kind);
  let level: Level;
  beforeAll(async () => {
    await PhysicsWorld.prepare();
    const rewardsTuning = readAsset<RewardsTuning>('data/rewards.json');
    level = new Level({ ...readRoom(name), targets: [] }, {
      playerTuning: readAsset<PlayerTuning>('data/player.json'),
      grappleTuning: readAsset<GrappleTuning>('data/grapple.json'),
      arsenalTuning: readAsset<ArsenalTuning>('data/weapons.json'),
      enemiesTuning: readAsset<EnemiesTuning>('data/enemies.json'),
      rewardsTuning,
      shopTuning: readAsset<ShopTuning>('data/shop.json'),
      targetsTuning: {},
    }, new Progress(rewardsTuning.levels));
  });

  it('stand on free floor, or hover in free air', () => {
    const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => new Vector3(x, 0, z));
    expect(level.enemies.harpooners).toHaveLength(placed('harpooner').length);
    for (const { home, position, middle } of level.enemies.harpooners) {
      expect(home.y - position.y).toBeGreaterThan(0.1);
      expect(home.y - position.y).toBeLessThan(2);
      for (const side of sides) expect(level.physics.raycast(middle, side, 0.8)).toBeNull();
    }
    for (const { home } of level.enemies.balloonMines) {
      for (const side of [...sides, new Vector3(0, 1, 0), new Vector3(0, -1, 0)]) {
        expect(level.physics.raycast(home, side, 1.2)).toBeNull();
      }
    }
  });
});
