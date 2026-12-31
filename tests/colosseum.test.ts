import { Box3, Vector3 } from 'three';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { NO_BUTTONS } from '../src/combat/Weapon';
import { DYING, WAKING } from '../src/enemies/crownScenes';
import { Hangar } from '../src/mech/Hangar';
import { MECH_WEAPON_IDS } from '../src/mech/tuning';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { STALL_SIZE, type ShopTuning } from '../src/rewards/Shops';
import { Stands } from '../src/rewards/stands';
import { centreOf } from '../src/world/roomData';
import { Colosseum, colosseum, colosseumTuning } from './Colosseum';
import { LEVELS, readAsset } from './rooms';

const { armor } = colosseumTuning.mechTuning!;
const { crownEngine } = colosseumTuning.enemiesTuning;

describe('the weapons of the mech', () => {
  const store = () => {
    const saved = new Map<string, string>();
    return { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => void saved.set(key, value) };
  };

  it('are only the katana at first, and what you buy is saved', () => {
    const place = store();
    const hangar = new Hangar(place);
    expect([...hangar.weapons]).toEqual(['sword']);
    hangar.add('rail');
    expect([...new Hangar(place).weapons].sort()).toEqual(['rail', 'sword']);
  });

  it('are all lent to you in the sandbox, and not saved', () => {
    const place = store();
    const hangar = new Hangar(place);
    hangar.lendAll();
    expect(hangar.weapons.size).toBe(MECH_WEAPON_IDS.length);
    expect(hangar.owns('laser')).toBe(false);
    hangar.takeBack();
    expect([...hangar.weapons]).toEqual(['sword']);
    expect([...new Hangar(place).weapons]).toEqual(['sword']);
  });

  it('cost 700 cogs, and the reality dagger 1100', () => {
    const { mechWeapons } = readAsset<ShopTuning>('data/shop.json');
    expect(Object.fromEntries(mechWeapons.map(({ weapon, price }) => [weapon, price]))).toEqual({ sword: 0, missiles: 700, laser: 700, rail: 700, dagger: 1100 });
  });
});

describe('the Brass Colosseum', () => {
  let game: Colosseum;
  beforeAll(() => PhysicsWorld.prepare());
  beforeEach(() => {
    game = new Colosseum();
  });

  it('is the last level, and has a stand with weapons for the mech in the safe tunnel', () => {
    expect(LEVELS[LEVELS.length - 1]).toBe('colosseum');
    const stands = new Stands(colosseum.mechShops, STALL_SIZE).boxes;
    expect(stands).toHaveLength(1);
    const [zone] = colosseum.safeZones.map(({ at, size }) => new Box3().setFromCenterAndSize(centreOf(at, size[1]), new Vector3(...size)));
    expect(zone.containsBox(stands[0])).toBe(true);
    const others = [...new Stands(colosseum.shops, STALL_SIZE).boxes, ...new Stands(colosseum.workbenches, STALL_SIZE).boxes];
    expect(others.some((other) => other.intersectsBox(stands[0]))).toBe(false);
  });

  it('has thousands of spectators, all of them outside of the sand', () => {
    const { rows } = colosseum.crowd!;
    expect(rows.reduce((sum, [radius]) => sum + (2 * Math.PI * radius) / 1.55, 0)).toBeGreaterThan(3000);
    for (const [radius] of rows) expect(radius).toBeGreaterThan(120);
  });

  it('leaves you alone until you sit in the mech', () => {
    game.walkIn();
    game.wait(20);
    expect(game.boss.mood).toBe('sleeping');
    expect(game.level.health.current).toBe(game.level.health.max);
    // Nothing hurts the boss while it sleeps below the sand.
    game.boss.takeHit(500, new Vector3());
    expect(game.boss.health.share).toBe(1);
    game.callMech();
    expect(game.level.scene).toBeNull();
    game.climbIn();
    expect(game.level.scene?.name).toBe('waking');
  });

  it('shows the first scene, which you can skip, and then the fight begins', () => {
    game.walkIn();
    game.callMech();
    game.climbIn();
    game.wait(WAKING.length + 0.1);
    expect(game.level.scene).toBeNull();
    expect(game.boss.mood).not.toBe('sleeping');
    const other = new Colosseum();
    other.startFight();
    expect(other.level.scene).toBeNull();
    expect(other.mech.phase).toBe('piloted');
  });

  it('does not let you out of the mech in the fight', () => {
    expect(game.level.mechIsLocked).toBe(false);
    game.startFight();
    expect(game.level.mechIsLocked).toBe(true);
  });

  it('turns the jet pack off in the fight, and on again after it', () => {
    const highest = () => {
      let top = 0;
      game.wait(3, (age) => {
        top = Math.max(top, game.mech.position.y - game.mech.floor);
        // Holds the key, and presses it again in the air.
        return { jump: age < 0.02 || (age > 0.6 && age < 0.62), rise: true };
      });
      return top;
    };
    const { speed, gravity } = colosseumTuning.mechTuning!.jump;
    const jump = speed ** 2 / (2 * gravity);
    game.startFight();
    for (const stage of [1, 2, 3] as const) {
      if (stage > 1) game.goToStage(stage as 2 | 3);
      game.mech.getUp(new Vector3(0, 0, 62), 0);
      Reflect.set(game.boss, 'untilNext', 100);
      const top = highest();
      expect(top, `${stage}`).toBeGreaterThan(jump * 0.8);
      expect(top, `${stage}`).toBeLessThan(jump * 1.1);
      expect(game.mech.flying).toBe(false);
    }
    game.boss.takeHit(1e6, new Vector3());
    // The slow moment before the hit takes a little longer.
    game.wait(DYING.length + 1.5);
    game.wait(2);
    expect(highest()).toBeGreaterThan(jump * 1.5);
  });

  it('gives the mech armor, with a moment of safety after each hit, and two repairs', () => {
    game.startFight();
    game.boss.sleep();
    expect(game.level.repairMech()).toBe('whole');
    expect(game.mech.takeHit(600, new Vector3())).toBe(true);
    expect(game.mech.takeHit(100, new Vector3())).toBe(false);
    expect(game.armor).toBe(armor.health - 600);
    expect(game.level.repairMech()).toBeNull();
    expect(game.armor).toBe(armor.health - 600 + armor.repair);
    expect(game.level.repairMech()).toBeNull();
    expect(game.armor).toBe(armor.health);
    game.wait(armor.grace + 0.1);
    game.mech.takeHit(200, new Vector3());
    expect(game.level.repairMech()).toBe('used');
  });

  it('can be won with the katana alone', () => {
    game.startFight();
    let seconds = 0;
    while (!game.boss.beaten && seconds < 600) {
      if (game.level.scene) game.skipScene();
      game.mech.armor!.refill();
      const way = game.boss.position.clone().sub(game.mech.position);
      const yaw = Math.atan2(-way.x, -way.z);
      game.wait(0.25, () => ({ yaw, forward: Math.hypot(way.x, way.z) > 24 ? 1 : 0, sprint: true }), { ...NO_BUTTONS, secondary: true });
      seconds += 0.25;
    }
    expect(game.boss.beaten).toBe(true);
    // Somebody who never stops to dodge needs more than a minute.
    expect(seconds).toBeGreaterThan(60);
  });

  it('opens its gate after the last scene, and you walk out to the end', () => {
    game.startFight();
    game.goToStage(3);
    game.boss.takeHit(1e6, new Vector3());
    expect(game.level.scene?.name).toBe('dying');
    // The slow moment before the hit takes a little longer.
    game.wait(DYING.length + 1.5);
    expect(game.level.scene).toBeNull();
    expect(game.boss.beaten).toBe(true);
    expect(game.level.mechIsLocked).toBe(false);
    expect(crownEngine.drops.cogs).toBe(300);
    expect(game.mech.leave()).toBe(true);
    game.waitUntil(() => game.mech.phase === 'waiting', 10);
    game.level.player.teleport(new Vector3(0, 0.1, -112));
    game.waitUntilThere();
    expect(game.level.finished).toBe(true);
  });

  it('starts from the beginning after a restart, with the boss below the sand', () => {
    game.startFight();
    game.goToStage(3);
    game.level.restart();
    expect(game.boss.mood).toBe('sleeping');
    expect(game.boss.stage).toBe(1);
    expect(game.boss.health.share).toBe(1);
    expect(game.mech.phase).toBe('away');
    expect(game.armor).toBe(armor.health);
  });
});
