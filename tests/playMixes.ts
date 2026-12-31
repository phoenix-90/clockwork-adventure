import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { placesOf } from '../src/world/shuffle';
import { coveringMixes, readLevel, readRoom } from './rooms';
import { Walker } from './walker';

/**
 * Plays a whole level from the start to the exit, without armor and without the hook, once for each of some mixes that
 * together have every room at every place. Nobody may ever get stuck, no matter which rooms a round gets. `routes` are
 * the ways through its pieces. Every level has test files of its own, because these run at the same time. `part` is for
 * levels that take so long that they have more than one.
 */
export function playMixes(name: string, routes: Record<string, (you: Walker) => void>, [part, parts] = [0, 1]): void {
  describe(`the rooms of the ${name} in another order`, () => {
    const { room, pieces } = readLevel(name);
    let you: Walker;
    beforeAll(() => PhysicsWorld.prepare());
    afterEach(() => you.dispose());

    it.each(coveringMixes(name).filter((_, i) => i % parts === part).map((mix) => [mix.join(', '), mix] as const))('%s: can be finished', (_, mix) => {
      you = new Walker(readRoom(name, mix));
      you.standAt(...room.spawn.at);
      const play = (piece: string) => {
        try {
          routes[piece](you);
          expect(you.lostHealth, 'health lost').toBe(0);
        } catch (error) {
          throw new Error(`${piece}, seen from its entrance: ${(error as Error).message}`);
        }
      };
      if (routes.start) play('start');
      for (const place of placesOf(room.shuffle!, mix, pieces)) {
        you.enter(place);
        play(place.name);
      }
      expect(you.level.finished).toBe(true);
    }, 60_000);
  });
}
