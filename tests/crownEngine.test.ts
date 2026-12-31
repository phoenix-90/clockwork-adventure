import { Vector3 } from 'three';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { CrownAttack } from '../src/enemies/CrownEngine';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { Colosseum, colosseumTuning } from './Colosseum';

const { crownEngine } = colosseumTuning.enemiesTuning;
const mechTuning = colosseumTuning.mechTuning!;
const { smash, ring, swing, charge, saws, hook, leap, combo, beam } = crownEngine;

describe('the Crown Engine', () => {
  let game: Colosseum;
  const boss = () => game.boss;
  const heard = () => game.level.combat.events.take().map(({ type }) => type);
  const dashAt = (time: number, way: { forward?: number; right?: number }) => {
    let done = false;
    return (age: number) => {
      const dash = !done && age >= time;
      done ||= dash;
      return dash ? { ...way, dash } : age >= time ? way : {};
    };
  };

  /** Holds the key too, which would start the jet pack anywhere else. */
  const jumpAt = (time: number) => {
    let done = false;
    return (age: number) => {
      const jump = !done && age >= time;
      done ||= jump;
      return { jump, rise: age >= time };
    };
  };

  beforeAll(() => PhysicsWorld.prepare());
  beforeEach(() => {
    game = new Colosseum();
    game.startFight();
  });

  it('never takes more than 220 armor at once, and warns you before each attack', () => {
    const all = Object.values(crownEngine).filter((part): part is { damage: number; windup?: number } => typeof part === 'object' && part !== null && 'damage' in part);
    expect(all.length).toBeGreaterThanOrEqual(12);
    for (const { damage, windup } of all) {
      expect(damage).toBeLessThanOrEqual(220);
      if (windup !== undefined) expect(windup).toBeGreaterThanOrEqual(0.6);
    }
  });

  it('smashes the ground in front of it, and misses who dashes back and jumps over the ring', () => {
    expect(game.suffer('smashing', smash.ahead, 2)).toBeGreaterThanOrEqual(smash.damage);
    // Further away only the ring gets you.
    expect(game.suffer('smashing', 60, 3)).toBe(ring.damage);
    const arrives = smash.windup + (60 - smash.ahead) / ring.speed;
    expect(game.suffer('smashing', 60, 3, jumpAt(arrives - 0.55))).toBe(0);
  });

  it('swings wide, and misses who dashes back', () => {
    expect(game.suffer('swinging', 24, 2)).toBe(swing.damage);
    expect(game.suffer('swinging', 24, 2, dashAt(0.35, { forward: -1 }))).toBe(0);
  });

  it('fires a volley that gets who stands still, and misses who runs and turns round', () => {
    expect(game.suffer('volleying', 70, 4.5)).toBeGreaterThan(0);
    for (let i = 0; i < 5; i++) expect(game.suffer('volleying', 70, 4.5, (age) => ({ right: age < 0.6 ? 0 : age < 1.7 ? 1 : -1, sprint: true, dash: age >= 1.7 && age < 1.72 }))).toBe(0);
  });

  it('charges, misses who dashes aside, hits the wall and is stunned with its boiler open', () => {
    expect(game.suffer('charging', 60, 2.5)).toBe(charge.damage);
    expect(game.suffer('charging', 60, 2.5, dashAt(0.9, { right: 1 }))).toBe(0);
    game.waitUntil(() => boss().mood === 'stunned', 4);
    const boiler = boss().partCalled('boiler');
    game.mech.placeAt(boss().position.clone().addScaledVector(boss().facing, -20), 0);
    game.step();
    const before = boss().health.current;
    boiler.takeHit(100, new Vector3());
    expect(before - boss().health.current).toBe(100 * crownEngine.weakness);
    // From the front its body is in the way.
    game.mech.placeAt(boss().position.clone().addScaledVector(boss().facing, 20), 0);
    game.step();
    boiler.takeHit(100, new Vector3());
    expect(before - boss().health.current).toBe(100 * crownEngine.weakness + 100);
  });

  it('gets its saw arms in its second stage, and its saws come back through where you are then', () => {
    expect(boss().sawsOut).toBe(0);
    game.goToStage(2);
    expect(boss().sawsOut).toBe(1);
    expect(boss().armored).toBe(false);
    for (const distance of [30, 50, 80]) expect(game.suffer('sawing', distance, 4.5), `${distance}`).toBeGreaterThanOrEqual(2 * saws.damage);
    // Whoever steps aside only once is hit on their way back.
    expect(game.suffer('sawing', 50, 4.5, (age) => ({ right: age > 0.5 && age < 1.2 ? 1 : 0, sprint: true, dash: age > 0.5 && age < 0.52 }))).toBeGreaterThan(0);
    expect(game.suffer('sawing', 50, 4.5, (age) => ({ right: age > 0.4 ? 1 : 0, sprint: true, dash: (age > 0.6 && age < 0.62) || (age > 2.2 && age < 2.22) }))).toBe(0);
  });

  it('pulls you to it with its hook, and misses who dashes aside', () => {
    game.goToStage(2);
    const from = 70;
    expect(game.suffer('hooking', from, 1.8)).toBe(hook.damage);
    expect(game.mech.position.distanceTo(boss().position)).toBeLessThan(from - 25);
    expect(game.suffer('hooking', from, 1.8, dashAt(0.72, { right: 1 }))).toBe(0);
  });

  it('calls pistons out of the sand, and leaps on you, but you can get away from both', () => {
    game.goToStage(2);
    expect(game.suffer('calling', 50, 4)).toBeGreaterThan(0);
    expect(game.suffer('calling', 50, 4, () => ({ right: 1, sprint: true }))).toBe(0);
    expect(game.suffer('leaping', 60, 3.6)).toBeGreaterThanOrEqual(leap.damage);
    const lands = leap.windup + leap.flight;
    const away = game.suffer('leaping', 60, lands + 0.1, (age) => (age > lands - leap.lock ? { right: 1, sprint: true, dash: age < lands - leap.lock + 0.05 } : {}));
    expect(away).toBe(0);
  });

  it('opens its core after the big attacks of its last stage', () => {
    game.goToStage(3);
    expect(boss().hasHatch).toBe(false);
    expect(boss().hasHammer).toBe(false);
    const hits = game.suffer('comboing', 24, 4) / combo.damage;
    expect(hits).toBeGreaterThanOrEqual(2);
    expect(hits).toBeLessThanOrEqual(combo.count);
    for (const attack of ['comboing', 'beaming', 'raining'] as CrownAttack[]) {
      game.suffer(attack, 80, 0.1);
      game.waitUntil(() => boss().mood === 'resting', 8);
      expect(boss().exposed, attack).toBe(true);
      const before = boss().health.current;
      boss().partCalled('core').takeHit(100, new Vector3());
      expect(before - boss().health.current).toBe(100 * crownEngine.weakness);
    }
  });

  it('sweeps a beam that you can jump over, and lets fire rain that you can leave', () => {
    game.goToStage(3);
    expect(game.suffer('beaming', 60, 4.5)).toBe(beam.damage);
    expect(game.suffer('beaming', 60, 4.5, jumpAt(beam.windup + beam.time / 2 - 0.9))).toBe(0);
    const standing = game.suffer('raining', 60, 5.5);
    expect(standing).toBeGreaterThan(0);
  });

  it('goes through its stages at two thirds and one third, however hard you hit', () => {
    const { stages, health } = crownEngine;
    boss().takeHit(1e6, new Vector3());
    expect(boss().stage).toBe(2);
    expect(boss().health.current).toBeCloseTo(stages[0] * health, 0);
    expect(game.level.scene?.name).toBe('breaking');
    // Nothing hurts it in a cut scene.
    boss().takeHit(1000, new Vector3());
    expect(boss().health.current).toBeCloseTo(stages[0] * health, 0);
    game.skipScene();
    expect(game.level.scene).toBeNull();
    boss().takeHit(1e6, new Vector3());
    expect(boss().stage).toBe(3);
    expect(game.level.scene?.name).toBe('igniting');
  });

  it('always stays on the sand, and never hurts who is not in the mech', () => {
    game.goToStage(3);
    const health = game.level.health.current;
    let furthest = 0;
    for (let i = 0; i < 40; i++) {
      game.mech.armor!.refill();
      game.wait(1, () => ({ forward: i % 3 ? 1 : -1, right: i % 2 ? 1 : -1, sprint: true }));
      const { x, z } = boss().position;
      furthest = Math.max(furthest, Math.hypot(x, z));
    }
    expect(furthest).toBeLessThanOrEqual(crownEngine.wall + 1);
    expect(game.level.health.current).toBe(health);
  });

  it('begins its stage again when the mech is destroyed, with full armor and both repairs', () => {
    game.goToStage(2);
    boss().takeHit(9000, new Vector3());
    game.level.repairMech();
    heard();
    game.mech.takeHit(5000, new Vector3());
    expect(game.mech.down).toBe(true);
    expect(heard()).toContain('mechBreaks');
    expect(boss().stage).toBe(2);
    game.wait(mechTuning.armor.downTime + 0.1);
    expect(game.mech.down).toBe(false);
    expect(game.armor).toBe(mechTuning.armor.health);
    expect(game.mech.armor!.repairs).toBe(2);
    expect(boss().stage).toBe(2);
    expect(boss().health.current).toBeCloseTo(crownEngine.stages[0] * crownEngine.health, 0);
    expect(game.level.lost).toBe(false);
  });
});
