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
import { completeRoom, type RoomFile } from '../src/world/roomData';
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
const { ram, heart, cloak } = tuning.playerTuning.armor;

let level: Level;

beforeAll(() => PhysicsWorld.prepare());
beforeEach(() => {
  const boxes = [{ at: [0, -1, 0], size: [200, 1, 200], material: 'iron' }];
  const room = { name: 'Test', spawn: { at: [0, 0, 0], yaw: 0 }, killHeight: -8, boxes };
  level = new Level(completeRoom(room as unknown as RoomFile), tuning, new Progress(tuning.rewardsTuning.levels));
  level.physics.step();
});

/** `jump` and `cloak` only count in the first step. Stops early when `until` returns true. Returns the seconds it took. */
function play(seconds: number, wanted: Partial<PlayerIntent> = {}, until?: () => boolean, buttons: WeaponButtons = NO_BUTTONS): number {
  const steps = Math.round(seconds / STEP_SECONDS);
  for (let i = 0; i < steps; i++) {
    const aim = { origin: level.player.eyes, direction: new Vector3(0, 0, -1) };
    const still = { forward: 0, right: 0, yaw: 0, sprint: false, slowdown: 0, crouch: false, jump: false, hookFire: false, hookReel: false, aim };
    level.step(STEP_SECONDS, { ...still, ...wanted, ...(i > 0 && { jump: false, cloak: false }) }, buttons);
    if (until?.()) return (i + 1) * STEP_SECONDS;
  }
  return seconds;
}
const RUN = { forward: 1, sprint: true };
const heard = () => level.combat.events.take().map(({ type }) => type);

describe('ram shoulders', () => {
  let hits: { damage: number; push: Vector3 }[];

  function addMachine(at: Vector3, small?: boolean): void {
    const hitBox = level.physics.addHitBox(new Vector3(1, 1, 1));
    hitBox.moveTo(at);
    const takeHit = (damage: number, push: Vector3) => void hits.push({ damage, push: push.clone() });
    const machine: Hittable = { hitBox, alive: true, isMachine: true, small, takeHit };
    level.combat.battlefield.add(machine);
    level.physics.step();
  }

  beforeEach(() => {
    hits = [];
    level.player.armor = ['ram'];
    play(0.3);
  });

  it('hurt whoever you sprint into, and knock them the way you run', () => {
    addMachine(new Vector3(0, 1, -12));
    heard();
    play(0.95, RUN);
    expect(hits).toHaveLength(1);
    expect(hits[0].damage).toBe(ram.damage);
    expect(hits[0].push.z).toBeLessThan(-ram.knockback * 0.9);
    expect(heard()).toContain('ramHits');
  });

  it('only make big ones stumble', () => {
    addMachine(new Vector3(0, 1, -12), false);
    play(0.95, RUN);
    expect(hits).toHaveLength(1);
    expect(hits[0].damage).toBe(ram.damage);
    expect(hits[0].push.length()).toBeLessThan(ram.knockback * 0.4);
  });

  it('work in a dash too', () => {
    level.player.armor = ['ram', 'legs'];
    addMachine(new Vector3(0, 1, -4));
    play(0.15, { dash: true });
    expect(hits).toHaveLength(1);
  });

  it('do nothing if you walk, do not wear them, or run past', () => {
    addMachine(new Vector3(0, 1, -8));
    play(1.2, { forward: 1 });
    level.player.teleport(new Vector3());
    level.player.armor = ['boots'];
    play(1, RUN);
    level.player.armor = ['ram'];
    level.player.teleport(new Vector3(4, 0, 0));
    play(1, RUN);
    expect(hits).toEqual([]);
  });
});

describe('spare heart', () => {
  const hurt = (damage: number) => {
    const { chest } = level.player;
    level.combat.battlefield.hurtPlayer(damage, new Vector3(), chest, chest.clone().setZ(-2));
  };

  beforeEach(() => {
    level.player.armor = ['heart'];
    play(0.3);
    heard();
  });

  it('gets you back up once', () => {
    hurt(1000);
    expect(level.lost).toBe(false);
    expect(level.health.current).toBe(heart.health);
    expect(heard()).toContain('heartBeats');
    hurt(1000);
    expect(level.health.current).toBe(heart.health);
    play(heart.safeTime + 0.1);
    hurt(1000);
    expect(level.lost).toBe(true);
  });

  it('beats again in the next round', () => {
    hurt(1000);
    level.restart();
    expect(level.heart.used).toBe(false);
    hurt(1000);
    expect(level.lost).toBe(false);
  });

  it('does nothing if you do not wear it, or are only hurt', () => {
    hurt(10);
    expect(level.heart.used).toBe(false);
    level.player.armor = [];
    hurt(1000);
    expect(level.lost).toBe(true);
  });

  it('saves you from a pit as well', () => {
    level.health.current = 1;
    level.player.teleport(new Vector3(150, 0, 0));
    play(6, {}, () => level.heart.used);
    expect(level.health.current).toBe(heart.health);
    expect(level.player.position.x).toBeLessThan(100);
  });
});

describe('shadow cloak', () => {
  const hidden = () => level.combat.battlefield.playerIsHidden;

  beforeEach(() => {
    level.player.armor = ['cloak'];
    play(0.3);
    heard();
  });

  it(`hides you for ${cloak.time} seconds`, () => {
    play(cloak.time - 0.1, { cloak: true });
    expect(hidden()).toBe(true);
    play(0.2);
    expect(hidden()).toBe(false);
    expect(heard().filter((type) => type.startsWith('cloak'))).toEqual(['cloakCloses', 'cloakOpens']);
  });

  it('can be used again after a while', () => {
    play(cloak.time + 0.1, { cloak: true });
    play(cloak.wait - 1);
    play(0.1, { cloak: true });
    expect(hidden()).toBe(false);
    play(1.2);
    expect(heard()).toContain('cloakReady');
    play(0.1, { cloak: true });
    expect(hidden()).toBe(true);
  });

  it('ends when you attack, but not when you block', () => {
    level.combat.arsenal.carried = ['sword', 'rifle'];
    level.combat.arsenal.currentId = 'sword';
    play(0.5, { cloak: true });
    play(0.5, {}, undefined, { ...NO_BUTTONS, secondary: true });
    expect(hidden()).toBe(true);
    play(0.1, {}, undefined, { ...NO_BUTTONS, attack: true });
    expect(hidden()).toBe(false);
  });

  it('does nothing if you do not wear it, and ends when you take it off or restart', () => {
    level.player.armor = [];
    play(0.1, { cloak: true });
    expect(hidden()).toBe(false);
    level.player.armor = ['cloak'];
    play(0.1, { cloak: true });
    level.player.armor = [];
    play(0.1);
    expect(hidden()).toBe(false);
    level.cloak.reset();
    level.player.armor = ['cloak'];
    play(0.1, { cloak: true });
    level.restart();
    expect(hidden()).toBe(false);
    expect(level.cloak.ready).toBe(true);
  });
});
