import { readFileSync } from 'node:fs';
import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { centreOf, toVector, type RoomData, type Triple } from '../src/world/roomData';

const room = JSON.parse(readFileSync('assets/rooms/playground.json', 'utf8')) as RoomData;

const boxAt = (at: Triple, size: Triple) =>
  new Box3().setFromCenterAndSize(centreOf(at, size[1]), toVector(size));
/** Turned boxes are left out, because their edges are not where their size says. */
const solids = room.boxes.filter(({ turn }) => !turn).map(({ at, size }) => boxAt(at, size));
/** True if a box is in a solid. Touching does not count. */
const isBlocked = (box: Box3) => {
  const inner = box.clone().expandByScalar(-0.01);
  return solids.some((solid) => solid.intersectsBox(inner));
};
const isSolid = (point: Vector3) => solids.some((solid) => solid.containsPoint(point));

describe('doors of the test level', () => {
  it.each(room.doors.map((door) => [door.note, door] as const))('%s: fits', (_, { at, size }) => {
    const closed = boxAt(at, size);
    expect(isBlocked(closed)).toBe(false);

    // No gaps to slip through: wall on both sides and above, floor below.
    const middle = closed.getCenter(new Vector3());
    const alongX = size[0] > size[2];
    const sideways = alongX ? new Vector3(size[0] / 2 + 0.1, 0, 0) : new Vector3(0, 0, size[2] / 2 + 0.1);
    const upwards = new Vector3(0, size[1] / 2 + 0.1, 0);
    for (const offset of [sideways, upwards]) {
      expect(isSolid(middle.clone().add(offset))).toBe(true);
      expect(isSolid(middle.clone().sub(offset))).toBe(true);
    }
    // Slid up completely, it is hidden in the wall.
    expect(isSolid(middle.clone().add(new Vector3(0, size[1], 0)))).toBe(true);
  });
});

describe('things in the test level', () => {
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
