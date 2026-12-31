import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { NO_BUTTONS } from '../src/combat/Weapon';
import type { Attack } from '../src/enemies/Colossus';
import { BREAKING, DYING, WAKING } from '../src/enemies/colossusScenes';
import { Arena, arsenal, CHEST, enemiesTuning } from './Arena';
import { LEVELS, readRoom, SANDBOX } from './rooms';

const { colossus } = enemiesTuning;
const { smash, wave, breath, charge, coals, eruption, geysers, leap } = colossus;
const HALF = colossus.health * (1 - colossus.secondStage);
const FAR = new Vector3(0, 0, 20);

/** The boss stands at -Z and looks at the player near the origin. */
describe('colossus', () => {
  let arena: Arena;
  const boss = () => arena.enemies.colossi[0];
  const preyAt = (feet: Vector3) => ({ chest: feet.clone().add(CHEST), velocity: new Vector3() });
  const heard = () => arena.combat.events.take().map(({ type }) => type);
  /** Only this attack, so that chance plays no part. */
  const begin = (attack: Attack, feet: Vector3) => boss().start(attack, preyAt(feet));
  const setUp = (z: number) => {
    arena.setUp([{ kind: 'colossus', at: [0, 1, z] }]);
    arena.wait(0.02, new Vector3(0, 0, 20));
  };
  /** Hits it until it breaks open, and skips the cut scene. */
  const breakOpen = () => {
    boss().takeHit(HALF, new Vector3());
    boss().skipScene();
    arena.combat.events.take();
    arena.damageTaken = 0;
  };

  beforeEach(async () => {
    arena = await Arena.create();
    arena.addBox(0, -1, 0, [120, 1, 120]);
  });

  it('smashes the place where you stand, and misses who steps aside', () => {
    const feet = new Vector3(0, 0, 0);
    setUp(-6);
    begin('smashing', feet);
    arena.wait(smash.windup + 0.1, feet);
    expect(arena.damageTaken).toBe(smash.damage);
    expect(heard()).toContain('colossusSmashes');

    setUp(-6);
    begin('smashing', feet);
    arena.wait(smash.windup - 0.3, feet);
    arena.wait(0.4, new Vector3(3, 0, 0));
    expect(arena.damageTaken).toBe(0);
  });

  it('sends a wave along the floor that you can jump over', () => {
    const feet = new Vector3(0, 0, 4);
    setUp(-8);
    begin('pounding', feet);
    arena.wait(wave.windup + 1.2, feet);
    expect(arena.damageTaken).toBe(wave.damage);

    setUp(-8);
    begin('pounding', feet);
    arena.wait(wave.windup + 0.2, feet);
    expect(boss().waves).toHaveLength(1);
    arena.wait(1.2, new Vector3(0, wave.height + 0.2, 4));
    expect(arena.damageTaken).toBe(0);
  });

  it('cannot send the wave through a wall', () => {
    arena.addBox(0, 0, 1, [8, 3, 1]);
    const feet = new Vector3(0, 0, 3);
    setUp(-9);
    begin('pounding', feet);
    arena.wait(wave.windup + 1.5, feet);
    expect(arena.damageTaken).toBe(0);
  });

  it('breathes fire that a wall stops', () => {
    const feet = new Vector3(0, 0, 4);
    setUp(-6);
    begin('breathing', feet);
    arena.wait(breath.windup, feet);
    expect(arena.damageTaken).toBe(0);
    arena.wait(breath.time, feet);
    expect(arena.damageTaken).toBeGreaterThanOrEqual(breath.damage);
    expect(arena.damageTaken).toBeLessThanOrEqual(breath.damage * 4);
  });

  it('breathes no fire through cover', () => {
    arena.addBox(0, 0, 2.6, [12, 3, 1]);
    const feet = new Vector3(0, 0, 4);
    setUp(-6);
    begin('breathing', feet);
    arena.wait(breath.windup + breath.time, feet);
    expect(arena.damageTaken).toBe(0);
  });

  it('runs you over once, and can be dodged', () => {
    const feet = new Vector3(0, 0, 4);
    setUp(-14);
    begin('charging', feet);
    arena.wait(charge.windup + 1.5, feet);
    expect(arena.damageTaken).toBe(charge.damage);

    setUp(-14);
    begin('charging', feet);
    arena.wait(charge.windup - 0.3, feet);
    arena.wait(2, new Vector3(4.5, 0, 4));
    expect(arena.damageTaken).toBe(0);
  });

  it('is stunned when it runs into something solid', () => {
    arena.addBox(0, 0, 14, [6, 8, 2]);
    setUp(-10);
    begin('charging', new Vector3(0, 0, 8));
    arena.wait(charge.windup - 0.3, new Vector3(0, 0, 8));
    arena.wait(4, new Vector3(8, 0, 8), () => boss().mood === 'stunned');
    expect(boss().mood).toBe('stunned');
    expect(boss().mind).toBe('stunned');
    arena.wait(colossus.stunTime + 0.1, new Vector3(8, 0, 8));
    expect(boss().mood).not.toBe('stunned');
  });

  it('stops at an edge instead of falling, and is not stunned by that', async () => {
    arena = await Arena.create();
    arena.addBox(0, -1, -10, [30, 1, 30]);
    arena.setUp([{ kind: 'colossus', at: [0, 1, -14] }]);
    arena.wait(0.02, new Vector3(0, 0, 0));
    begin('charging', new Vector3(0, 0, 3));
    arena.wait(4, new Vector3(9, 0, 3), () => {
      expect(boss().position.y).toBeCloseTo(0);
      return boss().mood === 'resting';
    });
    expect(boss().mood).toBe('resting');
    expect(boss().position.z).toBeLessThan(5);
  });

  it('has its new attacks only in its second stage', () => {
    const fourMore = ['throwing', 'erupting', 'digging', 'leaping'];
    const seen = new Set<string>();
    const watch = () => {
      for (let i = 0; i < 16; i++) arena.wait(10, new Vector3(i % 2 ? 9 : -9, 0, i % 3 ? 6 : -4), () => void seen.add(boss().mood));
    };
    setUp(-10);
    watch();
    for (const mood of fourMore) expect(seen).not.toContain(mood);
    breakOpen();
    watch();
    for (const mood of [...fourMore, 'smashing', 'breathing']) expect(seen).toContain(mood);
  });

  it('throws coals, one of them at you', () => {
    const feet = new Vector3(0, 0, 4);
    setUp(-10);
    breakOpen();
    begin('throwing', feet);
    arena.wait(coals.windup, feet, () => boss().coals.length > 0);
    expect(boss().coals.length).toBeGreaterThan(3);
    expect(Math.min(...boss().coals.map(({ to }) => to.distanceTo(feet)))).toBeLessThan(0.5);
  });

  it('gets faster with every hit, and its warnings less than its breaks', () => {
    const { warnings, breaks } = colossus.fury;
    expect(warnings).toBeLessThan(breaks);
    /** Seconds from the start of a smash to the blow, and from there to the end of the rest. */
    const measure = () => {
      let [warning, rest] = [0, 0];
      begin('smashing', FAR);
      arena.wait(5, FAR, () => (warning++, boss().mood === 'resting'));
      arena.wait(5, FAR, () => (rest++, boss().mood !== 'resting'));
      return [warning / 60, rest / 60];
    };
    setUp(-10);
    const [warning, rest] = measure();
    expect(warning).toBeCloseTo(smash.windup, 1);
    expect(rest).toBeCloseTo(smash.recovery, 1);
    boss().takeHit(colossus.health * 0.25, new Vector3());
    const [, quarterRest] = measure();
    expect(quarterRest).toBeLessThan(rest);
    breakOpen();
    boss().takeHit(boss().health.current - 1, new Vector3());
    const [lastWarning, lastRest] = measure();
    expect(lastWarning).toBeCloseTo(smash.windup / warnings, 1);
    expect(lastRest).toBeCloseTo(smash.recovery / breaks, 1);
    expect(lastRest).toBeLessThan(quarterRest);
  });

  it('breaks open at half of its health, however hard you hit it', () => {
    setUp(-10);
    boss().takeHit(HALF - 1, new Vector3());
    expect(boss().secondStage).toBe(false);
    expect(boss().cracked).toBe(0);
    boss().takeHit(99999, new Vector3());
    expect(boss().secondStage).toBe(true);
    expect(boss().health.share).toBeCloseTo(colossus.secondStage);
    expect(boss().scene?.name).toBe('breaking');
    // Nothing can hurt it, and it does nothing, until the scene is over.
    boss().takeHit(500, new Vector3());
    expect(boss().health.share).toBeCloseTo(colossus.secondStage);
    arena.wait(BREAKING.cracks + 1, new Vector3());
    expect(boss().cracked).toBeGreaterThan(0.1);
    expect(boss().cracked).toBeLessThan(0.9);
    expect(boss().spewsLava).toBe(false);
    arena.wait(BREAKING.length - BREAKING.cracks - 1.1, new Vector3());
    expect(boss().spewsLava).toBe(true);
    expect(arena.damageTaken).toBe(0);
    expect(heard()).toEqual(expect.arrayContaining(['colossusCrashes', 'colossusCracks', 'lavaBursts', 'colossusRoars']));
    arena.wait(0.2, FAR);
    expect(boss().scene).toBeNull();
    expect(boss().cracked).toBe(1);
    boss().takeHit(500, new Vector3());
    expect(boss().health.current).toBeCloseTo(HALF - 500);
  });

  it('stops all of its attacks when it breaks open', () => {
    const feet = new Vector3(0, 0, 4);
    setUp(-8);
    begin('pounding', feet);
    arena.wait(wave.windup + 0.1, feet);
    expect(boss().waves).toHaveLength(1);
    boss().takeHit(HALF, new Vector3());
    expect(boss().waves).toHaveLength(0);
  });

  it('sleeps until it is woken, and wakes up in a cut scene', () => {
    setUp(-10);
    boss().sleep();
    boss().takeHit(500, new Vector3());
    arena.wait(3, new Vector3());
    expect(boss().health.share).toBe(1);
    expect(boss().mood).toBe('sleeping');
    expect(boss().alight).toEqual({ eye: 0, furnace: 0 });
    boss().wake();
    arena.wait(WAKING.roars + 0.1, new Vector3());
    expect(boss().alight).toEqual({ eye: 1, furnace: 1 });
    expect(heard()).toEqual(expect.arrayContaining(['colossusLights', 'colossusRoars']));
    arena.wait(WAKING.length - WAKING.roars, new Vector3());
    expect(boss().scene).toBeNull();
    expect(boss().hunting).toBe(true);
  });

  it('erupts, and leaves puddles that burn until they are cold', () => {
    const feet = new Vector3(0, 0, 4);
    setUp(-10);
    breakOpen();
    begin('erupting', feet);
    arena.wait(eruption.windup, feet, () => boss().lava.gobs.length > 0);
    const { lava } = boss();
    expect(lava.gobs.length).toBeGreaterThan(6);
    expect(Math.min(...lava.gobs.map(({ to }) => to.distanceTo(feet)))).toBeLessThan(0.5);
    // Out of the circles nothing happens.
    arena.wait(eruption.flightTime[1] + 0.05, new Vector3(40, 0, 40), () => lava.gobs.length === 0);
    expect(arena.damageTaken).toBe(0);
    expect(lava.puddles.length).toBeGreaterThan(6);
    arena.combat.battlefield.player!.position.copy(feet);
    const { puddle } = eruption;
    const hot = () => {
      lava.step(1 / 60);
      return arena.damageTaken;
    };
    arena.damageTaken = 0;
    for (let i = 0; i < 60; i++) hot();
    expect(arena.damageTaken).toBeGreaterThanOrEqual(puddle.damage * 2);
    expect(arena.damageTaken).toBeLessThanOrEqual(puddle.damage * 3);
    // In the air above it you are safe.
    arena.combat.battlefield.player!.position.setY(0.6);
    arena.damageTaken = 0;
    for (let i = 0; i < 30; i++) hot();
    expect(arena.damageTaken).toBe(0);
    for (let i = 0; i < puddle.time * 60; i++) hot();
    expect(lava.puddles).toHaveLength(0);
  });

  it('opens geysers where you stand, which miss you while you keep moving', () => {
    const feet = new Vector3(0, 0, 6);
    setUp(-12);
    breakOpen();
    begin('digging', feet);
    const all = geysers.windup + geysers.count * geysers.every + 0.1;
    let most = 0;
    arena.wait(all, feet, () => void (most = Math.max(most, boss().lava.geysers.length)));
    expect(most).toBeGreaterThan(1);
    // You are spared for a moment after each hit.
    expect(arena.damageTaken).toBeGreaterThanOrEqual(geysers.damage);
    expect(arena.damageTaken).toBeLessThanOrEqual(geysers.damage * 3);

    setUp(-12);
    breakOpen();
    begin('digging', feet);
    // At the speed of walking.
    for (let i = 0; i < all / 0.1 && ['digging'].includes(boss().mood); i++) arena.wait(0.1, new Vector3(-14 + i, 0, 6));
    expect(arena.damageTaken).toBe(0);
  });

  it('leaps on the place where you are, and sends out a wave when it lands', () => {
    const feet = new Vector3(0, 0, 4);
    const lands = () => boss().mood === 'resting';
    setUp(-10);
    breakOpen();
    begin('leaping', feet);
    let highest = 0;
    arena.wait(4, feet, () => {
      highest = Math.max(highest, boss().position.y);
      return lands();
    });
    expect(highest).toBeGreaterThan(leap.height * 0.9);
    expect(boss().position.distanceTo(feet)).toBeLessThan(0.1);
    expect(boss().waves).toHaveLength(1);
    // The wave of a leap that hit you does not hurt you again.
    arena.wait(1, feet);
    expect(arena.damageTaken).toBe(leap.damage);

    setUp(-10);
    breakOpen();
    begin('leaping', feet);
    arena.wait(3, feet, () => boss().leap !== null);
    arena.wait(3, new Vector3(leap.radius + 1.5, 0, 4), lands);
    expect(arena.damageTaken).toBe(0);
    arena.wait(1, new Vector3(leap.radius + 1.5, 0, 4));
    expect(arena.damageTaken).toBe(wave.damage);
  });

  it('never leaps off its floor or into a wall', async () => {
    arena = await Arena.create();
    arena.addBox(0, -1, 0, [24, 1, 40]);
    arena.addBox(0, 0, 14, [24, 12, 2]);
    for (const feet of [new Vector3(11.5, 0, 2), new Vector3(0, 0, 12.5), new Vector3(-11.5, 0, 12.5)]) {
      setUp(-10);
      breakOpen();
      begin('leaping', feet);
      arena.wait(4, feet, () => boss().mood !== 'leaping');
      const { x, y, z } = boss().position;
      expect(y).toBeCloseTo(0);
      expect(Math.abs(x)).toBeLessThan(10);
      expect(z).toBeLessThan(11);
    }
  });

    it('takes twice the damage at its furnace', () => {
    setUp(-14);
    const { furnace } = boss();
    const strike = { damage: 100, color: '#fff', knockback: 5 };
    const from = furnace.clone().add(new Vector3(0, 6, 0));
    arena.combat.battlefield.hitAlong(from, new Vector3(0, -1, 0), 10, strike, 'enemies');
    expect(boss().health.current).toBe(colossus.health - 100 * colossus.weakness);
  });

  it('is hit only once by an attack that reaches several of its parts', () => {
    setUp(-5);
    const strike = { damage: 10, color: '#fff', knockback: 5, piercing: true };
    const { battlefield } = arena.combat;
    battlefield.hitArc(new Vector3(0, 1.6, 0), new Vector3(0, 0, -1), 6, 160, strike);
    const afterArc = colossus.health - boss().health.current;
    expect([10, 20]).toContain(afterArc);
    battlefield.hitAlong(new Vector3(0, 5.2, 5), new Vector3(0, 0, -1), 40, strike, 'enemies');
    expect(colossus.health - boss().health.current).toBe(afterArc + 10);
    battlefield.explode(new Vector3(0, 3, -2), { damage: 0, enemyDamage: 100, radius: 6, push: 5 });
    const lost = colossus.health - boss().health.current - afterArc - 10;
    expect(lost).toBeGreaterThan(0);
    expect(lost).toBeLessThanOrEqual(200);
  });

  it('has a furnace that the sword reaches from the floor while it is stunned', () => {
    setUp(-10);
    boss().stun();
    arena.wait(0.6, new Vector3(0, 0, 20));
    const { reach, arcDegrees } = arsenal.sword.swing;
    const { x, z } = boss().furnace;
    const eyes = new Vector3(x + 2.9, 1.62, z);
    const up = new Vector3(-1, 1, 0).normalize();
    const found = arena.combat.battlefield.findInArc(eyes, up, reach, arcDegrees);
    expect(found.some(({ victim }) => victim.weakSpot)).toBe(true);
  });

  it('cannot be pushed or frozen', () => {
    setUp(-14);
    const before = boss().position.clone();
    boss().takeHit(10, new Vector3(0, 0, -40));
    boss().shock();
    expect(boss().shocked).toBe(false);
    arena.wait(0.02, new Vector3(0, 0, 20));
    expect(boss().position.distanceTo(before)).toBeLessThan(0.3);
  });

  it('can be blocked', () => {
    const feet = new Vector3(0, 0, 0);
    setUp(-6);
    arena.wait(0.3, feet, undefined, { ...NO_BUTTONS, secondary: true });
    begin('smashing', feet);
    arena.wait(smash.windup + 0.1, feet, undefined, { ...NO_BUTTONS, secondary: true });
    expect(arena.damageTaken).toBe(arsenal.sword.block.damageTaken);
  });

  it('uses many different attacks by itself', () => {
    setUp(-16);
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) arena.wait(14, new Vector3(i % 2 ? 9 : -9, 0, i % 3 ? 6 : -4), () => void seen.add(boss().mood));
    for (const mood of ['smashing', 'pounding', 'breathing', 'charging']) expect(seen).toContain(mood);
  });

  it('leaves players in a safe zone alone', () => {
    arena.setUp([{ kind: 'colossus', at: [0, 1, -12] }], {}, [], [{ at: [0, -0.5, 4], size: [10, 6, 8] }]);
    arena.wait(8, new Vector3(0, 0, 4));
    expect(arena.damageTaken).toBe(0);
    expect(boss().mood).toBe('stalking');
  });

  it('ends in a cut scene, and is only destroyed after it', () => {
    setUp(-10);
    let defeats = 0;
    boss().onDefeat = () => void defeats++;
    breakOpen();
    boss().takeHit(99999, new Vector3());
    expect(boss().health.empty).toBe(true);
    expect(boss().scene?.name).toBe('dying');
    expect(boss().alive).toBe(true);
    // Another hit changes nothing.
    boss().takeHit(500, new Vector3());
    arena.wait(DYING.kneels + 0.1, FAR);
    expect(boss().pose.drop).toBeGreaterThan(2);
    arena.wait(DYING.explodes - DYING.kneels - 0.2, FAR);
    expect(boss().exploded).toBe(false);
    expect(boss().overheated).toBeGreaterThan(0.9);
    expect(boss().alight.eye).toBe(0);
    arena.wait(0.2, FAR);
    expect(boss().exploded).toBe(true);
    expect(boss().spewsLava).toBe(false);
    expect(boss().beaten).toBe(false);
    arena.wait(DYING.gates - DYING.explodes, FAR);
    expect(boss().beaten).toBe(true);
    expect([boss().alive, defeats]).toEqual([true, 0]);
    arena.wait(DYING.length - DYING.gates, FAR);
    expect([boss().alive, defeats]).toEqual([false, 1]);
    expect(boss().scene).toBeNull();
    // Its wreck stays.
    expect(boss().exploded).toBe(true);
    const sounds = heard();
    for (const sound of ['colossusFalls', 'colossusCrashes', 'colossusCracks', 'colossusLastRoar', 'colossusExplodes']) {
      expect(sounds.filter((each) => each === sound), sound).toHaveLength(1);
    }
    expect(arena.damageTaken).toBe(0);
  });

  it('can be skipped over its end, and still blows up once', () => {
    for (const age of [1, DYING.explodes + 0.5]) {
      setUp(-10);
      let defeats = 0;
      boss().onDefeat = () => void defeats++;
      breakOpen();
      boss().takeHit(99999, new Vector3());
      arena.wait(age, FAR);
      boss().skipScene();
      boss().skipScene();
      expect([boss().alive, boss().exploded, boss().beaten, defeats]).toEqual([false, true, true, 1]);
      expect(heard().filter((sound) => sound === 'colossusExplodes')).toHaveLength(1);
    }
  });

  it('first lands when it is destroyed in a leap, and hurts nobody any more', () => {
    const feet = new Vector3(0, 0, 4);
    setUp(-10);
    breakOpen();
    begin('leaping', feet);
    arena.wait(3, feet, () => (boss().leap?.age ?? 0) > leap.flightTime / 2);
    boss().takeHit(99999, new Vector3());
    expect(boss().position.y).toBeGreaterThan(3);
    arena.wait(0.2, feet);
    // The scene waits for it.
    expect(boss().scene?.age).toBe(0);
    arena.wait(leap.flightTime, feet);
    expect(boss().leap).toBeNull();
    expect(boss().position.y).toBeCloseTo(0);
    expect(boss().scene?.age).toBeGreaterThan(0);
    expect(boss().waves).toHaveLength(0);
    arena.wait(DYING.length, feet);
    expect(boss().alive).toBe(false);
    expect(arena.damageTaken).toBe(0);
  });

  it('takes its attacks along when it is destroyed', () => {
    const feet = new Vector3(0, 0, 4);
    setUp(-10);
    breakOpen();
    begin('throwing', feet);
    arena.wait(coals.windup, feet, () => boss().coals.length > 0);
    boss().takeHit(99999, new Vector3());
    expect(boss().coals).toHaveLength(0);
    arena.wait(3, feet);
    expect(arena.damageTaken).toBe(0);
  });

  it('leaves its wreck on the floor, also at an edge', async () => {
    arena = await Arena.create();
    arena.addBox(0, -1, -10, [10, 1, 30]);
    setUp(-10);
    for (const at of [[5.4, 4.4], [-5.2, 3.9], [0, 6], [0, 0]]) {
      const { x, y } = boss().floorAround(new Vector3(at[0], 0, at[1]));
      expect(Math.abs(x)).toBeLessThanOrEqual(5);
      expect(y).toBeCloseTo(0);
    }
  });

  it('is whole again after a new start', () => {
    setUp(-10);
    breakOpen();
    boss().takeHit(colossus.health, new Vector3());
    expect(heard()).toContain('colossusFalls');
    // In the middle of its last scene.
    arena.wait(1, FAR);
    arena.enemies.reset();
    expect(boss().scene).toBeNull();
    expect(boss().health.share).toBe(1);
    breakOpen();
    boss().takeHit(colossus.health, new Vector3());
    boss().skipScene();
    expect(boss().alive).toBe(false);
    expect(boss().exploded).toBe(true);
    arena.enemies.reset();
    expect(boss().alive).toBe(true);
    expect(boss().secondStage).toBe(false);
    expect(boss().cracked).toBe(0);
    expect(boss().exploded).toBe(false);
    expect(boss().health.share).toBe(1);
  });

  it('has a model with every part that the game moves', () => {
    const model = readFileSync(`assets/models/${colossus.model}.glb`, 'latin1');
    const arms = ['arm', 'forearm', 'claw'].flatMap((part) => [`left_${part}`, `right_${part}`]);
    const legs = [1, 2, 3, 4].flatMap((leg) => [`leg_${leg}`, `shin_${leg}`]);
    for (const part of [...arms, ...legs, 'body', 'head', 'jaw', 'furnace', 'flames', 'cracks_body', 'cracks_head', 'cracks_left_arm', 'cracks_right_forearm', 'cracks_leg_1']) expect(model).toContain(`"name":"${part}"`);
  });

  it('is in the fourth level and once in the sandbox', () => {
    const countIn = (room: string) => readRoom(room).enemies.filter(({ kind }) => kind === 'colossus').length;
    expect(LEVELS.map(countIn)).toEqual(LEVELS.map((name) => (name === 'bridge' ? 1 : 0)));
    expect(LEVELS.indexOf('bridge')).toBe(3);
    expect(countIn(SANDBOX)).toBe(1);
  });
});
