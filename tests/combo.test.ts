import { Vector3 } from 'three';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import type { Move } from '../src/combat/Battlefield';
import { Combo } from '../src/combat/Combo';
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
import { completeRoom, type EnemyPlacement, type RoomFile } from '../src/world/roomData';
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
const rules = tuning.rewardsTuning.combo;

describe('the combo meter', () => {
  let combo: Combo;
  beforeEach(() => {
    combo = new Combo(rules);
  });
  const wait = (seconds: number, each: () => void = () => {}) => {
    for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
      combo.step(STEP_SECONDS);
      each();
    }
  };
  /** Does these attacks one after the other, again and again. Returns how many it takes to get to a rank. */
  const attacksUntil = (rank: string, ...moves: Move[]) => {
    for (let count = 1; count < 500; count++) {
      wait(0.4);
      combo.landed(moves[(count - 1) % moves.length]);
      if (combo.rank.name === rank) return count;
    }
    return Infinity;
  };

  it('goes from D to S, with more cogs for each rank', () => {
    expect(rules.ranks.map(({ name }) => name)).toEqual(['D', 'C', 'B', 'A', 'S']);
    expect([combo.active, combo.rank.name]).toEqual([false, 'D']);
    const cogs = rules.ranks.map(({ name }) => {
      if (name !== 'D') attacksUntil(name, 'sword', 'quickShot', 'groundSlam', 'hookPull');
      return [combo.cogsFor(5), combo.cogsFor(10)];
    });
    expect(cogs).toEqual([[5, 10], [6, 12], [7, 14], [8, 16], [10, 20]]);
  });

  it('gets to S much sooner when you mix your attacks', () => {
    const mixed = attacksUntil('S', 'sword', 'quickShot', 'groundSlam');
    combo.reset();
    const same = attacksUntil('S', 'sword');
    expect(mixed).toBeLessThan(20);
    expect(same).toBeGreaterThan(mixed * 3);
  });

  it('gives a little for everyone else that the same attack hits, without counting as a repeat', () => {
    combo.landed('smash');
    const alone = combo.fill;
    combo.reset();
    combo.landed('smash');
    combo.landed('sword');
    const next = combo.fill;
    combo.reset();
    combo.landed('sword');
    combo.landed('sword');
    combo.landed('sword');
    const { points } = rules;
    expect(alone).toBeCloseTo(points.smash / rules.ranks[0].size);
    expect(next).toBeGreaterThan(0);
    expect(combo.fill).toBeCloseTo((points.sword * (1 + 2 * rules.crowdShare)) / rules.ranks[0].size);
  });

  it('stays for a while without a hit, and then drops to nothing', () => {
    attacksUntil('B', 'sword', 'quickShot', 'groundSlam');
    const { fill } = combo;
    wait(rules.wait - 0.1);
    expect([combo.rank.name, combo.fill, combo.dropping]).toEqual(['B', fill, false]);
    wait(1);
    expect(combo.dropping).toBe(true);
    wait(20);
    expect([combo.rank.name, combo.active, combo.dropping]).toEqual(['D', false, false]);
  });

  it('does not drop while you move quickly, but does not rise either', () => {
    attacksUntil('B', 'sword', 'quickShot', 'groundSlam');
    const { fill } = combo;
    wait(20, () => combo.holdOn());
    expect([combo.rank.name, combo.fill]).toEqual(['B', fill]);
    wait(rules.moveWait - 0.1);
    expect(combo.dropping).toBe(false);
    wait(0.3);
    expect(combo.dropping).toBe(true);
  });

  it('loses one rank for a hit, and no further one right after it', () => {
    attacksUntil('A', 'sword', 'quickShot', 'groundSlam');
    combo.hurt();
    combo.hurt();
    expect(combo.rank.name).toBe('B');
    wait(rules.mercy + 0.1);
    combo.hurt();
    expect(combo.rank.name).toBe('C');
    wait(rules.mercy + 0.1);
    combo.hurt();
    wait(rules.mercy + 0.1);
    combo.hurt();
    expect([combo.rank.name, combo.active]).toEqual(['D', false]);
  });
});

describe('a combo in a level', () => {
  let level: Level;
  let moves: Move[];

  beforeAll(() => PhysicsWorld.prepare());

  const setUp = (more: Partial<RoomFile> = {}) => {
    const floor = { at: [0, -1, 0], size: [80, 1, 80], material: 'iron' };
    const room = { name: 'Test', spawn: { at: [0, 0, 0], facing: 0 }, killHeight: -8, boxes: [floor], ...more };
    level = new Level(completeRoom(room as unknown as RoomFile), tuning, new Progress(tuning.rewardsTuning.levels));
    level.player.armor = ['grapple'];
    moves = [];
    const { combo } = level;
    const landed = combo.landed.bind(combo);
    combo.landed = (move) => {
      moves.push(move);
      landed(move);
    };
  };
  const play = (seconds: number, buttons: Partial<WeaponButtons> = {}, intent: Partial<PlayerIntent> = {}) => {
    for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
      const origin = level.player.eyes;
      const target = level.enemies.machines[0]?.middle ?? new Vector3(0, 1.6, -9);
      const aim = { origin, direction: target.sub(origin).normalize() };
      const still = { forward: 0, right: 0, yaw: 0, sprint: false, slowdown: 0, crouch: false, jump: false, hookFire: false, hookReel: false };
      level.step(STEP_SECONDS, { ...still, aim, ...intent }, { ...NO_BUTTONS, ...buttons });
    }
  };
  const spider: EnemyPlacement = { kind: 'spider', at: [0, 0, -2.2] };
  /** Fights back otherwise, and that costs a rank. */
  const freeze = () => level.enemies.spiders[0].shock({ small: 9, big: 9 }, new Vector3());

  it.each([
    ['sword', 'sword', { attack: true }, 0.3],
    ['rifle', 'quickShot', { attack: true }, 0.05],
    ['gauntlet', 'zap', { attack: true }, 0.05],
    ['gauntlet', 'shock', { secondary: true }, 0.05],
    ['hammer', 'smash', { attack: true }, 0.6],
    ['cannon', 'oneBarrel', { attack: true }, 0.05],
    ['cannon', 'bothBarrels', { secondary: true }, 0.05],
    ['saws', 'saw', { attack: true }, 0.05],
    ['chain', 'chain', { attack: true }, 0.4],
    ['chain', 'chainPull', { secondary: true }, 0.05],
    ['revolver', 'revolver', { attack: true }, 0.05],
  ] as const)('knows the %s by its attack "%s"', (weapon, move, buttons, seconds) => {
    setUp({ enemies: [spider] });
    level.combat.arsenal.carried = [weapon, weapon === 'sword' ? 'rifle' : 'sword'];
    level.combat.arsenal.currentId = weapon;
    freeze();
    play(0.3);
    play(seconds, buttons);
    play(0.3);
    expect(moves[0]).toBe(move);
    expect(new Set(moves).size).toBe(1);
    expect(level.combo.active).toBe(true);
  });

  it('knows slams, the rocket and the hook', () => {
    setUp({ enemies: [spider] });
    const { battlefield } = level.combat;
    battlefield.slam(new Vector3(), tuning.playerTuning.slam);
    battlefield.slam(new Vector3(), tuning.playerTuning.slam, 'rocketLands');
    expect(moves).toEqual(['groundSlam', 'rocket']);

    setUp({ enemies: [{ kind: 'drone', at: [0, 2, -12] }] });
    const drone = level.enemies.drones[0];
    const hook = () => {
      const eyes = level.player.eyes;
      play(STEP_SECONDS, {}, { hookFire: true, aim: { origin: eyes, direction: drone.position.clone().sub(eyes).normalize() } });
    };
    for (let i = 0; i < 40 && moves.length === 0; i++) hook();
    expect(moves).toEqual(['hookPull']);
  });

  it('gives nothing for walls, switches and a samurai who stops the hit', () => {
    setUp({
      enemies: [{ kind: 'samurai', at: [0, 0, -2], turn: 0 }],
      switches: [{ name: 'button', kind: 'button', at: [5, 1.5, -2] }],
    });
    const { battlefield } = level.combat;
    const samurai = level.enemies.samurai[0];
    const strike = { damage: 10, color: '#fff', knockback: 1, move: 'sword' } as const;
    const full = samurai.health.current;
    battlefield.strike(strike, new Vector3(0, 1, -2), new Vector3(0, 0, -1));
    battlefield.hitAlong(new Vector3(5, 1.5, 0), new Vector3(0, 0, -1), 5, strike, 'enemies');
    battlefield.strike(strike, samurai.middle, new Vector3(0, 0, -1), samurai);
    expect([samurai.health.current, moves]).toEqual([full, []]);
    battlefield.strike(strike, samurai.middle, new Vector3(0, 0, 1), samurai);
    expect([samurai.health.current, moves]).toEqual([full - 10, ['sword']]);
  });

  it('costs a rank when you are hit, but not when you block', () => {
    setUp();
    const { battlefield } = level.combat;
    const raise = () => {
      level.combo.reset();
      for (const move of ['smash', 'rocket', 'powerShot'] as const) level.combo.landed(move);
      return level.combo.rank.name;
    };
    const front = new Vector3(0, 1, -2);
    const before = raise();
    level.combat.arsenal.currentId = 'sword';
    play(0.1, { secondary: true });
    expect(level.combat.arsenal.sword.blocking).toBe(true);
    expect(battlefield.hurtPlayer(10, new Vector3(), front, front)).toBe(false);
    expect(level.combo.rank.name).toBe(before);
    play(0.1);
    battlefield.hurtPlayer(10, new Vector3(), front, front);
    expect(level.combo.rank.name).not.toBe(before);
  });

  it('gives more cogs but not more EXP, and still none in a room without cogs', () => {
    const count = (kind: string) => level.drops.lying.filter((drop) => drop.kind === kind).length;
    for (const [noCogs, cogs] of [[false, 20], [true, 0]] as const) {
      setUp({ enemies: [{ kind: 'spider', at: [0, 0, -20] }], noCogs });
      while (level.combo.rank.name !== 'S') {
        level.combo.landed('powerShot');
        level.combo.step(1);
      }
      level.enemies.spiders[0].takeHit(9999, new Vector3());
      expect([count('cog'), count('exp')]).toEqual([cogs, 5]);
    }
  });

  it('holds on in a slide, and starts from nothing with a new round', () => {
    setUp({ spawn: { at: [0, 0, 35], facing: 0 } });
    play(0.3);
    level.combo.landed('powerShot');
    const { fill } = level.combo;
    play(rules.wait - 0.5, {}, { forward: 0 });
    play(0.3, {}, { forward: 1, sprint: true });
    play(1.5, {}, { forward: 1, sprint: true, crouch: true });
    expect(level.player.sliding).toBe(true);
    expect(level.combo.fill).toBe(fill);
    level.restart();
    expect(level.combo.active).toBe(false);
  });
});
