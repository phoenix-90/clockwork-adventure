import { Vector3 } from 'three';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import type { Hittable } from '../src/combat/Battlefield';
import { NO_BUTTONS, type WeaponButtons } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import type { EnemiesTuning } from '../src/enemies/Enemies';
import { Level, type LevelTuning } from '../src/level/Level';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import type { PlayerIntent, PlayerTuning } from '../src/player/PlayerController';
import type { RewardsTuning } from '../src/rewards/Drops';
import { Progress } from '../src/rewards/Progress';
import type { ShopTuning } from '../src/rewards/Shops';
import { completeRoom, type RoomFile, type Triple } from '../src/world/roomData';
import { readAsset } from './rooms';

const tuning: LevelTuning = {
  playerTuning: readAsset<PlayerTuning>('data/player.json'),
  grappleTuning: readAsset<GrappleTuning>('data/grapple.json'),
  arsenalTuning: readAsset<ArsenalTuning>('data/weapons.json'),
  enemiesTuning: readAsset<EnemiesTuning>('data/enemies.json'),
  rewardsTuning: readAsset<RewardsTuning>('data/rewards.json'),
  shopTuning: readAsset<ShopTuning>('data/shop.json'),
  targetsTuning: {},
};
const { owl, skates, anvil } = tuning.playerTuning.armor;

let level: Level;

beforeAll(() => PhysicsWorld.prepare());
beforeEach(() => {
  const boxes = [{ at: [0, -1, 0], size: [200, 1, 200], material: 'iron' }];
  const room = { name: 'Test', spawn: { at: [0, 0, 0], yaw: 0 }, killHeight: -8, boxes };
  level = new Level(completeRoom(room as unknown as RoomFile), tuning, new Progress(tuning.rewardsTuning.levels));
  level.physics.step();
});

/** `jump` only counts in the first step. Stops early when `until` returns true. Returns the seconds it took. */
function play(seconds: number, wanted: Partial<PlayerIntent> = {}, until?: () => boolean, buttons: WeaponButtons = NO_BUTTONS): number {
  const steps = Math.round(seconds / STEP_SECONDS);
  for (let i = 0; i < steps; i++) {
    const aim = { origin: level.player.eyes, direction: new Vector3(0, 0, -1) };
    const still = { forward: 0, right: 0, yaw: 0, sprint: false, slowdown: 0, crouch: false, jump: false, hookFire: false, hookReel: false, aim };
    level.step(STEP_SECONDS, { ...still, ...wanted, ...(i > 0 && { jump: false }) }, buttons);
    if (until?.()) return (i + 1) * STEP_SECONDS;
  }
  return seconds;
}

const heard = () => level.combat.events.take().map(({ type }) => type);

function build(enemies: { kind: string; at: Triple }[] = []): void {
  const boxes = [{ at: [0, -1, 0], size: [200, 1, 200], material: 'iron' }];
  const room = { name: 'Test', spawn: { at: [0, 0, 0], yaw: 0 }, killHeight: -8, boxes, enemies };
  level = new Level(completeRoom(room as unknown as RoomFile), tuning, new Progress(tuning.rewardsTuning.levels));
  level.physics.step();
  heard();
}

/** A shot of an enemy that flies at you from ahead. */

describe('clockwork owl', () => {
  const hit = (victim = level.enemies.machines[0], damage = 5) =>
    level.combat.battlefield.strike({ damage, knockback: 0, color: '#ffffff', move: 'sword' }, victim.hitBox.center.clone(), new Vector3(0, 0, -1), victim as unknown as Hittable);

  it('sits on your shoulder until you hit somebody', () => {
    build([{ kind: 'tallClock', at: [0, 0, -9] }]);
    level.player.armor = ['owl'];
    play(1);
    expect(level.owl.away).toBe(false);
    expect(level.owl.position.distanceTo(level.player.eyes)).toBeLessThan(0.6);
    // On the left, since you look along -Z.
    expect(level.owl.position.x).toBeLessThan(level.player.position.x - 0.2);
  });

  it(`pecks whom you hit for ${owl.damage} damage every second`, () => {
    build([{ kind: 'tallClock', at: [0, 0, -9] }]);
    level.player.armor = ['owl'];
    const [clock] = level.enemies.machines;
    play(0.1);
    hit();
    play(2, {}, () => heard().includes('owlPecks'));
    const before = clock.health.current;
    play(3.05);
    expect(before - clock.health.current).toBe(3 * owl.damage);
    expect(level.owl.away).toBe(true);
  });

  it('goes for the one that you hit last, and comes home when that one is broken', () => {
    build([{ kind: 'tallClock', at: [-5, 0, -9] }, { kind: 'tallClock', at: [5, 0, -9] }]);
    level.player.armor = ['owl'];
    const [one, other] = level.enemies.machines;
    play(0.1);
    hit(one);
    play(1.5);
    const left = one.health.current;
    expect(left).toBeLessThan(one.health.max - 5);
    hit(other);
    play(2);
    expect(one.health.current).toBe(left);
    expect(other.health.current).toBeLessThan(other.health.max - 5);
    hit(other, 9999);
    heard();
    play(2);
    expect(level.owl.away).toBe(false);
    expect(heard()).toContain('owlLands');
  });

  it('comes back when you go too far away, and does nothing if you do not wear it', () => {
    build([{ kind: 'tallClock', at: [0, 0, -9] }]);
    play(0.1);
    hit();
    play(1);
    expect(level.owl.away).toBe(false);
    level.player.armor = ['owl'];
    hit();
    play(0.5);
    expect(level.owl.away).toBe(true);
    level.player.teleport(new Vector3(0, 0, owl.leash));
    play(3);
    expect(level.owl.away).toBe(false);
  });

  it('does not raise your combo by itself', () => {
    build([{ kind: 'tallClock', at: [0, 0, -9] }]);
    level.player.armor = ['owl'];
    play(0.1);
    hit();
    const landed: string[] = [];
    level.combat.battlefield.scorer = { landed: (move) => landed.push(move), hurt: () => {} };
    play(3);
    expect(landed).toEqual([]);
  });
});

describe('steam skates', () => {
  const RUN = { forward: 1, sprint: true };
  /** Runs, and then slides until it is over. Returns the seconds and the way. */
  const slide = () => {
    play(1, RUN);
    const from = level.player.position.clone();
    play(0.05, { ...RUN, crouch: true });
    expect(level.player.sliding).toBe(true);
    const seconds = play(15, { ...RUN, crouch: true }, () => !level.player.sliding);
    return { seconds, way: level.player.position.distanceTo(from) };
  };

  it('make slides last twice as long', () => {
    build();
    level.player.teleport(new Vector3(0, 0, 95));
    const usual = slide();
    build();
    level.player.teleport(new Vector3(0, 0, 95));
    level.player.armor = ['skates'];
    const long = slide();
    expect(long.seconds / usual.seconds).toBeCloseTo(skates.slide, 1);
    expect(long.way).toBeGreaterThan(usual.way * 1.8);
  });

  it('leave steam behind that burns enemies, and is gone after a while', () => {
    build([{ kind: 'tallClock', at: [0.9, 0, -14] }]);
    level.player.armor = ['skates'];
    const [clock] = level.enemies.machines;
    play(0.6, RUN);
    expect(level.steamTrail.clouds).toHaveLength(0);
    play(1.2, { ...RUN, crouch: true });
    expect(level.steamTrail.clouds.length).toBeGreaterThan(5);
    expect(level.player.position.z).toBeLessThan(-16);
    play(1);
    expect(clock.health.max - clock.health.current).toBeGreaterThanOrEqual(2 * skates.damage);
    play(skates.time + 0.1);
    expect(level.steamTrail.clouds).toHaveLength(0);
  });

  it('leave none without the skates', () => {
    build();
    play(0.6, RUN);
    play(1, { ...RUN, crouch: true });
    expect(level.steamTrail.clouds).toHaveLength(0);
  });
});

describe('anvil boots', () => {
  /** Falls from this high and slams. Returns the event of the slam. */
  const slamFrom = (height: number) => {
    level.player.teleport(new Vector3(0, height, 0));
    level.combat.events.take();
    let radius = 0;
    play(0.05);
    play(4, { crouch: true }, () => {
      const slam = level.combat.events.take().find((event) => event.type === 'groundSlam');
      if (slam?.type === 'groundSlam') radius = slam.radius;
      return radius > 0;
    });
    return radius;
  };
  const damageFrom = (height: number, armor: 'anvil' | null) => {
    build([{ kind: 'tallClock', at: [0.9, 0, 0] }]);
    level.player.armor = armor ? [armor] : [];
    const [clock] = level.enemies.machines;
    const radius = slamFrom(height);
    play(0.05);
    return { damage: clock.health.max - clock.health.current, radius };
  };

  it('hit harder and wider the higher you fall from', () => {
    const [low, middle, high, higher] = [1.4, 6, 12.5, 25].map((height) => damageFrom(height, 'anvil'));
    const { slam } = tuning.playerTuning;
    expect(low.radius).toBeCloseTo(slam.radius, 1);
    expect(middle.radius).toBeGreaterThan(low.radius + 0.5);
    expect(high.radius).toBeCloseTo(anvil.radius[1], 1);
    expect(higher.radius).toBe(anvil.radius[1]);
    expect(middle.damage).toBeGreaterThan(low.damage * 1.5);
    expect(high.damage).toBeGreaterThan(low.damage * 4);
    expect(high.damage).toBeLessThanOrEqual(anvil.damage[1]);
  });

  it('change nothing if you do not wear them', () => {
    const [low, high] = [2, 12.5].map((height) => damageFrom(height, null));
    expect(high.radius).toBe(low.radius);
    expect(high.damage).toBeCloseTo(low.damage, 0);
  });
});
