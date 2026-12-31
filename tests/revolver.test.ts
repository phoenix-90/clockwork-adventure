import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CombatEvent } from '../src/combat/events';
import { NO_BUTTONS, type WeaponButtons } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import type { EnemyPlacement } from '../src/world/roomData';
import { Arena, arsenal, CHEST } from './Arena';

const { rounds, damage, reloadTime, shotInterval, coin } = arsenal.revolver;
const ATTACK = { ...NO_BUTTONS, attack: true };
const SECOND = { ...NO_BUTTONS, secondary: true };
const RELOAD = { ...NO_BUTTONS, reload: true };
const TICK = STEP_SECONDS;

let arena: Arena;
let events: CombatEvent[];
/** Where the player stands. */
let feet: Vector3;

beforeEach(async () => {
  arena = await Arena.create();
  arena.addBox(0, -1, 0, [160, 1, 160]);
  events = [];
  feet = new Vector3();
});

const revolver = () => arena.combat.arsenal.revolver;
const setUp = (enemies: EnemyPlacement[] = []) => {
  arena.setUp(enemies);
  arena.combat.arsenal.carry(['sword', 'revolver']);
  arena.combat.arsenal.currentId = 'revolver';
};
const act = (seconds: number, buttons: WeaponButtons = NO_BUTTONS, watch?: () => boolean | void) => {
  arena.wait(seconds, feet, watch, buttons);
  events.push(...arena.combat.events.take());
};
const shoot = () => {
  act(TICK, ATTACK);
  act(shotInterval + TICK);
};
const throwCoin = () => {
  act(TICK, SECOND);
  act(coin.throwInterval + TICK);
};
const happened = (type: CombatEvent['type']) => events.filter((event) => event.type === type).length;
const lost = () => arena.enemies.machines.map(({ health }) => health.max - health.current);
const harpoonerAt = (x: number, z: number): EnemyPlacement => ({ kind: 'harpooner', at: [x, 0, z] });
/** Looks at the coin that was thrown first. */
const lookAtCoin = () => (arena.lookAt = () => revolver().coins[0]?.position.clone() ?? new Vector3(0, 6, -9));

describe('steam revolver', () => {
  it('is what was asked for', () => {
    expect({ rounds, damage, reloadTime }).toEqual({ rounds: 6, damage: 40, reloadTime: 1.5 });
    expect([coin.count, coin.refillTime, coin.reach]).toEqual([4, 3, 50]);
  });

  it('shoots once for each click', () => {
    setUp([harpoonerAt(0, -8)]);
    act(1, ATTACK);
    expect(happened('bulletFlies')).toBe(1);
    expect(lost()).toEqual([damage]);
    act(TICK);
    act(TICK, ATTACK);
    expect(happened('bulletFlies')).toBe(2);
  });

  it('has six shots, and then reloads by itself', () => {
    setUp();
    for (let i = 0; i < rounds; i++) shoot();
    expect(happened('bulletFlies')).toBe(rounds);
    expect(revolver().status).toMatchObject({ amount: '0 / 6', hint: 'reloading' });
    shoot();
    expect(happened('bulletFlies')).toBe(rounds);
    act(reloadTime);
    expect(revolver().loaded).toBe(rounds);
    expect([happened('revolverOpens'), happened('revolverCloses')]).toEqual([1, 1]);
  });

  it('reloads early with a key, and a shot stops that', () => {
    setUp();
    shoot();
    act(TICK, RELOAD);
    expect(revolver().reload).not.toBeNull();
    act(0.5);
    act(TICK, ATTACK);
    expect(revolver().reload).toBeNull();
    expect(revolver().loaded).toBe(rounds - 2);
    act(shotInterval);
    act(TICK, RELOAD);
    act(reloadTime + TICK);
    expect(revolver().loaded).toBe(rounds);
  });

  it('does not reload while another weapon is in hand', () => {
    setUp();
    shoot();
    act(TICK, RELOAD);
    arena.combat.arsenal.lower();
    act(reloadTime * 2);
    expect(revolver().loaded).toBe(rounds - 1);
  });
});

describe('coins', () => {
  it('stay in the air for more than a second', () => {
    setUp();
    act(TICK, SECOND);
    let highest = 0;
    let seconds = 0;
    act(4, NO_BUTTONS, () => {
      seconds += TICK;
      highest = Math.max(highest, revolver().coins[0]?.position.y ?? 0);
      return revolver().coins.length === 0;
    });
    expect(seconds).toBeGreaterThan(1);
    expect(seconds).toBeLessThan(2);
    expect(highest).toBeGreaterThan(CHEST.y + 0.5);
    expect(happened('coinLands')).toBe(1);
  });

  it('come back one by one, also while another weapon is in hand', () => {
    setUp();
    for (let i = 0; i < coin.count; i++) throwCoin();
    expect([happened('coinThrown'), revolver().pouch]).toEqual([coin.count, 0]);
    act(TICK, SECOND);
    expect(happened('coinThrown')).toBe(coin.count);
    expect(revolver().status.hint).toBe('no-coins');
    act(TICK);
    arena.combat.arsenal.currentId = 'sword';
    act(coin.refillTime);
    expect(revolver().pouch).toBe(1);
    act(coin.refillTime * coin.count);
    expect(revolver().pouch).toBe(coin.count);
  });

  it('are thrown once for each click', () => {
    setUp();
    act(1, SECOND);
    expect(happened('coinThrown')).toBe(1);
  });

  it('send the bullet to the nearest enemy, with double damage', () => {
    setUp([harpoonerAt(20, 25), harpoonerAt(-12, 9)]);
    lookAtCoin();
    throwCoin();
    shoot();
    expect(lost()).toEqual([0, damage * 2]);
    expect(happened('coinHit')).toBe(1);
    expect(revolver().coins).toHaveLength(0);
  });

  it('count when the bullet passes close by', () => {
    setUp([harpoonerAt(-12, 9)]);
    arena.lookAt = () => revolver().coins[0]?.position.clone().add(new Vector3(coin.size * 0.8, 0, 0)) ?? new Vector3(0, 3, -9);
    throwCoin();
    shoot();
    expect(lost()).toEqual([damage * 2]);
  });

  it('do not catch a bullet that passes far away', () => {
    setUp([harpoonerAt(-12, 9)]);
    arena.lookAt = () => revolver().coins[0]?.position.clone().add(new Vector3(coin.size * 2, 0, 0)) ?? new Vector3(0, 3, -9);
    throwCoin();
    shoot();
    expect([happened('coinHit'), ...lost()]).toEqual([0, 0]);
  });

  it('do not reach further than 50 metres', () => {
    setUp([harpoonerAt(0, 60)]);
    lookAtCoin();
    throwCoin();
    shoot();
    expect(happened('coinHit')).toBe(1);
    expect(lost()).toEqual([0]);
  });

  it('do not send bullets through walls, and take the next enemy instead', () => {
    arena.addBox(-6, 0, 0, [1, 12, 60]);
    setUp([harpoonerAt(-9, 0), harpoonerAt(16, 0)]);
    lookAtCoin();
    throwCoin();
    shoot();
    expect(lost()).toEqual([0, damage * 2]);
  });

  it('reach around a corner', () => {
    // The wall is between you and the enemy, but the coin flies above it.
    arena.addBox(0, 0, -7, [20, 1.7, 0.5]);
    setUp([harpoonerAt(0, -12)]);
    arena.lookAt = () => revolver().coins[0]?.position.clone() ?? new Vector3(0, 5, -7);
    throwCoin();
    act(0.2);
    shoot();
    expect(lost()).toEqual([damage * 2]);
  });

  it('pass the bullet on, with more damage for each', () => {
    setUp([harpoonerAt(-14, 9)]);
    lookAtCoin();
    throwCoin();
    throwCoin();
    throwCoin();
    shoot();
    expect(happened('coinHit')).toBe(3);
    const [bullet] = events.filter((event) => event.type === 'bulletFlies');
    expect(bullet).toMatchObject({ coins: 3 });
    expect((bullet as { points: Vector3[] }).points).toHaveLength(5);
    const { health } = arena.enemies.machines[0];
    expect(lost()).toEqual([Math.min(health.max, damage * 4)]);
  });

  it('get past the swords of a samurai from behind, but not from the front', () => {
    // From up here you see the coin above it.
    arena.addBox(0, 0, 0, [2, 2, 2]);
    feet = new Vector3(0, 2, 0);
    setUp([{ kind: 'samurai', at: [0, 0, -4] }]);
    const [enemy] = arena.enemies.machines;
    arena.lookAt = () => enemy.hitBox.center.clone();
    act(0.3);
    shoot();
    expect(lost()).toEqual([0]);
    arena.lookAt = () => revolver().coins[0]?.position.clone() ?? new Vector3(0, 6, -9);
    act(TICK, SECOND);
    act(1.5, NO_BUTTONS, () => {
      const [{ position } = { position: null }] = revolver().coins;
      return position !== null && position.z < enemy.hitBox.center.z - 0.5;
    });
    shoot();
    expect(happened('coinHit')).toBe(1);
    expect(lost()[0]).toBeGreaterThan(0);
  });

  it('are not hit through somebody who stands in front of them', () => {
    setUp([harpoonerAt(0, -2)]);
    revolver();
    act(TICK, SECOND);
    act(0.7);
    arena.lookAt = () => arena.enemies.machines[0].hitBox.center.clone();
    shoot();
    expect(lost()).toEqual([damage]);
  });
});
