import { Euler, MathUtils, Quaternion, Vector3 } from 'three';

/** Three numbers: x (right), y (up), z (towards the start of the room), in metres. */
export type Triple = [number, number, number];

/** `at` is the middle of the underside. `turn` rotates around the centre, in degrees. */
interface Placed {
  note?: string;
  at: Triple;
  turn?: Triple;
  material: string;
}

export interface BoxData extends Placed {
  size: Triple;
}

export interface CylinderData extends Placed {
  radius: number;
  height: number;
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
  /** Its home. Spiders wait on the closest floor, wall or ceiling, drones hover in it. */
  at: Triple;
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
  sky: { color: string; light: string; ground: string; brightness: number };
  sun: { from: Triple; color: string; brightness: number };
  boxes: BoxData[];
  cylinders: CylinderData[];
  cogs: CogData[];
  lamps: LampData[];
  signs: SignData[];
  targets: TargetPlacement[];
  enemies: EnemyPlacement[];
  lava: LavaData[];
  switches: SwitchData[];
  keys: KeyData[];
  doors: DoorData[];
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
