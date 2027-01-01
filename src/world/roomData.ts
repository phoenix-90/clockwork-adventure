import { Euler, MathUtils, Quaternion, Vector3 } from 'three';

/** Three numbers: x (right), y (up), z (towards the start of the room), in metres. */
export type Triple = [number, number, number];

/** `at` is the middle of the underside. `turn` rotates around the centre, in degrees. */
interface Placed {
  note?: string;
  at: Triple;
  turn?: Triple;
  material: string;
  /** False for decoration that you can walk through. */
  solid?: boolean;
  /** The middle of the clock that it is a number on. In a mirrored piece of a level, clocks can still be read. */
  readable?: Triple;
  /** Part of the station where a train stops. Before that it is not there. Nobody can stand on it. */
  station?: boolean;
}

export interface BoxData extends Placed {
  size: Triple;
}

export interface CylinderData extends Placed {
  radius: number;
  height: number;
}

/** A box whose top has another size than its underside, for roofs, hulls and rocks. */
export interface TaperData extends Placed {
  /** Width, height and depth, measured at the underside. */
  size: Triple;
  /** Width and depth of the top. With a 0 it ends in a ridge or a point. */
  top: [width: number, depth: number];
}

/** A ball, or an egg if its sizes differ. `at` is the centre. */
export interface BallData extends Placed {
  size: Triple;
}

/** The round hull of a ship that sails towards -Z. `at` is below the middle of the part behind the bow. */
export interface HullData extends Placed {
  /** Width, height, and length without the bow. */
  size: Triple;
  /** How far the pointed bow sticks out in front. */
  bow: number;
  /** Material of the rods along its edges and ribs. */
  trim: string;
}

/** The long gas bag of an airship, lying along Z. `at` is the centre. */
export interface BalloonData extends Placed {
  size: Triple;
  /** Material of the frame around it. */
  ribs: string;
  /** How many ribs run from end to end. */
  ribCount: number;
  /** How thick they are, from the middle of a rib to its edge. */
  ribSize: number;
}

/** A round frame, for portholes and engines. Decoration without collision, facing +Z. `at` is the centre. */
export interface RingData extends Placed {
  radius: number;
  /** From the middle of the rod that it is made of to its edge. */
  thickness: number;
}

/** Steam from a chimney. Only for show, unlike the jets. */
export interface SmokeData {
  at: Triple;
  /** Where it has drifted to when it is gone, seen from `at`. */
  push: Triple;
  size: number;
  /** Without it, it is steam. */
  kind?: 'ash';
}

/** Decoration without collision, facing +Z. `at` is the centre. */
export interface PropellerData extends Placed {
  radius: number;
  blades: number;
  /** The blades are beams of light instead, like those of a lighthouse. */
  beams?: boolean;
  /** Degrees per second. */
  spin: number;
}

/** Decoration without collision. `at` is the centre. */
export interface CogData extends Placed {
  radius: number;
  teeth: number;
  thickness: number;
  /** Degrees per second. */
  spin: number;
  /** With this many spokes it is open between its hub and its rim. */
  spokes?: number;
}

export interface LampData {
  at: Triple;
  color: string;
  brightness: number;
  range: number;
  /** Part of the station where a train stops. */
  station?: boolean;
}

export interface SignData {
  at: Triple;
  /** Rotation around the vertical axis, in degrees. */
  turn: number;
  /** An action in curly brackets, like {jump}, becomes the key that the player uses for it. */
  text: string;
  /** This many times as large as the others. */
  scale?: number;
}

export interface TargetPlacement {
  /** Name of an entry in assets/data/targets.json. */
  kind: string;
  at: Triple;
  /** Rotation around the vertical axis, in degrees. At 0 it faces the start. */
  turn?: number;
  /** Moves back and forth between the first position and this one. */
  moveTo?: Triple;
  /** Seconds for one way. */
  moveTime?: number;
  /** Only comes in this wave of the trial in the colosseum, counted from 1, and does not come back by itself. */
  wave?: number;
  /** Breaking it with the mech is a part of this quest in assets/data/people.json. */
  quest?: string;
}

/** Somebody to talk to. */
export interface PersonPlacement {
  note?: string;
  /** Who it is in assets/data/people.json. */
  who: string;
  /** Between their feet. */
  at: Triple;
  /** Rotation around the vertical axis, in degrees. At 0 they face the start. */
  turn?: number;
  /** The quest of the place where they are. */
  place: string;
  /** They wait for something that you bring in this quest. */
  letterOf?: string;
}

export type QuestThingKind = 'page' | 'fire' | 'stone' | 'heart' | 'crate' | 'seed';

/** Something of a quest that you, or the mech, have to touch. */
export interface QuestThingData {
  note?: string;
  quest: string;
  /** Everything else is only there while you are at the quest, but a `fire` always, and you light it. */
  kind: QuestThingKind;
  /** Its middle. For a `fire` it is the middle of its underside. */
  at: Triple;
}

export interface EnemyPlacement {
  note?: string;
  /** Name of an entry in assets/data/enemies.json. */
  kind: string;
  /** Its home. Spiders wait on the closest floor, wall or ceiling, drones, balloon mines and gulls hover in it, and everyone else stands on what is below. */
  at: Triple;
  /** Where a samurai, a ninja, a diver, a tall clock, a mouse or a boss looks while it waits, in degrees. At 0 it faces the start. */
  turn?: number;
  /** Where else a ninja can stand, such as on railings and ledges. It leaps between them and its home. */
  perches?: Triple[];
  /** The place on the water, beside its floor, where a diver hides until you are near. Without it, it stands at its home. */
  hides?: Triple;
}

/** A rectangle of lava that fire blobs jump out of. Only a place: the lava itself is a box. */
export interface LavaData {
  note?: string;
  /** The middle, on the surface of the lava. */
  at: Triple;
  size: [width: number, depth: number];
  /** How many blobs live in it. Each one jumps again and again. */
  blobs: number;
}

/** Cogs that lie around for you to find. */
export interface CogPileData {
  note?: string;
  /** They fall down from here. */
  at: Triple;
  cogs: number;
}

/** A box in which nothing can hurt the player. Enemies stay out of it. */
export interface SafeZoneData {
  note?: string;
  /** The middle of the underside. */
  at: Triple;
  size: Triple;
}

/** Something that opens doors. Turning it on is the puzzle. */
export interface SwitchData {
  note?: string;
  /** Doors refer to it by this name. */
  name: string;
  /** Stand on a plate, or hit a button or a lever with any weapon. */
  kind: 'plate' | 'button' | 'lever';
  /** Plate and lever: the middle of the underside. Button: the middle of its back, on the wall. */
  at: Triple;
  /** Rotation around the vertical axis, in degrees. At 0 a button faces +Z, like a sign. */
  turn?: number;
  /** Seconds it stays on after you leave or hit it. Without this it stays on for good. */
  staysOn?: number;
}

/** A key that you take by touching it. */
export interface KeyData {
  note?: string;
  /** Doors refer to it by this name. */
  name: string;
  /** The middle of the key, which floats. */
  at: Triple;
  color: string;
}

/** A solid box that slides up out of the way. Put wall above it to slide into. */
export interface DoorData {
  note?: string;
  /** The middle of its underside while it is closed. */
  at: Triple;
  size: Triple;
  material: string;
  /** Names of switches. It is open while all of them are on. */
  switches?: string[];
  /** Name of a key. It opens for good when you come close with that key. */
  key?: string;
  /** A gate of the arena: both are shut during the fight, and the exit also before it. */
  arena?: 'entrance' | 'exit';
  /** The door to the platform. It shuts when the train leaves. */
  train?: boolean;
}

/** Where you fight a boss. It begins as soon as you are in this box. */
export interface ArenaData {
  note?: string;
  /** The middle of its underside. */
  at: Triple;
  size: Triple;
  /** Where you come back to after a fall during the fight. */
  start: Triple;
  /** The fight only begins when you are in the mech, and here the mech can be hurt. This is where it gets up again. */
  mech?: { at: Triple; turn: number };
}

/** Those who watch from the stands of the last arena. */
export interface CrowdData {
  note?: string;
  /** The middle of the arena. */
  at: Triple;
  /** Each row goes all the way around. */
  rows: [radius: number, height: number][];
}

/** A platform that goes back and forth and takes you along. */
export interface LiftData extends Placed {
  size: Triple;
  /** Where its underside is at the other end. */
  to: Triple;
  /** Seconds for one way. */
  time: number;
  /** Seconds that it waits at both ends. */
  pause: number;
  /** Starts this many seconds later than the others. */
  delay?: number;
  /** Material of a small balloon that carries it. Only for show. */
  balloon?: string;
  /** It hangs on a chain that goes up this far. Only for show. */
  chain?: number;
  /** It stands on a spring that is this long while the platform is at `at`. Only for show. */
  spring?: number;
}

/** A floor that moves whatever stands on it. */
export interface BeltData extends Placed {
  size: Triple;
  /** Metres per second, to the right and back. One of them must be 0. */
  speed: [x: number, z: number];
}

/** A heavy block that slams down again and again. */
export interface HammerData {
  note?: string;
  /** The middle of its underside while it is down. */
  at: Triple;
  size: Triple;
  material: string;
  /** How high it is lifted. */
  rise: number;
  /** Seconds from one slam to the next. */
  every: number;
  delay?: number;
  damage: number;
  /** What it hangs from is this far above `at`, and its rod ends there. Without it the rod goes up out of sight. */
  hangsFrom?: number;
}

/** A box full of something that blows or burns. It can turn itself on and off. */
export interface JetData {
  note?: string;
  /** Steam and lasers hurt. Wind only pushes. */
  kind: 'steam' | 'laser' | 'wind';
  /** The middle of the underside. */
  at: Triple;
  size: Triple;
  /** Wind: the speed it blows you to. The others: the way they flow, and how hard they push. */
  push: Triple;
  damage?: number;
  /** Seconds that it is on and off. Without these it is always on. */
  on?: number;
  off?: number;
  delay?: number;
}

/** A floor that breaks soon after you step on it, and grows back later. */
export interface CrumblingData extends Placed {
  size: Triple;
  /** Seconds until it breaks. */
  holds: number;
  /** Seconds until it is back. */
  returns: number;
}

/** Laser beams that turn around a post, like the hands of a clock. */
export interface SweeperData {
  note?: string;
  /** The middle of the beams. */
  at: Triple;
  /** From the middle to the end of a beam. */
  length: number;
  beams: number;
  /** Degrees per second. */
  spin: number;
  damage: number;
}

/** Signals beside a train, with laser beams from one side to the other. They come towards you at the speed of the train. */
export interface SignalsData {
  note?: string;
  /** The middle of the roof where you have to mind them. */
  at: Triple;
  /** Of that roof, along the train. */
  length: number;
  /** From the signals on one side to those on the other. */
  width: number;
  /** Metres from one to the next. */
  every: number;
  /** The heights of the beams above `at`: you jump over low ones and duck under high ones. */
  low: number;
  high: number;
  /** Which ones come after each other, again and again. */
  order: ('jump' | 'duck')[];
  damage: number;
}

/** Shapes beside the rails that come again after so many metres. They are between z = 0 and z = -every. */
export type PassingData = Partial<Pick<RoomData, 'boxes' | 'cylinders' | 'tapers' | 'balls' | 'rings'>> & {
  note?: string;
  every: number;
  /** Part of the track, so there is none where the platforms are. */
  track?: boolean;
};

/** The room is a train that goes towards -Z. */
export interface TrainData {
  /** Everything further back than this z stays behind when it leaves. */
  platform: number;
  /** It leaves when you are further ahead than this z. */
  departs: number;
  /** In m/s. */
  speed: number;
  /** Seconds until it is that fast, and until it stands still again. */
  startTime: number;
  stopTime: number;
  /** The name of the switch that stops it. */
  brake: string;
  scenery: PassingData[];
}

/** A cog that lies flat and turns, with whoever stands on it. It is as solid as the floor. */
export interface TurntableData extends Placed {
  /** To the ends of its teeth. */
  radius: number;
  height: number;
  teeth: number;
  /** Degrees per second. Positive is against the clock, seen from above. */
  spin: number;
  /** How far the axle goes down from its underside. Without it there is none. */
  axle?: number;
}

/** A big upright wheel with platforms that stay level and carry you up. */
export interface WheelData {
  note?: string;
  /** The middle. The tops of the platforms go around it. */
  at: Triple;
  radius: number;
  /** The way it is wide: the platforms go around in this direction and up and down. */
  along: 'x' | 'z';
  /** How many platforms. */
  floors: number;
  /** Of each platform. */
  size: Triple;
  /** Degrees per second. Positive goes up on the side of +x or +z. */
  spin: number;
  material: string;
  /** Material of the platforms. */
  floor: string;
  /** With boards for the water that turns it. */
  paddles?: boolean;
}

/** A heavy disc on a rod that swings to and fro and hits you. */
export interface PendulumData {
  note?: string;
  /** Where it hangs. */
  at: Triple;
  /** From there to the middle of the disc. */
  length: number;
  /** Of the disc. */
  radius: number;
  thickness: number;
  along: 'x' | 'z';
  /** Degrees to each side. */
  swing: number;
  /** Seconds for going there and back. */
  every: number;
  delay?: number;
  damage: number;
  material: string;
}

/** The hand of a clock on a wall. It is as long on both sides, and you can walk on it while it is not steep. */
export interface ClockHandData {
  note?: string;
  /** The middle of the hub, and of the hand. */
  at: Triple;
  /** Degrees around the vertical axis. At 0 the clock looks to +Z. */
  turn?: number;
  /** From the hub to each end. */
  length: number;
  /** How far it sticks out of the clock, which is how wide it is to walk on. */
  width: number;
  thickness: number;
  /** Degrees for each tick. It turns the way clocks do. */
  step: number;
  /** Seconds from tick to tick. */
  every: number;
  delay?: number;
  /** Degrees against the clock from lying level, at the beginning. */
  start?: number;
  material: string;
}

/** A round clock that you fight on. The boss on it lets some of its numbers fall. */
export interface DialData {
  note?: string;
  /** The middle of its top. */
  at: Triple;
  /** Its numbers are between these two radii. Everything inside is one piece. */
  inner: number;
  outer: number;
  thickness: number;
  /** Degrees around the vertical axis. At 0 the XII is towards -Z. */
  turn?: number;
}

/** The surface of a sea or a pool, with waves. Only to look at: `killHeight` says how deep you fall. */
export interface WaterData {
  note?: string;
  /** The middle of the surface. */
  at: Triple;
  size: [width: number, depth: number];
  /** Where the light does not reach, and where it does. */
  colors: [deep: string, light: string];
  /** This many times higher waves than on a calm day. */
  waves?: number;
  /** Metres between two corners of the surface. A large sea needs a larger number. */
  cell?: number;
}

/** A shop or a workbench. At `turn` 0 it looks towards -Z. */
export interface StandData {
  note?: string;
  at: Triple;
  /** Degrees around the vertical axis, in steps of 90. */
  turn?: number;
}

/** A ring full of light on a wall. At `turn` 0 it looks towards -Z. */
export interface PortalData extends StandData {
  /** The only place it leads to: the name of a level. Without it, it asks where you want to go. */
  to?: string;
}

/** Somewhere that a portal can take you. */
export interface DestinationData {
  /** The level that you find a sample of there: the name of its file. */
  level: string;
  /** What there is to do, in a few words. */
  text: string;
  /** Where you arrive in the sandbox. Without it, you go to the practice room. */
  at?: Triple;
  /** Where you look then, in degrees. */
  facing?: number;
}

/**
 * The way to the next level: a box of light that you walk into, and a door in front of it. The door is as wide
 * and high as the light, and slides into the walls beside it, which are part of the room (see `exitWall` in RoomBuilder.mjs).
 */
export interface ExitData {
  /** The middle of the underside of the light. */
  at: Triple;
  size: Triple;
  /** 0 or 180 degrees. At 0 you walk into it towards -Z. */
  turn?: number;
}

export interface CheckpointData {
  at: Triple;
  radius: number;
}

/** A bare tree. The mech knocks it over. */
export interface TreeData {
  at: Triple;
  height: number;
  /** Degrees around the vertical axis. */
  turn: number;
}

/** Somewhere that the mech can fly to, with a sky of its own. */
export interface PlaceData {
  name: string;
  /** Its middle, at the height where you land. */
  at: Triple;
  /** Its sky begins at this distance from the middle. */
  radius: number;
  /** Where the mech lands if there is no even ground near you. */
  landing: Triple;
  /** `light` is how much daylight there is, from 0 to 1. Without it, it is a bright day. */
  sky: { color: string; top: string; light?: number };
  /** What falls, rises or blows through the air. */
  weather?: 'snow' | 'embers' | 'sand' | 'rain' | 'fireflies';
}

/**
 * Lava that burns whoever is in it on foot, or water that is too deep for them. The mech can stand in both.
 * What you see of it is a box for lava, and one of the `water` for water.
 */
export interface HotData {
  /** Without it, it is lava. */
  kind?: 'water';
  /** The middle of its surface. */
  at: Triple;
  size: [width: number, depth: number];
  /** Degrees around the vertical axis. */
  turn?: number;
}

/** The cap of a giant mushroom. It throws the mech up when it lands on it. */
export interface BouncerData {
  /** The middle of its underside. */
  at: Triple;
  radius: number;
  height: number;
  /** How fast it throws the mech upwards, in m/s. */
  speed: number;
  material: string;
  /** Material of the spots on it. */
  spots: string;
}

/** A fight against the clock: the targets with a `wave` come one wave after the other. */
export interface TrialData {
  /** The mech starts it when it stands here. `at` is the middle of its underside. */
  plate: { at: Triple; radius: number };
  /** It ends when the mech is further away from the plate than this. */
  reach: number;
  /** Winning it is a part of this quest in assets/data/people.json. */
  quest?: string;
}

/** Open ground that is large enough for the mech. The rest of the room is on its right side, towards +X. */
export interface FieldData {
  /** The middle of its ground, which is flat. */
  at: Triple;
  size: [width: number, depth: number];
  /** Where the mech lands if you call it from somewhere else. */
  landing: Triple;
  /** The sky above it. It takes over from the one of the room as you walk out. */
  sky: { color: string; top: string };
  /** You see this many times further than in the rest of the room, and even further from high up. */
  clearView: number;
  /** Everything that the mech can reach with its jets: two corners as [x, z], and how high it can fly. */
  land: {
    from: [x: number, z: number];
    to: [x: number, z: number];
    ceiling: number;
    /** In an arena: the radius of the round land around the middle of the field. */
    round?: number;
  };
  places: PlaceData[];
  hot: HotData[];
  bouncers: BouncerData[];
  /** Only in the sandbox. */
  trial?: TrialData;
}

/** The format of the files in assets/rooms. */
export interface RoomData {
  name: string;
  spawn: { at: Triple; facing: number };
  /** Falling below this height sends you back to the last checkpoint. */
  killHeight: number;
  checkpoints: CheckpointData[];
  safeZones: SafeZoneData[];
  /** `color` is the fog and the horizon, `top` the sky above you. Without it all is one colour. */
  /** With `night` there are stars, and the sun is the moon. */
  sky: { color: string; top?: string; light: string; ground: string; brightness: number; night?: boolean };
  sun: { from: Triple; color: string; brightness: number };
  boxes: BoxData[];
  cylinders: CylinderData[];
  tapers: TaperData[];
  balls: BallData[];
  hulls: HullData[];
  balloons: BalloonData[];
  rings: RingData[];
  smoke: SmokeData[];
  cogs: CogData[];
  propellers: PropellerData[];
  lamps: LampData[];
  signs: SignData[];
  targets: TargetPlacement[];
  enemies: EnemyPlacement[];
  cogPiles: CogPileData[];
  lava: LavaData[];
  switches: SwitchData[];
  keys: KeyData[];
  doors: DoorData[];
  lifts: LiftData[];
  belts: BeltData[];
  hammers: HammerData[];
  jets: JetData[];
  crumbling: CrumblingData[];
  sweepers: SweeperData[];
  /** Only on a train. */
  signals: SignalsData[];
  turntables: TurntableData[];
  wheels: WheelData[];
  pendulums: PendulumData[];
  clockHands: ClockHandData[];
  dials: DialData[];
  water: WaterData[];
  /** They belong in safe zones, because the game stops while you buy. */
  shops: StandData[];
  /** Where you build upgrades that stay forever. In safe zones too, next to the shops. */
  workbenches: StandData[];
  /** Where you buy weapons for the mech. In a safe zone as well. */
  mechShops: StandData[];
  /** Only in the sandbox and its practice room, in safe zones. */
  portals: PortalData[];
  /** Where the portals of the sandbox lead, in the order of the levels. */
  destinations: DestinationData[];
  /** Only in levels with a boss. The exit does nothing until it is destroyed. */
  arena?: ArenaData;
  /** Only in levels that are a train. The exit does nothing until it has stopped. */
  train?: TrainData;
  /** Missing in rooms that go on forever, such as the sandbox. */
  exit?: ExitData;
  trees: TreeData[];
  people: PersonPlacement[];
  questThings: QuestThingData[];
  /** Only in the last arena. */
  crowd?: CrowdData;
  /** Only in the sandbox and in the last arena: where you can call the mech. */
  field?: FieldData;
  /** Destroyed enemies come back after a while, such as in the sandbox. Without it they stay away until a new round. */
  enemiesReturn?: boolean;
  /** Enemies here leave only EXP behind, such as in the sandbox, where they come back again and again. */
  noCogs?: boolean;
}

const EMPTY_LISTS = {
  checkpoints: [],
  safeZones: [],
  boxes: [],
  cylinders: [],
  tapers: [],
  balls: [],
  hulls: [],
  balloons: [],
  rings: [],
  smoke: [],
  cogs: [],
  propellers: [],
  lamps: [],
  signs: [],
  targets: [],
  enemies: [],
  cogPiles: [],
  lava: [],
  switches: [],
  keys: [],
  doors: [],
  lifts: [],
  belts: [],
  hammers: [],
  jets: [],
  crumbling: [],
  sweepers: [],
  signals: [],
  turntables: [],
  wheels: [],
  pendulums: [],
  clockHands: [],
  dials: [],
  water: [],
  shops: [],
  workbenches: [],
  mechShops: [],
  portals: [],
  destinations: [],
  trees: [],
  people: [],
  questThings: [],
} satisfies Partial<RoomData>;

/**
 * Which pieces a level is made of. They are files in a folder with the name of the level. Each round gets some of them
 * in a random order, between the start, which is in the file of the level, and the end. See shuffle.ts.
 */
export interface ShuffleData {
  /** Where the first piece begins. */
  from: Triple;
  /** How many pieces of each kind a round gets. */
  pick: Record<string, number>;
  /** The names of all pieces of each kind. */
  pieces: Record<string, string[]>;
  /** Every second piece is turned around, or mirrored, because you come in on the other side. */
  flip?: 'turned' | 'mirrored';
  /** The piece that always comes last, with the exit. */
  end: string;
  /** The mix that the tests use. */
  usual: string[];
}

/** A room file only needs the lists that it uses. */
export type RoomFile = Omit<RoomData, keyof typeof EMPTY_LISTS> & Partial<RoomData> & { shuffle?: ShuffleData };

/** One piece of a level. All places in it are seen from where you come in, which is at [0, 0, 0]. */
export type PieceFile = Partial<RoomData> & {
  /** Where the next piece begins. */
  end: Triple;
  /** Names of the switches in it that the door at the end of the level needs. There it says "@pieces". */
  opens?: string[];
};

export function completeRoom(file: RoomFile): RoomData {
  return { ...EMPTY_LISTS, ...file };
}

/** The field next to a room is in a file of its own, without a spawn and a sun. */
export type FieldFile = Partial<RoomData> & Pick<Required<RoomData>, 'field'>;

/** Puts the open field and a room together. */
export function joinField(room: RoomData, field: FieldFile): RoomData {
  return addToRoom(room, field);
}

/** What is different in a level when you only practise in it. Its lists come on top of those of the level. */
export type PracticeFile = Partial<RoomData> & {
  /** The name of the level. */
  of: string;
};

/** A level as a part of the sandbox. */
export function practiseIn(level: RoomData, { of: _, ...changes }: PracticeFile): RoomData {
  return addToRoom(level, changes);
}

function addToRoom(room: RoomData, more: Partial<RoomData>): RoomData {
  const joined = { ...room, ...more };
  for (const list of Object.keys(EMPTY_LISTS) as (keyof typeof EMPTY_LISTS)[]) {
    Object.assign(joined, { [list]: [...room[list], ...(more[list] ?? [])] });
  }
  return joined;
}

export function toVector(triple: Triple): Vector3 {
  return new Vector3(...triple);
}

export function toRotation(turn: Triple = [0, 0, 0]): Quaternion {
  const [x, y, z] = turn.map(MathUtils.degToRad);
  return new Quaternion().setFromEuler(new Euler(x, y, z));
}

/** Centre of a shape whose underside is at `at` before it is turned. */
export function centreOf(at: Triple, height: number): Vector3 {
  return new Vector3(at[0], at[1] + height / 2, at[2]);
}
