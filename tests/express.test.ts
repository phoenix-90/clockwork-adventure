import { Vector3 } from 'three';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { placesOf } from '../src/world/shuffle';
import { LEVELS, mixWith, readAsset, readLevel, readRoom, someMixes } from './rooms';
import { Walker } from './walker';

/** What else there is in the train. The ways through its cars are in the tests of the mixes. */
describe('the night train', () => {
  const { room, pieces } = readLevel('express');
  const { pitDamage } = readAsset<{ pitDamage: number }>('data/player.json');
  let you: Walker;
  beforeAll(() => PhysicsWorld.prepare());
  afterEach(() => you?.dispose());
  const train = () => you.level.train!;
  const start = (mix = room.shuffle!.usual) => {
    you = new Walker(readRoom('express', mix));
    you.standAt(...room.spawn.at);
  };
  /** Gets on, waits until the train is fast, and then is in one of its cars. */
  const enter = (piece: string, seconds = room.train!.startTime + 0.5) => {
    const mix = mixWith('express', piece);
    start(mix);
    you.standAt(0, 0.05, -9);
    you.wait(seconds);
    you.enter(placesOf(room.shuffle!, mix, pieces).find(({ name }) => name === piece)!);
  };

  it('is the level before the last one, without a boss', () => {
    expect(LEVELS[LEVELS.length - 2]).toBe('express');
    expect(room.arena).toBeUndefined();
  });

  it('has only ticket inspectors, snapping suitcases and windup mice', () => {
    const kinds = new Set([room, ...Object.values(pieces)].flatMap(({ enemies = [] }) => enemies.map(({ kind }) => kind)));
    expect([...kinds].sort()).toEqual(['inspector', 'mouse', 'suitcase']);
    for (const calm of ['sleeping-car', 'observation-car']) expect(pieces[calm].enemies ?? [], calm).toEqual([]);
  });

  it('has 18 to 26 enemies in each round', () => {
    for (const mix of someMixes(room.shuffle!, 200)) {
      const { length } = readRoom('express', mix).enemies;
      expect(length).toBeGreaterThanOrEqual(18);
      expect(length).toBeLessThanOrEqual(26);
    }
  });

  it('waits at the platform, and leaves when you are on board', () => {
    start();
    const door = () => you.level.puzzles.doors.find(({ data }) => data.train)!;
    const up = () => door().drawPosition(1).y - door().data.size[1] / 2;
    you.wait(3);
    expect(train().journey).toBe('waiting');
    expect(up()).toBeGreaterThan(door().data.size[1]);
    you.follow([0, 4], [0, -9]);
    expect(train().journey).toBe('rolling');
    you.wait(room.train!.startTime);
    expect(up()).toBeCloseTo(0);
    expect(train().speed).toBeCloseTo(room.train!.speed);
    expect(() => you.walk(0, 3, {}, 2)).toThrow();
  });

  it('leaves nobody at a platform that is not there any more', () => {
    start();
    you.standAt(0, 0.05, -9);
    you.wait(1);
    you.level.player.teleport(new Vector3(0, 3, 10));
    you.wait(0.1);
    expect(you.lostHealth).toBe(pitDamage);
    expect(you.at.z).toBeLessThan(0);
  });

  it('only stops when somebody pulls the brake, and then as smoothly as its scenery', () => {
    enter('dining-car');
    you.press('big brake');
    let before = train().travelled;
    let speed = Infinity;
    const { remaining } = (you.wait(0.02), train());
    const from = train().travelled;
    while (!train().arrived) {
      you.step({});
      const moved = train().travelled - before;
      expect(train().speed).toBeLessThanOrEqual(speed);
      expect(moved).toBeGreaterThanOrEqual(0);
      [before, speed] = [train().travelled, train().speed];
    }
    expect(train().travelled - from).toBeCloseTo(remaining, 1);
    expect(train().speed).toBe(0);
    expect(train().remaining).toBe(0);
  });

  it('stands at the platform again after a restart', () => {
    enter('dining-car');
    you.press('big brake');
    you.wait(1);
    you.level.restart();
    expect(train().journey).toBe('waiting');
    expect(train().travelled).toBe(0);
    you.wait(0.5);
    expect(train().journey).toBe('waiting');
  });

  it('brings you back when you fall off, also between the two roofs', () => {
    for (const [x, z] of [[0, -32.5], [2, -32.5], [-4, -33.4], [6, -24], [-5.6, -42]]) {
      enter('roof-run', 0.5);
      you.standAt(0, 6.15, -38);
      const { player } = you.level;
      const { x: middle, z: at } = you.level.checkpoints.spawn;
      player.teleport(new Vector3(middle + x, 6.2, at));
      const place = placesOf(room.shuffle!, mixWith('express', 'roof-run'), pieces)[0].at;
      player.teleport(new Vector3(place[0] + x, 6.2, place[2] + z));
      you.go({}, 4, () => you.lostHealth > 0);
      expect(you.at.y).toBeGreaterThan(6);
      you.dispose();
    }
    enter('roof-run', 0.1);
  });

  describe('signals over the roof', () => {
    const signals = () => you.level.obstacles.signals[0];
    /** Stands on the roof until this many of them have gone by. */
    const stay = (behaviour: 'stands' | 'jumps' | 'ducks', wanted: boolean) => {
      enter('roof-run');
      you.standAt(0, 6.15, -20);
      const { z } = you.level.player.position;
      const { player, health } = you.level;
      // The next one of the kind that we want, alone.
      you.go({}, 12, () => {
        health.refill(100);
        const next = signals().next(z + 1)!;
        return next.high === wanted && z - next.z < 24 && z - next.z > 14;
      });
      const next = signals().next(z)!;
      const near = () => signals().at(train().travelled).find(({ index }) => index === next.index)!;
      you.go({ jump: () => behaviour === 'jumps' && z - near().z < 8, crouch: behaviour === 'ducks' }, 2, () => near().z > z + 3);
      expect(player.position.y).toBeGreaterThan(6);
      return you.lostHealth;
    };
    const { damage } = pieces['roof-run'].signals![0];

    it('hit whoever stands there', () => {
      expect(stay('stands', false)).toBe(damage);
      you.dispose();
      expect(stay('stands', true)).toBe(damage);
    });

    it('can be jumped over if they are low, and ducked under if they are high', () => {
      expect(stay('jumps', false)).toBe(0);
      you.dispose();
      expect(stay('ducks', true)).toBe(0);
      you.dispose();
      expect(stay('ducks', false)).toBe(damage);
      you.dispose();
      expect(stay('jumps', true)).toBe(damage);
    });

    it('ring a bell before they get to you, but only up there', () => {
      const rings = () => you.level.combat.events.take().filter(({ type }) => type === 'signalRings').length;
      enter('roof-run');
      rings();
      you.wait(6);
      expect(rings()).toBe(0);
      you.standAt(0, 6.15, -20);
      you.wait(6);
      expect(rings()).toBeGreaterThanOrEqual(3);
    });
  });
});
