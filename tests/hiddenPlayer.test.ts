import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Enemy } from '../src/enemies/Enemy';
import type { Harpooner } from '../src/enemies/Harpooner';
import type { EnemyPlacement, Triple } from '../src/world/roomData';
import { Arena, enemiesTuning } from './Arena';

/** For how long the shadow cloak hides the player at most. */
const CLOAK_SECONDS = 4;
/** Every enemy that is not a boss, each warning that it gives before an attack, and from where it soon gives it. */
const WARNINGS: [kind: string, warning: string, at: Triple][] = [
  ['spider', 'rearing', [0, 0, -3]],
  ['spider', 'crouching', [0, 0, -9]],
  ['spider', 'pressure', [0, 0, -3]],
  ['drone', 'aiming', [0, 3, -8]],
  ['balloonMine', 'swelling', [0, 3, -5]],
  ['harpooner', 'aiming', [0, 1, -9]],
  ['harpooner', 'winding', [0, 1, -1.8]],
  ['samurai', 'winding', [0, 1, -4]],
  ['ninja', 'winding', [0, 1, -10]],
  ['diver', 'charging', [0, 1, -7]],
  ['diver', 'winding', [0, 1, -1.8]],
  ['gull', 'winding', [0, 6, -8]],
  ['tallClock', 'winding', [0, 1, -3]],
  ['tallClock', 'chiming', [0, 1, -5]],
  ['mouse', 'crouching', [0, 1, -6]],
  ['inspector', 'winding', [0, 1, -4]],
  ['inspector', 'whistling', [0, 1, -12]],
  ['suitcase', 'crouching', [0, 1, -3]],
];
const BOSSES = ['colossus', 'hourkeeper', 'crownEngine'];
/** It only whistles if somebody hears it. This one sleeps until the whistle. */
const LISTENER: EnemyPlacement = { kind: 'suitcase', at: [8, 1, -12] };

describe('hidden player', () => {
  let arena: Arena;
  const enemy = (): Enemy => arena.enemies.machines.find(({ tuning }) => tuning !== enemiesTuning.suitcase) ?? arena.enemies.machines[0];
  const share = (warning: string) => (enemy() as unknown as Record<string, number>)[warning];
  const hide = (hidden: boolean) => (arena.combat.battlefield.playerIsHidden = hidden);

  beforeEach(async () => {
    arena = await Arena.create();
    arena.addBox(0, -1, 0, [100, 1, 100]);
  });

  /** Waits until it has almost finished the warning before an attack. */
  function waitForWarning(kind: string, warning: string, at: Triple): void {
    arena.setUp(warning === 'whistling' ? [{ kind, at }, LISTENER] : [{ kind, at }]);
    arena.wait(40, undefined, () => share(warning) > 0.7);
    expect(share(warning)).toBeGreaterThan(0.7);
    expect(enemy().hunting).toBe(true);
  }

  it('knows every kind of enemy', () => {
    const kinds = new Set([...WARNINGS.map(([kind]) => kind), ...BOSSES, 'fireBlob']);
    expect([...kinds].sort()).toEqual(Object.keys(enemiesTuning).sort());
  });

  it.each(WARNINGS)('makes a %s stop in the middle of "%s", until the cloak ends', (kind, warning, at) => {
    waitForWarning(kind, warning, at);
    const before = arena.damageTaken;
    enemy().provoke();
    hide(true);
    arena.wait(CLOAK_SECONDS, undefined, () => {
      expect(arena.enemies.machines.some(({ hunting }) => hunting)).toBe(false);
      expect(share(warning)).toBe(0);
    });
    expect(enemy().alive).toBe(true);
    expect(arena.damageTaken).toBe(before);
    hide(false);
    arena.wait(10, undefined, () => enemy().hunting);
    expect(enemy().hunting).toBe(true);
  });

  it.each(WARNINGS)('is not noticed by a %s that something else hits (%s)', (kind, _, at) => {
    arena.setUp([{ kind, at }]);
    hide(true);
    arena.wait(1);
    enemy().provoke();
    arena.wait(1, undefined, () => expect(enemy().hunting).toBe(false));
    expect(arena.damageTaken).toBe(0);
  });

  it('is let go by a harpooner that has just caught them', () => {
    arena.setUp([{ kind: 'harpooner', at: [0, 1, -9] }]);
    const harpooner = enemy() as Harpooner;
    arena.wait(10, undefined, () => harpooner.mood === 'hauling');
    const before = arena.damageTaken;
    hide(true);
    arena.wait(CLOAK_SECONDS);
    expect(harpooner.harpoon).toBeNull();
    expect(arena.damageTaken).toBe(before);
  });

  it('does not put out the fuse of a balloon mine that was hit', () => {
    arena.setUp([{ kind: 'balloonMine', at: [0, 3, -15] }]);
    hide(true);
    enemy().takeHit(1, new Vector3(), 'lava');
    arena.wait(CLOAK_SECONDS);
    expect(enemy().alive).toBe(false);
  });

  it.each(BOSSES)('is still seen by the boss "%s"', (kind) => {
    arena.setUp([{ kind, at: [0, 1, -12] }]);
    hide(true);
    arena.wait(1);
    expect(enemy().hunting).toBe(true);
  });

  it('is still hurt by a boss', () => {
    arena.setUp([{ kind: 'colossus', at: [0, 1, -8] }]);
    hide(true);
    arena.wait(30, undefined, () => arena.damageTaken > 0);
    expect(arena.damageTaken).toBeGreaterThan(0);
  });
});
