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
}

/** Decoration without collision, facing +Z. `at` is the centre. */
export interface PropellerData extends Placed {
  radius: number;
  blades: number;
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
}

export interface LampData {
  at: Triple;
  color: string;
  brightness: number;
  range: number;
}

export interface SignData {
  at: Triple;
  /** Rotation around the vertical axis, in degrees. */
  turn: number;
  /** An action in curly brackets, like {jump}, becomes the key that the player uses for it. */
  text: string;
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
}

export interface EnemyPlacement {
  note?: string;
  /** Name of an entry in assets/data/enemies.json. */
  kind: string;
  /** Its home. Spiders wait on the closest floor, wall or ceiling, drones and balloon mines hover in it, and harpooners, samurai and ninjas stand on what is below. */
  at: Triple;
  /** Where a samurai or a ninja looks while it waits, in degrees. At 0 it faces the start. */
  turn?: number;
  /** Where else a ninja can stand, such as on railings and ledges. It leaps between them and its home. */
  perches?: Triple[];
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
  /** Stand on a plate, or hit a button with any weapon. */
  kind: 'plate' | 'button';
  /** Plate: the middle of its underside. Button: the middle of its back, on the wall. */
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

/** A shop or a workbench. At `turn` 0 it looks towards -Z. */
export interface StandData {
  note?: string;
  at: Triple;
  /** Degrees around the vertical axis, in steps of 90. */
  turn?: number;
}

/** The way to the next level: a box of light that you walk into. */
export interface ExitData {
  at: Triple;
  size: Triple;
}

export interface CheckpointData {
  at: Triple;
  radius: number;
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
  sky: { color: string; top?: string; light: string; ground: string; brightness: number };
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
  /** They belong in safe zones, because the game stops while you buy. */
  shops: StandData[];
  /** Where you build upgrades that stay forever. In safe zones too, next to the shops. */
  workbenches: StandData[];
  /** Missing in rooms that go on forever, such as the sandbox. */
  exit?: ExitData;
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
  shops: [],
  workbenches: [],
} satisfies Partial<RoomData>;

/** A room file only needs the lists that it uses. */
export type RoomFile = Omit<RoomData, keyof typeof EMPTY_LISTS> & Partial<RoomData>;

export function completeRoom(file: RoomFile): RoomData {
  return { ...EMPTY_LISTS, ...file };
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
