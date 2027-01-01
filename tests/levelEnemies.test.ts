import { Vector3 } from 'three';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { Triple } from '../src/world/roomData';
import { movePart, placesOf } from '../src/world/shuffle';
import { mixWith, readLevel, readRoom, SHUFFLED } from './rooms';
import { Walker } from './walker';

/** For each enemy of these pieces a place on your way where it has to see you, in the order of the room files. */
const PLACES: Record<string, Record<string, Triple[]>> = {
  factory: {
    'casting-hall': [[0, 0, -8], [0, 0, -45], [-12, 0, -42]],
    'cog-hall': [[0, 0, -6], [0, 0, -44], [12, 0, -44]],
    'store-room': [[-11, 0, -25], [11, 0, -30]],
    'rolling-mill': [[0, 0, -22.5], [-4, 0, -40], [10, 0, -40]],
    'crane-yard': [[5, 5, -28], [4, 0, -42], [11, 0, -42]],
    'chimney-hall': [[-9, 0, -14], [-9, 0, -31], [9, 0, -33]],
    'pipe-maze': [[-9, 0, -12], [9, 0, -20], [-2, 0, -28]],
  },
  airships: {
    'greenhouse-ship': [[0, 0, -36]],
    'rotor-ship': [[0, 0, -22], [0, 0, -23], [0, 0, -44]],
    'twin-ship': [[-5, 0, -18], [-6.5, 0, -20], [6.5, 0, -38]],
    'storm-ship': [[0, 0, -22.6], [0, 0, -45], [0, 0, -14]],
    'gun-deck': [[0, 0, -26.6], [0, 0, -42], [3.5, 0, -19], [0, 0, -37], [0, 0, -43]],
  },
  temple: {
    theatre: [[2, 0, 22], [-13, 0, -18], [0, 0, 18]],
    'cog-floor': [[11, 0, 19], [-12, 0, -18], [0, 0, 18]],
    armory: [[12, 0, 5.8], [1, 0, 17], [-12, 0, -16]],
    'blade-bridge': [[-4, 0, 20], [12, 0, -17], [0, 0, 18]],
    'drum-hall': [[-2, 0, 20], [8, 0, 21], [2, 0, -20]],
    'lantern-maze': [[18, 0, -2], [-14, 0, -17], [0, 0, 21], [0, 0, 16]],
  },
  village: {
    docks: [[0, -1.2, -25.4], [0, -1.2, -25.4], [0, -1.2, -47.4], [0, -1.2, -47.4], [0, -1.2, -47.4]],
    market: [[-0.6, 0, -22], [8.4, 0, -15], [3.4, 0, -22], [2.4, 0, -26]],
    boatyard: [[0, 0, -19.6], [0, 0, -20.4]],
    'bell-pier': [[0, 0, -31], [0, 0, -36.4], [-2, 0, -36.4]],
    'fish-market': [[3, 0, -20], [0, 0, -45], [0, 0, -31.6], [0, 0, -22.6]],
    'sunken-street': [[0, -2, -9], [-2, -2, -22.6], [0, -2, -42.6], [0, -2, -25]],
    'rope-works': [[0, 5.4, -18], [2, 5.4, -38], [0, 0, -49]],
    'water-mill': [[0, 0, -33], [2, 0, -32.4]],
    lighthouse: [[0, 0, -18.4], [6.2, 8, -24.8]],
  },
  skyclock: {
    start: [[7, 0, -7], [7, 0, -7], [7, 0, -7]],
    'gear-hall': [[10, 6, 9.6], [-11.8, 0, -10], [-11.8, 0, -10]],
    'living-rooms': [[2, 0, -6]],
    'toy-works': [[-9.4, 0, 4], [-9.4, 0, -4], [4, 0, -7.6], [10, 0, 3.6]],
    'spring-hall': [[10, 6, 9], [-8, 0, -4], [-8, 0, -1]],
    'chime-tower': [[10.4, 6, 9], [-7, 0, 3.4], [-9, 0, 4]],
    'elevator-shaft': [[9.4, 0, 9.4], [6, 6, 6], [-6, 0, 0.6]],
    'mirror-rooms': [[-9, 0, -4.6], [10.4, 0, 5], [9.6, 0, -6]],
    'weight-shaft': [[10, 6, 5], [-1, 0, -1], [-9.6, 0, -1]],
    top: [[-8, 0, -9], [-9.6, 0, -6], [-12.2, 0, -10], [-10.4, 6, -3], [0, 18, 4], [0, 18, 5], [0, 18, 5], [0, 18, -4]],
  },
  express: {
    'dining-car': [[0, 0, -9], [0, 0, -5], [2.6, 0, -28.4]],
    'luggage-car': [[0, 0, -11], [-0.6, 0, -18.6], [-0.4, 0, -25.6]],
    'mail-car': [[0, 0, -28.6], [0, 0, -28.6], [1.4, 0, -29]],
    'boiler-car': [[3.1, 0, -29], [-3.1, 0, -20], [3.1, 0, -20]],
    'kitchen-car': [[0, 0, -26.6], [-2.6, 0, -13.6], [0, 0, -21]],
    'coal-car': [[0, 0, -34.6], [0, 0, -34], [0, 0, -34]],
    'cattle-car': [[2, 0, -12], [-2.6, 0, -17.6], [-2.6, 0, -23.4], [-3, 0, -28]],
    'vault-car': [[-1.6, 0, -21], [0, 0, -27.4]],
    'roof-run': [[0, 6.1, -17], [0, 6.1, -36.4], [0, 6.1, -38]],
    engine: [[0, 0, -6], [0, 0, -5], [0, 0, -22], [0, 0, -24]],
  },
};

/** Gulls fly around their home in small circles, and so do drones and mines. */
const ROAMS = { gull: 2.5, drone: 4, balloonMine: 4 } as Record<string, number>;

describe.each(SHUFFLED)('enemies of the %s', (level) => {
  const { room, pieces } = readLevel(level);
  let you: Walker | undefined;
  beforeAll(() => PhysicsWorld.prepare());
  afterEach(leave);
  function leave() {
    you?.dispose();
    you = undefined;
  }

  /** A level with only this enemy of one of its pieces. It is the first or the second one. */
  const meet = (piece: string, index: number, at: 0 | 1) => {
    const mix = mixWith(level, piece, at);
    const place = piece === 'start' ? { at: [0, 0, 0] as Triple, flip: undefined } : placesOf(room.shuffle!, mix, pieces).find(({ name }) => name === piece)!;
    const enemy = movePart('enemies', (piece === 'start' ? room : pieces[piece]).enemies![index], place.at, place.flip);
    you = new Walker(readRoom(level, mix), [enemy]);
    you.enter(place);
    return { you, enemy, machine: you.level.enemies.machines[0] };
  };

  const all = Object.entries({ start: room, ...pieces }).flatMap(([piece, { enemies = [] }]) => enemies.map(({ kind }, i) => [piece, i, kind] as const));

  it.each(all)('%s: %i, a %s, stays at its place, also in a mirror', (piece, i) => {
    for (const at of [0, 1] as const) {
      const { you, enemy, machine } = meet(piece, i, at);
      you.wait(3);
      expect(machine.alive).toBe(true);
      // Some divers wait deep in the water.
      const home = new Vector3(...(enemy.hides ?? enemy.at));
      if (enemy.hides) home.y -= 2.6;
      expect(machine.position.distanceTo(home)).toBeLessThan(ROAMS[enemy.kind] ?? 1.5);
      leave();
    }
  });

  it('has a place for each', () => {
    for (const [piece, places] of Object.entries(PLACES[level])) {
      expect(places, piece).toHaveLength((piece === 'start' ? room : pieces[piece]).enemies!.length);
    }
  });

  it.each(all.filter(([piece]) => PLACES[level][piece]))('%s: %i, a %s, hits you if you stand still', (piece, i, kind) => {
    const { you, machine } = meet(piece, i, 0);
    you.standAt(...PLACES[level][piece][i]);
    you.go({}, 15, () => you.lostHealth > 0);
    // A mine is gone when it hits somebody.
    expect(machine.alive).toBe(kind !== 'balloonMine');
  });
});
