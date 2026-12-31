import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { centreOf, toVector, type Triple } from '../src/world/roomData';
import { coveringMixes, LEVELS, readAsset, readRoom, SANDBOX } from './rooms';

/** Every room that can be played. Levels with random rooms are there a few times, so that all of these are at every place. */
const ROOMS = [SANDBOX, ...LEVELS].flatMap((name) => coveringMixes(name).map((mix) => [[name, ...mix].join(', '), readRoom(name, mix)] as const));

it('has signs only in the sandbox, and one in the last level about calling the mech', () => {
  expect(readRoom(SANDBOX).signs).not.toHaveLength(0);
  for (const [name, { signs }] of ROOMS.slice(1)) expect(signs, name).toHaveLength(name === LEVELS.at(-1) ? 1 : 0);
  const [{ text }] = readRoom(LEVELS.at(-1)!).signs;
  // The same keys in the same order as in the code.
  const { keys } = readAsset<{ keys: string[] }>('data/mech.json');
  expect(text.match(/\b(up|left|down|right)\b/g)).toEqual(keys.map((key) => key.replace('Arrow', '').toLowerCase()));
});

it('has enemies that come back only in the sandbox', () => {
  expect(readRoom(SANDBOX).enemiesReturn).toBe(true);
  for (const name of LEVELS) expect(readRoom(name).enemiesReturn, name).toBeFalsy();
});

describe.each(ROOMS)('room "%s"', (_, room) => {
  const boxAt = (at: Triple, size: Triple) =>
    new Box3().setFromCenterAndSize(centreOf(at, size[1]), toVector(size));
  /** Turned boxes are left out too, because their edges are not where their size says. */
  const solids = room.boxes.filter(({ turn, solid }) => !turn && solid !== false).map(({ at, size }) => boxAt(at, size));
  /** True if a box is in a solid. Touching does not count. */
  const isBlocked = (box: Box3) => {
    const inner = box.clone().expandByScalar(-0.01);
    return solids.some((solid) => solid.intersectsBox(inner));
  };
  const isSolid = (point: Vector3) => solids.some((solid) => solid.containsPoint(point));

  // Some mixes of the village have no doors at all.
  it('has doors that fit', () => {
    for (const { note, at, size } of room.doors) {
      const closed = boxAt(at, size);
      expect(isBlocked(closed), note).toBe(false);

      // No gaps to slip through: wall on both sides and above, floor below.
      const middle = closed.getCenter(new Vector3());
      const alongX = size[0] > size[2];
      const sideways = alongX ? new Vector3(size[0] / 2 + 0.1, 0, 0) : new Vector3(0, 0, size[2] / 2 + 0.1);
      const upwards = new Vector3(0, size[1] / 2 + 0.1, 0);
      for (const offset of [sideways, upwards]) {
        expect(isSolid(middle.clone().add(offset)), note).toBe(true);
        expect(isSolid(middle.clone().sub(offset)), note).toBe(true);
      }
      // Slid up completely, it is hidden in the wall.
      expect(isSolid(middle.clone().add(new Vector3(0, size[1], 0))), note).toBe(true);
    }
  });

  describe('things in it', () => {
    it('has keys and plates in free places', () => {
      const plates = room.switches.filter(({ kind }) => kind === 'plate');
      for (const { at } of plates) expect(isBlocked(boxAt(at, [1.6, 1.8, 1.6]))).toBe(false);
      for (const { at } of room.keys) expect(isBlocked(boxAt(at, [0.6, 0.6, 0.6]))).toBe(false);
    });

    it('has buttons on walls', () => {
      for (const { kind, at, turn = 0 } of room.switches) {
        if (kind !== 'button') continue;
        const forward = new Vector3(0, 0, 0.1).applyAxisAngle(new Vector3(0, 1, 0), (turn * Math.PI) / 180);
        expect(isSolid(toVector(at).sub(forward))).toBe(true);
        expect(isSolid(toVector(at).add(forward))).toBe(false);
      }
    });
  });

  it('starts at the edge of the map', () => {
    // How far the start is from the nearest side of everything that is solid.
    const all = [...solids, ...[...room.tapers, ...room.hulls].filter(({ solid }) => solid !== false).map(({ at, size }) => boxAt(at, size))];
    const bounds = all.reduce((sum, box) => sum.union(box), new Box3());
    const [x, , z] = room.spawn.at;
    const { min, max } = bounds;
    expect(Math.min(x - min.x, max.x - x, z - min.z, max.z - z)).toBeLessThan(6.5);
  });

  it('only uses materials that exist', () => {
    const known = Object.keys(readAsset<object>('data/materials.json'));
    const passing = (room.train?.scenery ?? []).flatMap(({ boxes = [], cylinders = [], tapers = [], balls = [], rings = [] }) => [boxes, cylinders, tapers, balls, rings]);
    const lists = [...passing, room.boxes, room.cylinders, room.tapers, room.balls, room.cogs, room.propellers, room.hulls, room.balloons, room.rings];
    const clockwork = [room.turntables, room.wheels, room.pendulums, room.clockHands];
    const others = [room.doors, room.lifts, room.belts, room.hammers, room.crumbling, ...clockwork];
    for (const { material } of [...lists, ...others].flat()) expect(known).toContain(material);
    for (const { floor } of room.wheels) expect(known).toContain(floor);
    for (const { trim } of room.hulls) expect(known).toContain(trim);
    for (const { ribs } of room.balloons) expect(known).toContain(ribs);
    for (const { balloon } of room.lifts) if (balloon) expect(known).toContain(balloon);
  });
});
