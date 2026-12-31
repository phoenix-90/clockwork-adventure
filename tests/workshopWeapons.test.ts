import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import type { WeaponId } from '../src/combat/Arsenal';
import type { CombatEvent } from '../src/combat/events';
import { NO_BUTTONS, type WeaponButtons } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import type { EnemyPlacement, SafeZoneData } from '../src/world/roomData';
import { Button, Lever } from '../src/puzzles/Switch';
import { Arena, arsenal, CHEST } from './Arena';

const { thrower, bombs, wrench } = arsenal;
const ATTACK = { ...NO_BUTTONS, attack: true };
const SECOND = { ...NO_BUTTONS, secondary: true };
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

const mine = () => arena.combat.arsenal;
const setUp = (weapon: WeaponId, enemies: EnemyPlacement[] = [], safeZones: SafeZoneData[] = []) => {
  arena.setUp(enemies, {}, [], safeZones);
  mine().carry(['sword', weapon]);
  mine().currentId = weapon;
};
const act = (seconds: number, buttons: WeaponButtons = NO_BUTTONS, watch?: () => boolean | void) => {
  arena.wait(seconds, feet, watch, buttons);
  events.push(...arena.combat.events.take());
};
const happened = (type: CombatEvent['type']) => events.filter((event) => event.type === type).length;
const lost = () => arena.enemies.machines.map(({ health }) => health.max - health.current);
const harpoonerAt = (x: number, z: number): EnemyPlacement => ({ kind: 'harpooner', at: [x, 0, z] });

describe('furnace thrower', () => {
  it('is what was asked for', () => {
    expect([thrower.flame.range, thrower.burn.time]).toEqual([8, 3]);
  });

  it('burns whoever is near, and nobody further away', () => {
    setUp('thrower', [harpoonerAt(0, -5), harpoonerAt(0.5, -14)]);
    act(0.5, ATTACK);
    expect(mine().thrower.flaming).toBe(true);
    expect(lost()[0]).toBeGreaterThan(0);
    expect(lost()[1]).toBe(0);
  });

  it('does not burn through a wall', () => {
    arena.addBox(0, 0, -3, [6, 4, 0.5]);
    setUp('thrower', [harpoonerAt(0, -5)]);
    act(0.5, ATTACK);
    expect(lost()).toEqual([0]);
    expect(mine().thrower.tip!.distanceTo(CHEST)).toBeLessThan(3);
  });

  it('keeps them burning for three seconds after you let go, also with another weapon in hand', () => {
    setUp('thrower', [harpoonerAt(0, -5)]);
    act(TICK, ATTACK);
    const [first] = lost();
    mine().currentId = 'sword';
    act(thrower.burn.time + 0.2);
    expect(lost()[0]).toBeCloseTo(first + (thrower.burn.time / thrower.burn.interval) * thrower.burn.damage);
    expect(mine().thrower.burning).toHaveLength(0);
    const after = lost()[0];
    act(2);
    expect(lost()[0]).toBe(after);
  });

  it('runs out of fuel, and fills up when you let go', () => {
    setUp('thrower');
    act(thrower.fuel.lasts + 0.5, ATTACK);
    expect(mine().thrower).toMatchObject({ flaming: false, fuel: 0 });
    expect(mine().thrower.status.hint).toBe('no-fuel');
    act(thrower.fuel.delay + thrower.fuel.refillTime + 0.1);
    expect(mine().thrower.fuel).toBe(1);
    act(TICK, ATTACK);
    expect(mine().thrower.flaming).toBe(true);
  });

  it('pushes everyone in front of you back with steam, and not those behind you', () => {
    setUp('thrower', [{ kind: 'spider', at: [0, 0, -3] }, { kind: 'spider', at: [0, 0, 4] }]);
    const [ahead, behind] = arena.enemies.machines;
    const before = [ahead, behind].map(({ hitBox }) => hitBox.center.z);
    act(TICK, SECOND);
    expect(happened('steamBlasts')).toBe(1);
    act(0.3);
    expect(ahead.hitBox.center.z).toBeLessThan(before[0] - 1);
    expect(behind.hitBox.center.z).toBeLessThan(before[1] + 0.2);
    expect(lost()[1]).toBe(0);
  });

  it('needs time for the next blast', () => {
    setUp('thrower');
    act(1, SECOND);
    expect(happened('steamBlasts')).toBe(1);
    expect(mine().thrower.status.hint).toBe('cannot-blast');
    act(thrower.steam.cooldown);
    act(TICK, SECOND);
    expect(happened('steamBlasts')).toBe(2);
  });
});

describe('bombs and switches', () => {
  /** Two bombs go straight ahead, to the wall behind the switch. Returns whether it is on after they exploded. */
  const bombIt = (kind: 'button' | 'lever', at: [number, number, number]) => {
    arena.addBox(0, 0, -8.5, [12, 6, 1]);
    setUp('bombs');
    const Kind = kind === 'button' ? Button : Lever;
    const target = new Kind({ name: 'it', kind, at }, arena.combat.battlefield);
    act(bombs.shotInterval + TICK, ATTACK);
    act(1);
    expect(mine().bombs.bombs.length).toBeGreaterThan(0);
    expect(target.on).toBe(false);
    act(1, SECOND);
    expect(happened('bombExplodes')).toBeGreaterThan(0);
    return target;
  };

  it('a blast presses a button, also from the wall next to it', () => {
    expect(bombIt('button', [0, 1.4, -8]).on).toBe(true);
    expect(bombIt('button', [1.2, 1.4, -8]).on).toBe(true);
  });

  it('a blast does not press a button that is too far away or behind a wall', () => {
    expect(bombIt('button', [bombs.blast.radius + 1.5, 1.4, -8]).on).toBe(false);
    arena.addBox(0.8, 0, -7.5, [0.2, 6, 1]);
    expect(bombIt('button', [1.6, 1.4, -8]).on).toBe(false);
  });

  it('a blast does not pull a lever, but a direct hit does', () => {
    const lever = bombIt('lever', [0, 0, -7]);
    expect(lever.on).toBe(false);
    lever.takeHit(1, new Vector3());
    expect(lever.on).toBe(true);
  });

  it('a ground slam still does not press a button', () => {
    setUp('bombs');
    const button = new Button({ name: 'it', kind: 'button', at: [0, 1, -1] }, arena.combat.battlefield);
    arena.combat.battlefield.slam(new Vector3(), { damage: 10, radius: 5, push: 5 });
    expect(button.on).toBe(false);
  });
});

describe('bomb launcher', () => {
  const shoot = (count = 1) => {
    for (let i = 0; i < count; i++) {
      act(TICK, ATTACK);
      act(bombs.shotInterval + TICK);
    }
  };

  it('has at most four bombs out, and they stay until you light them', () => {
    arena.addBox(0, 0, -8, [20, 8, 1]);
    setUp('bombs');
    shoot(6);
    act(6);
    expect(mine().bombs.bombs).toHaveLength(4);
    expect(mine().bombs.bombs.every(({ stuck }) => stuck)).toBe(true);
    expect(happened('bombExplodes')).toBe(0);
    act(TICK, ATTACK);
    expect(mine().bombs.status.hint).toBe('bombs-out');
    act(0.5, SECOND);
    expect(happened('bombExplodes')).toBe(4);
    act(4 * bombs.reloadTime + 0.1);
    expect(mine().bombs.loaded).toBe(4);
  });

  it('cling to an enemy and go along with it', () => {
    setUp('bombs', [harpoonerAt(0, -6)]);
    shoot();
    const [bomb] = mine().bombs.bombs;
    const [enemy] = arena.enemies.machines;
    const apart = bomb.position.clone().sub(enemy.hitBox.center);
    act(2);
    expect(bomb.stuck).toBe(true);
    expect(bomb.position.clone().sub(enemy.hitBox.center).distanceTo(apart)).toBeLessThan(0.25);
    act(0.3, SECOND);
    expect(lost()[0]).toBeGreaterThan(bombs.blast.damage * 0.7);
  });

  it('hurt everyone around, but not through a wall', () => {
    arena.addBox(3, 0, -6, [0.5, 5, 6]);
    setUp('bombs', [harpoonerAt(0, -6), harpoonerAt(1.6, -6), harpoonerAt(4.5, -6)]);
    shoot();
    act(0.3, SECOND);
    const [first, second, third] = lost();
    expect(first).toBeGreaterThan(second);
    expect(second).toBeGreaterThan(0);
    expect(third).toBe(0);
  });

  it('throw you up without hurting you, and four not higher than one', () => {
    const jump = (count: number) => {
      setUp('bombs');
      arena.lookAt = () => new Vector3(0, 0, -0.3);
      shoot(count);
      let up = 0;
      act(0.6, SECOND, () => void (up = Math.max(up, arena.mover.velocity.y)));
      return up;
    };
    const one = jump(1);
    expect(one).toBeGreaterThan(8);
    expect(one).toBeLessThanOrEqual(bombs.toss.up);
    expect(jump(4)).toBeLessThanOrEqual(bombs.toss.up);
    expect(arena.damageTaken).toBe(0);
  });

  it('do not get into a safe zone', () => {
    setUp('bombs', [], [{ at: [0, 0, -8], size: [6, 4, 4] } as SafeZoneData]);
    shoot();
    act(1);
    expect(mine().bombs.bombs).toHaveLength(0);
  });

  it('explode while another weapon is in hand', () => {
    arena.addBox(0, 0, -8, [20, 8, 1]);
    setUp('bombs');
    shoot(2);
    act(0.5);
    act(TICK, SECOND);
    mine().currentId = 'sword';
    act(0.5);
    expect(happened('bombExplodes')).toBe(2);
  });
});

describe('big wrench', () => {
  const { turret, swing } = wrench;

  it('hits hard, once for each swing', () => {
    setUp('wrench', [harpoonerAt(0, -2)]);
    act(TICK, ATTACK);
    act(swing.time);
    expect(happened('wrenchSwings')).toBe(1);
    expect(lost()).toEqual([swing.damage]);
  });

  it('builds a turret that shoots enemies for 15 seconds, also with another weapon in hand', () => {
    expect(turret.time).toBe(15);
    setUp('wrench', [harpoonerAt(0, -12)]);
    act(TICK, SECOND);
    expect(happened('turretBuilt')).toBe(1);
    mine().currentId = 'sword';
    act(3);
    expect(happened('turretShoots')).toBeGreaterThan(3);
    expect(lost()[0]).toBeGreaterThan(turret.damage * 3);
    act(turret.time - 3.2);
    expect(mine().wrench.turret).not.toBeNull();
    act(0.4);
    expect(mine().wrench.turret).toBeNull();
    expect(happened('turretStops')).toBe(1);
  });

  it('winds the turret up again with a hit', () => {
    setUp('wrench');
    act(TICK, SECOND);
    act(10);
    expect(mine().wrench.turret!.secondsLeft).toBeCloseTo(5, 0);
    act(TICK, ATTACK);
    act(swing.time);
    expect(happened('turretWound')).toBe(1);
    expect(mine().wrench.turret!.secondsLeft).toBeGreaterThan(14);
  });

  it('has one turret at a time', () => {
    setUp('wrench');
    act(TICK, SECOND);
    const first = mine().wrench.turret;
    act(turret.cooldown);
    act(TICK, SECOND);
    expect(mine().wrench.turret).not.toBe(first);
    expect(happened('turretBuilt')).toBe(2);
  });

  it('needs space for it', () => {
    arena.addBox(0, 0, -1.2, [6, 4, 1]);
    setUp('wrench');
    act(TICK, SECOND);
    expect(mine().wrench.turret).toBeNull();
    expect(mine().wrench.status.hint).toBe('no-space');
  });

  it('does not shoot through walls', () => {
    arena.addBox(0, 0, -6, [20, 6, 1]);
    setUp('wrench', [harpoonerAt(0, -10)]);
    act(TICK, SECOND);
    act(4);
    expect(happened('turretShoots')).toBe(0);
  });
});
