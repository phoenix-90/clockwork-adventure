import { Box3, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { Levels } from '../src/world/Levels';
import { centreOf, completeRoom, toVector, type PieceFile, type RoomFile, type Triple } from '../src/world/roomData';
import { drawMix, flipped, joinPieces, movePart, placesOf } from '../src/world/shuffle';
import { coveringMixes, LEVELS, readLevel, readRoom, SHUFFLED, someMixes } from './rooms';
import { Walker } from './walker';

const SMALL = { pick: { hall: 2 }, pieces: { hall: ['a', 'b', 'c'] } };

describe('a mix of rooms', () => {
  it('has as many of each kind as the level wants, and none twice', () => {
    const level = { pick: { high: 2, low: 1 }, pieces: { high: ['a', 'b', 'c'], low: ['d', 'e'] } };
    for (let i = 0; i < 50; i++) {
      const mix = drawMix(level);
      expect(new Set(mix).size).toBe(3);
      expect(mix.filter((name) => level.pieces.high.includes(name))).toHaveLength(2);
    }
  });

  it('is never the same twice in a row', () => {
    let last: string[] | null = null;
    for (let i = 0; i < 300; i++) {
      const mix: string[] = drawMix(SMALL, last);
      expect(mix).not.toEqual(last);
      last = mix;
    }
  });

  it('can be any of them, and all about equally often', () => {
    const times = new Map<string, number>();
    // The same numbers in every run.
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 6000; i++) {
      const mix = drawMix(SMALL, null, random).join();
      times.set(mix, (times.get(mix) ?? 0) + 1);
    }
    expect([...times.keys()].sort()).toEqual(['a,b', 'a,c', 'b,a', 'b,c', 'c,a', 'c,b']);
    for (const count of times.values()) expect(Math.abs(count - 1000)).toBeLessThan(150);
  });
});

describe('putting rooms in place', () => {
  it('turns around or mirrors places, directions and ways to turn', () => {
    expect(flipped([1, 2, 3], 'turned')).toEqual([-1, 2, -3]);
    expect(flipped([1, 2, 3], 'mirrored')).toEqual([-1, 2, 3]);
    const jet = { at: [1, 0, 2] as Triple, push: [3, 4, 5] as Triple };
    expect(movePart('jets', jet, [10, 0, 0], 'turned')).toEqual({ at: [9, 0, -2], push: [-3, 4, -5] });
    expect(movePart('jets', jet, [10, 0, 0], 'mirrored')).toEqual({ at: [9, 0, 2], push: [-3, 4, 5] });
    expect(movePart('turntables', { at: [1, 0, 2] as Triple, spin: 20 }, [0, 0, 0], 'mirrored')).toMatchObject({ spin: -20 });
    expect(movePart('turntables', { at: [1, 0, 2] as Triple, spin: 20 }, [0, 0, 0], 'turned')).toMatchObject({ spin: 20 });
  });

  it('does not turn around the numbers of a clock in a mirror', () => {
    // Beside the middle of a clock at x = 5, a bit to its right.
    const bar = { at: [5.4, 1, 0] as Triple, turn: [0, 0, 30] as Triple, readable: [5, 1, 0] as Triple };
    const moved = movePart('boxes', bar, [0, 0, 0], 'mirrored');
    expect(moved.at[0]).toBeCloseTo(-4.6);
    expect(moved.turn).toEqual([0, 0, 30]);
  });

  const room = { name: 'Test', doors: [{ at: [0, 0, 0], size: [1, 1, 1], material: 'iron', switches: ['@pieces'] }], shuffle: { from: [0, 0, 5], ...SMALL, end: 'end', usual: ['a', 'b'] } } as unknown as RoomFile;
  const files: Record<string, PieceFile> = { a: { end: [0, 0, -10], opens: ['bell'] }, b: { end: [2, 0, -20], opens: ['horn'] }, c: { end: [0, 0, -1] }, end: { end: [0, 0, 0] } };

  it('begins each room where the one before it ends', () => {
    expect(placesOf(room.shuffle!, ['b', 'a'], files).map(({ name, at }) => [name, ...at])).toEqual([['b', 0, 0, 5], ['a', 2, 0, -15], ['end', 2, 0, -25]]);
  });

  it('locks the last door with the switches of the rooms that are there', () => {
    expect(joinPieces(room, ['a', 'c'], files).doors![0].switches).toEqual(['bell']);
    expect(joinPieces(room, ['a', 'b'], files).doors![0].switches).toEqual(['bell', 'horn']);
    // Nothing opens it, so there is no door at all.
    expect(joinPieces(room, ['a', 'c'], { ...files, a: files.c }).doors).toEqual([]);
  });

  it('can have no doors at all', () => {
    expect(completeRoom(joinPieces({ ...room, doors: undefined }, ['a', 'c'], files)).doors).toEqual([]);
  });
});

it('gives every level but the ones with a boss other rooms in each round', () => {
  expect(LEVELS.filter((name) => !SHUFFLED.includes(name))).toEqual(['bridge', 'dial', 'colosseum']);
  const levels = new Levels(LEVELS.map((name) => readLevel(name)));
  const shape = () => levels.rooms.map((room) => JSON.stringify(room));
  const before = shape();
  for (let round = 0; round < 3; round++) {
    levels.shuffle();
    const now = shape();
    LEVELS.forEach((name, i) => expect(now[i] === before[i], name).toBe(!SHUFFLED.includes(name)));
    before.splice(0, before.length, ...now);
  }
});

/** Enough of them to have all pairs, and all threes that follow each other. */
const MANY = 4000;

describe.each(SHUFFLED)('many mixes of the %s', (level) => {
  const { room, pieces } = readLevel(level);
  const shuffle = room.shuffle!;
  const mixes = someMixes(shuffle, MANY);

  it('has a lot of them, and each one is as long as it should be', () => {
    const [rooms, all] = { factory: [7, 11], airships: [7, 11], temple: [6, 10], village: [7, 11], skyclock: [8, 12], express: [7, 11] }[level]!;
    expect(Object.values(shuffle.pieces).flat()).toHaveLength(all);
    for (const mix of mixes) expect(mix).toHaveLength(rooms);
    expect(shuffle.usual).toHaveLength(rooms);
    expect(new Set(mixes.map((mix) => mix.join())).size).toBeGreaterThan(MANY * 0.98);
  });

  it('only turns the end around if it can', () => {
    // It never is, so there have to be an even number of rooms before it.
    if (shuffle.flip) for (const mix of mixes) expect(mix.length % 2).toBe(0);
  });

  it('has a switch or a key for every door, and no name twice', () => {
    for (const mix of mixes) {
      const { doors = [], switches = [], keys = [] } = joinPieces(room, mix, pieces);
      const names = switches.map(({ name }) => name);
      expect(new Set(names).size).toBe(names.length);
      for (const { switches: needed, key } of doors) {
        for (const name of needed ?? []) expect(names).toContain(name);
        if (key) expect(keys.filter(({ name }) => name === key)).toHaveLength(1);
      }
    }
  });

  it('has no rooms that run into another one that is not next to them', () => {
    const boxesOf = (name: string) => (pieces[name].boxes ?? []).filter(({ turn, solid }) => !turn && solid !== false);
    const cache = new Map<string, Box3[]>();
    const solids = (name: string, flip?: 'turned' | 'mirrored') => {
      const key = `${name} ${flip}`;
      if (!cache.has(key)) cache.set(key, boxesOf(name).map(({ at, size }) => new Box3().setFromCenterAndSize(centreOf(flipped(at, flip), size[1]), toVector(size).subScalar(0.02))));
      return cache.get(key)!;
    };
    const checked = new Set<string>();
    for (const mix of mixes) {
      const places = placesOf(shuffle, mix, pieces);
      places.forEach((a, i) => places.slice(i + 2).forEach((b) => {
        const way = new Vector3(...b.at).sub(new Vector3(...a.at));
        const key = [a.name, a.flip, b.name, b.flip, ...way.toArray().map((value) => value.toFixed(2))].join();
        if (checked.has(key)) return;
        checked.add(key);
        const others = solids(b.name, b.flip).map((box) => box.clone().translate(way));
        for (const box of solids(a.name, a.flip)) expect(others.some((other) => other.intersectsBox(box)), key).toBe(false);
      }));
    }
  });

  describe('some of them', () => {
    beforeAll(() => PhysicsWorld.prepare());

    it('have ground under every checkpoint, and cogs to find that lie on something', () => {
      for (const mix of coveringMixes(level)) {
        const joined = readRoom(level, mix);
        const you = new Walker(joined);
        const down = new Vector3(0, -1, 0);
        for (const { at } of joined.checkpoints) {
          const ground = you.level.physics.raycast(new Vector3(at[0], at[1] + 1, at[2]), down, 1.5);
          expect(ground?.point.y, `${mix}: ${at}`).toBeCloseTo(at[1], 1);
        }
        for (const { at } of joined.cogPiles) expect(you.level.physics.raycast(new Vector3(...at), down, 2), `${mix}: cogs at ${at}`).not.toBeNull();
        you.dispose();
      }
    });
  });
});
