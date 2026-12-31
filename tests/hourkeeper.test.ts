import { readFileSync } from 'node:fs';
import { MathUtils, Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_SECONDS } from '../src/core/GameLoop';
import type { Attack } from '../src/enemies/Hourkeeper';
import { BREAKING, DYING, WAKING } from '../src/enemies/hourkeeperScenes';
import { CRACK_SECONDS } from '../src/obstacles/Dial';
import { dialWay, onDial, WEDGE_ANGLE, wedgeOf } from '../src/obstacles/dialShape';
import { Arena, CHEST, enemiesTuning } from './Arena';
import { LEVELS, readRoom, SANDBOX } from './rooms';

const { hourkeeper } = enemiesTuning;
const { cuts, thrust, sweep, chime, hours, ambush, hurl, hands } = hourkeeper;
const HALF = hourkeeper.health * (1 - hourkeeper.secondStage);
const DIAL = { at: [0, 0, 0] as [number, number, number], inner: 7.5, outer: 22, thickness: 1 };

/** The boss stands in the middle of a dial and looks at the player, who is somewhere towards +Z. */
describe('hourkeeper', () => {
  let arena: Arena;
  const boss = () => arena.enemies.hourkeepers[0];
  const dial = () => arena.dials[0];
  const heard = () => arena.combat.events.take().map(({ type }) => type);
  const at = (z: number, x = 0, y = 0) => new Vector3(x, y, z);
  /** Only this attack, so that chance plays no part. */
  const begin = (attack: Attack, feet: Vector3) => boss().start(attack, { chest: feet.clone().add(CHEST), velocity: new Vector3() });
  const setUp = (feet: Vector3) => {
    arena.setUp([{ kind: 'hourkeeper', at: [0, 1, 0], turn: 0 }], {}, [], [], [DIAL]);
    arena.wait(0.02, feet);
    arena.damageTaken = 0;
  };
  /** Begins an attack, and tells how much it hurts somebody who stands there. */
  const suffer = (attack: Attack, feet: Vector3, seconds: number) => {
    setUp(feet);
    begin(attack, feet);
    arena.wait(seconds, feet);
    return arena.damageTaken;
  };
  const strikeMidnight = () => {
    boss().takeHit(HALF, new Vector3());
    boss().skipScene();
    arena.combat.events.take();
    arena.damageTaken = 0;
  };

  beforeEach(async () => {
    arena = await Arena.create();
  });

  it('cuts two or three times, and misses who steps back', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 30; i++) {
      const hurt = suffer('cutting', at(3), cuts.windup + 2 * cuts.every + 0.05);
      seen.add(hurt / cuts.damage);
    }
    expect([...seen].sort()).toEqual([2, 3]);
    expect(suffer('cutting', at(16), cuts.windup + 2 * cuts.every)).toBe(0);
  });

  it('thrusts through where you stood, and misses who steps aside', () => {
    const seconds = thrust.windup + 0.7;
    expect(suffer('thrusting', at(14), seconds)).toBe(thrust.damage);
    setUp(at(14));
    begin('thrusting', at(14));
    arena.wait(thrust.windup - 0.2, at(14));
    arena.wait(1, at(14, 3.2));
    expect(arena.damageTaken).toBe(0);
  });

  it('gets its sword stuck after a thrust, and its open heart takes double damage', () => {
    setUp(at(14));
    begin('thrusting', at(14));
    arena.wait(thrust.windup + 0.9, at(14, 4), () => boss().mood === 'open');
    expect(boss().mood).toBe('open');
    expect(heard()).toEqual(expect.arrayContaining(['hourkeeperThrusts', 'hourkeeperSticks', 'hourkeeperOpens']));
    expect(boss().mind).toBe('stunned');
    arena.wait(0.4, at(14, 4));
    expect(boss().opened).toBe(1);
    const from = boss().heart.add(boss().facing.multiplyScalar(4));
    const { victim } = arena.combat.battlefield.trace(from, boss().facing.negate(), 6);
    const before = boss().health.current;
    victim!.takeHit(100, new Vector3());
    expect(before - boss().health.current).toBe(100 * hourkeeper.weakness);
    arena.wait(thrust.open, at(14, 4));
    expect(boss().opened).toBe(0);
  });

  it('sweeps low, so that you can jump over it', () => {
    const seconds = sweep.windup + sweep.time + 0.05;
    expect(suffer('sweeping', at(2.4), seconds)).toBe(sweep.damage);
    expect(suffer('sweeping', at(2.4, 0, sweep.height + 0.2), seconds)).toBe(0);
    expect(suffer('sweeping', at(sweep.reach + 1), seconds)).toBe(0);
  });

  it('chimes a ring that you can jump over, and opens its chest', () => {
    const seconds = chime.windup + 1.2;
    expect(suffer('chiming', at(12), seconds)).toBe(chime.damage);
    expect(boss().mood).toBe('open');
    expect(suffer('chiming', at(12, 0, chime.height + 0.2), seconds)).toBe(0);
  });

  it('calls lightning onto some numbers, and always leaves one beside you dark', () => {
    for (let i = 0; i < 20; i++) {
      setUp(at(14));
      begin('calling', at(14));
      const marks = [...boss().marks];
      expect(marks).toHaveLength(hours.count[0]);
      expect(marks).toContain(6);
      expect(marks.includes(5) && marks.includes(7)).toBe(false);
      const free = marks.includes(5) ? 7 : 5;
      const there = dialWay(dial(), free * WEDGE_ANGLE).multiplyScalar(14);
      arena.wait(hours.windup + 0.05, there);
      expect(arena.damageTaken).toBe(0);
    }
    expect(suffer('calling', at(14), hours.windup + 0.05)).toBe(hours.damage);
    // The middle belongs to no number.
    expect(suffer('calling', at(5), hours.windup + 0.05)).toBe(0);
  });

  it('ticks behind you while it is gone, and strikes from there', () => {
    const feet = at(12);
    setUp(feet);
    // You look at -Z, so your back is towards +Z.
    begin('vanishing', feet);
    arena.wait(ambush.gone - 0.1, feet);
    expect(boss().vanished).toBe(true);
    boss().takeHit(500, new Vector3());
    expect(boss().health.share).toBe(1);
    const ticks = arena.combat.events.take().filter(({ type }) => type === 'hourkeeperTicks') as { point: Vector3 }[];
    expect(ticks.length).toBeGreaterThan(3);
    for (const { point } of ticks) expect(point.z).toBeCloseTo(12 + ambush.behind, 1);
    arena.wait(0.2, feet);
    expect(boss().vanished).toBe(false);
    expect(boss().position.z).toBeCloseTo(12 + ambush.behind, 1);
    expect(arena.damageTaken).toBe(0);
    arena.wait(ambush.windup, feet);
    expect(arena.damageTaken).toBe(ambush.damage);

    setUp(feet);
    begin('vanishing', feet);
    arena.wait(ambush.gone + 0.1, feet);
    arena.wait(ambush.windup, at(5));
    expect(arena.damageTaken).toBe(0);
  });

  it('never appears where there is no floor', () => {
    for (let hour = 0; hour < 12; hour++) {
      const feet = dialWay({ turn: 0 }, hour * WEDGE_ANGLE).multiplyScalar(21);
      setUp(feet);
      begin('vanishing', feet);
      arena.wait(ambush.gone + 0.05, feet);
      expect(onDial(dial(), boss().position).radius, `${hour}`).toBeLessThan(DIAL.outer);
      expect(boss().position.y).toBeCloseTo(0, 1);
    }
  });

  it('never appears behind a gate while you fall beside it', () => {
    arena.addBox(0, -1, 27, [8, 1, 12]);
    const feet = at(27, 7, -1);
    setUp(feet);
    begin('vanishing', feet);
    arena.wait(ambush.gone + 0.05, feet);
    expect(onDial(dial(), boss().position).radius).toBeLessThan(DIAL.outer);
  });

  it('throws its short sword, which hits on its way there and on its way back', () => {
    setUp(at(12));
    begin('hurling', at(12));
    arena.wait(3, at(12), () => boss().mood === 'resting');
    expect(boss().mood).toBe('resting');
    expect(arena.damageTaken).toBe(2 * hurl.damage);
    expect(heard()).toEqual(expect.arrayContaining(['hourkeeperThrows', 'hourkeeperCatches']));

    setUp(at(12));
    begin('hurling', at(12));
    arena.wait(hurl.windup + 0.02, at(12));
    arena.wait(3, at(12, 5), () => boss().mood === 'resting');
    expect(arena.damageTaken).toBe(0);
  });

  it('turns the hands of the dial once, and you can jump over each', () => {
    const seconds = hands.windup + hands.time + 0.1;
    expect(suffer('turning', at(12), hands.windup - 0.05)).toBe(0);
    setUp(at(12));
    begin('turning', at(12));
    arena.wait(seconds, at(12), () => boss().hands?.age === null);
    expect(arena.damageTaken).toBe(2 * hands.damage);
    // Out there you only meet the long one.
    setUp(at(18));
    begin('turning', at(18));
    arena.wait(seconds, at(18), () => boss().hands?.age === null);
    expect(arena.damageTaken).toBe(hands.damage);
    setUp(at(12));
    begin('turning', at(12));
    arena.wait(seconds, at(12, 0, hands.height + 0.1), () => boss().hands?.age === null);
    expect(arena.damageTaken).toBe(0);
  });

  it('only uses half of its attacks before midnight, and all of them afterwards', () => {
    const seen = new Set<string>();
    const watch = (seconds: number) => {
      seen.clear();
      // You run from one side to the other. The numbers there always stay.
      for (let i = 0; i < seconds / 5; i++) {
        arena.wait(5, at(i % 2 === 0 ? 14 : -14), () => {
          seen.add(boss().mood);
        });
      }
    };
    setUp(at(12));
    watch(300);
    for (const mood of ['cutting', 'thrusting', 'sweeping', 'chiming', 'calling']) expect([...seen]).toContain(mood);
    for (const mood of ['vanishing', 'hurling', 'turning']) expect([...seen]).not.toContain(mood);
    strikeMidnight();
    watch(400);
    for (const mood of ['cutting', 'thrusting', 'sweeping', 'chiming', 'calling', 'vanishing', 'hurling', 'turning']) expect([...seen]).toContain(mood);
  });

  it('strikes midnight at half of its health, however hard you hit, and four numbers fall', () => {
    const feet = at(14);
    setUp(feet);
    boss().takeHit(1e6, new Vector3());
    expect(boss().scene?.name).toBe('breaking');
    expect(boss().health.share).toBeCloseTo(hourkeeper.secondStage);
    arena.wait(BREAKING.cracks - 0.1, feet);
    expect(dial().lost.size).toBe(0);
    expect(heard().filter((type) => type === 'midnightTolls')).toHaveLength(BREAKING.tolls.length - 1);
    arena.wait(0.2 + CRACK_SECONDS, feet);
    const lost = [...dial().lost];
    expect(lost).toHaveLength(4);
    expect(heard()).toContain('dialBreaks');
    // The ways to the gates stay.
    for (const hour of [0, 6]) expect(lost).not.toContain(hour);
    for (let hour = 0; hour < 12; hour++) {
      const from = dialWay({ turn: 0 }, hour * WEDGE_ANGLE).multiplyScalar(15).setY(1);
      expect(arena.physics.raycast(from, new Vector3(0, -1, 0), 3) === null, `${hour}`).toBe(lost.includes(hour));
    }
    arena.wait(BREAKING.length, feet, () => boss().scene === null);
    expect(boss().scene).toBeNull();
    expect(boss().burning).toBe(true);
    expect(arena.damageTaken).toBe(0);
  });

  it('lets the numbers fall at once when you skip that scene, but never the one below you', () => {
    for (let hour = 0; hour < 12; hour++) {
      const feet = dialWay({ turn: 0 }, hour * WEDGE_ANGLE).multiplyScalar(14);
      setUp(feet);
      strikeMidnight();
      expect(dial().lost.size).toBe(4);
      expect(dial().lost.has(hour)).toBe(false);
      expect(dial().fallenAt([...dial().lost][0])).toBeNull();
      expect(boss().position.length()).toBeLessThan(0.1);
    }
  });

  it('never leaves the floor of the broken dial', () => {
    setUp(at(14));
    strikeMidnight();
    const stands = [0, 2, 3, 5, 6, 8, 9, 11, 1, 4, 7, 10].filter((hour) => !dial().lost.has(hour));
    for (const hour of [...stands, ...stands]) {
      arena.wait(4, dialWay({ turn: 0 }, hour * WEDGE_ANGLE).multiplyScalar(17), () => {
        const { angle, radius } = onDial(dial(), boss().position);
        expect(boss().position.y).toBeCloseTo(0, 1);
        expect(radius).toBeLessThan(DIAL.outer);
        if (radius > DIAL.inner + 1) expect(dial().lost.has(wedgeOf(angle))).toBe(false);
      });
    }
  });

  it('is destroyed after its last scene, and leaves cogs', () => {
    setUp(at(14));
    strikeMidnight();
    boss().takeHit(1e6, new Vector3());
    expect(boss().scene?.name).toBe('dying');
    expect(boss().alive).toBe(true);
    arena.wait(DYING.falls + 0.05, at(14));
    expect(boss().fallen).toBe(true);
    expect(boss().beaten).toBe(false);
    expect(heard()).toEqual(expect.arrayContaining(['hourkeeperStaggers', 'hourkeeperTicks', 'hourkeeperStops', 'hourkeeperFalls']));
    arena.wait(DYING.gates - DYING.falls, at(14));
    expect(boss().beaten).toBe(true);
    arena.wait(DYING.length - DYING.gates, at(14));
    expect(boss().alive).toBe(false);
    expect(hourkeeper.drops.cogs).toBe(150);
  });

  it('sleeps until it is woken, and nothing hurts it then', () => {
    setUp(at(14));
    boss().sleep();
    boss().takeHit(500, new Vector3());
    arena.wait(3, at(14));
    expect(boss().mood).toBe('sleeping');
    expect(boss().health.share).toBe(1);
    boss().wake();
    arena.wait(WAKING.length - 0.1, at(14));
    expect(boss().scene?.name).toBe('waking');
    arena.wait(0.2, at(14));
    expect(boss().scene).toBeNull();
    expect(heard()).toEqual(expect.arrayContaining(['hourkeeperLights', 'hourkeeperDraws', 'hourkeeperShouts']));
  });

  it('warns you before each attack, though only shortly', () => {
    const { warnings } = hourkeeper.fury;
    for (const { windup } of [cuts, thrust, sweep, chime, hours, ambush, hurl, hands]) expect(windup / warnings).toBeGreaterThanOrEqual(0.25);
    expect(hourkeeper.health).toBe(6000);
  });

  it('is a little bigger than you', () => {
    setUp(at(14));
    const { height } = JSON.parse(readFileSync('assets/data/player.json', 'utf8')) as { height: number };
    // Its model is 7 m tall.
    const upright = 7 * hourkeeper.size;
    expect(upright).toBeGreaterThan(height);
    expect(upright).toBeLessThan(height * 1.5);
    expect(boss().heart.y).toBeGreaterThan(0.8);
    expect(boss().heart.y).toBeLessThan(height);
  });

  it('stands on the dial, and turns to you', () => {
    setUp(at(14));
    arena.wait(2 * STEP_SECONDS, at(14));
    expect(boss().facing.angleTo(new Vector3(0, 0, 1))).toBeLessThan(MathUtils.degToRad(5));
    expect(boss().position.y).toBeCloseTo(0, 1);
  });

  it('has a model with every part that the game moves', () => {
    const model = readFileSync(`assets/models/${hourkeeper.model}.glb`, 'latin1');
    const arms = ['arm', 'forearm', 'hand'].flatMap((part) => [`left_${part}`, `right_${part}`]);
    const legs = ['leg', 'shin', 'foot'].flatMap((part) => [`left_${part}`, `right_${part}`]);
    for (const part of [...arms, ...legs, 'hips', 'body', 'head', 'mane', 'left_flap', 'right_flap', 'front_sash', 'back_sash', 'short_sword', 'great_sword']) expect(model).toContain(`"name":"${part}"`);
  });

  it('is in the seventh level and once in the sandbox', () => {
    const countIn = (room: string) => readRoom(room).enemies.filter(({ kind }) => kind === 'hourkeeper').length;
    expect(LEVELS.map(countIn)).toEqual(LEVELS.map((name) => (name === 'dial' ? 1 : 0)));
    expect(LEVELS.indexOf('dial')).toBe(LEVELS.indexOf('skyclock') + 1);
    expect(LEVELS.indexOf('dial')).toBe(6);
    expect(countIn(SANDBOX)).toBe(1);
  });
});
