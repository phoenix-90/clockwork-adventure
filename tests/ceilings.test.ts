import { readFileSync } from 'node:fs';
import { Box3, Ray, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { MaterialsData } from '../src/world/MaterialLibrary';
import { addRoomColliders } from '../src/world/roomColliders';
import { centreOf, toVector, type BoxData, type Triple } from '../src/world/roomData';
import { Arena, enemiesTuning, PLAYER_WIDTH } from './Arena';

import { readRoom, SANDBOX } from './rooms';

const readAsset = <T>(path: string) => JSON.parse(readFileSync(`assets/${path}`, 'utf8')) as T;
const room = readRoom(SANDBOX);
const materials = readAsset<MaterialsData>('data/materials.json');

const UP = new Vector3(0, 1, 0);
const boxAt = ({ at, size }: Pick<BoxData, 'at' | 'size'>) =>
  new Box3().setFromCenterAndSize(centreOf(at, size[1]), toVector(size));

interface Space {
  name: string;
  x: [from: number, to: number];
  z: [from: number, to: number];
  /** Just below the lowest part of its ceiling. */
  top: number;
  /** The highest that anything can get. */
  ceiling: number;
}

/** The three high rooms have skylights, the others a flat roof. */
const highRooms: Space[] = [
  { name: 'first hall', x: [-20, 20], z: [-34, 30], top: 17.2, ceiling: 18.3 },
  { name: 'second hall', x: [-20, 20], z: [-87, -35], top: 17.2, ceiling: 18.3 },
  { name: 'training yard', x: [-20, 20], z: [46, 82], top: 17.2, ceiling: 18.3 },
];
const spaces: Space[] = [
  ...highRooms,
  { name: 'side area of the yard', x: [-34, -21], z: [48, 69], top: 6.9, ceiling: 7 },
  { name: 'safe room', x: [-8, 8], z: [31, 45], top: 7.9, ceiling: 8 },
  { name: 'key room', x: [-20, -7], z: [83, 97], top: 7.3, ceiling: 7.4 },
  { name: 'shooting room', x: [-6, 6], z: [83, 97], top: 7.3, ceiling: 7.4 },
  { name: 'running room', x: [7, 20], z: [83, 97], top: 7.3, ceiling: 7.4 },
  { name: 'crawl hall', x: [21, 27], z: [52, 97], top: 7.3, ceiling: 7.4 },
];
/** The samples of the levels are behind the halls, and some of them are under the open sky. */
const inHalls = ({ at }: { at: Triple }) => at[2] < 98;
const named = (list: Space[]) => list.map((space) => [space.name, space] as const);

/** Places all over a room, up to 5 cm from its walls. */
function gridOver({ x, z }: Space, height: number, spacing = 1): Vector3[] {
  const along = ([from, to]: [number, number]) => {
    const steps = Math.ceil((to - from) / spacing);
    return Array.from({ length: steps + 1 }, (_, i) => from + 0.05 + ((to - from - 0.1) * i) / steps);
  };
  return along(x).flatMap((atX) => along(z).map((atZ) => new Vector3(atX, height, atZ)));
}

describe('ceilings of the test level', () => {
  let arena: Arena;

  beforeAll(async () => {
    arena = await Arena.create();
    addRoomColliders(room, arena.physics);
  });

  it.each(named(spaces))('%s: has something solid above every spot', (_, space) => {
    for (const spot of gridOver(space, space.top)) {
      const hit = arena.physics.raycast(spot, UP, 5);
      // Distance 0 is a chimney, which goes through this height.
      if (hit?.distance === 0) continue;
      expect(hit?.point.y).toBeLessThan(space.ceiling + 0.01);
    }
  });

  /** The doorway from the start to the open field is the only opening. */
  const leadsToField = (spot: Vector3, direction: Vector3) => {
    if (direction.x >= 0) return false;
    const { y, z } = spot.clone().addScaledVector(direction, (-35.5 - spot.x) / direction.x);
    return y > 0 && y < 5.6 && z > 72 && z < 78;
  };

  it.each(named(highRooms))('%s: has no way out in any direction', (_, space) => {
    const directions = Array.from({ length: 300 }, (_, i) => {
      const y = 1 - (2 * i + 1) / 300;
      const angle = i * Math.PI * (3 - Math.sqrt(5));
      const flat = Math.sqrt(1 - y * y);
      return new Vector3(Math.cos(angle) * flat, y, Math.sin(angle) * flat);
    });
    const spots = [1, 10, 16].flatMap((height) => gridOver(space, height, 8));
    const open = spots.filter((spot) =>
      directions.some((direction) => !arena.physics.raycast(spot, direction, 200) && !leadsToField(spot, direction)),
    );
    expect(open).toEqual([]);
  });

  it('have no faces in the same plane, which would flicker', () => {
    const parts = room.boxes.filter(({ at }) => at[1] > 17).map((box) => ({ box, solid: boxAt(box) }));
    expect(parts.length).toBeGreaterThan(20);
    for (const [i, a] of parts.entries()) {
      for (const b of parts.slice(i + 1)) {
        const shared = a.solid.clone().intersect(b.solid);
        const { x, z } = shared.getSize(new Vector3());
        if (shared.isEmpty() || x < 0.01 || z < 0.01) continue;
        expect(a.box.at[1], `${a.box.at} and ${b.box.at}`).not.toBe(b.box.at[1]);
      }
    }
  });

  it('are above all cogs, and all chimneys end inside them', () => {
    const planks = room.boxes.filter(({ at, material }) => at[1] === 18 && material === 'planks').map(boxAt);
    for (const { at, radius } of room.cogs.filter(inHalls)) expect(at[1] + radius).toBeLessThan(18);
    const chimneys = room.cylinders.filter(inHalls).filter(({ at, height, turn }) => !turn && at[1] + height > 15);
    expect(chimneys).toHaveLength(4);
    for (const { at, radius, height } of chimneys) {
      const end = new Vector3(at[0], at[1] + height, at[2]);
      const rim = new Box3().setFromCenterAndSize(end, new Vector3(2 * radius, 0.01, 2 * radius));
      expect(planks.some((plank) => plank.containsBox(rim))).toBe(true);
    }
  });

  it.each(named(highRooms))('%s: lets the sun in through its skylight', (_, space) => {
    const towardsSun = toVector(room.sun.from).normalize();
    const shady = room.boxes.filter(({ material, turn }) => !turn && (materials[material].castsShadow ?? true));
    const solids = shady.map(boxAt);
    const spots = gridOver(space, 9, 1);
    const sunny = spots.filter((spot) => {
      const ray = new Ray(spot, towardsSun);
      return !solids.some((solid) => ray.intersectsBox(solid));
    });
    // Clear patches of light, but not everywhere.
    expect(sunny.length / spots.length).toBeGreaterThan(0.3);
    expect(sunny.length / spots.length).toBeLessThan(0.8);
  });
});

describe('enemies under the ceilings', () => {
  const startFight = async (enemies = room.enemies) => {
    const arena = await Arena.create();
    addRoomColliders(room, arena.physics);
    arena.setUp(enemies, {}, room.lava, room.safeZones);
    return arena;
  };
  const FAR_AWAY = new Vector3(0, 0, 40);

  it('leaves fire blobs as much space to jump as an open sky', async () => {
    const { jumpHeight, size } = enemiesTuning.fireBlob;
    const reach = jumpHeight[1] + size[1] * PLAYER_WIDTH;
    for (const { at } of room.lava) expect(at[1] + reach).toBeLessThan(17);

    const arena = await startFight();
    const highest = room.lava.map(() => -Infinity);
    arena.wait(40, FAR_AWAY, () => {
      for (const { alive, position, radius } of arena.enemies.fireBlobs) {
        if (!alive) continue;
        const area = room.lava.findIndex(({ at, size: [, depth] }) => Math.abs(position.z - at[2]) <= depth / 2);
        highest[area] = Math.max(highest[area], position.y + radius);
      }
    });
    for (const height of highest) {
      expect(height).toBeGreaterThan(2);
      expect(height).toBeLessThan(17);
    }
  });

  it('does not make spiders wait up there', async () => {
    const { spiders } = (await startFight()).enemies;
    for (const { position, home } of spiders) expect(position.distanceTo(home)).toBeLessThan(2);
  });

  it.each([
    ['planks', [-17, 17.8, -26], [-8, 0, -24]],
    ['a window', [3, 18, 24], [0, 0, 20]],
    ['a beam over the lava lake', [0, 17.1, -56], [0, 0, -66]],
  ] as [string, Triple, Triple][])('brings an angry spider down from %s', async (_, home, player) => {
    const arena = await startFight([{ kind: 'spider', at: home }]);
    const [spider] = arena.enemies.spiders;
    expect(spider.position.y).toBeGreaterThan(17);
    spider.takeHit(0, new Vector3());
    arena.wait(20, toVector(player), () => arena.damageTaken > 0);
    expect(arena.damageTaken).toBeGreaterThan(0);
    expect(spider.position.y).toBeLessThan(3);
  });

  it.each([
    [[0, 16.2, 14]],
    [[6, 16.2, -14]],
    [[8, 16.2, -52]],
  ] as [Triple][])('drones still hit you when you hang from the ceiling at %s', async (place) => {
    const arena = await startFight();
    let highest = -Infinity;
    arena.wait(20, toVector(place), () => {
      for (const { position } of arena.enemies.drones) highest = Math.max(highest, position.y);
    });
    expect(arena.damageTaken).toBeGreaterThan(30);
    // Below the beams, with its rotor too.
    expect(highest).toBeLessThan(17);
  });
});
