import { readFileSync } from 'node:fs';
import { Quaternion, Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { Combat } from '../src/combat/Combat';
import { NO_BUTTONS, type WeaponButtons } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import { resolveTargets, type TargetsData } from '../src/enemies/dummies';
import { PhysicsWorld, type CharacterBody } from '../src/physics/PhysicsWorld';
import { addRoomColliders } from '../src/world/roomColliders';
import { toVector, type TargetPlacement } from '../src/world/roomData';
import { arsenal, enemiesTuning, PLAYER_WIDTH, StandingMover } from './Arena';
import { LEVELS, readRoom, SANDBOX } from './rooms';

const data = JSON.parse(readFileSync('assets/data/targets.json', 'utf8')) as TargetsData;
const targets = resolveTargets(data, enemiesTuning, PLAYER_WIDTH);
const LOOKS = {
  'spider-dummy': 'spider',
  'drone-dummy': 'drone',
  'balloon-mine-dummy': 'balloonMine',
  'harpooner-dummy': 'harpooner',
  'samurai-dummy': 'samurai',
  'ninja-dummy': 'ninja',
} as const;
const MACHINES = Object.keys(LOOKS) as (keyof typeof LOOKS)[];
const NEWEST = MACHINES.slice(2);
const KINDS = [...MACHINES, 'fire-blob-dummy'];
const NOTHING = {};
const ATTACK = { attack: true };

let physics: PhysicsWorld;
let body: CharacterBody;
let combat: Combat;
let damageTaken: number;

beforeEach(async () => {
  physics = await PhysicsWorld.create();
  physics.addBox(new Vector3(0, -0.5, 0), new Vector3(200, 1, 200), new Quaternion());
  body = physics.addCharacter({ height: 1.8, radius: 0.35, stepHeight: 0.4, maxSlopeDegrees: 50 });
});

function setUp(...placements: TargetPlacement[]): void {
  combat = new Combat(physics, arsenal, targets, placements);
  damageTaken = 0;
  combat.battlefield.player = {
    position: body.position,
    takeHit: (damage) => (damageTaken += damage),
  };
}

/** Fights for some seconds from 0, 0, 0 while aiming at the middle of the first dummy. */
function fight(seconds: number, held: Partial<WeaponButtons>): void {
  const eyes = new Vector3(0, 1.62, 0);
  const direction = combat.targets[0].hitBox.center.clone().sub(eyes).normalize();
  const wielder = { body, eyes, aim: { origin: eyes, direction }, mover: new StandingMover() };
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
    combat.step(STEP_SECONDS, { ...NO_BUTTONS, ...held }, wielder, body.position);
  }
}

function shootRifle(): void {
  combat.arsenal.select('rifle');
  fight(arsenal.switchTime + 0.05, NOTHING);
  fight(0.05, ATTACK);
  fight(0.2, NOTHING);
}

const happened = (type: string) => combat.events.take().filter((event) => event.type === type);

describe('dummies that look like enemies', () => {
  it('have the model, size and health of the enemy', () => {
    for (const kind of MACHINES) {
      const { model, hitBox, health } = enemiesTuning[LOOKS[kind]];
      expect(targets[kind]).toMatchObject({ model, size: hitBox, health });
    }
    const { size, fire } = targets['fire-blob-dummy'];
    const [smallest, largest] = enemiesTuning.fireBlob.size.map((share) => share * PLAYER_WIDTH);
    expect(size[1]).toBeGreaterThan(smallest);
    expect(size[1]).toBeLessThan(largest);
    expect(fire).toEqual(enemiesTuning.fireBlob.colors);
  });

  it('follow the enemy when it is tuned', () => {
    const tuned = { ...enemiesTuning, spider: { ...enemiesTuning.spider, health: 7 } };
    expect(resolveTargets(data, tuned, PLAYER_WIDTH)['spider-dummy'].health).toBe(7);
  });

  it.each(KINDS)('stand on their place and leave the player alone: %s', (kind) => {
    setUp({ kind, at: [0, 0, -2] });
    fight(10, NOTHING);
    const { position, hitBox } = combat.targets[0];
    expect(position.toArray()).toEqual([0, 0, -2]);
    expect(hitBox.center.y).toBeCloseTo(targets[kind].size[1] / 2);
    expect(damageTaken).toBe(0);
    expect(combat.events.take()).toEqual([]);
  });

  it.each(KINDS)('go back and forth: %s', (kind) => {
    setUp({ kind, at: [-3, 0, -5], moveTo: [3, 0, -5], moveTime: 2 });
    fight(2, NOTHING);
    expect(combat.targets[0].hitBox.center.x).toBeCloseTo(3, 1);
    fight(2, NOTHING);
    expect(combat.targets[0].hitBox.center.x).toBeCloseTo(-3, 1);
  });

  it.each(KINDS)('are hit by the sword and the rifle: %s', (kind) => {
    const lost = (damage: number) => Math.min(damage, targets[kind].health);
    setUp({ kind, at: [0, 0.5, -1.8] });
    const { health } = combat.targets[0];
    fight(arsenal.sword.swing.time, ATTACK);
    expect(health.max - health.current).toBe(lost(arsenal.sword.swing.damage));
    combat.reset();
    shootRifle();
    expect(health.max - health.current).toBe(lost(arsenal.rifle.damage[0]));
  });

  it.each(MACHINES.filter((kind) => targets[kind].health > arsenal.rifle.damage[0]))('are knocked back and return: %s', (kind) => {
    setUp({ kind, at: [0, 0, -5] });
    const { position, hitBox } = combat.targets[0];
    shootRifle();
    expect(position.z).toBeLessThan(-5.1);
    fight(4, NOTHING);
    expect(position.z).toBeCloseTo(-5, 3);
    expect(hitBox.center.z).toBeCloseTo(-5, 3);
  });

  it('breaks a balloon mine with one shot, without an explosion', () => {
    setUp({ kind: 'balloon-mine-dummy', at: [0, 0, -2] });
    shootRifle();
    expect(combat.targets[0].alive).toBe(false);
    expect(damageTaken).toBe(0);
  });

  it('are in their place at once after a restart', () => {
    setUp({ kind: 'spider-dummy', at: [0, 0, -5] });
    shootRifle();
    combat.reset();
    expect(combat.targets[0].position.z).toBe(-5);
  });

  it.each([
    ...MACHINES.map((kind) => [kind, 'broken']),
    ['fire-blob-dummy', 'blobBursts'],
  ])('break and come back: %s', (kind, event) => {
    setUp({ kind, at: [0, 0, -2] });
    const [target] = combat.targets;
    target.health.damage(target.health.max - 1);
    fight(arsenal.sword.swing.time, ATTACK);
    expect(target.alive).toBe(false);
    expect(happened(event)).toHaveLength(1);
    fight(targets[kind].respawnTime + 0.1, NOTHING);
    expect(target.health.share).toBe(1);
    expect(target.position.z).toBe(-2);
  });
});

describe('dummies of the newest enemies', () => {
  const inRoom = (room: string) => readRoom(room).targets.filter(({ kind }) => (NEWEST as string[]).includes(kind));

  it('are in the training yard, one of each, and in no level', () => {
    expect(inRoom(SANDBOX).map(({ kind }) => kind).sort()).toEqual([...NEWEST].sort());
    expect(LEVELS.flatMap(inRoom)).toEqual([]);
  });

  it('stand on free floor, and can be seen from the yard', async () => {
    const world = await PhysicsWorld.create();
    addRoomColliders(readRoom(SANDBOX), world);
    const inTheYard = new Vector3(-12, 1.6, 60);
    for (const { kind, at } of inRoom(SANDBOX)) {
      const middle = toVector(at).add(new Vector3(0, targets[kind].size[1] / 2, 0));
      expect(world.raycast(middle, new Vector3(0, -1, 0), 5)?.point.y, kind).toBeCloseTo(0);
      for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        expect(world.raycast(middle, new Vector3(x, 0, z), 1.5), kind).toBeNull();
      }
      const view = middle.clone().sub(inTheYard);
      expect(world.raycast(inTheYard, view.clone().normalize(), view.length()), kind).toBeNull();
    }
  });
});
