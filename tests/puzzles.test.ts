import { readFileSync } from 'node:fs';
import { Quaternion, Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import { Combat } from '../src/combat/Combat';
import { NO_BUTTONS, type WeaponButtons } from '../src/combat/Weapon';
import { AssetError } from '../src/core/assets';
import { STEP_SECONDS } from '../src/core/GameLoop';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { GrappleTuning } from '../src/player/GrapplingHook';
import {
  PlayerController,
  type PlayerIntent,
  type PlayerTuning,
} from '../src/player/PlayerController';
import { Puzzles } from '../src/puzzles/Puzzles';
import type { DoorData, KeyData, RoomData, SwitchData } from '../src/world/roomData';

const readAsset = <T>(path: string) => JSON.parse(readFileSync(`assets/${path}`, 'utf8')) as T;
const playerTuning = readAsset<PlayerTuning>('data/player.json');
const grapple = readAsset<GrappleTuning>('data/grapple.json');
const arsenal = readAsset<ArsenalTuning>('data/weapons.json');

/** The door is at z = -10, in a wall that goes from side to side. The player starts at 0, 0, 0. */
const DOOR: DoorData = { at: [0, 0, -10], size: [3, 3, 0.4], material: 'iron' };
const PLATE: SwitchData = { name: 'plate', kind: 'plate', at: [0, 0, -4] };
const BUTTON: SwitchData = { name: 'button', kind: 'button', at: [0, 1.5, -9.75] };
const KEY: KeyData = { name: 'key', at: [6, 1.2, 0], color: '#ff0000' };
const ON_PLATE = new Vector3(0, 0, -4);
const AWAY = new Vector3(-6, 0, 0);
const IN_DOORWAY = new Vector3(0, 0, -10);

let physics: PhysicsWorld;
let player: PlayerController;
let combat: Combat;
let puzzles: Puzzles;
let events: string[];

function setUp(room: Partial<Pick<RoomData, 'switches' | 'keys' | 'doors'>>): void {
  combat = new Combat(physics, arsenal, {}, []);
  puzzles = new Puzzles({ switches: [], keys: [], doors: [], ...room }, combat.battlefield);
  events = [];
}

interface Doing {
  walk?: Partial<PlayerIntent>;
  fight?: Partial<WeaponButtons>;
  /** The point the crosshair is on. */
  target?: Vector3;
}

/** Plays for some seconds, or until `watch` returns true, in the same order as the game does. */
function play(seconds: number, doing: Doing = {}, watch?: () => boolean | void): void {
  const { walk, fight, target } = doing;
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
    const origin = player.eyes;
    const direction = target ? target.clone().sub(origin).normalize() : new Vector3(0, 0, -1);
    const aim = { origin, direction };
    player.step(STEP_SECONDS, {
      forward: 0,
      right: 0,
      yaw: 0,
      sprint: false,
      crouch: false,
      slowdown: 0,
      jump: false,
      hookFire: false,
      hookReel: false,
      aim,
      ...walk,
    });
    puzzles.step(STEP_SECONDS, player.position);
    const wielder = { body: player.collisionBody, eyes: player.eyes, aim, mover: player };
    combat.step(STEP_SECONDS, { ...NO_BUTTONS, ...fight }, wielder, player.position);
    events.push(...combat.events.take().map(({ type }) => type));
    if (watch?.()) return;
  }
}

function standAt(place: Vector3, seconds = 0.1): void {
  player.teleport(place);
  play(seconds);
}

/** How far the door is up. */
const raised = (door = puzzles.doors[0]) => door.drawPosition(1).y - door.data.size[1] / 2;
const isOn = (index = 0) => puzzles.switches[index].on;
const count = (type: string) => events.filter((event) => event === type).length;
/** The first thing on a line through the middle of the doorway. */
const inTheWay = () => physics.raycast(new Vector3(0, 1.5, -5), new Vector3(0, 0, -1), 10);

beforeEach(async () => {
  physics = await PhysicsWorld.create();
  const addBox = (center: Vector3, size: Vector3) => physics.addBox(center, size, new Quaternion());
  addBox(new Vector3(0, -0.5, 0), new Vector3(100, 1, 100));
  addBox(new Vector3(-11.5, 4, -10), new Vector3(20, 8, 0.4));
  addBox(new Vector3(11.5, 4, -10), new Vector3(20, 8, 0.4));
  addBox(new Vector3(0, 5.5, -10), new Vector3(3, 5, 0.4));
  player = new PlayerController(playerTuning, grapple, physics);
  player.armor = ['grapple'];
});

describe('plate', () => {
  it('stays on for good when it has no time', () => {
    setUp({ switches: [PLATE] });
    standAt(AWAY);
    expect(isOn()).toBe(false);
    standAt(ON_PLATE);
    expect(isOn()).toBe(true);
    standAt(AWAY, 20);
    expect(isOn()).toBe(true);
    expect(events).toEqual(['switchOn']);
  });

  it('turns off some seconds after the player leaves, and warns before', () => {
    setUp({ switches: [{ ...PLATE, staysOn: 3 }] });
    standAt(ON_PLATE, 5);
    expect(puzzles.switches[0].runningOut).toBe(false);
    standAt(AWAY, 0.9);
    expect(puzzles.switches[0].runningOut).toBe(false);
    play(1.9);
    expect(isOn()).toBe(true);
    expect(puzzles.switches[0].runningOut).toBe(true);
    play(0.3);
    expect(isOn()).toBe(false);
    expect(events).toEqual(['switchOn', 'switchOff']);
  });

  it('works on all of its top, but not next to it, far above it or on the floor below', () => {
    setUp({ switches: [{ ...PLATE, staysOn: 0 }] });
    const isOnAt = (x: number, y: number) => {
      puzzles.reset();
      puzzles.step(STEP_SECONDS, new Vector3(x, y, -4));
      return isOn();
    };
    expect(isOnAt(0.75, 0)).toBe(true);
    expect(isOnAt(0.85, 0)).toBe(false);
    expect(isOnAt(0, 1)).toBe(false);
    expect(isOnAt(0, -3)).toBe(false);
  });

  it('does not slow the player down', () => {
    setUp({ switches: [PLATE] });
    standAt(new Vector3(0, 0, -1));
    let slowest = Infinity;
    play(0.5, { walk: { forward: 1 } });
    play(0.5, { walk: { forward: 1 } }, () => void (slowest = Math.min(slowest, player.speed)));
    expect(isOn()).toBe(true);
    expect(slowest).toBeCloseTo(playerTuning.walkSpeed, 1);
  });
});

describe('button', () => {
  const middle = new Vector3(...BUTTON.at);
  const quickShot = (target: Vector3) => {
    combat.arsenal.select('rifle');
    play(arsenal.switchTime + 0.1);
    play(0.05, { fight: { attack: true }, target });
    play(0.4, { target });
  };

  it('is turned on by the sword', () => {
    setUp({ switches: [BUTTON], doors: [{ ...DOOR, switches: ['button'] }] });
    standAt(new Vector3(0, 0, -5));
    play(0.4, { fight: { attack: true }, target: middle });
    expect(isOn()).toBe(false);
    standAt(new Vector3(0, 0, -8));
    play(0.4, { fight: { attack: true }, target: middle });
    expect(isOn()).toBe(true);
  });

  it('is turned on by the rifle, and is there to be hit again', () => {
    setUp({ switches: [{ ...BUTTON, staysOn: 0.2 }], doors: [{ ...DOOR, switches: ['button'] }] });
    standAt(new Vector3(0, 0, 0));
    quickShot(middle);
    quickShot(middle);
    expect(count('switchOn')).toBe(2);
    expect(count('broken')).toBe(0);
  });

  it('is turned on by a piercing shot, which then hits the wall and nothing behind it', () => {
    const behind = { ...BUTTON, name: 'behind', at: [0, 1.5, -10.25], turn: 180 } as SwitchData;
    setUp({ switches: [BUTTON, behind], doors: [{ ...DOOR, switches: ['behind'] }] });
    const start = new Vector3(0, 1.5, -5);
    const strike = { damage: 300, color: '#ffffff', knockback: 0, piercing: true };
    const ahead = new Vector3(0, 0, -1);
    const stopped = combat.battlefield.hitAlong(start, ahead, 20, strike, 'enemies');
    expect([isOn(0), isOn(1)]).toEqual([true, false]);
    // The surface of the closed door.
    expect(stopped?.z).toBeCloseTo(-9.8);
  });

  it.each([
    [0, [0, 0, 1]],
    [90, [1, 0, 0]],
    [180, [0, 0, -1]],
    [270, [-1, 0, 0]],
  ])('at %d degrees is wide to the sides and flat to the front', (turn, [x, , z]) => {
    setUp({ switches: [{ ...BUTTON, at: [0, 1.5, 0], turn }] });
    const facing = new Vector3(x, 0, z);
    const sideways = new Vector3(z, 0, -x);
    const hitFrom = (start: Vector3) => {
      const towards = facing.clone().negate();
      return physics.raycast(start, towards, 5, undefined, 'enemies')?.distance;
    };
    const front = new Vector3(0, 1.5, 0).addScaledVector(facing, 2);
    expect(hitFrom(front)).toBeCloseTo(1.63);
    expect(hitFrom(front.clone().addScaledVector(sideways, 0.35))).toBeCloseTo(1.63);
    expect(hitFrom(front.clone().addScaledVector(sideways, 0.45))).toBeUndefined();
  });

  it('starts its time again with every hit', () => {
    setUp({ switches: [{ ...BUTTON, staysOn: 2 }] });
    standAt(new Vector3(0, 0, -8));
    play(0.3, { fight: { attack: true }, target: middle });
    play(1.5);
    play(0.3, { fight: { attack: true }, target: middle });
    play(1.5);
    expect(isOn()).toBe(true);
    play(0.5);
    expect(isOn()).toBe(false);
    expect(count('switchOn')).toBe(1);
  });

  it('is not turned on by fire', () => {
    setUp({ switches: [BUTTON] });
    const { hitBox } = physics.findTouched(middle, 0.5) ?? {};
    expect(hitBox).toBeDefined();
    if (hitBox) combat.battlefield.burn(hitBox, 100, new Vector3());
    expect(isOn()).toBe(false);
  });
});

describe('door', () => {
  const plates: SwitchData[] = [
    { ...PLATE, name: 'left', at: [-4, 0, -4], staysOn: 4 },
    { ...PLATE, name: 'right', at: [4, 0, -4] },
  ];

  it('blocks the way until it is open, and then slides up by its height', () => {
    setUp({ switches: [PLATE], doors: [{ ...DOOR, switches: ['plate'] }] });
    standAt(new Vector3(0, 0, -6));
    play(1.5, { walk: { forward: 1 } });
    expect(player.position.z).toBeGreaterThan(-9.8);
    expect(inTheWay()?.point.z).toBeCloseTo(-9.8);

    standAt(ON_PLATE, 1.5);
    expect(raised()).toBeCloseTo(3, 1);
    expect(inTheWay()).toBeNull();
    play(2, { walk: { forward: 1 } });
    expect(player.position.z).toBeLessThan(-10.5);
    expect(events).toEqual(['switchOn', 'doorOpens']);
  });

  it('opens only while all of its switches are on', () => {
    setUp({ switches: plates, doors: [{ ...DOOR, switches: ['left', 'right'] }] });
    standAt(new Vector3(-4, 0, -4), 1);
    expect(raised()).toBe(0);
    standAt(new Vector3(4, 0, -4), 2);
    expect(raised()).toBeCloseTo(3, 1);
    play(4);
    expect(raised()).toBe(0);
    expect(count('doorCloses')).toBe(1);
  });

  it('stops lasers where it is', () => {
    setUp({ switches: [PLATE], doors: [{ ...DOOR, switches: ['plate'] }] });
    const furthest = () => {
      let z = 0;
      combat.bolts.shoot({
        origin: new Vector3(0, 1.5, -6),
        direction: new Vector3(0, 0, -1),
        speed: 60,
        range: 20,
        strike: { damage: 1, color: '#ff0000', knockback: 0 },
        hits: 'player',
      });
      play(0.5, {}, () => {
        for (const bolt of combat.bolts.flying) z = Math.min(z, bolt.pointAt(bolt.travelled).z);
      });
      return z;
    };
    standAt(AWAY);
    expect(furthest()).toBeCloseTo(-9.8);
    standAt(ON_PLATE, 1.5);
    expect(furthest()).toBeLessThan(-20);
  });

  describe('that closes', () => {
    beforeEach(() => {
      setUp({ switches: [{ ...PLATE, staysOn: 0.5 }], doors: [{ ...DOOR, switches: ['plate'] }] });
      standAt(ON_PLATE, 1.5);
    });

    it('waits while the player is underneath', () => {
      standAt(IN_DOORWAY, 5);
      expect(isOn()).toBe(false);
      expect(raised()).toBeCloseTo(3, 1);
      standAt(AWAY, 1.5);
      expect(raised()).toBe(0);
    });

    it('goes back up when the player gets under it', () => {
      standAt(AWAY);
      play(3, {}, () => raised() < 2);
      expect(raised()).toBeGreaterThan(1.8);
      let lowest = raised();
      player.teleport(IN_DOORWAY);
      play(2, {}, () => void (lowest = Math.min(lowest, raised())));
      expect(lowest).toBeGreaterThan(1.8);
      expect(raised()).toBeCloseTo(3, 1);
    });

    it('never ends up inside the player, whenever they run through', () => {
      for (let delay = 0; delay < 1.6; delay += 0.1) {
        standAt(ON_PLATE, 1.5);
        standAt(new Vector3(0, 0, -8.8), delay);
        play(1.5, { walk: { forward: 1, sprint: true } }, () => {
          const { x, y, z } = player.position;
          const overlapsInDepth = Math.abs(z + 10) < 0.2;
          if (overlapsInDepth && Math.abs(x) < 1.5) expect(raised()).toBeGreaterThan(y + 1.75);
        });
        const { z } = player.position;
        expect(z > -9.6 || z < -10.4).toBe(true);
      }
    });
  });

  it.each([
    ['a switch that does not exist', { doors: [{ ...DOOR, switches: ['plate', 'oops'] }] }, /switch "oops"/],
    ['a key that does not exist', { doors: [{ ...DOOR, key: 'oops' }] }, /key "oops"/],
    ['neither switches nor a key', { doors: [DOOR] }, /needs switches or a key/],
    ['two switches with one name', { switches: [PLATE, { ...BUTTON, name: 'plate' }] }, /switch called "plate"/],
    ['two keys with one name', { keys: [KEY, KEY] }, /key called "key"/],
  ])('complains about %s', (_, room, message) => {
    const create = () => setUp({ switches: [PLATE], ...room });
    expect(create).toThrow(AssetError);
    expect(create).toThrow(message);
  });
});

describe('key', () => {
  const AT_KEY = new Vector3(6, 0, 0.9);

  it('is taken by touching it, and only once', () => {
    setUp({ keys: [KEY] });
    standAt(new Vector3(6, 0, 1.4));
    expect(puzzles.heldKeys).toEqual([]);
    standAt(AT_KEY);
    expect(puzzles.heldKeys.map(({ data }) => data.color)).toEqual(['#ff0000']);
    expect(events).toEqual(['keyTaken']);
  });

  it('is not taken from far below', () => {
    setUp({ keys: [{ ...KEY, at: [6, 3.5, 0] }] });
    standAt(new Vector3(6, 0, 0));
    expect(puzzles.heldKeys).toEqual([]);
  });

  it('opens its door for good when the player comes close with it', () => {
    setUp({ keys: [KEY], doors: [{ ...DOOR, key: 'key' }] });
    standAt(new Vector3(0, 0, -8), 1);
    expect(raised()).toBe(0);
    standAt(AT_KEY);
    standAt(new Vector3(0, 0, -6.6), 1);
    expect(raised()).toBe(0);
    standAt(new Vector3(0, 0, -7), 1.5);
    expect(raised()).toBeCloseTo(3, 1);
    standAt(AWAY, 5);
    expect(raised()).toBeCloseTo(3, 1);
  });

  it('is needed together with the switches of a door that has both', () => {
    const door = { ...DOOR, key: 'key', switches: ['plate'] };
    setUp({ switches: [{ ...PLATE, staysOn: 1 }], keys: [KEY], doors: [door] });
    const isOpenAfterPlateAndVisit = () => {
      standAt(ON_PLATE);
      standAt(new Vector3(0, 0, -8), 0.5);
      return raised() > 0;
    };
    expect(isOpenAfterPlateAndVisit()).toBe(false);
    standAt(AT_KEY, 1.5);
    standAt(new Vector3(0, 0, -8), 0.5);
    expect(raised()).toBe(0);
    expect(isOpenAfterPlateAndVisit()).toBe(true);
  });
});

describe('reset', () => {
  it('puts everything back', () => {
    setUp({
      switches: [PLATE],
      keys: [{ ...KEY, at: [0, 1, -4] }],
      doors: [
        { ...DOOR, switches: ['plate'] },
        { ...DOOR, at: [20, 0, 0], key: 'key' },
      ],
    });
    standAt(ON_PLATE, 1.5);
    standAt(new Vector3(18, 0, 1), 1.5);
    expect(puzzles.doors.map(raised).every((height) => height > 2.9)).toBe(true);

    player.teleport(AWAY);
    puzzles.reset();
    expect(isOn()).toBe(false);
    expect(puzzles.heldKeys).toEqual([]);
    expect(puzzles.doors.map(raised)).toEqual([0, 0]);
    play(0.1);
    expect(inTheWay()?.point.z).toBeCloseTo(-9.8);
    standAt(new Vector3(18, 0, 1), 1);
    expect(puzzles.doors.map(raised)).toEqual([0, 0]);
  });
});

describe('grappling hook', () => {
  const hanging = { walk: { hookFire: true } };

  it('lets go of a door that moves away', () => {
    setUp({ switches: [{ ...BUTTON, at: [8, 1.5, -9.8] }], doors: [{ ...DOOR, switches: ['button'] }] });
    standAt(new Vector3(0, 0, -5));
    play(1, { ...hanging, target: new Vector3(0, 2, -10) });
    expect(player.hook.attached).toBe(true);
    const strike = { damage: 1, color: '#ffffff', knockback: 0 };
    const [start, forward] = [new Vector3(8, 1.5, -5), new Vector3(0, 0, -1)];
    combat.battlefield.hitAlong(start, forward, 10, strike, 'enemies');
    expect(isOn()).toBe(true);
    play(0.1, { ...hanging, target: new Vector3(0, 2, -10) });
    expect(player.hook.attached).toBe(false);
  });

  it('holds on to a closed door and to the wall next to a moving one', () => {
    setUp({ switches: [PLATE], doors: [{ ...DOOR, switches: ['plate'] }] });
    standAt(new Vector3(0, 0, -7));
    play(3, { ...hanging, target: new Vector3(0, 2, -10) });
    expect(player.hook.attached).toBe(true);
    play(1);

    standAt(ON_PLATE, 0);
    play(1.5, { ...hanging, target: new Vector3(3, 2, -10) });
    expect(raised()).toBeCloseTo(3, 1);
    expect(player.hook.attached).toBe(true);
  });
});

describe('puzzle models', () => {
  const partNames = (model: string): string[] => {
    const file = readFileSync(`assets/models/${model}.glb`);
    const json = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
    return json.nodes.map((node: { name: string }) => node.name);
  };

  it.each([
    ['floor-plate', ['top', 'lamp']],
    ['wall-button', ['knob', 'lamp']],
    ['door-key', ['colored']],
  ])('%s has the groups that the game moves or colours', (model, groups) => {
    expect(partNames(model)).toEqual(expect.arrayContaining(groups));
  });
});
