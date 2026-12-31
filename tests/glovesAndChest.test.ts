import { Vector3 } from 'three';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import type { Hittable } from '../src/combat/Battlefield';
import { NO_BUTTONS } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import type { EnemiesTuning } from '../src/enemies/Enemies';
import { Level, type LevelTuning } from '../src/level/Level';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import type { PlayerTuning } from '../src/player/PlayerController';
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
const { slam, pitDamage } = tuning.playerTuning;

let level: Level;
/** What a machine in front of the player was hit with. */
let taken: number[];
let machine: Hittable;

beforeAll(() => PhysicsWorld.prepare());
beforeEach(() => {
  const boxes = [{ at: [0, -1, 0], size: [20, 1, 20], material: 'iron' }];
  const room = { name: 'Test', spawn: { at: [0, 0, 0], yaw: 0 }, killHeight: -8, boxes };
  level = new Level(completeRoom(room as unknown as RoomFile), tuning, new Progress(tuning.rewardsTuning.levels));
  taken = [];
  const hitBox = level.physics.addHitBox(new Vector3(1, 1, 1));
  hitBox.moveTo(new Vector3(0, 1, -2));
  machine = { hitBox, alive: true, isMachine: true, takeHit: (damage) => void taken.push(damage) };
  level.combat.battlefield.add(machine);
  level.physics.step();
});

const wait = (seconds: number) => {
  const aim = { origin: new Vector3(0, 1.6, 0), direction: new Vector3(0, 0, -1) };
  const intent = { forward: 0, right: 0, yaw: 0, sprint: false, slowdown: 0, crouch: false, jump: false, hookFire: false, hookReel: false, aim };
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) level.step(STEP_SECONDS, intent, NO_BUTTONS);
};

describe('power gloves', () => {
  const STRIKE = { damage: 25, color: '#ffffff', knockback: 3 };
  const strikeOnce = () => {
    taken = [];
    level.combat.battlefield.strike(STRIKE, new Vector3(0, 1, -1.5), new Vector3(0, 0, -1), machine);
    return taken;
  };

  it('do 20% more damage, only while you wear them', () => {
    expect(strikeOnce()).toEqual([25]);
    level.player.armor = ['grapple', 'gloves'];
    expect(strikeOnce()).toEqual([30]);
    level.player.armor = ['grapple'];
    expect(strikeOnce()).toEqual([25]);
  });

  it('count for shots, blows and the ground slam', () => {
    const { battlefield } = level.combat;
    const attack = () => {
      taken = [];
      battlefield.hitAlong(new Vector3(0, 1, 0), new Vector3(0, 0, -1), 5, STRIKE, 'enemies');
      battlefield.hitArc(new Vector3(0, 1, 0), new Vector3(0, 0, -1), 3, 90, STRIKE);
      battlefield.slam(new Vector3(), slam);
      return taken;
    };
    const without = attack();
    expect(without).toHaveLength(3);
    level.player.armor = ['gloves'];
    attack().forEach((damage, i) => expect(damage).toBeCloseTo(without[i] * 1.2));
  });

  it('do not make explosions and fire stronger, which are not your attacks', () => {
    level.player.armor = ['gloves'];
    level.combat.battlefield.burn(machine.hitBox, 10, new Vector3());
    expect(taken).toEqual([10]);
  });

  it('leave the damage of the secret code as it is', () => {
    level.player.armor = ['gloves'];
    level.strengthen({ health: 999, damage: 999, attackSpeed: 3, mechDamage: 333333 });
    expect(strikeOnce()).toEqual([999]);
  });

  it('save a hit against a drone: 3 of the sword instead of 4', () => {
    const { health } = tuning.enemiesTuning.drone;
    const { damage } = tuning.arsenalTuning.sword.swing;
    expect(Math.ceil(health / damage)).toBe(4);
    expect(Math.ceil(health / (damage * tuning.playerTuning.armor.gloves.damage))).toBe(3);
  });
});

describe('chest plate', () => {
  const beHit = (damage: number, push = new Vector3()) => {
    const before = level.health.current;
    level.combat.battlefield.hurtPlayer(damage, push, new Vector3(0, 1, 0), new Vector3(0, 1, -1));
    return before - level.health.current;
  };
  const fall = () => {
    const before = level.health.current;
    level.player.teleport(new Vector3(0, -9, 0));
    wait(STEP_SECONDS);
    expect(level.player.position.y).toBeGreaterThan(-1);
    return before - level.health.current;
  };

  it('stops 20% of every hit, only while you wear it', () => {
    expect(beHit(20)).toBe(20);
    level.player.armor = ['chest', 'boots'];
    expect(beHit(20)).toBeCloseTo(16);
    level.player.armor = [];
    expect(beHit(20)).toBe(20);
  });

  it('softens a fall into a pit too', () => {
    expect(fall()).toBe(pitDamage);
    level.player.armor = ['chest'];
    expect(fall()).toBeCloseTo(20);
  });

  it('counts for explosions', () => {
    const blast = { damage: 30, enemyDamage: 0, radius: 4, push: 0 };
    const explode = () => {
      const before = level.health.current;
      level.combat.battlefield.explode(new Vector3(0, 1, 1), blast);
      return before - level.health.current;
    };
    const without = explode();
    expect(without).toBeGreaterThan(0);
    level.player.armor = ['chest'];
    expect(explode()).toBeCloseTo(without * 0.8);
  });

  it('also counts for what gets through a block', () => {
    level.player.armor = ['chest'];
    level.combat.battlefield.guard = { damageTaken: 2, catches: (from) => from };
    expect(beHit(20)).toBeCloseTo(1.6);
  });

  it('does not stop the push', () => {
    level.player.armor = ['chest'];
    beHit(10, new Vector3(6, 0, 0));
    expect(level.player.velocity.x).toBeCloseTo(6);
  });

  it('lets you survive 6 bites of a spider instead of 4', () => {
    const { damage } = tuning.enemiesTuning.spider.bite;
    const survived = () => {
      level.health.refill();
      let bites = 0;
      while (!level.lost) {
        beHit(damage);
        bites++;
      }
      return bites - 1;
    };
    expect(survived()).toBe(4);
    level.player.armor = ['chest'];
    expect(survived()).toBe(6);
  });
});

it('the shops say what the gloves and the chest plate really do', () => {
  const textOf = (id: string) => tuning.shopTuning.armor.find(({ armor }) => armor === id)!.text;
  const { gloves, chest } = tuning.playerTuning.armor;
  expect(textOf('gloves')).toContain(`${Math.round((gloves.damage - 1) * 100)}% more`);
  expect(textOf('chest')).toContain(`${Math.round((1 - chest.damageTaken) * 100)}% less`);
});
