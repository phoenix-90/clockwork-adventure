import { readFileSync } from 'node:fs';
import { Quaternion, Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import { Combat, type TargetsTuning } from '../src/combat/Combat';
import { STEP_SECONDS } from '../src/core/GameLoop';
import { PhysicsWorld, type CharacterBody } from '../src/physics/PhysicsWorld';
import type { RoomData, TargetPlacement } from '../src/world/roomData';

const readAsset = <T>(path: string) => JSON.parse(readFileSync(`assets/${path}`, 'utf8')) as T;
const tuning = readAsset<ArsenalTuning>('data/weapons.json');
const targets = readAsset<TargetsTuning>('data/targets.json');
const EYE_HEIGHT = 1.62;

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

/** Fights for some seconds, aiming at a point. */
function fight(seconds: number, attacking: boolean, target: Vector3): void {
  const eyes = new Vector3(0, EYE_HEIGHT, 0);
  const aim = { origin: eyes.clone(), direction: target.clone().sub(eyes).normalize() };
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
    combat.step(STEP_SECONDS, attacking, { body, eyes: eyes.clone(), aim }, body.position);
  }
}

const damageTo = (index: number) =>
  combat.targets[index].health.max - combat.targets[index].health.current;

describe('laser sword', () => {
  const ahead = new Vector3(0, 1.2, -2);

  it('hits every target in front with one swing, once', () => {
    setUp(dummyAt(-1.2, -1.8), dummyAt(0, -2), dummyAt(1.2, -1.8), dummyAt(0, 2));
    fight(STEP_SECONDS, true, ahead);
    fight(tuning.sword.swingTime, false, ahead);
    expect([0, 1, 2].map(damageTo)).toEqual([20, 20, 20]);
    expect(damageTo(3)).toBe(0);
  });

  it('does not reach far targets', () => {
    setUp(dummyAt(0, -4));
    fight(1, true, ahead);
    expect(damageTo(0)).toBe(0);
  });

  it('does not hit through walls', () => {
    physics.addBox(new Vector3(0, 2, -1), new Vector3(4, 4, 0.2), new Quaternion());
    setUp(dummyAt(0, -2));
    fight(1, true, ahead);
    expect(damageTo(0)).toBe(0);
  });

  it('is faster but weaker per hit than the rifle', () => {
    expect(tuning.sword.damage).toBeLessThan(tuning.rifle.damage);
    expect(tuning.sword.swingTime).toBeLessThan(tuning.rifle.reloadTime);
  });
});

describe('steam rifle', () => {
  const target = new Vector3(0, 1.2, -30);
  beforeEach(() => setUp(dummyAt(0, -30)));

  /** Takes the rifle and waits until it is up. */
  function drawRifle(): void {
    combat.arsenal.select('rifle');
    fight(tuning.switchTime + 0.05, false, target);
  }

  it('shoots bolts that take time to arrive', () => {
    drawRifle();
    fight(0.1, true, target);
    expect(combat.bolts.flying).toHaveLength(1);
    expect(damageTo(0)).toBe(0);
    fight(0.3, false, target);
    expect(damageTo(0)).toBe(tuning.rifle.damage);
    expect(combat.bolts.flying).toHaveLength(0);
  });

  it('has to reload after every shot', () => {
    drawRifle();
    fight(tuning.rifle.reloadTime - 0.1, true, target);
    expect(damageTo(0)).toBe(60);
    fight(0.5, true, target);
    expect(combat.targets[0].alive).toBe(false);
  });

  it('only reloads while in hand', () => {
    drawRifle();
    fight(0.05, true, target);
    const { readiness } = combat.arsenal.rifle;
    combat.arsenal.select('sword');
    fight(3, false, target);
    expect(combat.arsenal.rifle.readiness).toBe(readiness);
  });

  it('is stopped by walls', () => {
    physics.addBox(new Vector3(0, 2, -10), new Vector3(4, 4, 0.2), new Quaternion());
    drawRifle();
    fight(1, true, target);
    expect(damageTo(0)).toBe(0);
    expect(combat.battlefield.takeImpacts()[0].point.z).toBeCloseTo(-9.9, 1);
  });
});

describe('practice targets', () => {
  const ahead = new Vector3(0, 1.2, -2);

  it('break and come back, but not on top of the player', () => {
    setUp(dummyAt(0, -2));
    fight(5 * tuning.sword.swingTime + 0.2, true, ahead);
    expect(combat.targets[0].alive).toBe(false);
    body.teleport(new Vector3(0, 0, -2));
    fight(targets.dummy.respawnTime + 0.5, false, ahead);
    expect(combat.targets[0].alive).toBe(false);
    body.teleport(new Vector3(0, 0, 0));
    fight(0.1, false, ahead);
    expect(combat.targets[0].health.share).toBe(1);
  });

  it('can be hit where they are while moving', () => {
    setUp({ kind: 'disc', at: [-10, 1, -20], moveTo: [10, 1, -20], moveTime: 2 });
    combat.arsenal.select('rifle');
    fight(2, false, ahead);
    const disc = combat.targets[0].hitBox.center.clone();
    expect(disc.x).toBeCloseTo(10, 1);
    fight(0.3, true, disc);
    expect(damageTo(0)).toBe(tuning.rifle.damage);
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
    const room = readAsset<RoomData>('rooms/playground.json');
    for (const { kind } of room.targets) expect(partNames(targets[kind].model)).not.toHaveLength(0);
    expect(partNames(tuning.sword.model)).toContain('glow_blade');
    expect(partNames(tuning.rifle.model)).toContain('barrel');
  });

  it('have the groups that the game moves', () => {
    expect(partNames('player')).toEqual(
      expect.arrayContaining(['left_leg', 'right_leg', 'left_arm', 'right_arm']),
    );
  });
});
