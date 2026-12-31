import { Vector3 } from 'three';
import { beforeAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import type { CombatEvent } from '../src/combat/events';
import { STEP_SECONDS } from '../src/core/GameLoop';
import { resolveTargets, type TargetsData } from '../src/enemies/dummies';
import type { EnemiesTuning } from '../src/enemies/Enemies';
import { Level } from '../src/level/Level';
import type { MechTuning } from '../src/mech/tuning';
import { CLOTHES, HELD, POSES, type PeopleData } from '../src/people/peopleData';
import type { People } from '../src/people/People';
import { Quests } from '../src/people/Quests';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import type { PlayerIntent, PlayerTuning } from '../src/player/PlayerController';
import type { RewardsTuning } from '../src/rewards/Drops';
import { Progress } from '../src/rewards/Progress';
import type { ShopTuning } from '../src/rewards/Shops';
import { TunedNumbers } from '../src/rewards/TunedNumbers';
import { KEEPSAKE_ICONS } from '../src/ui/keepsakeIcons';
import { LEVELS, readAsset, readRoom, readWholeSandbox } from './rooms';

const data = readAsset<PeopleData>('data/people.json');
const sandbox = readWholeSandbox();
const field = sandbox.field!;
const enemiesTuning = readAsset<EnemiesTuning>('data/enemies.json');
const readTuning = () => {
  const playerTuning = readAsset<PlayerTuning>('data/player.json');
  return {
    playerTuning,
    grappleTuning: readAsset<GrappleTuning>('data/grapple.json'),
    arsenalTuning: readAsset<ArsenalTuning>('data/weapons.json'),
    enemiesTuning,
    rewardsTuning: readAsset<RewardsTuning>('data/rewards.json'),
    shopTuning: readAsset<ShopTuning>('data/shop.json'),
    targetsTuning: resolveTargets(readAsset<TargetsData>('data/targets.json'), enemiesTuning, playerTuning.radius * 2),
    mechTuning: readAsset<MechTuning>('data/mech.json'),
  };
};
const createStore = () => {
  const saved = new Map<string, string>();
  return { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => void saved.set(key, value) };
};
const PLACES = Object.keys(data.quests);
const landings = new Map(PLACES.map((id, i) => [id, i === 0 ? field.landing : field.places[i - 1].landing]));
const NO_BUTTONS = { attack: false, secondary: false, reload: false };

describe('who is there', () => {
  it('has 60 people, and everybody of the file exactly once', () => {
    expect(sandbox.people.map(({ who }) => who).sort()).toEqual(Object.keys(data.people).sort());
    expect(sandbox.people).toHaveLength(60);
  });

  it('has a quest for the field and for each place around it', () => {
    expect(PLACES).toHaveLength(field.places.length + 1);
  });

  it.each(PLACES)('%s: has 5 to 8 people, and one of them gives a quest', (place) => {
    const here = sandbox.people.filter((person) => person.place === place).map(({ who }) => who);
    expect(here.length).toBeGreaterThanOrEqual(5);
    expect(here.length).toBeLessThanOrEqual(8);
    const givers = here.filter((who) => Object.values(data.quests).some(({ giver }) => giver === who));
    expect(givers).toEqual([data.quests[place].giver]);
  });

  it('has nobody in the levels', () => {
    for (const name of LEVELS) expect(readRoom(name).people, name).toHaveLength(0);
  });

  it('gives everybody something to say that fits in the box, and clothes that exist', () => {
    const givers = Object.values(data.quests).map(({ giver }) => giver);
    for (const [who, { says, after, receives, look }] of Object.entries(data.people)) {
      if (!givers.includes(who)) {
        expect(says!.length, who).toBeGreaterThanOrEqual(3);
        expect(after, who).toBeDefined();
      }
      for (const page of [...(says ?? []).flat(), ...(after ?? []), ...(receives ?? [])]) expect(page.length, page).toBeLessThan(170);
      for (const each of look.wear ?? []) expect(CLOTHES).toContain(each);
      if (look.hold) expect(HELD).toContain(look.hold);
      if (look.pose) expect(POSES).toContain(look.pose);
    }
    for (const { offer, waiting, thanks, later } of Object.values(data.quests)) {
      for (const page of [...offer, ...waiting, ...thanks, ...later]) expect(page.length, page).toBeLessThan(170);
    }
  });

  it('has a picture for every keepsake', () => {
    expect(Object.keys(KEEPSAKE_ICONS).sort()).toEqual(Object.values(data.quests).map(({ keepsake }) => keepsake.name).sort());
  });
});

describe('the people', () => {
  let level: Level;
  let people: People;
  let quests: Quests;
  let events: CombatEvent[];
  let store: ReturnType<typeof createStore>;
  const tuning = readTuning();

  beforeAll(() => PhysicsWorld.prepare());
  beforeEach(() => {
    store = createStore();
    quests = new Quests(data, store);
    level = new Level({ ...sandbox, enemies: [] }, tuning, new Progress(tuning.rewardsTuning.levels), quests);
    people = level.people!;
    events = [];
  });
  afterEach(() => level.dispose());

  const intent = (more: Partial<PlayerIntent> = {}): PlayerIntent => ({
    forward: 0, right: 0, yaw: level.mech!.yaw, sprint: false, slowdown: 0, crouch: false, jump: false, dash: false, hookFire: false, hookReel: false,
    aim: { origin: level.player.eyes, direction: new Vector3(0, 0, -1) }, ...more,
  });
  const run = (seconds: number, more: Partial<PlayerIntent> = {}, until?: () => boolean) => {
    for (let i = 0; i < Math.round(seconds / STEP_SECONDS) && !until?.(); i++) {
      level.step(STEP_SECONDS, intent(more), NO_BUTTONS);
      events.push(...level.combat.events.take());
    }
  };
  const personCalled = (who: string) => people.everyone.find(({ id }) => id === who)!;
  /** Goes to somebody and stands in front of them. */
  const visit = (who: string) => {
    const person = personCalled(who);
    const front = new Vector3(-Math.sin(person.homeYaw), 0, -Math.cos(person.homeYaw)).multiplyScalar(1.4);
    level.player.teleport(person.position.clone().add(front));
    run(0.3);
    expect(level.usable, who).toBe('person');
    people.start();
    expect(people.talk?.person.id).toBe(who);
  };
  /** Reads all pages, says yes to everything, and returns what was said. */
  const listen = (): string[] => {
    const said: string[] = [];
    for (let i = 0; people.talk && i < 40; i++) {
      if (!people.talk.gift && said.at(-1) !== people.talk.text) said.push(people.talk.text);
      people.goOn();
    }
    expect(people.talk).toBeNull();
    return said;
  };
  /** Puts the player into the mech, which then stands at a place. */
  const drive = (x: number, y: number, z: number) => {
    const mech = level.mech!;
    if (mech.phase !== 'piloted') {
      const [lx, ly, lz] = field.landing;
      level.player.teleport(new Vector3(lx - 25, ly, lz));
      mech.call(level.player.position, 0);
      run(6, {}, () => mech.phase === 'waiting');
      level.player.teleport(mech.position.clone().add(new Vector3(4, 0, -5)));
      level.board();
      run(12, {}, () => mech.phase === 'piloted');
      expect(mech.phase).toBe('piloted');
    }
    mech.velocity.set(0, 0, 0);
    mech.grounded = false;
    mech.position.set(x, y, z);
  };
  const thingsOf = (id: string) => sandbox.questThings.filter(({ quest }) => quest === id).map(({ at }) => new Vector3(...at));

  it('stand on the ground, out of the way of the landing places, and can all be talked to', () => {
    for (const { position, id, placement } of people.everyone) {
      const hit = level.physics.raycast(position.clone().add(new Vector3(0.6, 1, 0.6)), new Vector3(0, -1, 0), 2);
      expect(Math.abs(hit!.point.y - position.y), id).toBeLessThan(0.06);
      const [x, , z] = landings.get(placement.place)!;
      expect(Math.hypot(position.x - x, position.z - z), id).toBeGreaterThan(15);
      visit(id);
      expect(listen().join('')).not.toBe('');
      quests = new Quests(data, createStore());
    }
  });

  it('say something else every time, and something new after the quest', () => {
    const { says, after } = data.people.farmer;
    for (const talk of says!) {
      visit('farmer');
      expect(listen()).toEqual(talk);
    }
    quests.start('field');
    for (let i = 0; i < 24; i++) quests.finishPart('field', i, 24);
    quests.finish('field');
    const heard: string[][] = [];
    for (let i = 0; i < 4; i++) {
      visit('farmer');
      heard.push(listen());
    }
    expect(heard).toContainEqual(after);
  });

  it('do not let you walk or fight while you talk', () => {
    visit('farmer');
    const before = level.player.position.clone();
    run(1, { forward: 1 });
    expect(level.player.position.distanceTo(before)).toBeLessThan(0.1);
    expect(level.usable).toBeNull();
  });

  it('take a no for an answer, and ask again', () => {
    visit('mechanic');
    for (let i = 0; i < 20 && !(people.talk!.asks && people.talk!.complete); i++) people.goOn();
    people.refuse();
    expect(people.talk).toBeNull();
    expect(quests.stateOf('field')).toBe('new');
    visit('mechanic');
    listen();
    expect(quests.stateOf('field')).toBe('active');
  });

  it('duck when the mech comes near, and nothing happens to them', () => {
    const farmer = personCalled('farmer');
    drive(farmer.position.x + 6, 0, farmer.position.z);
    run(0.2);
    run(1.2, { forward: 1, yaw: Math.PI / 2 });
    expect(farmer.duck).toBeGreaterThan(0.5);
    run(6, { forward: 1, yaw: Math.PI / 2 });
    expect(farmer.duck).toBeLessThan(0.1);
    expect(farmer.position.y).toBe(0);
  });

  it('do not count anything before you say yes', () => {
    const [page] = thingsOf('city');
    drive(page.x, page.y - 2, page.z);
    run(0.3);
    expect(quests.countOf('city')).toBe(0);
  });

  const finish = (id: string) => {
    expect(quests.stateOf(id)).toBe('ready');
    level.mech!.reset();
    const { giver, thanks, keepsake } = data.quests[id];
    visit(giver);
    expect(listen()).toEqual(thanks);
    expect(quests.stateOf(id)).toBe('done');
    expect(quests.keepsakes).toEqual([keepsake]);
    visit(giver);
    expect(listen()).toEqual(data.quests[id].later);
  };
  const accept = (id: string) => {
    visit(data.quests[id].giver);
    listen();
    expect(quests.stateOf(id)).toBe('active');
  };

  it('the field: walking over the 24 dummies with the mech', () => {
    accept('field');
    expect(people.partsOf('field')).toBe(24);
    for (const z of [36, 41, 46, 51, 56, 61]) {
      drive(-130, 0, z);
      run(8, { forward: 1, yaw: Math.PI / 2 }, () => level.mech!.position.x < -172);
    }
    finish('field');
  });

  it.each(['city', 'snow', 'volcano', 'graveyard', 'harbor'])('%s: the mech gets everything by standing next to it', (id) => {
    accept(id);
    const things = thingsOf(id);
    things.forEach((at, i) => {
      drive(at.x + 3, at.y + 1, at.z + 2);
      run(1.5);
      expect(quests.countOf(id), `${i + 1}`).toBe(i + 1);
      expect(events.some((event) => event.type === 'questStep')).toBe(true);
    });
    finish(id);
  });

  it('the forest: every seed is in reach of a bounce, but not of the cap itself', () => {
    accept('forest');
    thingsOf('forest').forEach((at, i) => {
      const cap = field.bouncers.reduce((best, each) => (Math.hypot(each.at[0] - at.x, each.at[2] - at.z) < Math.hypot(best.at[0] - at.x, best.at[2] - at.z) ? each : best));
      const top = cap.at[1] + cap.height;
      drive(at.x, top + 1, at.z);
      run(0.12);
      expect(quests.countOf('forest')).toBe(i);
      run(4, {}, () => quests.countOf('forest') > i);
      expect(quests.countOf('forest')).toBe(i + 1);
    });
    finish('forest');
  });

  it('the islands: three letters, given by hand', () => {
    accept('islands');
    for (const who of ['miller', 'kiteMaker', 'birdWatcher']) {
      visit(who);
      expect(listen()).toEqual(data.people[who].receives);
      visit(who);
      expect(listen()).not.toEqual(data.people[who].receives);
    }
    finish('islands');
  });

  it('the colosseum: a trial that you win counts only once you said yes', () => {
    const trial = level.trial!;
    trial.result = { time: 60, isBest: true };
    run(0.1);
    trial.result = null;
    run(0.1);
    accept('colosseum');
    expect(quests.countOf('colosseum')).toBe(0);
    trial.result = { time: 50, isBest: true };
    run(0.1);
    finish('colosseum');
  });

  it('remembers everything between visits', () => {
    quests.start('city');
    quests.finishPart('city', 1, 3);
    const later = new Quests(data, store);
    expect(later.stateOf('city')).toBe('active');
    expect(later.hasPart('city', 1)).toBe(true);
    expect(later.hasPart('city', 0)).toBe(false);
    expect(new Quests(data, { getItem: () => '{"city":7,"snow":{"state":"x"}', setItem: () => {} }).stateOf('city')).toBe('new');
  });
});

describe('the keepsakes', () => {
  const setUp = () => {
    const { playerTuning: player, grappleTuning: grapple, arsenalTuning: weapons, rewardsTuning: rewards } = readTuning();
    const numbers = new TunedNumbers({ player, grapple, weapons, rewards });
    const quests = new Quests(data, createStore());
    numbers.prepare('people.json', quests.ids.flatMap((id) => quests.questOf(id).keepsake.changes));
    quests.watch(({ keepsakes }) => numbers.changeByKeepsakes(keepsakes.flatMap(({ changes }) => changes)));
    const get = (id: string) => {
      quests.start(id);
      quests.finishPart(id, 0, 1);
      quests.finish(id);
    };
    return { player, grapple, weapons, rewards, numbers, get };
  };

  it('change what they promise, all at the same time', () => {
    const { player, grapple, weapons, rewards, get } = setUp();
    const before = structuredClone({ player, grapple, weapons, rewards });
    PLACES.forEach(get);
    expect(rewards.drops.pullRange).toBeCloseTo(before.rewards.drops.pullRange * 1.5);
    expect(player.maxHealth).toBe(before.player.maxHealth + 10);
    expect(player.potions.heal).toBe(before.player.potions.heal + 10);
    expect(weapons.sword.swing.damage).toBeCloseTo(before.weapons.sword.swing.damage * 1.08);
    expect(player.pitDamage).toBe(before.player.pitDamage - 10);
    expect(player.slam.damage).toBe(before.player.slam.damage + 5);
    expect(grapple.reelSpeed).toBeCloseTo(before.grapple.reelSpeed * 1.1);
    // The height of a jump grows with the square of its speed.
    expect((player.jumpSpeed / before.player.jumpSpeed) ** 2).toBeCloseTo(1.1, 1);
    expect(weapons.sword.block.cooldown).toBeCloseTo(9);
  });

  it('stay when the workbench or a round changes the same numbers', () => {
    const { player, numbers, get } = setUp();
    const changes = [{ number: 'player.maxHealth', plus: 20 }];
    numbers.prepare('workbench.json', changes);
    get('city');
    numbers.changeForever(changes);
    numbers.changeForRound([{ number: 'player.maxHealth', plus: 5 }]);
    expect(player.maxHealth).toBe(135);
    numbers.changeForRound([]);
    expect(player.maxHealth).toBe(130);
  });
});
