import { Vector3 } from 'three';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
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
const { watch, mirrors, engine, gloves } = tuning.playerTuning.armor;

let level: Level;

beforeAll(() => PhysicsWorld.prepare());
beforeEach(() => {
  const boxes = [{ at: [0, -1, 0], size: [200, 1, 200], material: 'iron' }];
  const room = { name: 'Test', spawn: { at: [0, 0, 0], yaw: 0 }, killHeight: -8, boxes };
  level = new Level(completeRoom(room as unknown as RoomFile), tuning, new Progress(tuning.rewardsTuning.levels));
  level.physics.step();
});

/** `jump` and `watch` only count in the first step. Stops early when `until` returns true. Returns the seconds it took. */
function play(seconds: number, wanted: Partial<PlayerIntent> = {}, until?: () => boolean, buttons: WeaponButtons = NO_BUTTONS): number {
  const steps = Math.round(seconds / STEP_SECONDS);
  for (let i = 0; i < steps; i++) {
    const aim = { origin: level.player.eyes, direction: new Vector3(0, 0, -1) };
    const still = { forward: 0, right: 0, yaw: 0, sprint: false, slowdown: 0, crouch: false, jump: false, hookFire: false, hookReel: false, aim };
    level.step(STEP_SECONDS, { ...still, ...wanted, ...(i > 0 && { jump: false, watch: false }) }, buttons);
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
function shootAtPlayer(damage = 10): void {
  const { chest } = level.player;
  level.combat.bolts.shoot({
    origin: chest.clone().add(new Vector3(0, 0, -6)), direction: new Vector3(0, 0, 1), speed: 30, range: 30, hits: 'player',
    strike: { damage, knockback: 1, color: '#ffffff' },
  });
}

describe('slow watch', () => {
  const pace = () => level.enemies.pace.others;

  it(`slows everyone for ${watch.time} seconds, bosses only a little`, () => {
    build();
    level.player.armor = ['watch'];
    play(0.3);
    play(watch.time - 0.1, { watch: true });
    expect(pace()).toBeCloseTo(1 / 3, 2);
    expect(level.combat.bolts.enemyPace).toBeCloseTo(1 / 3, 2);
    expect(level.enemies.pace.bosses).toBe(watch.bossPace);
    play(0.2);
    expect(pace()).toBe(1);
    expect(level.combat.bolts.enemyPace).toBe(1);
    expect(heard()).toEqual(expect.arrayContaining(['watchStarts', 'watchEnds']));
  });

  it('has to wind up before you can use it again', () => {
    build();
    level.player.armor = ['watch'];
    play(watch.time + 0.1, { watch: true });
    play(watch.wait - 1);
    play(0.1, { watch: true });
    expect(pace()).toBe(1);
    play(1.2);
    expect(heard()).toContain('watchReady');
    play(0.1, { watch: true });
    expect(pace()).toBeLessThan(1);
  });

  it('makes an enemy and its shots slower, but not you and yours', () => {
    const way = (slow: boolean, hits: 'player' | 'enemies') => {
      build();
      level.player.armor = ['watch'];
      play(0.1, { watch: slow });
      level.combat.bolts.shoot({ origin: new Vector3(20, 5, 0), direction: new Vector3(0, 0, -1), speed: 30, range: 90, hits, strike: { damage: 1, knockback: 0, color: '#ffffff' } });
      play(1);
      return level.combat.bolts.flying[0].travelled;
    };
    expect(way(true, 'player') / way(false, 'player')).toBeCloseTo(1 / 3, 1);
    expect(way(true, 'enemies')).toBeCloseTo(way(false, 'enemies'), 1);

    const walked = (slow: boolean) => {
      build([{ kind: 'spider', at: [0, 0, -14] }]);
      level.player.armor = ['watch'];
      const [spider] = level.enemies.machines;
      spider.takeHit(0, new Vector3());
      play(0.05, { watch: slow });
      const from = spider.position.clone();
      play(1);
      return spider.position.distanceTo(from);
    };
    expect(walked(false)).toBeGreaterThan(1);
    expect(walked(true) / walked(false)).toBeLessThan(0.55);
  });

  it('does nothing if you do not wear it, and stops after a restart', () => {
    build();
    play(0.1, { watch: true });
    expect(pace()).toBe(1);
    level.player.armor = ['watch'];
    play(0.1, { watch: true });
    expect(pace()).toBeLessThan(1);
    level.restart();
    expect(pace()).toBe(1);
    expect(level.watch.ready).toBe(true);
  });
});

describe('mirror plates', () => {
  it('send a shot back at the shooter, and it does not hurt you', () => {
    build([{ kind: 'drone', at: [0, 2, -9] }]);
    level.player.armor = ['mirrors'];
    const [drone] = level.enemies.machines;
    const { max } = drone.health;
    shootAtPlayer(10);
    play(1, {}, () => drone.health.current < max);
    expect(level.health.current).toBe(level.health.max);
    expect(drone.health.current).toBe(max - 10 * mirrors.times);
    expect(heard()).toContain('mirrorsFlash');
    expect(level.combo.active).toBe(true);
  });

  it(`do so once in ${mirrors.wait} seconds`, () => {
    build();
    level.player.armor = ['mirrors'];
    shootAtPlayer();
    play(0.5);
    shootAtPlayer();
    play(0.5);
    expect(level.health.current).toBe(level.health.max - 10);
    play(mirrors.wait);
    expect(heard()).toContain('mirrorsReady');
    const { current } = level.health;
    shootAtPlayer();
    play(0.5);
    expect(level.health.current).toBeGreaterThanOrEqual(current);
  });

  it('do not help against blows, and only if you wear them', () => {
    build();
    level.player.armor = ['mirrors'];
    const { chest } = level.player;
    level.combat.battlefield.hurtPlayer(10, new Vector3(), chest, chest.clone().add(new Vector3(0, 0, -1)));
    expect(level.health.current).toBe(level.health.max - 10);
    expect(level.mirrors.ready).toBe(true);
    level.player.armor = [];
    shootAtPlayer();
    play(0.5);
    expect(level.health.current).toBe(level.health.max - 20);
  });
});

describe('pressure engine', () => {
  const strength = () => level.combat.battlefield.player?.strength;
  const [least, most] = engine.bonus;

  it('makes you stronger with your combo rank', () => {
    build();
    level.player.armor = ['engine'];
    expect(strength()).toBeCloseTo(1 + least);
    const kinds = ['sword', 'zap', 'smash', 'saw', 'ram', 'mirror', 'soundWave', 'scrap'] as const;
    for (let i = 0; i < 400 && level.combo.height < 1; i++) level.combo.landed(kinds[i % kinds.length]);
    expect(level.combo.height).toBe(1);
    expect(strength()).toBeCloseTo(1 + most);
    play(0.05);
    expect(heard()).toContain('pressureRises');
    level.combo.hurt();
    expect(strength()).toBeLessThan(1 + most);
    expect(strength()).toBeGreaterThan(1 + least);
  });

  it('works together with the gloves, and does nothing if you do not wear it', () => {
    build();
    expect(strength()).toBe(1);
    level.player.armor = ['gloves', 'engine'];
    expect(strength()).toBeCloseTo(gloves.damage * (1 + least));
  });
});
