import { Vector3 } from 'three';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import type { CombatEvent } from '../src/combat/events';
import { STEP_SECONDS } from '../src/core/GameLoop';
import { resolveTargets, type TargetsData } from '../src/enemies/dummies';
import type { EnemiesTuning } from '../src/enemies/Enemies';
import { Level } from '../src/level/Level';
import type { Mech } from '../src/mech/Mech';
import type { Trial } from '../src/mech/Trial';
import { TrialRecord } from '../src/mech/TrialRecord';
import type { MechTuning } from '../src/mech/tuning';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import type { PlayerIntent, PlayerTuning } from '../src/player/PlayerController';
import type { RewardsTuning } from '../src/rewards/Drops';
import { Progress } from '../src/rewards/Progress';
import type { ShopTuning } from '../src/rewards/Shops';
import { clock } from '../src/ui/TrialPanel';
import type { PlaceData, Triple } from '../src/world/roomData';
import { readAsset, readWholeSandbox } from './rooms';

const tuning = readAsset<MechTuning>('data/mech.json');
const sandbox = readWholeSandbox();
const field = sandbox.field!;
const enemiesTuning = readAsset<EnemiesTuning>('data/enemies.json');
const playerTuning = readAsset<PlayerTuning>('data/player.json');
const rewardsTuning = readAsset<RewardsTuning>('data/rewards.json');
const NO_BUTTONS = { attack: false, secondary: false, reload: false };
const levelTuning = {
  playerTuning,
  grappleTuning: readAsset<GrappleTuning>('data/grapple.json'),
  arsenalTuning: readAsset<ArsenalTuning>('data/weapons.json'),
  enemiesTuning,
  rewardsTuning,
  shopTuning: readAsset<ShopTuning>('data/shop.json'),
  targetsTuning: resolveTargets(readAsset<TargetsData>('data/targets.json'), enemiesTuning, playerTuning.radius * 2),
  mechTuning: tuning,
};
const placeCalled = (part: string): PlaceData => {
  const place = field.places.find(({ name }) => name.includes(part));
  if (!place) throw new Error(`No place called ${part}`);
  return place;
};
const sea = field.hot.filter(({ kind }) => kind === 'water').reduce((largest, each) => (each.size[0] > largest.size[0] ? each : largest));

describe('the places in the west', () => {
  let level: Level;
  let mech: Mech;
  let trial: Trial;
  let events: CombatEvent[];

  beforeAll(() => PhysicsWorld.prepare());
  beforeEach(() => {
    level = new Level({ ...sandbox, enemies: [], targets: sandbox.targets.filter(({ wave }) => wave !== undefined) }, levelTuning, new Progress(rewardsTuning.levels));
    mech = level.mech!;
    trial = level.trial!;
    events = [];
  });
  afterEach(() => level.dispose());

  const intent = (more: Partial<PlayerIntent> = {}): PlayerIntent => ({
    forward: 0, right: 0, yaw: mech.yaw, sprint: false, slowdown: 0, crouch: false, jump: false, dash: false, hookFire: false, hookReel: false,
    aim: { origin: mech.position.clone().setY(mech.position.y + tuning.eyeHeight), direction: new Vector3(0, 0, -1) }, ...more,
  });
  const run = (seconds: number, more: Partial<PlayerIntent> = {}, each?: () => void) => {
    for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
      level.step(STEP_SECONDS, intent(more), NO_BUTTONS);
      events.push(...level.combat.events.take());
      each?.();
    }
  };
  const count = (type: CombatEvent['type']) => events.filter((event) => event.type === type).length;
  const getIn = () => {
    level.player.teleport(new Vector3(-120, 0, 75));
    mech.call(level.player.position, 1);
    run(6);
    level.player.teleport(mech.position.clone().add(new Vector3(0, 0.1, -10).applyAxisAngle(new Vector3(0, 1, 0), mech.yaw)));
    level.board();
    run(6);
    expect(mech.phase).toBe('piloted');
  };
  /** Puts the mech at a place, on whatever is below it. */
  const standAt = (x: number, above: number, z: number) => {
    mech.position.set(x, above, z);
    mech.position.y = mech.ground.below(mech.position);
    mech.velocity.set(0, 0, 0);
    mech.grounded = true;
    mech.flying = false;
    run(STEP_SECONDS);
  };
  const dropAt = (x: number, y: number, z: number) => {
    mech.position.set(x, y, z);
    mech.velocity.set(0, 0, 0);
    mech.grounded = false;
    mech.flying = false;
  };

  it('lets the mech sprint through the canyon, below the ribs of the giant', () => {
    getIn();
    const [ox, oy, oz] = placeCalled('graveyard').at;
    const bend = (dz: number) => ox - 22 + 17 * Math.sin(dz / 46);
    standAt(bend(112), 5, oz + 112);
    let longest = 0;
    let still = 0;
    for (let i = 0; i < 40 && mech.position.z > oz - 122; i++) {
      const ahead = mech.position.z - oz - 16;
      const before = mech.position.z;
      run(0.25, { yaw: Math.atan2(mech.position.x - bend(ahead), 16), forward: 1, sprint: true });
      still = before - mech.position.z < 2 ? still + 0.25 : 0;
      longest = Math.max(longest, still);
      expect(mech.position.y).toBeLessThan(oy + 6);
    }
    expect(mech.position.z).toBeLessThan(oz - 120);
    expect(longest).toBeLessThan(0.8);
  });

  describe('the sea', () => {
    const [x, surface, z] = [placeCalled('harbor').at[0] - 30, sea.at[1], placeCalled('harbor').at[2] - 40];

    it('is as deep as the hips of the mech, which splashes through it', () => {
      getIn();
      standAt(x, surface, z);
      expect(surface - mech.position.y).toBeGreaterThan(7);
      expect(surface - mech.position.y).toBeLessThan(12.4);
      events = [];
      run(2, { forward: 1, yaw: 0 });
      expect(count('mechSplashes')).toBeGreaterThan(1);
      expect(count('mechSplashes')).toBe(count('mechSteps'));
    });

    it('does not let you out where you would drown', () => {
      getIn();
      standAt(x, surface, z);
      expect(mech.leave()).toBe(false);
      const { landing } = placeCalled('harbor');
      standAt(landing[0], landing[1] + 2, landing[2]);
      expect(mech.leave()).toBe(true);
    });

    it('sends you back on foot, but you can wade at the beach', () => {
      const beach: Triple = [-1183, -0.8, -300];
      level.player.teleport(new Vector3(...placeCalled('harbor').landing));
      run(0.1);
      level.player.teleport(new Vector3(...beach));
      run(0.5);
      expect(level.player.position.distanceTo(new Vector3(...beach))).toBeLessThan(6);
      expect(level.health.current).toBe(level.health.max);
      level.player.teleport(new Vector3(x, surface + 1, z));
      run(1.5);
      expect(count('splashes')).toBe(1);
      expect(level.health.current).toBeLessThan(level.health.max);
      expect(level.player.position.distanceTo(new Vector3(...placeCalled('harbor').landing))).toBeLessThan(3);
    });

    it('goes on to the end of the land, and the mech can walk out of it over the beach', () => {
      const { from, to } = field.land;
      expect(sea.at[0] - sea.size[0] / 2).toBeLessThan(from[0]);
      expect(sea.at[2] - sea.size[1] / 2).toBeLessThan(from[1]);
      expect(sea.at[2] + sea.size[1] / 2).toBeGreaterThan(to[1]);
      getIn();
      standAt(-1250, surface, -300);
      run(8, { forward: 1, yaw: -Math.PI / 2, sprint: true });
      expect(mech.position.x).toBeGreaterThan(-1150);
      expect(mech.position.y).toBeGreaterThan(-2);
    });

    it('never makes the mech land in it when you call it from a jetty', () => {
      const jetty = new Vector3(-1290, -0.2, 106);
      expect(mech.ground.floorNear(jetty)).toBeCloseTo(-0.3, 0);
      mech.call(jetty, Math.PI / 2);
      const spot = mech.position.clone().setY(mech.floor);
      expect(mech.ground.isDeadly(spot)).toBe(false);
    });
  });

  it('has a deck on the battleship where the mech can land', () => {
    getIn();
    const ship = sandbox.hulls.find(({ note }) => note === 'stranded battleship')!;
    const deck = ship.at[1] + ship.size[1];
    const spot = sandbox.cylinders.find(({ note }) => note === 'landing place on the battleship')!.at;
    dropAt(spot[0], deck + 20, spot[2]);
    run(4);
    expect(mech.grounded).toBe(true);
    expect(mech.position.y).toBeCloseTo(deck, 0);
    expect(mech.leave()).toBe(true);
  });

  describe('the giant mushrooms', () => {
    const low = field.bouncers.filter(({ at }) => at[1] < 10);
    const tall = field.bouncers.filter(({ at }) => at[1] > 10);
    const topOf = ({ at, height }: (typeof low)[number]) => at[1] + height;

    it('are taller than the mech, apart from those that it jumps on first', () => {
      expect(low.length).toBeGreaterThan(4);
      expect(tall.length).toBeGreaterThan(10);
      for (const cap of tall) expect(topOf(cap)).toBeGreaterThan(25);
      for (const cap of low) expect(topOf(cap)).toBeLessThan(tuning.jump.speed ** 2 / (2 * tuning.jump.gravity));
    });

    it.each([0, 1, 2, 3, 4, 5, 6])('throw the mech up again and again (low mushroom %i)', (i) => {
      getIn();
      const cap = low[i];
      dropAt(cap.at[0], topOf(cap) + 4, cap.at[2]);
      events = [];
      let highest = -Infinity;
      run(8, {}, () => (highest = Math.max(highest, mech.position.y)));
      expect(count('mechBounces')).toBeGreaterThan(1);
      expect(count('mechLands')).toBe(0);
      expect(highest).toBeGreaterThan(Math.min(...tall.map(topOf)));
    });

    it('can be reached with a jump from the ground', () => {
      getIn();
      const cap = low[0];
      standAt(cap.at[0] + 40, 3, cap.at[2]);
      expect(mech.position.y).toBeLessThan(5);
      events = [];
      const yaw = Math.PI / 2;
      run(1.6, { forward: 1, yaw });
      run(STEP_SECONDS, { forward: 1, yaw, jump: true });
      for (let i = 0; i < 90 && count('mechBounces') === 0; i++) {
        run(STEP_SECONDS * 2, { forward: mech.position.x > cap.at[0] ? 1 : 0, yaw });
      }
      expect(count('mechBounces')).toBe(1);
    });

    it('let it land if it holds the key for crouching', () => {
      getIn();
      const cap = tall[0];
      dropAt(cap.at[0], topOf(cap) + 6, cap.at[2]);
      events = [];
      run(2, { crouch: true });
      expect(mech.grounded).toBe(true);
      expect(mech.position.y).toBeCloseTo(topOf(cap), 0);
      expect(count('mechBounces')).toBe(0);
    });
  });

  describe('the trial of the colosseum', () => {
    const [px, py, pz] = field.trial!.plate.at;
    const alive = () => level.combat.targets.filter((target) => target.alive);
    const beatAll = () => {
      for (const target of alive()) target.takeHit(1e6, new Vector3());
    };
    const begin = () => {
      getIn();
      standAt(px, py + 3, pz);
      run(3.2);
    };

    it('has five waves, and nobody is there before it begins', () => {
      expect(trial.waves).toBe(5);
      expect(alive()).toHaveLength(0);
      for (let wave = 1; wave <= 5; wave++) expect(sandbox.targets.filter((target) => target.wave === wave).length).toBeGreaterThan(2);
      // Everybody stands on the sand, and not on the plate.
      for (const { at, moveTo, wave } of sandbox.targets) {
        for (const spot of wave ? [at, moveTo ?? at] : []) {
          const out = Math.hypot(spot[0] - px, spot[2] - pz);
          expect(out).toBeGreaterThan(20);
          expect(out).toBeLessThan(60);
        }
      }
    });

    it('starts on the plate, sends one wave after the other, and stops the clock at the end', () => {
      begin();
      expect(count('trialStarts')).toBe(1);
      for (let wave = 1; wave <= 5; wave++) {
        expect(trial.phase).toBe('fighting');
        expect(trial.wave).toBe(wave);
        expect(trial.left).toBe(sandbox.targets.filter((target) => target.wave === wave).length);
        run(1.5);
        beatAll();
        expect(trial.left).toBe(0);
        // Nobody comes back.
        if (wave === 1) expect(alive()).toHaveLength(0);
        run(1.8);
      }
      expect(count('trialWon')).toBe(1);
      expect(trial.running).toBe(false);
      expect(trial.result!.isBest).toBe(true);
      expect(trial.result!.time).toBeGreaterThan(5 * 1.5);
      expect(trial.result!.time).toBeLessThan(20);
      expect(trial.record.best).toBe(trial.result!.time);
      // It stands on the plate all the time, so it has to step off and on again.
      run(4);
      expect(trial.running).toBe(false);
      standAt(px + 20, py + 3, pz);
      standAt(px, py + 3, pz);
      expect(trial.running).toBe(true);
    });

    it('lets the targets come up out of the ground', () => {
      begin();
      const [target] = alive();
      expect(target.position.y).toBeLessThan(py - 1);
      run(1.5);
      expect(target.position.y).toBeCloseTo(target.placement.at[1], 1);
    });

    it('is over when the mech leaves, or you get out', () => {
      begin();
      run(1.2);
      standAt(px + field.trial!.reach + 5, py + 3, pz);
      expect(trial.running).toBe(false);
      expect(alive()).toHaveLength(0);
      expect(count('trialEnds')).toBe(1);
      run(0.1);
      standAt(px, py + 3, pz);
      expect(trial.running).toBe(true);
      expect(mech.leave()).toBe(true);
      run(0.1);
      expect(trial.running).toBe(false);
      expect(trial.record.best).toBeNull();
    });

    it('starts from the beginning when the round starts again', () => {
      begin();
      level.restart();
      expect(trial.running).toBe(false);
      expect(alive()).toHaveLength(0);
    });
  });

  it('remembers the best time between visits', () => {
    const saved = new Map<string, string>();
    const store = { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => void saved.set(key, value) };
    const record = new TrialRecord(store);
    expect(record.best).toBeNull();
    record.best = 61.25;
    expect(new TrialRecord(store).best).toBe(61.25);
    saved.set('colosseum-best', 'nonsense');
    expect(new TrialRecord(store).best).toBeNull();
    expect(clock(61.25)).toBe('1:01.2');
    expect(clock(9.99)).toBe('0:09.9');
  });
});
