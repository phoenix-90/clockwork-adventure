import { Vector3 } from 'three';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { WEAPON_IDS, type ArsenalTuning } from '../src/combat/Arsenal';
import { NO_BUTTONS, type WeaponButtons } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import type { EnemiesTuning } from '../src/enemies/Enemies';
import { Level, type LevelTuning } from '../src/level/Level';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { drinkPose } from '../src/player/drinkPose';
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
const { most, heal, drinkTime } = tuning.playerTuning.potions;
const { price, perLevel } = tuning.shopTuning.potion;
const ATTACK: WeaponButtons = { ...NO_BUTTONS, attack: true };

describe('healing potions', () => {
  let progress: Progress;
  let level: Level;

  beforeAll(() => PhysicsWorld.prepare());

  /** The player stands in front of a wall that the hook can reach. */
  const enter = (more: Partial<RoomFile> = {}) => {
    const boxes = [
      { at: [0, -1, 0], size: [60, 1, 60], material: 'iron' },
      { at: [0, 0, 10], size: [20, 10, 1], material: 'iron' },
    ];
    const room = { name: 'Test', spawn: { at: [0, 0, 0], yaw: 0 }, killHeight: -8, boxes, ...more };
    level = new Level(completeRoom(room as unknown as RoomFile), tuning, progress);
    level.player.armor = ['grapple'];
  };
  beforeEach(() => {
    progress = new Progress(tuning.rewardsTuning.levels, () => ({ potions: most, cogs: 0 }));
    enter();
  });

  const wait = (seconds: number, buttons: WeaponButtons = NO_BUTTONS, hookFire = false, forward = 0) => {
    const aim = { origin: new Vector3(0, 1.6, 0), direction: new Vector3(0, 0, 1) };
    const intent = { forward, right: 0, yaw: 0, sprint: false, slowdown: 0, crouch: false, jump: false };
    for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
      level.step(STEP_SECONDS, { ...intent, hookFire, hookReel: false, aim }, buttons);
    }
  };
  const drinkUp = () => {
    expect(level.drink()).toBe(null);
    wait(drinkTime + 0.1);
  };

  it('are the ones that were asked for: 3, 50 health, 10 cogs', () => {
    expect({ most, heal, price, perLevel }).toEqual({ most: 3, heal: 50, price: 10, perLevel: 3 });
    expect(progress.potions).toBe(3);
  });

  it('heal at the end of the drink, and are used up then', () => {
    level.health.damage(80);
    expect(level.drink()).toBe(null);
    wait(drinkTime - 0.1);
    expect([level.health.current, progress.potions]).toEqual([20, 3]);
    wait(0.2);
    expect([level.health.current, progress.potions]).toEqual([70, 2]);
    expect(level.drinking.active).toBe(false);
  });

  it('never heal above the maximum', () => {
    level.health.damage(10);
    drinkUp();
    expect(level.health.current).toBe(level.health.max);
  });

  it('are not wasted: at full health, or twice at once', () => {
    expect(level.drink()).toBe('healthy');
    level.health.damage(90);
    expect(level.drink()).toBe(null);
    expect(level.drink()).toBe('drinking');
    wait(drinkTime * 3);
    expect(progress.potions).toBe(2);
  });

  it('run out', () => {
    level.health.damage(99);
    progress.potions = 1;
    drinkUp();
    expect(level.drink()).toBe('empty');
  });

  it('do not save who dies while drinking', () => {
    level.health.damage(50);
    level.drink();
    wait(0.5);
    level.health.damage(999);
    wait(drinkTime);
    expect(level.lost).toBe(true);
  });

  it.each(WEAPON_IDS)('keep you from attacking with the %s until they are empty', (weapon) => {
    const { arsenal, events } = level.combat;
    arsenal.carried = ['sword', weapon === 'sword' ? 'rifle' : weapon];
    arsenal.currentId = weapon;
    const attacks = () => events.take().filter(({ type }) => ['swing', 'shot', 'lightning', 'hammerSwings', 'blast', 'sawFlies', 'chainSwings', 'bulletFlies', 'bombFlies', 'wrenchSwings', 'steamBlasts', 'arrowFlies', 'umbrellaStabs', 'drillStarts', 'scrapFlies', 'punches', 'waveFlies'].includes(type)).length + Number(arsenal.thrower.fuel < 1);
    // A tap, because the rifle shoots when you let go.
    const attack = () => {
      wait(0.2, ATTACK);
      wait(0.1);
    };
    level.health.damage(50);
    level.drink();
    for (let i = 0; i < 3; i++) attack();
    expect(level.drinking.active).toBe(true);
    expect(attacks()).toBe(0);
    wait(drinkTime);
    attack();
    expect(attacks()).toBeGreaterThan(0);
  });

  it('stop a block and a reload', () => {
    const { arsenal } = level.combat;
    level.health.damage(50);
    wait(0.2, { ...NO_BUTTONS, secondary: true });
    expect(arsenal.sword.blocking).toBe(true);
    level.drink();
    wait(0.2, { ...NO_BUTTONS, secondary: true });
    expect(arsenal.sword.blocking).toBe(false);
    wait(drinkTime);

    level.health.damage(50);
    arsenal.currentId = 'rifle';
    arsenal.rifle.charge = 0;
    wait(STEP_SECONDS, { ...NO_BUTTONS, reload: true });
    wait(0.3);
    level.drink();
    const { charge } = arsenal.rifle;
    expect(charge).toBeGreaterThan(0);
    wait(drinkTime + 0.2, { ...NO_BUTTONS });
    expect([arsenal.rifle.reloading, arsenal.rifle.charge]).toEqual([false, charge]);
  });

  it('let you walk, but not use the hook', () => {
    level.health.damage(50);
    level.drink();
    wait(0.5, NO_BUTTONS, true, 1);
    expect(level.player.hook.phase).toBe('stowed');
    expect(level.player.position.length()).toBeGreaterThan(1);
  });

  it('wait until you let go of the hook', () => {
    level.health.damage(50);
    wait(0.8, NO_BUTTONS, true);
    expect(level.player.hook.phase).toBe('attached');
    expect(level.drink()).toBe('hooked');
  });

  describe('in the shop', () => {
    it('cost cogs, and you never carry more than 3', () => {
      progress.cogs = 25;
      expect(level.buyPotion()).toBe('full');
      progress.potions = 0;
      expect([level.buyPotion(), level.buyPotion(), level.buyPotion()]).toEqual([null, null, 'poor']);
      expect(progress).toMatchObject({ cogs: 5, potions: 2 });
      progress.cogs = 100;
      expect([level.buyPotion(), level.buyPotion()]).toEqual([null, 'full']);
      expect(progress).toMatchObject({ cogs: 90, potions: 3 });
    });

    it('are sold out after 3 in a level, and there again in the next', () => {
      progress.cogs = 100;
      for (let i = 0; i < perLevel; i++) {
        progress.potions = 0;
        expect(level.buyPotion()).toBe(null);
      }
      progress.potions = 0;
      expect(level.buyPotion()).toBe('soldOut');
      enter();
      expect(level.buyPotion()).toBe(null);
      expect(progress).toMatchObject({ cogs: 60, potions: 1 });
    });

    it('are free where there are no cogs, and never sold out', () => {
      enter({ noCogs: true });
      for (let i = 0; i < perLevel + 2; i++) {
        progress.potions = most - 1;
        expect(level.buyPotion()).toBe(null);
      }
      expect(level.buyPotion()).toBe('full');
      expect(progress.cogs).toBe(0);
    });
  });

  it('come along to the next level, and are 3 again in a new round', () => {
    progress.potions = 1;
    enter();
    expect(progress.potions).toBe(1);
    progress.reset();
    expect(progress.potions).toBe(3);
  });

  it('are put away when the level starts again', () => {
    level.health.damage(50);
    level.drink();
    level.restart();
    expect(level.drinking.active).toBe(false);
  });
});

describe('the drinking animation', () => {
  it('starts and ends with the hand at the belt and the weapon up', () => {
    for (const share of [0, 1]) expect(drinkPose(share)).toMatchObject({ raised: 0, tipped: 0, lowered: 0 });
    expect(drinkPose(0)).toMatchObject({ fetched: false, drained: 0, opened: 0 });
    expect(drinkPose(1)).toMatchObject({ fetched: true, drained: 1, opened: 1 });
  });

  it('opens the bottle before it is at the mouth, and only empties it there', () => {
    for (let share = 0; share <= 1; share += 0.01) {
      const { opened, tipped, drained } = drinkPose(share);
      if (tipped > 0.5) expect(opened).toBe(1);
      if (drained > 0 && drained < 1) expect(tipped).toBeGreaterThan(0.7);
    }
  });
});
