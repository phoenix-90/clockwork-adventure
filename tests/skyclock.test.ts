import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { placesOf } from '../src/world/shuffle';
import { mixWith, readLevel, readRoom } from './rooms';
import { Walker } from './walker';

/** What else there is in the clocktower. The way up through all of its storeys is in the tests of the mixes. */
describe('the clocktower', () => {
  const { room, pieces } = readLevel('skyclock');
  let you: Walker;
  beforeAll(() => PhysicsWorld.prepare());
  afterEach(() => you?.dispose());
  /** Goes to one of its storeys. */
  const enter = (piece: string, at: 0 | 1 = 0) => {
    const mix = mixWith('skyclock', piece, at);
    you = new Walker(readRoom('skyclock', mix));
    you.enter(placesOf(room.shuffle!, mix, pieces).find(({ name }) => name === piece)!);
  };
  const landsOn = (height: number) => () => you.level.player.grounded && Math.abs(you.at.y - height) < 0.1;

  it('has only samurai, tall clocks and windup mice', () => {
    const kinds = new Set([room, ...Object.values(pieces)].flatMap(({ enemies = [] }) => enemies.map(({ kind }) => kind)));
    expect([...kinds].sort()).toEqual(['mouse', 'samurai', 'tallClock']);
    // Nothing waits in these.
    for (const calm of ['library', 'music-rooms', 'pendulum-hall', 'bedroom']) expect(pieces[calm].enemies ?? [], calm).toEqual([]);
  });

  it('is always just as high', () => {
    for (const [kind, names] of Object.entries(room.shuffle!.pieces)) for (const name of names) expect(pieces[name].end, name).toEqual([0, kind === 'high' ? 12 : 6, 0]);
  });

  it('entrance: the door to the stairs needs the key', () => {
    you = new Walker(readRoom('skyclock'));
    you.standAt(-8, 0.05, 5);
    you.wait(1.5);
    expect(() => you.walk(-8, 0, {}, 2)).toThrow();
  });

  it.each([0, 1] as const)('gear hall: a fall costs nothing, and the cog store is open', (at) => {
    enter('gear-hall', at);
    you.standAt(-2.8, 3.65, 9.4);
    you.go({ to: [2, 0] }, 4, landsOn(0));
    you.follow([6.6, -7], [11.8, -7], [11.8, 1]);
    expect(you.lostHealth).toBe(0);
  });

  it('living rooms: the glass dome can be reached on both sides of the tower', () => {
    for (const at of [0, 1] as const) {
      enter('living-rooms', at);
      you.standAt(-10.2, 0.05, 7);
      you.follow([-18.4, 7], [-19, 4], [-18.4, 7], [-10.2, 7]);
      expect(you.at.y).toBeCloseTo(0, 1);
      you.dispose();
    }
    enter('living-rooms');
  });

  it('pendulum hall: whoever stands under a pendulum gets hurt', () => {
    enter('pendulum-hall');
    you.standAt(0, 5.05, 9.25);
    you.go({}, 4, () => you.lostHealth >= 20);
  });

  it('weight shaft: a fall costs nothing, and a weight that comes down pushes you aside', () => {
    enter('weight-shaft');
    you.standAt(-3.7, 6.05, 1.6);
    you.go({ to: [2.4, 1.6], sprint: true }, 4, landsOn(0));
    for (const [x, z] of [[-7.9, -10.4], [-9.1, -11.4], [-7, -9.4]]) {
      const weight = you.lift(-7.9, -0.35, -10.4);
      you.go({}, 12, () => you.seen(weight.center).y > 2.6);
      you.standAt(x, 0.05, z);
      you.wait(8);
      you.go({ to: [-11, -10.4], jump: () => true }, 6, (at) => at.x < -10.4 && landsOn(0)());
    }
    expect(you.lostHealth).toBe(0);
  });

  it('spring hall: a fall costs nothing', () => {
    enter('spring-hall');
    you.standAt(2.8, 4.55, -3.4);
    you.go({ to: [-4, 0] }, 4, landsOn(0));
    expect(you.lostHealth).toBe(0);
  });

  it('chime tower: the door to the stairs is shut until all three bells have rung', () => {
    enter('chime-tower');
    you.standAt(10.4, 6.05, 6);
    for (const bell of ['low chime', 'middle chime']) you.press(bell);
    you.wait(1.5);
    expect(() => you.walk(10.4, 2, {}, 2)).toThrow();
    you.press('high chime');
    you.wait(1.5);
    you.walk(10.4, 2);
  });

  it('elevator shaft: the steam hurts on one side only, and nobody gets stuck below the elevator', () => {
    enter('elevator-shaft');
    you.press('elevator button');
    const elevator = you.lift(0, -0.3, 0);
    you.go({}, 20, () => you.seen(elevator.center).y > 4);
    for (const z of [1.4, -1.4]) {
      you.standAt(0.4, 0.05, z);
      you.catch(elevator, 0, -0.3, 0);
      you.follow([-2.4, 0], [-5, 0]);
      you.go({}, 20, () => you.seen(elevator.center).y > 3);
      expect(you.lostHealth, `at ${z}`).toBe(0);
    }
    you.catch(elevator, 0, -0.3, 0);
    you.walk(-1, -1.4);
    you.go({ to: [-1, -1.4] }, 12, () => you.lostHealth > 0);
  });

  it('toy works: the stamps hurt, and the belt cannot be left out', () => {
    enter('toy-works');
    you.standAt(-2, 0.25, 4);
    // It has to be walked against, to stay in one place.
    you.go({ to: [-2, 4] }, 5, () => you.lostHealth >= 20);
    // Glass on both sides.
    you.standAt(0.7, 0.25, 4);
    expect(() => you.go({ to: [0.7, -2], jump: () => true }, 2, ({ z }) => z < 1.6)).toThrow();
  });

  it('clock room: a fall from the hand costs nothing', () => {
    enter('top');
    you.standAt(-6.2, 12.05, 12.4);
    you.go({ to: [-3, 9] }, 6, landsOn(6));
    you.wait(12);
    expect(you.lostHealth).toBe(0);
  });

  it('bell room: the exit is shut until the bell rings', () => {
    enter('top');
    you.standAt(0, 18.05, 6.4);
    expect(() => you.go({ to: [0, 14] }, 2, () => you.level.finished)).toThrow();
    you.press('great bell');
    you.wait(1.5);
    you.go({ to: [0, 14] }, 4, () => you.level.finished);
  });
});
