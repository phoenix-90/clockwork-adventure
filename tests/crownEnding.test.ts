import { Vector3 } from 'three';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { STEP_SECONDS } from '../src/core/GameLoop';
import { DYING } from '../src/enemies/crownScenes';
import { FINISH, paceAt } from '../src/mech/finish';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { Colosseum } from './Colosseum';

/** The stands begin here, in metres from the middle. */
const STANDS = 120;

describe('the last cut scene of the Crown Engine', () => {
  let game: Colosseum;
  beforeAll(() => PhysicsWorld.prepare());
  beforeEach(() => {
    game = new Colosseum();
    game.startFight();
    game.goToStage(3);
    game.boss.takeHit(1e6, new Vector3());
    game.step();
  });
  const waitFor = (age: number) => game.waitUntil(() => game.boss.moodAge >= age, 25);
  /** 1 if the mech looks at the boss, and -1 if it turns its back to it. */
  const looksAtBoss = () => {
    const { mech, boss } = game;
    return new Vector3(-Math.sin(mech.yaw), 0, -Math.cos(mech.yaw)).dot(boss.position.clone().sub(mech.position).setY(0).normalize());
  };
  const distance = () => game.mech.position.distanceTo(game.boss.position);

  it('takes about 21 seconds', () => {
    let steps = 0;
    while (game.level.scene) {
      game.step();
      if (++steps > 2000) break;
    }
    expect(steps * STEP_SECONDS).toBeGreaterThan(20.5);
    expect(steps * STEP_SECONDS).toBeLessThan(22);
  });

  it('is slow for a moment just before the katana hits, and only then', () => {
    expect(paceAt(FINISH.dashes)).toBe(1);
    expect(paceAt(FINISH.pierces - 0.2)).toBeLessThan(0.3);
    for (const age of [FINISH.pierces, DYING.explodes, DYING.length]) expect(paceAt(age)).toBe(1);
    waitFor(FINISH.pierces - 0.2);
    expect(game.level.pace).toBeLessThan(0.3);
  });

  it('shows the mech pierce the core, and turn its back to the explosion', () => {
    waitFor(FINISH.pierces + 0.1);
    expect(distance()).toBeCloseTo(FINISH.gap, 1);
    expect(looksAtBoss()).toBeCloseTo(1, 3);
    waitFor(DYING.explodes);
    expect(game.boss.exploded).toBe(true);
    expect(distance()).toBeCloseTo(FINISH.away, 1);
    expect(looksAtBoss()).toBeCloseTo(-1, 3);
  });

  it('throws the baron over the stands, high above the crowd', () => {
    waitFor(DYING.shakesFist);
    const { position } = game.boss.driver;
    expect(position.y).toBeGreaterThan(40);
    waitFor(DYING.hatFalls);
    const after = game.boss.driver.position;
    expect(Math.hypot(after.x, after.z)).toBeGreaterThan(STANDS);
  });

  it('leaves the mech in front of the wreck, wherever you skip it', () => {
    for (const age of [1, FINISH.pierces - 0.1, FINISH.pulls + 0.4, DYING.explodes + 1, FINISH.raises + 1]) {
      waitFor(age);
      game.level.skipScene();
      game.wait(0.2);
      expect(game.level.scene).toBeNull();
      expect(game.level.pace).toBe(1);
      expect(game.boss.beaten).toBe(true);
      expect(distance()).toBeCloseTo(FINISH.away, 0);
      expect(looksAtBoss()).toBeCloseTo(1, 3);
      expect(game.mech.awake).toBe(1);
      expect(game.mech.rushes).toBe(false);
      game = new Colosseum();
      game.startFight();
      game.goToStage(3);
      game.boss.takeHit(1e6, new Vector3());
      game.step();
    }
  });
});
