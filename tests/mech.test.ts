import { MathUtils, Vector3 } from 'three';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import type { CombatEvent } from '../src/combat/events';
import type { PracticeTarget } from '../src/combat/PracticeTarget';
import type { WeaponButtons } from '../src/combat/Weapon';
import { turnBetween } from '../src/core/angles';
import { STEP_SECONDS } from '../src/core/GameLoop';
import { SecretCode, type SecretCodeData } from '../src/core/SecretCode';
import { resolveTargets, type TargetsData } from '../src/enemies/dummies';
import type { EnemiesTuning } from '../src/enemies/Enemies';
import { Level } from '../src/level/Level';
import type { Mech } from '../src/mech/Mech';
import { INSIDE, KNEE, placeAt, type Stunt } from '../src/mech/PilotPath';
import type { MechTuning } from '../src/mech/tuning';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import type { PlayerIntent, PlayerTuning } from '../src/player/PlayerController';
import type { RewardsTuning } from '../src/rewards/Drops';
import { Progress } from '../src/rewards/Progress';
import type { ShopTuning } from '../src/rewards/Shops';
import type { MaterialsData } from '../src/world/MaterialLibrary';
import type { Triple } from '../src/world/roomData';
import { LEVELS, readAsset, readRoom, readWholeSandbox } from './rooms';

const tuning = readAsset<MechTuning>('data/mech.json');
const { weapons } = tuning;
const sandbox = readWholeSandbox();
const field = sandbox.field!;
const enemiesTuning = readAsset<EnemiesTuning>('data/enemies.json');
const playerTuning = readAsset<PlayerTuning>('data/player.json');
const rewardsTuning = readAsset<RewardsTuning>('data/rewards.json');
const NO_BUTTONS: WeaponButtons = { attack: false, secondary: false, reload: false };
/** In the middle of the field, far away from its rocks and targets. */
const HERE: Triple = [-120, 0, 75];

const tuningOf = () => ({
  playerTuning,
  grappleTuning: readAsset<GrappleTuning>('data/grapple.json'),
  arsenalTuning: readAsset<ArsenalTuning>('data/weapons.json'),
  enemiesTuning,
  rewardsTuning,
  shopTuning: readAsset<ShopTuning>('data/shop.json'),
  targetsTuning: resolveTargets(readAsset<TargetsData>('data/targets.json'), enemiesTuning, playerTuning.radius * 2),
  mechTuning: tuning,
});

describe('the open field', () => {
  it('is giant, joins the sandbox, and leaves the levels alone', () => {
    expect(field.size[0]).toBeGreaterThanOrEqual(300);
    expect(field.size[1]).toBeGreaterThanOrEqual(300);
    expect(sandbox.boxes.length).toBeGreaterThan(readRoom('sandbox').boxes.length);
    // Only the last arena is made for the mech.
    for (const name of LEVELS) expect(readRoom(name).field !== undefined, name).toBe(name === 'colosseum');
  });

  it('has no real enemies, and only targets and materials that exist', () => {
    const own = readRoom('field');
    expect(own.enemies).toHaveLength(0);
    const kinds = Object.keys(tuningOf().targetsTuning);
    for (const { kind } of own.targets) expect(kinds).toContain(kind);
    const materials = Object.keys(readAsset<MaterialsData>('data/materials.json'));
    for (const { material } of [...own.boxes, ...own.cylinders, ...own.tapers, ...own.balls]) expect(materials).toContain(material);
  });

  it('has eight places around it that are apart from each other and on the land', () => {
    const { from, to } = field.land;
    expect(field.places).toHaveLength(8);
    for (const { name, at, radius, landing } of field.places) {
      for (const [x, , z] of [at, landing]) {
        expect(x > from[0] + 15 && x < to[0] - 15 && z > from[1] + 15 && z < to[1] - 15, name).toBe(true);
      }
      expect(Math.hypot(landing[0] - at[0], landing[2] - at[2]), name).toBeLessThan(radius);
      for (const other of field.places) {
        if (other.name !== name) expect(Math.hypot(other.at[0] - at[0], other.at[2] - at[2])).toBeGreaterThan(radius + other.radius);
      }
      expect(sandbox.checkpoints.some((checkpoint) => Math.hypot(checkpoint.at[0] - landing[0], checkpoint.at[2] - landing[2]) < 1), name).toBe(true);
    }
  });

  it('has giant dummies that are as large as a boss', () => {
    expect(readRoom('field').targets.filter(({ kind }) => kind === 'giant-dummy').length).toBeGreaterThan(2);
  });
});

describe('the code that calls the mech', () => {
  const press = (code: SecretCode, keys: string[]) => keys.map((key) => code.enter(key)).lastIndexOf(true);

  it('is up, left, down, right', () => {
    expect(tuning.keys).toEqual(['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);
    expect(press(new SecretCode(tuning.keys), ['ArrowUp', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'])).toBe(4);
    expect(press(new SecretCode(tuning.keys), ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])).toBe(-1);
  });

  it('is not part of the old secret code', () => {
    const { keys } = readAsset<SecretCodeData>('data/secret-code.json');
    expect(press(new SecretCode(tuning.keys), keys)).toBe(-1);
  });
});

describe('Eva: unit zx', () => {
  let level: Level;
  let mech: Mech;
  let events: CombatEvent[];
  let built = false;

  beforeAll(() => PhysicsWorld.prepare());
  const build = (targets = sandbox.targets.slice(0, 0)) => {
    if (built) level.dispose();
    built = true;
    level = new Level({ ...sandbox, enemies: [], targets }, tuningOf(), new Progress(rewardsTuning.levels));
    mech = level.mech!;
    events = [];
    level.player.teleport(new Vector3(...HERE));
  };
  beforeEach(() => build());
  afterEach(() => {
    level.dispose();
    built = false;
  });

  /** Aims from the eyes of the mech, straight at a point. */
  const intentTo = (point: Vector3, more: Partial<PlayerIntent> = {}): PlayerIntent => {
    const origin = mech.position.clone().setY(mech.position.y + tuning.eyeHeight);
    const direction = point.clone().sub(origin).normalize();
    return {
      forward: 0, right: 0, yaw: Math.atan2(-direction.x, -direction.z), sprint: false, slowdown: 0, crouch: false,
      jump: false, dash: false, hookFire: false, hookReel: false, aim: { origin, direction }, ...more,
    };
  };
  const run = (seconds: number, intent: () => PlayerIntent, buttons = NO_BUTTONS, each?: () => void) => {
    for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
      level.step(STEP_SECONDS, intent(), buttons);
      events.push(...level.combat.events.take());
      each?.();
    }
  };
  const ahead = () => mech.position.clone().add(new Vector3(0, 15, -100).applyAxisAngle(new Vector3(0, 1, 0), mech.yaw));
  const wait = (seconds: number) => run(seconds, () => intentTo(ahead()));
  const count = (type: CombatEvent['type']) => events.filter((event) => event.type === type).length;
  /** Waits until the pilot is in, or out. */
  const settle = (phase: Mech['phase']) => {
    for (let i = 0; i < 100 && mech.phase !== phase; i++) wait(0.1);
    expect(mech.phase).toBe(phase);
  };
  /** Calls it, waits for it, and gets in. */
  const getIn = () => {
    mech.call(level.player.position, 0);
    wait(tuning.arrival.fallTime + tuning.arrival.riseTime + 0.2);
    level.player.teleport(mech.position.clone().add(new Vector3(0, 0, -8).applyAxisAngle(new Vector3(0, 1, 0), mech.yaw)));
    expect(level.usable).toBe('mech');
    level.board();
    settle('piloted');
    events = [];
  };
  const target = (kind: string, at: Triple) => ({ kind, at, turn: 0 }) as unknown as (typeof sandbox.targets)[number];
  /** The landing of the mech can hurt them too, so this counts from when it is in place. */
  let before = new Map<PracticeTarget, number>();
  const lost = (each: PracticeTarget) => (before.get(each) ?? each.health.max) - each.health.current;
  const LEFT = { ...NO_BUTTONS, attack: true };
  const RIGHT = { ...NO_BUTTONS, secondary: true };

  it('is only in the sandbox', () => {
    expect(mech).not.toBeNull();
    const factory = new Level(readRoom(LEVELS[0]), tuningOf(), new Progress(rewardsTuning.levels));
    expect(factory.mech).toBeNull();
    factory.dispose();
  });

  it('falls from the sky in front of you, kneels, and wakes up', () => {
    expect(mech.call(level.player.position, 0)).toBe('near');
    expect(mech.phase).toBe('falling');
    expect(mech.position.y).toBeGreaterThan(150);
    expect(mech.call(level.player.position, 0)).toBe('busy');
    wait(tuning.arrival.fallTime + 0.1);
    expect(mech.phase).toBe('landing');
    expect(mech.kneel).toBe(1);
    expect(mech.position.y).toBeCloseTo(0, 3);
    expect(count('mechLands')).toBe(1);
    wait(tuning.arrival.riseTime);
    expect(mech.phase).toBe('waiting');
    expect(mech.awake).toBe(1);
    // It looks at you.
    const { x, z } = level.player.position;
    expect(Math.abs(turnBetween(mech.yaw, Math.atan2(mech.position.x - x, mech.position.z - z)))).toBeLessThan(0.05);
  });

  it('never lands on you, or outside of the field', () => {
    const { at, size } = field;
    for (const x of [-0.49, -0.2, 0.3, 0.49]) {
      for (const z of [-0.49, 0, 0.49]) {
        for (const yaw of [0, 1.6, 3.1, 4.7]) {
          mech.reset();
          const player = new Vector3(at[0] + x * size[0], 0, at[2] + z * size[1]);
          mech.call(player, yaw);
          expect(Math.hypot(mech.position.x - player.x, mech.position.z - player.z)).toBeGreaterThan(25);
          expect(mech.ground.contains(mech.position)).toBe(true);
        }
      }
    }
  });

  it('lands in the field when you call it from a hall', () => {
    expect(mech.call(new Vector3(0, 0, 60), 0)).toBe('field');
    expect(mech.position.x).toBeCloseTo(field.landing[0], 0);
    expect(mech.position.z).toBeCloseTo(field.landing[2], 0);
  });

  it('can only be used at its feet', () => {
    mech.call(level.player.position, 0);
    wait(5);
    expect(level.usable).toBeNull();
    level.board();
    expect(mech.phase).toBe('waiting');
  });

  it('comes again to a new place while it waits, but not while you are in it', () => {
    getIn();
    expect(mech.call(level.player.position, 0)).toBe('busy');
    expect(mech.leave()).toBe(true);
    settle('waiting');
    expect(mech.call(level.player.position, 2)).toBe('near');
  });

  /** Everything that the pilot does until the phase ends, one for each step. */
  const watch = (phase: Mech['phase']) => {
    const seen: (Stunt & { hidden: boolean; open: number; kneel: number })[] = [];
    run(12, () => intentTo(ahead()), NO_BUTTONS, () => {
      const stunt = mech.phase === phase && mech.stunt(1);
      if (stunt) seen.push({ ...stunt, hidden: mech.hidesPilot, open: mech.open, kneel: mech.kneel });
    });
    return seen;
  };
  const stepsBetween = (seen: Stunt[]) => seen.slice(1).map(({ position }, i) => position.distanceTo(seen[i].position));

  it.each([['in front of it', 0, -11], ['beside it', 9, 2], ['behind it', -2, 11], ['between its feet', 0, 3]])(
    'lets you hop on its knee and somersault into its chest from %s',
    (_, x, z) => {
      mech.call(level.player.position, 0);
      wait(tuning.arrival.fallTime + tuning.arrival.riseTime + 0.2);
      const start = placeAt(mech, [x, 0, z]);
      level.player.teleport(start);
      level.board();
      events = [];
      const seen = watch('boarding');
      expect(mech.phase).toBe('piloted');
      expect(seen[0].position.distanceTo(start)).toBeLessThan(0.5);
      // It kneels all the time, and the chest is open when you get there.
      const [knee, inside] = [placeAt(mech, KNEE), placeAt(mech, INSIDE)];
      const onKnee = seen.findIndex(({ position }) => position.distanceTo(knee) < 0.05);
      const seated = seen.findIndex(({ position }) => position.distanceTo(inside) < 0.05);
      expect(onKnee).toBeGreaterThan(0);
      expect(seated).toBeGreaterThan(onKnee);
      expect(seen[onKnee].flip).toBe(0);
      for (const { kneel, hidden } of seen.slice(0, seated + 1)) expect([kneel, hidden]).toEqual([1, false]);
      expect(seen[seated].open).toBeGreaterThan(0.95);
      // One whole somersault between the two, and then you look out.
      const turned = Math.min(...seen.slice(onKnee, seated + 1).map(({ flip }) => flip));
      expect(turned).toBeLessThan(-Math.PI * 1.9);
      expect(turned).toBeGreaterThan(-Math.PI * 2.2);
      expect(Math.abs(turnBetween(seen[seated].yaw, mech.yaw))).toBeLessThan(0.05);
      // You never jump from one place to another in a single step.
      expect(Math.max(...stepsBetween(seen))).toBeLessThan(0.7);
      expect(count('pilotClanks')).toBe(2);
    },
  );

  it('kneels before you leap out, and you land low and stay there for a moment', () => {
    getIn();
    mech.leave();
    const seen = watch('leaving');
    expect(mech.phase).toBe('waiting');
    const out = seen.findIndex(({ hidden }) => !hidden);
    const down = seen.findIndex(({ from }) => from === 'hero');
    expect(seen[seen.findIndex(({ from }) => from === 'ready')].kneel).toBe(1);
    expect(out).toBeGreaterThan(0);
    expect(down).toBeGreaterThan(out);
    expect(seen[down].position.y).toBeCloseTo(mech.position.y, 1);
    const held = seen.filter(({ from, share }) => from === 'hero' && share < 0.1).length * STEP_SECONDS;
    expect(held).toBeGreaterThan(1);
    expect(Math.max(...stepsBetween(seen))).toBeLessThan(0.7);
    expect(count('groundSlam')).toBe(1);
  });

  it('lets you in, carries you, and lets you out at its feet', () => {
    getIn();
    expect(mech.hidesPilot).toBe(true);
    run(3, () => intentTo(ahead(), { forward: 1 }));
    expect(level.player.position.distanceTo(mech.position)).toBeLessThan(1);
    mech.leave();
    settle('waiting');
    wait(0.5);
    expect(level.player.position.y).toBeLessThan(0.2);
    expect(level.player.position.distanceTo(mech.position)).toBeLessThan(tuning.reach + 0.5);
    // You can walk away again.
    const before = level.player.position.clone();
    run(1.5, () => ({ ...intentTo(ahead(), { forward: 1 }), yaw: mech.yaw }));
    expect(level.player.position.distanceTo(before)).toBeGreaterThan(4);
  });

  it('walks and runs, and every step shakes the ground', () => {
    getIn();
    run(2, () => intentTo(ahead(), { forward: 1 }));
    expect(mech.speed).toBeCloseTo(tuning.walkSpeed, 0);
    expect(count('mechSteps')).toBeGreaterThanOrEqual(2);
    run(2, () => intentTo(ahead(), { forward: 1, sprint: true }));
    expect(mech.speed).toBeCloseTo(tuning.runSpeed, 0);
    wait(2);
    expect(mech.speed).toBeLessThan(0.1);
  });

  it('sprints more than three times as fast as it walks, and leans into it', () => {
    getIn();
    run(2, () => intentTo(ahead(), { forward: 1 }));
    expect(mech.sprinting).toBeCloseTo(0, 1);
    expect(mech.lean.ahead).toBeCloseTo(0, 1);
    run(2, () => intentTo(ahead(), { forward: 1, sprint: true }));
    expect(mech.speed).toBeGreaterThan(tuning.walkSpeed * 3);
    expect(mech.sprinting).toBeCloseTo(1, 1);
    expect(mech.lean.ahead).toBeGreaterThan(0.2);
  });

  it('starts a sprint deep down, and then comes up', () => {
    getIn();
    const sprint = () => intentTo(ahead(), { forward: 1, sprint: true });
    let deepest = 0;
    run(0.6, sprint, NO_BUTTONS, () => (deepest = Math.max(deepest, mech.lean.ahead)));
    expect(MathUtils.radToDeg(deepest)).toBeGreaterThan(tuning.leanDegrees.start * 0.8);
    expect(mech.push).toBeGreaterThan(0.5);
    run(0.9, sprint);
    expect(mech.speed).toBeCloseTo(tuning.runSpeed, 0);
    run(1, sprint);
    expect(mech.push).toBeLessThan(0.05);
    expect(MathUtils.radToDeg(mech.lean.ahead)).toBeCloseTo(tuning.leanDegrees.run, 0);
    // Slowing down is no new start.
    run(1, () => intentTo(ahead(), { forward: 1 }), NO_BUTTONS, () => expect(mech.push).toBeLessThan(0.05));
    expect(mech.sprints).toBe(false);
  });

  it('does not take more steps than something so heavy can', () => {
    expect(tuning.runSpeed / tuning.strideLength[1]).toBeLessThan(2.25);
  });

  describe('its weapons in a sprint', () => {
    const sprint = () => intentTo(ahead(), { forward: 1, sprint: true });
    const stowed = () => [mech.arms.stowed('left'), mech.arms.stowed('right')];

    it('fold away, and come back when it slows down', () => {
      getIn();
      run(1, () => intentTo(ahead(), { forward: 1 }));
      expect(stowed()).toEqual([0, 0]);
      run(0.6, sprint);
      expect(stowed()).toEqual([1, 1]);
      run(1.5, () => intentTo(ahead(), { forward: 1 }));
      expect(stowed()).toEqual([0, 0]);
    });

    it('stay away in a dash out of a sprint, but not while it flies', () => {
      getIn();
      run(0.8, sprint);
      run(STEP_SECONDS, () => intentTo(ahead(), { forward: 1, sprint: true, dash: true }));
      run(tuning.dash.time / 2, sprint);
      expect(mech.dash.active).toBe(true);
      expect(stowed()).toEqual([1, 1]);
      run(0.5, sprint);
      run(STEP_SECONDS, () => intentTo(ahead(), { forward: 1, sprint: true, jump: true, rise: true }));
      run(1.2, () => intentTo(ahead(), { forward: 1, sprint: true, rise: true }));
      expect(mech.flying).toBe(true);
      expect(stowed()).toEqual([0, 0]);
    });

    it('come out one by one for a short press, and fold away again', () => {
      getIn();
      // A long way without rocks, because it is so fast.
      mech.position.set(-105, 0, -45);
      run(0.8, sprint);
      run(STEP_SECONDS, sprint, RIGHT);
      expect(count('mechSwings')).toBe(0);
      run(0.4, sprint);
      expect(count('mechSwings')).toBe(1);
      expect(stowed()).toEqual([1, 0]);
      run(weapons.sword.cuts[0].time + 1.2, sprint);
      expect(count('mechSwings')).toBe(1);
      expect(stowed()).toEqual([1, 1]);
    });

    it('stay out while you hold the button', () => {
      getIn();
      run(0.8, sprint);
      run(0.5, sprint, LEFT);
      run(1.2, sprint, LEFT, () => expect(mech.arms.stowed('left')).toBe(0));
    });

    it('can be changed without coming out', () => {
      getIn();
      run(0.8, sprint);
      mech.switchWeapon('left');
      run(1, sprint, NO_BUTTONS, () => expect(mech.arms.stowed('left')).toBe(1));
      expect(mech.arms.weaponOf('left')).toBe('laser');
    });
  });

  describe('its dash', () => {
    const { dash } = tuning;
    const press = (more: Partial<PlayerIntent> = {}) => run(STEP_SECONDS, () => intentTo(ahead(), { dash: true, ...more }));
    const moved = (from: Vector3) => Math.hypot(mech.position.x - from.x, mech.position.z - from.z);

    it('goes ahead by itself, or where you steer, and then has to load again', () => {
      getIn();
      const from = mech.position.clone();
      const { yaw } = mech;
      press();
      expect(mech.dash.active).toBe(true);
      expect(mech.leave()).toBe(false);
      wait(dash.time);
      expect(mech.dash.active).toBe(false);
      expect(moved(from)).toBeGreaterThan(dash.speed * dash.time * 0.9);
      const way = mech.position.clone().sub(from).applyAxisAngle(new Vector3(0, 1, 0), -yaw);
      expect(way.z).toBeLessThan(-30);
      expect(Math.abs(way.x)).toBeLessThan(2);
      press();
      expect(count('mechDashes')).toBe(1);
      wait(dash.wait);
      const second = mech.position.clone();
      press({ right: 1 });
      wait(dash.time);
      expect(count('mechDashes')).toBe(2);
      const side = mech.position.clone().sub(second).applyAxisAngle(new Vector3(0, 1, 0), -mech.yaw);
      expect(side.x).toBeGreaterThan(30);
    });

    it('goes over into the sprint without a stop', () => {
      getIn();
      const sprint = { forward: 1, sprint: true };
      press(sprint);
      run(dash.time + 0.1, () => intentTo(ahead(), sprint));
      expect(mech.dash.active).toBe(false);
      expect(mech.speed).toBeCloseTo(tuning.runSpeed, 0);
    });

    it('works once in a jump, and again and again while it flies', () => {
      getIn();
      run(STEP_SECONDS, () => intentTo(ahead(), { jump: true, rise: true }));
      wait(0.5);
      expect(mech.grounded).toBe(false);
      const { y } = mech.position;
      press();
      run(dash.time - 0.05, () => intentTo(ahead()));
      expect(mech.position.y).toBeCloseTo(y, 0);
      expect(mech.dash.ready).toBe(false);
      wait(4);
      run(STEP_SECONDS, () => intentTo(ahead(), { jump: true, rise: true }));
      run(1.5, () => intentTo(ahead(), { rise: true }));
      expect(mech.flying).toBe(true);
      events = [];
      for (let i = 0; i < 2; i++) {
        press();
        wait(dash.wait + 0.1);
      }
      expect(count('mechDashes')).toBe(2);
      expect(mech.flying).toBe(true);
    });

    it('stops at walls and never leaves the land', () => {
      getIn();
      const [x, y, z] = field.places[0].at;
      mech.position.set(x, y + 20, z + 32);
      mech.grounded = false;
      mech.flying = true;
      run(STEP_SECONDS, () => ({ ...intentTo(ahead()), yaw: 0, forward: 1, dash: true }));
      run(dash.time, () => ({ ...intentTo(ahead()), yaw: 0 }));
      expect(mech.position.z).toBeGreaterThan(z + 9);
      mech.reset();
      build();
      getIn();
      for (let i = 0; i < 6; i++) {
        run(STEP_SECONDS, () => ({ ...intentTo(ahead()), yaw: Math.PI, forward: 1, dash: true }));
        run(dash.wait, () => ({ ...intentTo(ahead()), yaw: Math.PI }));
      }
      expect(mech.ground.contains(mech.position)).toBe(true);
      expect(mech.position.z).toBeLessThan(field.at[2] + field.size[1] / 2 + 12);
    });

    it('knocks over what is in its way', () => {
      build([target('samurai-dummy', [HERE[0], 0, HERE[2] - 80])]);
      getIn();
      const [dummy] = level.combat.targets;
      before = new Map([[dummy, dummy.health.current]]);
      mech.position.set(HERE[0], 0, HERE[2] - 55);
      run(STEP_SECONDS, () => ({ ...intentTo(ahead()), yaw: 0, forward: 1, dash: true }));
      run(dash.time, () => ({ ...intentTo(ahead()), yaw: 0 }));
      expect(lost(dummy)).toBeGreaterThan(0);
    });
  });

  it('is stopped by the hills around the field, and by its rocks', () => {
    getIn();
    run(9, () => ({ ...intentTo(ahead()), yaw: Math.PI, forward: 1, sprint: true }));
    expect(mech.position.z).toBeGreaterThan(180);
    expect(mech.position.z).toBeLessThan(field.at[2] + field.size[1] / 2 + 12);
    expect(mech.position.y).toBeLessThan(6);
  });

  describe('its jet pack', () => {
    const fly = (seconds: number, more: Partial<PlayerIntent> = {}) => run(seconds, () => intentTo(ahead(), more));
    /** Jumps, and holds the key until the jets carry it. */
    const takeOff = (seconds = 2) => {
      run(STEP_SECONDS, () => intentTo(ahead(), { jump: true, rise: true }));
      fly(seconds, { rise: true });
      expect(mech.flying).toBe(true);
    };

    it('starts when you hold the jump key, and stays in the air when you let go', () => {
      getIn();
      takeOff();
      expect(count('mechIgnites')).toBe(1);
      expect(mech.position.y).toBeGreaterThan(25);
      fly(1);
      const { y } = mech.position;
      fly(3);
      expect(mech.position.y).toBeCloseTo(y, 1);
      expect(mech.thrust).toBeGreaterThan(0.3);
    });

    it('starts when you press the key again in the air, but not from a short press', () => {
      getIn();
      run(STEP_SECONDS, () => intentTo(ahead(), { jump: true, rise: true }));
      fly(0.7);
      expect(mech.flying).toBe(false);
      run(STEP_SECONDS, () => intentTo(ahead(), { jump: true, rise: true }));
      expect(mech.flying).toBe(true);
    });

    it('lands when you go down, and then you can get out', () => {
      getIn();
      takeOff();
      expect(mech.leave()).toBe(false);
      fly(4, { crouch: true });
      expect(mech.flying).toBe(false);
      expect(mech.grounded).toBe(true);
      expect(mech.position.y).toBeCloseTo(0, 2);
      expect(mech.leave()).toBe(true);
    });

    it('is much faster than walking, and even faster than running with the sprint key', () => {
      getIn();
      takeOff();
      fly(2, { forward: 1 });
      expect(mech.speed).toBeCloseTo(tuning.fly.speed, 0);
      fly(2, { forward: 1, sprint: true });
      expect(mech.speed).toBeGreaterThan(tuning.runSpeed * 1.3);
    });

    it('never leaves the land, and never flies too high', () => {
      getIn();
      for (const [x, z, yaw] of [[-1420, 75, Math.PI / 2], [-450, -540, 0], [-450, 710, Math.PI]]) {
        mech.position.set(x, 120, z);
        mech.grounded = false;
        mech.flying = true;
        run(3, () => ({ ...intentTo(ahead()), yaw, forward: 1, sprint: true, rise: true }));
        expect(mech.ground.contains(mech.position)).toBe(true);
      }
      fly(6, { rise: true });
      expect(mech.position.y).toBeLessThan(field.land.ceiling + 5);
    });

    it('does not fly through walls', () => {
      getIn();
      const [x, y, z] = field.places[0].at;
      // Towards the clock tower.
      mech.position.set(x, y + 20, z + 60);
      mech.grounded = false;
      mech.flying = true;
      run(4, () => ({ ...intentTo(ahead()), yaw: 0, forward: 1, sprint: true }));
      expect(mech.position.z).toBeGreaterThan(z + 9);
    });

    it.each(field.places.map((place) => [place.name, place] as const))('gets to %s, where you can land, get out and in again', (_, { landing }) => {
      getIn();
      takeOff();
      const [x, y, z] = landing;
      const towards = () => Math.atan2(mech.position.x - x, mech.position.z - z);
      const distance = () => Math.hypot(mech.position.x - x, mech.position.z - z);
      for (let i = 0; i < 120 && distance() > 3; i++) {
        const low = mech.position.y < y + 100;
        run(0.25, () => ({ ...intentTo(ahead()), yaw: towards(), forward: Math.min(1, distance() / 45), sprint: distance() > 170, rise: low }));
      }
      expect(distance()).toBeLessThan(6);
      fly(8, { crouch: true });
      expect(mech.grounded).toBe(true);
      expect(mech.position.y).toBeCloseTo(y, 0);
      expect(mech.leave()).toBe(true);
      settle('waiting');
      wait(0.5);
      expect(Math.abs(level.player.position.y - y)).toBeLessThan(1);
      level.player.teleport(placeAt(mech, [0, 0.1, -10]));
      level.board();
      settle('piloted');
    });
  });

  it('comes to you in every place, and never lands on you there', () => {
    for (const { landing, name } of field.places) {
      mech.reset();
      const player = new Vector3(...landing);
      expect(mech.call(player, 1), name).toBe('near');
      expect(Math.hypot(mech.position.x - player.x, mech.position.z - player.z), name).toBeGreaterThan(20);
      expect(Math.abs(mech.floor - player.y), name).toBeLessThan(13);
    }
  });

  it('can stand in lava, but you cannot', () => {
    const [lake, river] = field.hot;
    const { max } = level.health;
    level.player.teleport(new Vector3(river.at[0], river.at[1] - 0.2, river.at[2]));
    wait(STEP_SECONDS * 2);
    expect(level.health.current).toBeLessThan(max);
    expect(level.player.position.distanceTo(new Vector3(...river.at))).toBeGreaterThan(20);
    getIn();
    const { current } = level.health;
    mech.position.set(lake.at[0] + 34, lake.at[1] + 12, lake.at[2] - 2);
    mech.grounded = false;
    run(3, () => intentTo(ahead()));
    expect(mech.grounded).toBe(true);
    expect(mech.position.y).toBeLessThan(lake.at[1]);
    expect(level.health.current).toBe(current);
  });

  it('jumps, and lands hard on whoever is there', () => {
    build([target('dummy', [-130, 0, 75])]);
    getIn();
    let highest = 0;
    run(0.1, () => intentTo(ahead(), { jump: true }));
    // You cannot get out in the air.
    run(0.6, () => intentTo(ahead()), NO_BUTTONS, () => (highest = Math.max(highest, mech.position.y)));
    expect(mech.leave()).toBe(false);
    mech.position.x = -127;
    mech.position.z = 75;
    run(2.4, () => intentTo(ahead()), NO_BUTTONS, () => (highest = Math.max(highest, mech.position.y)));
    expect(highest).toBeGreaterThan(8);
    expect(mech.grounded).toBe(true);
    expect(count('mechLands')).toBe(1);
    expect(count('broken')).toBe(1);
  });

  it('protects you from everything', () => {
    getIn();
    const { current } = level.health;
    level.combat.battlefield.player?.takeHit(50, new Vector3(5, 5, 5));
    wait(0.2);
    expect(level.health.current).toBe(current);
  });

  it('keeps the player away from the drink and the shop', () => {
    getIn();
    expect(level.usable).toBeNull();
    expect(level.drink()).not.toBeNull();
  });

  describe('its weapons', () => {
    /** Two giants at some distance in front of the mech, which stands at [-120, 0, 27] and looks towards +Z. */
    const face = (targets: ReturnType<typeof target>[]) => {
      build(targets);
      getIn();
      mech.position.set(-120, 0, 27);
      wait(STEP_SECONDS * 2);
      before = new Map(level.combat.targets.map((each) => [each, each.health.current]));
      return level.combat.targets;
    };

    it('fires 8 missiles that find their target', () => {
      const [giant] = face([target('giant-dummy', [-120, 0, 90])]);
      const aim = () => intentTo(giant.hitBox.center);
      run(1, aim);
      run(0.1, aim, LEFT);
      run(1.6, aim);
      expect(count('missileFlies')).toBe(weapons.missiles.count);
      run(1.5, aim);
      expect(count('missileExplodes')).toBe(weapons.missiles.count);
      expect(mech.arms.missiles.flying).toHaveLength(0);
      // The edge of a blast is weaker, and all of them hit.
      expect(lost(giant)).toBeGreaterThan(weapons.missiles.count * weapons.missiles.damage * 0.7);
      expect(lost(giant)).toBeLessThanOrEqual(weapons.missiles.count * weapons.missiles.damage);
    });

    it('spreads its missiles over several targets', () => {
      const all = face([-150, -135, -120, -105].map((x) => target('dummy', [x, 0, 100])));
      const aim = () => intentTo(new Vector3(-127, 3, 100));
      run(1, aim);
      run(0.1, aim, LEFT);
      run(3.2, aim);
      expect(count('broken')).toBe(all.length);
    });

    it('burns with the laser as long as you hold it', () => {
      const [giant] = face([target('giant-dummy', [-120, 0, 90])]);
      const aim = () => intentTo(giant.hitBox.center);
      mech.switchWeapon('left');
      run(1.2, aim);
      expect(mech.arms.weaponOf('left')).toBe('laser');
      run(weapons.laser.warmup + 2, aim, LEFT);
      expect(mech.arms.beam).not.toBeNull();
      expect(lost(giant)).toBeGreaterThan(weapons.laser.damagePerSecond * 1.8);
      expect(lost(giant)).toBeLessThan(weapons.laser.damagePerSecond * 2.2);
      run(0.1, aim);
      expect(mech.arms.beam).toBeNull();
    });

    it('hits everyone in front of it with the sword, and nobody behind it', () => {
      const all = face([target('giant-dummy', [-120, 0, 47]), target('giant-dummy', [-106, 0, 38]), target('giant-dummy', [-120, 0, 5]), target('giant-dummy', [-120, 0, 75])]);
      const aim = () => intentTo(new Vector3(-120, 10, 90));
      run(1.5, aim);
      run(0.1, aim, RIGHT);
      run(1, aim);
      expect(all.map(lost)).toEqual([800, 800, 0, 0]);
      expect(count('mechCuts')).toBe(1);
    });

    it('goes on with the next of four cuts while you click, and starts again after a rest', () => {
      expect(weapons.sword.cuts.map(({ damage }) => damage)).toEqual([800, 800, 800, 1200]);
      const [giant] = face([target('giant-dummy', [-120, 0, 47])]);
      const aim = () => intentTo(new Vector3(-120, 10, 90));
      run(1.5, aim);
      const steps: number[] = [];
      let cut = mech.arms.cut;
      run(4.3, aim, RIGHT, () => {
        if (mech.arms.cut !== cut) steps.push(mech.arms.cut!.step);
        cut = mech.arms.cut;
        if (steps.length === 3 && cut!.age > cut!.time * 0.6) expect(lost(giant)).toBe(2400);
      });
      expect(steps).toEqual([0, 1, 2, 3, 0]);
      run(3, aim);
      run(STEP_SECONDS, aim, RIGHT);
      expect(mech.arms.cut).toMatchObject({ kind: 'sword', step: 0 });
    });

    it('remembers a click in the second half of a cut', () => {
      face([]);
      const aim = () => intentTo(new Vector3(-120, 10, 90));
      run(1.5, aim);
      run(STEP_SECONDS, aim, RIGHT);
      run(0.5, aim);
      run(STEP_SECONDS, aim, RIGHT);
      run(0.5, aim);
      expect(mech.arms.cut).toMatchObject({ step: 1 });
      expect(count('mechSwings')).toBe(2);
      run(3, aim);
      expect(count('mechSwings')).toBe(2);
    });

    it('cuts everyone once that it passes in a dash', () => {
      const all = face([target('giant-dummy', [-134, 0, 48]), target('giant-dummy', [-106, 0, 58]), target('giant-dummy', [-120, 0, 180])]);
      const aim = () => intentTo(new Vector3(-120, 10, 200), { forward: 1 });
      run(1.5, () => intentTo(new Vector3(-120, 10, 200)));
      run(STEP_SECONDS, () => ({ ...aim(), dash: true }));
      run(STEP_SECONDS, aim, RIGHT);
      expect(mech.arms.cut?.kind).toBe('rush');
      run(1, aim);
      expect(all.map(lost)).toEqual([800, 800, 0]);
    });

    describe('the reality dagger', () => {
      const aim = () => intentTo(new Vector3(-120, 12, 100));
      const draw = () => {
        mech.toggleDagger();
        run(1.5, aim);
      };

      it('needs both hands, so nothing else works until it is away', () => {
        const [giant] = face([target('giant-dummy', [-120, 0, 47])]);
        run(1, aim);
        draw();
        expect(mech.arms.blade).toBe('dagger');
        run(STEP_SECONDS, aim, LEFT);
        run(0.45, aim);
        expect(count('mechSlices')).toBe(1);
        expect(count('missileFlies')).toBe(0);
        expect(lost(giant)).toBe(500);
        run(1, aim);
        mech.switchWeapon('left');
        expect(mech.arms.daggerOut).toBe(false);
        expect(mech.arms.weaponOf('left')).toBe('missiles');
        run(1.5, aim);
        expect(mech.arms.blade).toBe('sword');
      });

      it('makes quick cuts one after the other', () => {
        const [giant] = face([target('giant-dummy', [-120, 0, 47])]);
        run(1, aim);
        draw();
        run(1.4, aim, LEFT);
        expect(count('mechSlices')).toBeGreaterThanOrEqual(3);
        expect(lost(giant)).toBeGreaterThanOrEqual(1500);
      });

      it('cuts reality, and everyone along the line is hurt when it snaps back', () => {
        const { reality } = weapons.dagger;
        // One straight ahead and far away, one behind, and one beyond its range.
        const all = face([target('giant-dummy', [-120, 0, 150]), target('giant-dummy', [-120, 0, 10]), target('giant-dummy', [-120, 0, 30 + reality.range + 25])]);
        const at = () => intentTo(all[0].hitBox.center);
        run(1, at);
        draw();
        run(STEP_SECONDS, at, RIGHT);
        expect(count('realityHushes')).toBe(1);
        run(reality.charge + 0.1, at);
        expect(count('realityCuts')).toBe(1);
        expect(mech.arms.rift).not.toBeNull();
        expect(all.map(lost)).toEqual([0, 0, 0]);
        run(reality.snap, at);
        expect(count('realitySnaps')).toBe(1);
        expect(all.map(lost)).toEqual([2500, 0, 0]);
        // It has to load again.
        run(1, at, RIGHT);
        expect(count('realityHushes')).toBe(1);
        run(reality.reload, at, RIGHT);
        expect(count('realityHushes')).toBe(2);
      });

      it('goes down to the right', () => {
        face([]);
        run(1, aim);
        draw();
        run(STEP_SECONDS, aim, RIGHT);
        run(weapons.dagger.reality.charge + 0.1, aim);
        const { across } = mech.arms.rift!;
        expect(across.y).toBeLessThan(-0.2);
        // It looks towards +z, so its right is towards -x.
        expect(across.x).toBeLessThan(-0.5);
      });
    });

    it('shoots the rail gun through everyone in a row after it is charged', () => {
      const all = face([target('giant-dummy', [-120, 0, 95]), target('giant-dummy', [-120, 0, 106]), target('giant-dummy', [-95, 0, 100])]);
      const aim = () => intentTo(all[0].hitBox.center.clone().setY(8));
      mech.switchWeapon('right');
      run(1.2, aim);
      run(0.1, aim, RIGHT);
      expect(mech.arms.railCharge).toBeGreaterThan(0);
      expect(all.map(lost)).toEqual([0, 0, 0]);
      run(weapons.rail.charge + 0.1, aim);
      expect(count('railFires')).toBe(1);
      expect(all.map(lost)).toEqual([weapons.rail.damage, weapons.rail.damage, 0]);
    });

    it('cannot fire while an arm changes, and changes only when it is free', () => {
      face([]);
      const aim = () => intentTo(new Vector3(-120, 5, 100));
      mech.switchWeapon('right');
      run(0.3, aim, RIGHT);
      expect(count('railCharges')).toBe(0);
      run(0.8, aim, RIGHT);
      expect(count('railCharges')).toBe(1);
      mech.switchWeapon('right');
      expect(mech.arms.weaponOf('right')).toBe('rail');
    });

    it('do 333333 damage with every hit after the secret code, until a restart', () => {
      const [giant] = face([target('giant-dummy', [-120, 0, 47])]);
      const secret = readAsset<SecretCodeData>('data/secret-code.json');
      const taken: number[] = [];
      giant.takeHit = (amount: number) => void taken.push(amount);
      const aim = () => intentTo(new Vector3(-120, 10, 90));
      level.strengthen(secret);
      run(1.5, aim);
      run(0.1, aim, RIGHT);
      run(1, aim);
      expect(taken).toEqual([333333]);
      run(1, aim, LEFT);
      run(3, aim);
      expect(taken.length).toBeGreaterThan(1);
      expect(new Set(taken)).toEqual(new Set([333333]));
      expect(level.combat.battlefield.attackSpeed).toBe(3);
      level.restart();
      expect(level.combat.battlefield.mechDamage).toBeNull();
      expect(level.combat.battlefield.attackSpeed).toBe(1);
    });

    it('hurt someone below its feet with every step', () => {
      face([target('dummy', [-120, 0, 52]), target('dummy', [-118, 0, 62])]);
      run(3.5, () => intentTo(new Vector3(-120, 5, 120), { forward: 1 }));
      expect(count('broken')).toBeGreaterThanOrEqual(2);
    });
  });

  it('is gone after a restart, and its missiles too', () => {
    getIn();
    run(0.5, () => intentTo(ahead()), LEFT);
    expect(mech.arms.missiles.flying.length).toBeGreaterThan(0);
    level.restart();
    expect(mech.phase).toBe('away');
    expect(mech.arms.missiles.flying).toHaveLength(0);
    expect(level.usable).toBeNull();
  });
});
