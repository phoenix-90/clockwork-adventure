import { readFileSync } from 'node:fs';
import { Quaternion, Vector3 } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import { Combat } from '../src/combat/Combat';
import { COMBAT_SOUNDS } from '../src/combat/CombatSounds';
import type { CombatEvent } from '../src/combat/events';
import { ImpactEffects } from '../src/combat/ImpactEffects';
import { NO_BUTTONS, type WeaponButtons } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import { resolveTargets, type TargetsData } from '../src/enemies/dummies';
import { PhysicsWorld, type CharacterBody } from '../src/physics/PhysicsWorld';
import type { TargetPlacement } from '../src/world/roomData';
import { enemiesTuning, PLAYER_WIDTH, StandingMover } from './Arena';

import { readRoom, SANDBOX } from './rooms';

const readAsset = <T>(path: string) => JSON.parse(readFileSync(`assets/${path}`, 'utf8')) as T;
const tuning = readAsset<ArsenalTuning>('data/weapons.json');
const targets = resolveTargets(readAsset<TargetsData>('data/targets.json'), enemiesTuning, PLAYER_WIDTH);
const EYE_HEIGHT = 1.62;
const ATTACK = { attack: true };
const NOTHING = {};

let physics: PhysicsWorld;
let body: CharacterBody;
let combat: Combat;

/** An empty floor with the given targets. The player stands at 0, 0, 0. */
function setUp(...placements: TargetPlacement[]): void {
  combat = new Combat(physics, tuning, targets, placements);
}

const dummyAt = (x: number, z: number): TargetPlacement => ({ kind: 'dummy', at: [x, 0, z] });

beforeEach(async () => {
  physics = await PhysicsWorld.create();
  physics.addBox(new Vector3(0, -0.5, 0), new Vector3(200, 1, 200), new Quaternion());
  body = physics.addCharacter({ height: 1.8, radius: 0.35, stepHeight: 0.4, maxSlopeDegrees: 50 });
});

/** Fights for some seconds while holding the given buttons, aiming at a point. */
function fight(seconds: number, held: Partial<WeaponButtons>, target: Vector3): void {
  const eyes = new Vector3(0, EYE_HEIGHT, 0);
  const aim = { origin: eyes.clone(), direction: target.clone().sub(eyes).normalize() };
  const buttons = { ...NO_BUTTONS, ...held };
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
    combat.step(STEP_SECONDS, buttons, { body, eyes: eyes.clone(), aim, mover: new StandingMover() }, body.position);
  }
}

const damageTo = (index: number) =>
  combat.targets[index].health.max - combat.targets[index].health.current;

describe('laser sword', () => {
  const ahead = new Vector3(0, 1.2, -2);
  const { swing } = tuning.sword;

  it('hits every target in front with one swing, once', () => {
    setUp(dummyAt(-1.2, -1.8), dummyAt(0, -2), dummyAt(1.2, -1.8), dummyAt(0, 2));
    fight(STEP_SECONDS, ATTACK, ahead);
    fight(swing.time, NOTHING, ahead);
    expect([0, 1, 2].map(damageTo)).toEqual([swing.damage, swing.damage, swing.damage]);
    expect(damageTo(3)).toBe(0);
  });

  it('pushes targets away from you, but less than the rifle', () => {
    setUp(dummyAt(0, -2), dummyAt(0, 2));
    fight(swing.time, ATTACK, ahead);
    const [front, behind] = combat.targets.map(({ position }) => position.length() - 2);
    expect(front).toBeGreaterThan(0.05);
    expect(behind).toBe(0);
    expect(swing.knockback).toBeLessThan(tuning.rifle.knockback[0]);
  });

  it('does not reach far targets', () => {
    setUp(dummyAt(0, -4));
    fight(1, ATTACK, ahead);
    expect(damageTo(0)).toBe(0);
  });

  it('does not hit through walls', () => {
    physics.addBox(new Vector3(0, 2, -1), new Vector3(4, 4, 0.2), new Quaternion());
    setUp(dummyAt(0, -2));
    fight(1, ATTACK, ahead);
    expect(damageTo(0)).toBe(0);
  });

  it('is faster but weaker per hit than the rifle', () => {
    expect(swing.damage).toBeLessThan(tuning.rifle.damage[0]);
    expect(swing.time).toBeLessThan(tuning.rifle.shotInterval);
  });
});

describe('the crosshair', () => {
  /** Whether each weapon would hit when aiming at a point from the middle of the floor. */
  const canHit = (target: Vector3) => {
    physics.step();
    const eyes = new Vector3(0, EYE_HEIGHT, 0);
    const aim = { origin: eyes, direction: target.clone().sub(eyes).normalize() };
    const { sword, rifle } = combat.arsenal;
    return [sword, rifle].map((weapon) => weapon.canHit({ body, eyes, aim, mover: new StandingMover() }));
  };

  it('knows whether an attack would hit someone', () => {
    setUp(dummyAt(0, -2), dummyAt(8, 0));
    expect(canHit(new Vector3(0, 1.2, -2))).toEqual([true, true]);
    expect(canHit(new Vector3(8, 1.2, 0))).toEqual([false, true]);
    expect(canHit(new Vector3(-8, 1.2, 0))).toEqual([false, false]);
  });

  it('ignores who is broken or behind a wall', () => {
    setUp(dummyAt(0, -2), dummyAt(8, 0));
    combat.targets[0].health.damage(10000);
    expect(canHit(new Vector3(0, 1.2, -2))).toEqual([false, false]);
    physics.addBox(new Vector3(4, 2, 0), new Vector3(0.5, 4, 4), new Quaternion());
    expect(canHit(new Vector3(8, 1.2, 0))).toEqual([false, false]);
  });
});

describe('blocking with the sword', () => {
  const ahead = new Vector3(0, EYE_HEIGHT, -5);
  const BLOCK = { secondary: true };
  const { swing } = tuning.sword;
  const { cooldown, damageTaken } = tuning.sword.block;
  const takeHit = vi.fn();
  /** Damage and push of an attack from a point. */
  const attackFrom = (x: number, y: number, z: number, damage = 10): [number, number] => {
    takeHit.mockClear();
    combat.battlefield.hurtPlayer(damage, new Vector3(0, 0, 5), new Vector3(0, 1, 0), new Vector3(x, y, z));
    const [taken, push] = takeHit.mock.calls[0] as [number, Vector3];
    return [taken, push.length()];
  };
  /** Whether an attack from a point gets through. */
  const isHurtFrom = (x: number, y: number, z: number) => attackFrom(x, y, z)[0] === 10;

  beforeEach(() => {
    setUp(dummyAt(0, -2));
    combat.battlefield.player = { position: body.position, takeHit };
  });

  it('stops attacks from the front and from above, but not from behind', () => {
    expect(isHurtFrom(0, 1, -3)).toBe(true);
    fight(0.1, BLOCK, ahead);
    expect(isHurtFrom(0, 1, -3)).toBe(false);
    expect(isHurtFrom(2, 0, -1)).toBe(false);
    expect(isHurtFrom(1, 6, -1)).toBe(false);
    expect(isHurtFrom(0, 1, 3)).toBe(true);
    expect(combat.events.take().filter(({ type }) => type === 'blocked')).toHaveLength(3);
  });

  it('lets 2 damage through, but no push', () => {
    fight(0.1, BLOCK, ahead);
    expect(attackFrom(0, 1, -3)).toEqual([2, 0]);
    expect(attackFrom(0, 1, -3, 1)).toEqual([1, 0]);
    expect(damageTaken).toBe(2);
  });

  it('needs 10 seconds before the next block, also with the rifle in hand', () => {
    const { arsenal } = combat;
    expect(cooldown).toBe(10);
    fight(3, BLOCK, ahead);
    expect(arsenal.sword.blocking).toBe(true);
    fight(STEP_SECONDS, NOTHING, ahead);
    expect(arsenal.sword.status.block).toEqual({ active: false, wait: 10, ready: 0 });
    fight(1, BLOCK, ahead);
    expect(arsenal.sword.blocking).toBe(false);
    expect(arsenal.sword.status.hint).toBe('cannot-block');
    arsenal.select('rifle');
    fight(8, NOTHING, ahead);
    arsenal.select('sword');
    fight(0.9, BLOCK, ahead);
    expect(arsenal.sword.blocking).toBe(false);
    fight(0.2, BLOCK, ahead);
    expect(arsenal.sword.blocking).toBe(true);
    combat.reset();
    expect(arsenal.sword.status.block?.wait).toBe(0);
  });

  it('ends when you let go, take the rifle or pause', () => {
    const stops = [
      () => fight(STEP_SECONDS, NOTHING, ahead),
      () => combat.arsenal.select('rifle'),
      () => combat.arsenal.interrupt(),
    ];
    for (const stop of stops) {
      combat.reset();
      combat.arsenal.select('sword');
      fight(tuning.switchTime + 0.1, BLOCK, ahead);
      expect(isHurtFrom(0, 1, -3)).toBe(false);
      stop();
      expect(isHurtFrom(0, 1, -3)).toBe(true);
    }
  });

  it('does no damage, and waits for a swing to finish', () => {
    fight(1, { ...BLOCK, ...ATTACK }, ahead);
    expect(damageTo(0)).toBe(0);
    combat.reset();
    fight(STEP_SECONDS, ATTACK, ahead);
    fight(swing.time / 2, BLOCK, ahead);
    expect(combat.arsenal.sword.blocking).toBe(false);
    fight(swing.time, BLOCK, ahead);
    expect(combat.arsenal.sword.blocking).toBe(true);
    expect(damageTo(0)).toBe(swing.damage);
  });
});

describe('steam rifle', () => {
  const target = new Vector3(0, 1.2, -30);
  const { damage, quickShotCharge, powerDelay, fullPowerTime, reloadTime } = tuning.rifle;
  const [quickDamage, fullDamage] = damage;
  let dealt: number[];

  beforeEach(() => {
    setUp(dummyAt(0, -30));
    dealt = [];
    vi.spyOn(combat.targets[0], 'takeHit').mockImplementation((amount) => {
      dealt.push(amount);
    });
    combat.arsenal.select('rifle');
    fight(tuning.switchTime + 0.05, NOTHING, target);
  });

  /** Holds the trigger for some seconds, lets go, and waits for the bolt to arrive. */
  function shoot(held = 0.05): void {
    fight(held, ATTACK, target);
    fight(0.4, NOTHING, target);
  }

  it('shoots bolts that take time to arrive', () => {
    fight(0.05, ATTACK, target);
    fight(0.05, NOTHING, target);
    expect(combat.bolts.flying).toHaveLength(1);
    expect(dealt).toEqual([]);
    fight(0.3, NOTHING, target);
    expect(dealt).toEqual([quickDamage]);
    expect(combat.bolts.flying).toHaveLength(0);
  });

  it('shoots only when the trigger is released', () => {
    fight(3, ATTACK, target);
    expect(dealt).toEqual([]);
  });

  it('stays a quick shot when held for less than half a second', () => {
    expect(powerDelay).toBe(0.5);
    shoot(powerDelay - 0.05);
    expect(dealt).toEqual([quickDamage]);
    expect(combat.arsenal.rifle.charge).toBeCloseTo(1 - quickShotCharge);
  });

  it('gets stronger the longer it is held, up to full power after four seconds', () => {
    expect(fullPowerTime).toBe(4);
    shoot(2);
    combat.arsenal.reset();
    shoot(fullPowerTime + 0.1);
    expect(combat.arsenal.rifle.charge).toBe(0);
    combat.arsenal.reset();
    shoot(fullPowerTime + 3);
    expect(dealt[0]).toBeGreaterThan(quickDamage);
    expect(dealt[0]).toBeLessThan(fullDamage);
    expect(dealt.slice(1)).toEqual([fullDamage, fullDamage]);
  });

  it('can only use the charge that is left', () => {
    shoot();
    shoot();
    expect(combat.arsenal.rifle.charge).toBeCloseTo(0.5);
    fight(fullPowerTime + 1, ATTACK, target);
    expect(combat.arsenal.rifle.power).toBeCloseTo(0.5);
    fight(0.4, NOTHING, target);
    // Half a charge lies one third of the way from a quick shot (0.25) to full power.
    expect(dealt[2]).toBe(Math.round(quickDamage + (fullDamage - quickDamage) / 3));
    expect(combat.arsenal.rifle.charge).toBe(0);
  });

  it('does not recharge by itself, and does not shoot when empty', () => {
    shoot(fullPowerTime + 0.1);
    fight(10, NOTHING, target);
    expect(combat.arsenal.rifle.charge).toBe(0);
    expect(combat.arsenal.rifle.status.hint).toBe('empty');
    shoot(2);
    expect(dealt).toHaveLength(1);
  });

  it('reloads after pressing R', () => {
    shoot(fullPowerTime + 0.1);
    fight(STEP_SECONDS, { reload: true }, target);
    fight(reloadTime / 2, NOTHING, target);
    expect(combat.arsenal.rifle.charge).toBeCloseTo(0.5, 1);
    fight(reloadTime / 2 + 0.05, NOTHING, target);
    expect(combat.arsenal.rifle.charge).toBe(1);
    expect(combat.arsenal.rifle.reloading).toBe(false);
  });

  it('changes colour with its power', () => {
    const { rifle } = combat.arsenal;
    expect(rifle.color).toBe(tuning.rifle.powerColors[0]);
    fight(fullPowerTime + 0.1, ATTACK, target);
    expect(rifle.color).toBe(tuning.rifle.powerColors.at(-1));
  });

  it('does not shoot when put away or paused while powering up', () => {
    fight(2, ATTACK, target);
    combat.arsenal.interrupt();
    fight(0.5, NOTHING, target);
    expect(dealt).toEqual([]);
    expect(combat.arsenal.rifle.charge).toBe(1);
  });

  it('is stopped by walls', () => {
    physics.addBox(new Vector3(0, 2, -10), new Vector3(4, 4, 0.2), new Quaternion());
    combat.events.take();
    shoot();
    expect(dealt).toEqual([]);
    const impact = combat.events.take().find((event) => event.type === 'impact');
    expect(impact).toMatchObject({ hurt: false });
    expect(impact?.point.z).toBeCloseTo(-9.9, 1);
  });
});

describe('a rifle shot at full power', () => {
  const ahead = new Vector3(0, 1.2, -100);
  const { damage, knockback, fullPowerTime, boltSpeed } = tuning.rifle;
  const [, fullDamage] = damage;
  /** Every hit in the order it happened: who, how much damage, and how strong the push is. */
  let hits: [index: number, damage: number, push: number][];

  /** `lasting` targets survive everything. The others break as usual. */
  function setUpRow(placements: TargetPlacement[], lasting = true): void {
    setUp(...placements);
    hits = [];
    combat.targets.forEach((target, index) => {
      const takeHit = target.takeHit.bind(target);
      vi.spyOn(target, 'takeHit').mockImplementation((amount, push) => {
        hits.push([index, amount, push.length()]);
        takeHit(lasting ? 0 : amount, push);
      });
    });
    combat.arsenal.select('rifle');
    fight(tuning.switchTime + 0.05, NOTHING, ahead);
    combat.events.take();
  }

  function shoot(held = fullPowerTime + 0.1): void {
    fight(held, ATTACK, ahead);
    fight(1, NOTHING, ahead);
  }

  const victims = () => hits.map(([index]) => index);
  const row = (...distances: number[]) => distances.map((distance) => dummyAt(0, -distance));
  const impacts = () => combat.events.take().filter((event) => event.type === 'impact');

  it('goes through everyone with full damage and push, and stops at the wall', () => {
    physics.addBox(new Vector3(0, 2, -60), new Vector3(8, 4, 0.2), new Quaternion());
    setUpRow([...row(5, 6, 8, 20, 21, 50), dummyAt(0, -62)]);
    shoot();
    const everything = [fullDamage, expect.closeTo(knockback[1])];
    expect(hits).toEqual([0, 1, 2, 3, 4, 5].map((index) => [index, ...everything]));
    const seen = impacts();
    expect(seen.map(({ hurt }) => hurt)).toEqual([...Array(6).fill(true), false]);
    expect(seen.at(-1)?.point.z).toBeCloseTo(-59.9);
  });

  it('is the only one that does so', () => {
    setUpRow(row(5, 8));
    // One step short of full power.
    shoot(fullPowerTime - STEP_SECONDS);
    expect(victims()).toEqual([0]);
    expect(hits[0][1]).toBeLessThan(fullDamage);
    combat.arsenal.reset();
    shoot(0.05);
    expect(victims()).toEqual([0, 0]);
  });

  it('does not happen when the charge is not full', () => {
    setUpRow(row(5, 8));
    shoot(0.05);
    shoot();
    expect(victims()).toEqual([0, 0]);
  });

  it('hits each victim once, also when they overlap or stay in the bolt', () => {
    setUpRow([...row(5, 5, 5.3, 5.6), { ...dummyAt(0, -9), moveTo: [0, 0, -40], moveTime: 0.3 }]);
    shoot();
    expect(victims().sort()).toEqual([0, 1, 2, 3, 4]);
  });

  it('hits a victim once that flies along with it', () => {
    setUpRow(row(5));
    const [target] = combat.targets;
    fight(fullPowerTime + 0.1, ATTACK, ahead);
    for (let i = 0; i < 30; i++) {
      fight(STEP_SECONDS, NOTHING, ahead);
      const [bolt] = combat.bolts.flying;
      if (bolt && hits.length > 0) target.placement.at[2] = bolt.pointAt(bolt.travelled).z - 1;
    }
    expect(boltSpeed * STEP_SECONDS).toBeGreaterThan(1);
    expect(target.position.z).toBeLessThan(-40);
    expect(victims()).toEqual([0]);
  });

  it('goes on through whoever it destroys', () => {
    setUpRow(row(5, 5.7, 10), false);
    shoot();
    expect(victims()).toEqual([0, 1, 2]);
    expect(combat.targets.map(({ alive }) => alive)).toEqual([false, false, false]);
  });

  it('ends at the end of its range', () => {
    setUpRow(row(tuning.rifle.range - 5, tuning.rifle.range + 5));
    // Level with the eyes, so that the floor is not in the way.
    const level = new Vector3(0, EYE_HEIGHT, -200);
    fight(fullPowerTime + 0.1, ATTACK, level);
    fight(2, NOTHING, level);
    expect(victims()).toEqual([0]);
    expect(combat.bolts.flying).toHaveLength(0);
  });

  it('is not stopped by somebody who died in the same step', () => {
    setUpRow(row(5, 6), false);
    const eyes = new Vector3(0, 1, -4);
    const strike = { damage: 100, color: '#ffffff', knockback: 0 };
    const quickBolt = () =>
      combat.battlefield.hitAlong(eyes, new Vector3(0, 0, -1), 5, strike, 'enemies');
    quickBolt();
    quickBolt();
    expect(victims()).toEqual([0, 1]);
  });

  it('says which hits are not its first', () => {
    setUpRow(row(5, 8, 11), false);
    shoot();
    const events = combat.events.take();
    const followUps = (type: 'impact' | 'broken') =>
      events.flatMap((event) => (event.type === type ? [event.followUp] : []));
    expect(followUps('broken')).toEqual([false, true, true]);
    expect(followUps('impact').slice(0, 3)).toEqual([false, true, true]);
  });
});

describe('practice targets', () => {
  const ahead = new Vector3(0, 1.2, -2);

  it('break and come back, but not on top of the player', () => {
    setUp(dummyAt(0, -2));
    fight(5 * tuning.sword.swing.time + 0.2, ATTACK, ahead);
    expect(combat.targets[0].alive).toBe(false);
    body.teleport(new Vector3(0, 0, -2));
    fight(targets.dummy.respawnTime + 0.5, NOTHING, ahead);
    expect(combat.targets[0].alive).toBe(false);
    body.teleport(new Vector3(0, 0, 0));
    fight(0.1, NOTHING, ahead);
    expect(combat.targets[0].health.share).toBe(1);
  });

  it('are knocked back by the rifle and return to their place', () => {
    const chest = new Vector3(0, 1.2, -5);
    setUp(dummyAt(0, -5));
    combat.arsenal.select('rifle');
    fight(0.3, NOTHING, chest);
    fight(0.05, ATTACK, chest);
    fight(0.2, NOTHING, chest);
    expect(combat.targets[0].position.z).toBeLessThan(-5.1);
    fight(2, NOTHING, chest);
    expect(combat.targets[0].position.z).toBeCloseTo(-5, 2);
  });

  it('can be hit where they are while moving', () => {
    setUp({ kind: 'disc', at: [-10, 1, -20], moveTo: [10, 1, -20], moveTime: 2 });
    combat.arsenal.select('rifle');
    fight(2, NOTHING, ahead);
    const disc = combat.targets[0].hitBox.center.clone();
    expect(disc.x).toBeCloseTo(10, 1);
    fight(0.05, ATTACK, disc);
    fight(0.3, NOTHING, disc);
    expect(damageTo(0)).toBe(tuning.rifle.damage[0]);
  });
});

describe('impact effects', () => {
  const hit = (shotStrength?: number, followUp = false): CombatEvent => ({
    type: 'impact',
    point: new Vector3(),
    color: '#ffffff',
    hurt: true,
    shotStrength,
    followUp,
  });

  it('freeze the game for a moment, only for rifle hits', () => {
    const effects = new ImpactEffects(tuning.rifle.impact);
    effects.handle([hit()]);
    expect([effects.frozen, effects.frame]).toEqual([false, 'none']);
    effects.handle([hit(1)]);
    expect([effects.frozen, effects.frame]).toEqual([true, 'light']);
    effects.step(0.2);
    effects.update(0.2);
    expect([effects.frozen, effects.frame]).toEqual([false, 'none']);
  });

  it('freeze the game once for a shot through a crowd, and keep it shaking', () => {
    const effects = new ImpactEffects(tuning.rifle.impact);
    const [, longestFreeze] = tuning.rifle.impact.freezeTime;
    let frozenSteps = 0;
    const pass = () => {
      effects.step(STEP_SECONDS);
      effects.update(STEP_SECONDS);
      if (effects.frozen) frozenSteps++;
    };
    effects.handle([hit(1), hit(1, true)]);
    while (effects.frozen) pass();
    for (let i = 0; i < 6; i++) {
      effects.handle([hit(1, true)]);
      expect([effects.frozen, effects.frame]).toEqual([false, 'none']);
      expect(effects.shake).toBe(tuning.rifle.impact.shake[1]);
      pass();
    }
    expect(frozenSteps * STEP_SECONDS).toBeLessThanOrEqual(longestFreeze);
  });
});

describe('sound files', () => {
  it('exist for every sound', () => {
    const sounds = readAsset<Record<string, { file: string }>>('data/sounds.json');
    for (const id of COMBAT_SOUNDS) {
      const file = readFileSync(`assets/sounds/${sounds[id].file}`);
      expect(file.length).toBeGreaterThan(1000);
    }
  });
});

describe('model files', () => {
  /** Reads the names of all parts in a .glb file. */
  function partNames(model: string): string[] {
    const file = readFileSync(`assets/models/${model}.glb`);
    const json = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
    return json.nodes.map((node: { name: string }) => node.name);
  }

  it('exist for everything that is used', () => {
    const room = readRoom(SANDBOX);
    for (const { kind } of room.targets) {
      const { model } = targets[kind];
      if (model) expect(partNames(model)).not.toHaveLength(0);
    }
    expect(partNames(tuning.sword.model)).toContain('glow_cable');
    expect(partNames(tuning.rifle.model)).toContain('barrel');
  });

  it('have the groups that the game moves', () => {
    expect(partNames('player')).toEqual(
      expect.arrayContaining([
        ...['hips', 'body', 'head'],
        ...['left', 'right'].flatMap((side) =>
          ['leg', 'shin', 'foot', 'arm', 'forearm', 'hand'].map((part) => `${side}_${part}`),
        ),
      ]),
    );
    expect(partNames(tuning.sword.model)).toEqual(
      expect.arrayContaining(['blade', 'blade_front', 'feather_1', 'feather_2', 'feather_3']),
    );
    expect(partNames(tuning.rifle.model)).toEqual(
      expect.arrayContaining(['barrel_back', 'barrel_front', 'sight', 'bolt', 'needle', 'battery_1', 'battery_2', 'battery_3', 'battery_4']),
    );
  });
});
