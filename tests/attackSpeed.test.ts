import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import type { WeaponId } from '../src/combat/Arsenal';
import type { CombatEvent } from '../src/combat/events';
import { NO_BUTTONS, type WeaponButtons } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import { Arena, arsenal } from './Arena';

const ATTACK = { ...NO_BUTTONS, attack: true };
const SECOND = { ...NO_BUTTONS, secondary: true };
const BOOST = 3;

let arena: Arena;

beforeEach(async () => {
  arena = await Arena.create();
  arena.addBox(0, -1, 0, [160, 1, 160]);
});

const mine = () => arena.combat.arsenal;
/** An empty room with one weapon in hand. */
const setUp = (weapon: WeaponId, attackSpeed: number) => {
  arena.setUp([]);
  mine().carry(['sword', weapon]);
  mine().currentId = weapon;
  mine().drawn = 1;
  arena.combat.battlefield.attackSpeed = attackSpeed;
};
/** Plays for some time, and returns how often something happened. */
const count = (type: CombatEvent['type'], seconds: number, buttons: (step: number) => WeaponButtons) => {
  let found = 0;
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
    arena.wait(STEP_SECONDS, new Vector3(), undefined, buttons(i));
    found += arena.combat.events.take().filter((event) => event.type === type).length;
  }
  return found;
};
const hold = () => ATTACK;
const click = (step: number) => (step % 2 === 0 ? ATTACK : NO_BUTTONS);
/** The rifle does not reload by itself. */
const clickAndReload = (step: number) => (mine().rifle.charge <= 0 ? { ...NO_BUTTONS, reload: true } : click(step));

/** Lets go as soon as the string is all the way back. */
const drawAndLetGo = () => (mine().bow.draw >= 1 ? NO_BUTTONS : ATTACK);

describe('attack speed', () => {
  it.each<[WeaponId, CombatEvent['type'], number, (step: number) => WeaponButtons]>([
    ['sword', 'swing', 10, hold],
    ['hammer', 'hammerSwings', 20, hold],
    ['chain', 'chainSwings', 20, hold],
    ['wrench', 'wrenchSwings', 15, hold],
    ['gauntlet', 'lightning', 20, hold],
    ['rifle', 'shot', 20, clickAndReload],
    ['cannon', 'blast', 20, click],
    ['revolver', 'bulletFlies', 20, click],
    ['umbrella', 'umbrellaStabs', 10, hold],
    ['bow', 'arrowFlies', 20, drawAndLetGo],
    ['magnet', 'scrapFlies', 10, hold],
    ['fists', 'punches', 10, hold],
    ['gramophone', 'waveFlies', 10, hold],
  ])('makes the %s about three times as fast, with reloads', (weapon, event, seconds, buttons) => {
    setUp(weapon, 1);
    const before = count(event, seconds, buttons);
    setUp(weapon, BOOST);
    const share = count(event, seconds, buttons) / before;
    expect(before).toBeGreaterThan(5);
    // Everything takes whole steps, so it is not exact.
    expect(share).toBeGreaterThan(2.4);
    expect(share).toBeLessThan(3.3);
  });

  it.each<[WeaponId, CombatEvent['type']]>([['saws', 'sawFlies'], ['bombs', 'bombFlies']])('shoots all %s sooner', (weapon, event) => {
    const { count: most, shotInterval } = arsenal[weapon as 'saws' | 'bombs'];
    const time = (shotInterval * (most - 1)) / BOOST + 0.1;
    setUp(weapon, 1);
    expect(count(event, time, hold)).toBeLessThan(most);
    setUp(weapon, BOOST);
    expect(count(event, time, hold)).toBe(most);
  });

  it('uses and refills the fuel of the thrower three times as fast', () => {
    const { lasts, delay, refillTime } = arsenal.thrower.fuel;
    setUp('thrower', BOOST);
    arena.wait(lasts / BOOST / 2, undefined, undefined, ATTACK);
    expect(mine().thrower.fuel).toBeCloseTo(0.5, 1);
    arena.wait((delay + refillTime) / BOOST + 0.1);
    expect(mine().thrower.fuel).toBe(1);
  });

  it('does not shorten the wait for blocks and special attacks', () => {
    const waits: [WeaponId, number][] = [
      ['sword', arsenal.sword.block.cooldown],
      ['gauntlet', arsenal.gauntlet.shock.cooldown],
      ['hammer', arsenal.hammer.rocket.cooldown],
      ['thrower', arsenal.thrower.steam.cooldown],
      ['wrench', arsenal.wrench.turret.cooldown],
    ];
    for (const [weapon, cooldown] of waits) {
      setUp(weapon, BOOST);
      arena.wait(0.1, undefined, undefined, SECOND);
      arena.wait(1);
      const { block, special } = mine()[weapon].status;
      expect((block ?? special)!.wait, weapon).toBeGreaterThan(cooldown - 1.2);
    }
  });

  it('does not make a bomb fly faster', () => {
    const flown = [1, BOOST].map((speed) => {
      setUp('bombs', speed);
      arena.wait(STEP_SECONDS, undefined, undefined, ATTACK);
      arena.wait(0.2);
      return mine().bombs.bombs[0].position.z;
    });
    expect(flown[1]).toBeCloseTo(flown[0]);
  });
});
