import { Box3, Vector3 } from 'three';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { DYING } from '../src/enemies/crownScenes';
import { Level, PORTAL_SIZE } from '../src/level/Level';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { standBox, Stands } from '../src/rewards/stands';
import { centreOf, toVector, type RoomData } from '../src/world/roomData';
import { Colosseum, colosseum, colosseumTuning } from './Colosseum';
import { LEVELS, readPractice, readRoom, SANDBOX } from './rooms';
import { Walker } from './walker';

const sandbox = readRoom(SANDBOX);
const practice = readPractice();
const zonesOf = (room: RoomData) => room.safeZones.map(({ at, size }) => new Box3().setFromCenterAndSize(centreOf(at, size[1]), toVector(size)));

beforeAll(() => PhysicsWorld.prepare());

describe('the portals of the sandbox', () => {
  let you: Walker | null = null;
  afterEach(() => {
    you?.dispose();
    you = null;
  });

  it('lead to a sample of every level, in the order of the levels', () => {
    expect(sandbox.destinations.map(({ level }) => level)).toEqual(LEVELS);
    // Only the last arena is a room of its own.
    expect(sandbox.destinations.filter(({ at }) => !at).map(({ level }) => level)).toEqual(['colosseum']);
  });

  it('are at both ends of the long hallway, and only the one at the start asks', () => {
    const [start, end] = sandbox.portals;
    expect(sandbox.portals).toHaveLength(2);
    expect(start.to).toBeUndefined();
    expect(end.to).toBe('colosseum');
    expect(end.at[0] - start.at[0]).toBeGreaterThan(300);
  });

  it('are not in the levels', () => {
    for (const name of LEVELS) expect(readRoom(name).portals, name).toHaveLength(0);
  });

  it('can be used by whoever walks up to them from the start of the sandbox', () => {
    you = new Walker(sandbox);
    you.standAt(-30, 0.05, 82);
    you.walk(-30, 103);
    expect(you.level.usable).toBeNull();
    you.go({ to: [-34, 103] }, 3, () => you!.level.usable === 'portal');
    expect(you.level.portals.nearestTo(you.at)?.to).toBeUndefined();
    you.standAt(271, 0.05, 103);
    you.go({ to: [274, 103] }, 3, () => you!.level.usable === 'portal');
    expect(you.level.portals.nearestTo(you.at)?.to).toBe('colosseum');
  });

  it('do not stand in the way of each other, the shop or the workbench', () => {
    const boxes = [...new Stands(sandbox.portals, PORTAL_SIZE).boxes, ...sandbox.shops.map((each) => standBox(each, [2.6, 2.5, 1.25]))];
    boxes.forEach((box, i) => expect(boxes.slice(i + 1).some((other) => other.intersectsBox(box))).toBe(false));
  });

  it('take you to a safe place in front of the right door, looking at it', () => {
    you = new Walker(sandbox);
    const zones = zonesOf(sandbox);
    for (const { level, at, facing } of sandbox.destinations) {
      if (!at) continue;
      you.level.arriveAt(toVector(at));
      you.go({}, 1, () => you!.level.player.grounded);
      expect(you.at.distanceTo(toVector(at)), level).toBeLessThan(0.2);
      expect(zones.some((zone) => zone.containsPoint(you!.at.clone().setY(1))), level).toBe(true);
      expect(facing, level).toBe(180);
      // The sign with the name of the level is right next to it.
      const { name } = readRoom(level);
      const sign = sandbox.signs.find(({ text }) => text.includes(name))!;
      expect(Math.abs(sign.at[0] - at[0]), level).toBeLessThan(6);
      // Nothing is between you and the door.
      const hit = you.level.physics.raycast(you.at.clone().setY(1.2), new Vector3(0, 0, 1), 5);
      expect(hit, level).toBeNull();
    }
  });

  it('bring you back to where you arrived after a fall', () => {
    you = new Walker(sandbox);
    you.level.arriveAt(new Vector3(181, 0, 102.4));
    you.level.player.teleport(new Vector3(181, -20, 125));
    you.go({}, 1, () => you!.at.y > -1);
    expect(you.at.x).toBeCloseTo(181, 0);
    expect(you.at.z).toBeLessThan(104);
  });
});

describe('the sample of the last boss', () => {
  it('is the real arena, but without cogs to earn, and with a portal behind you', () => {
    expect(practice.boxes).toEqual(colosseum.boxes);
    expect(practice.enemies).toEqual(colosseum.enemies);
    expect(practice.arena).toEqual(colosseum.arena);
    expect(practice.noCogs).toBe(true);
    expect(practice.portals).toHaveLength(1);
    expect(practice.portals[0].to).toBeUndefined();
    // The level itself stays as it was.
    expect(colosseum.noCogs).toBeUndefined();
  });

  it('starts you in the safe tunnel, out of reach of the portal until you turn around', () => {
    const level = new Level(practice, colosseumTuning, new Colosseum(practice).progress);
    expect(level.canChangeWeapons).toBe(true);
    expect(level.usable).toBeNull();
    level.player.teleport(new Vector3(0, 0.05, 158.9));
    expect(level.usable).toBe('portal');
    level.dispose();
  });

  it('is the whole fight, and the way out opens at the end without any cogs', () => {
    const game = new Colosseum(practice);
    game.startFight();
    expect(game.boss.mood).not.toBe('sleeping');
    game.goToStage(3);
    game.boss.takeHit(1e6, new Vector3());
    // The slow moment before the hit takes a little longer.
    game.wait(DYING.length + 1.5);
    expect(game.boss.beaten).toBe(true);
    expect(game.mech.leave()).toBe(true);
    game.waitUntil(() => game.mech.phase === 'waiting', 10);
    game.level.player.teleport(new Vector3(0, 0.1, -112));
    game.waitUntilThere();
    expect(game.level.finished).toBe(true);
    // By now everything that lay around is yours. In the level itself it would be 300.
    expect(game.progress.cogs).toBe(0);
    expect(game.progress.exp + game.progress.level).toBeGreaterThan(1);
  });
});
