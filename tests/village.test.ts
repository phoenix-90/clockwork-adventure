import { Vector3 } from 'three';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { placesOf } from '../src/world/shuffle';
import { mixWith, readLevel, readRoom } from './rooms';
import { Walker } from './walker';

/** What must not work in the village. The way through all of its places is in villageMixes.test.ts. */
describe('the village', () => {
  const { room, pieces } = readLevel('village');
  let you: Walker;
  beforeAll(() => PhysicsWorld.prepare());
  afterEach(() => you.dispose());
  /** Goes to one of its places. */
  const enter = (piece: string) => {
    const mix = mixWith('village', piece);
    you = new Walker(readRoom('village', mix));
    you.enter(placesOf(room.shuffle!, mix, pieces).find(({ name }) => name === piece)!);
    return mix;
  };

  it('is a safe zone in the harbor', () => {
    you = new Walker(readRoom('village'));
    you.standAt(...room.spawn.at);
    expect(you.at.y).toBeCloseTo(0, 1);
    expect(you.level.canChangeWeapons).toBe(true);
  });

  it('docks: falling into the water costs health, and brings you back', () => {
    enter('docks');
    you.standAt(0, -1.15, -33);
    you.standAt(0, -1.15, -33);
    you.wait(0.2);
    you.level.player.teleport(new Vector3(0, -2.5, 78 - 39));
    you.go({}, 2, ({ y }) => y > -1.3);
    expect(you.lostHealth).toBe(25);
    expect(you.level.combat.events.take().some(({ type }) => type === 'splashes')).toBe(true);
  });

  it('market: the gate is shut until the last button is hit', () => {
    enter('market');
    you.standAt(2.4, 0.05, -34);
    ['roof button', 'sea button'].forEach((name) => you.press(name));
    you.wait(1.5);
    expect(() => you.walk(2.4, -37, {}, 1)).toThrow();
    you.press('market button');
    you.wait(1.5);
    you.walk(2.4, -37);
  });

  it('bell pier: the gate is shut until the bell rings', () => {
    enter('bell-pier');
    you.standAt(0, 0.05, -37.6);
    expect(() => you.walk(0, -41.6, {}, 1)).toThrow();
    you.press('fog bell');
    you.wait(1.5);
    you.walk(0, -41.6);
  });

  it('lighthouse: the door at the top needs the buttons of all places of this round', () => {
    const mix = ['bell-pier', 'market', 'docks'];
    you = new Walker(readRoom('village', mix));
    you.enter(placesOf(room.shuffle!, mix, pieces)[3]);
    you.standAt(0, 20.05, -22.8);
    for (const name of ['market button', 'roof button', 'sea button']) you.press(name);
    you.wait(1.5);
    expect(() => you.go({ to: [0, -35.8] }, 3, () => you.level.finished)).toThrow();
    you.press('fog bell');
    you.wait(1.5);
    you.go({ to: [0, -35.8] }, 4, () => you.level.finished);
  });
});
