import type { Slam } from '../combat/Battlefield';
import type { DashTuning } from '../player/Dash';
import type { MechArmorTuning } from './MechArmor';
import type { WarpTuning } from './warp';

/** Its left arm carries the first two, its right arm the next two, and the dagger needs both hands. */
export type MechWeaponId = 'missiles' | 'laser' | 'sword' | 'rail' | 'dagger';
export const MECH_WEAPON_IDS: readonly MechWeaponId[] = ['sword', 'missiles', 'laser', 'rail', 'dagger'];
/** The shop in front of the last arena sells the others. */
export const STARTING_MECH_WEAPONS: readonly MechWeaponId[] = ['sword'];
export type ArmSide = 'left' | 'right';
export const ARM_SIDES: readonly ArmSide[] = ['left', 'right'];
export type ArmWeaponId = Exclude<MechWeaponId, 'dagger'>;
export const ARM_WEAPONS: Record<ArmSide, readonly [ArmWeaponId, ArmWeaponId]> = {
  left: ['missiles', 'laser'],
  right: ['sword', 'rail'],
};

interface MechWeaponTuning {
  name: string;
  color: string;
  /** Speed in m/s that it throws its victims back with. */
  push: number;
}

export interface MissilesTuning extends MechWeaponTuning {
  /** Missiles in one salvo, and the seconds between two of them. */
  count: number;
  interval: number;
  /** Seconds until the next salvo. */
  reload: number;
  damage: number;
  radius: number;
  launchSpeed: number;
  topSpeed: number;
  /** They look for targets within this angle around the crosshair. */
  aimDegrees: number;
  lifetime: number;
}

export interface LaserTuning extends MechWeaponTuning {
  warmup: number;
  damagePerSecond: number;
  /** Seconds between two hits. */
  tick: number;
  /** Everything this near to its end is hit. */
  radius: number;
}

/** One blow with a blade. */
export interface CutTuning {
  damage: number;
  time: number;
  /** When it hits, as a share of `time`. */
  hitMoment: number;
  arcDegrees: number;
}

export interface BladeTuning extends MechWeaponTuning {
  reach: number;
  /** They follow each other. After the last one it starts again with the first. */
  cuts: CutTuning[];
  /** If the next blow comes later than this many seconds after the last one, it starts with the first again. */
  comboTime: number;
}

export interface SwordTuning extends BladeTuning {
  /** The blow in a dash. It hits everyone on the way, until this share of its time. */
  rush: CutTuning & { hitUntil: number };
}

/** The blow of the dagger that cuts through everything in a line across the whole view. */
export interface RealityTuning {
  name: string;
  damage: number;
  push: number;
  /** Seconds until it cuts, from there until the world snaps back and everyone is hurt, and until it is over. */
  charge: number;
  snap: number;
  after: number;
  reload: number;
  range: number;
  /** Everyone this near to the cut is hit. */
  radius: number;
  /** How far the cut goes down to the right. */
  tiltDegrees: number;
}

export interface DaggerTuning extends BladeTuning {
  reality: RealityTuning;
}

export interface RailTuning extends MechWeaponTuning {
  damage: number;
  charge: number;
  reload: number;
  /** Everything this near to its line is hit. */
  radius: number;
}

/** The jet pack. All speeds are in m/s. */
export interface FlyTuning {
  /** It starts if you still hold the key this many seconds after a jump, or if you press it again in the air. */
  holdFor: number;
  speed: number;
  /** While you hold the key to sprint. */
  boost: number;
  acceleration: number;
  /** Upwards and downwards. */
  climb: number;
  sink: number;
  lift: number;
  /** Until you want to land, it stays this far above whatever is below it. */
  clearance: number;
  /** How far it leans ahead at full speed, in degrees. */
  leanDegrees: number;
}

/** The format of assets/data/mech.json. */
export interface MechTuning {
  name: string;
  model: string;
  missileModel: string;
  /** The keys that call it, by their names in the browser. */
  keys: string[];
  /** Half of its width. */
  bodyRadius: number;
  chestHeight: number;
  eyeHeight: number;
  /** How much lower it is while it kneels. */
  kneelDrop: number;
  /** You can get in this far from its middle. */
  reach: number;
  /** `ahead` is how far in front of you it lands. */
  arrival: { from: number; fallTime: number; riseTime: number; ahead: number };
  /**
   * The way in: you run to its knee at this speed. Then the seconds of the hop on it, of the rest there, of the
   * somersault into its chest, until the chest closes, and until it stands. See PilotPath.ts.
   */
  boarding: { runSpeed: number; hop: number; knee: number; flip: number; settle: number; rise: number };
  /** The way out: seconds until it kneels, until you leap, in the air, in the pose on the ground, and to stand up. */
  leaving: { kneel: number; ready: number; leap: number; pose: number; stand: number };
  walkSpeed: number;
  runSpeed: number;
  acceleration: number;
  /** Degrees per second. */
  turnSpeed: number;
  /** Metres from one step to the next, while it walks and while it runs. */
  strideLength: [walk: number, run: number];
  /** How far it leans ahead when a sprint begins, at full speed on the ground, and in a dash. */
  leanDegrees: { start: number; run: number; dash: number };
  /** The picture warps from this speed on, and most at the other one, in m/s. See warp.ts. */
  warp: WarpTuning;
  dash: DashTuning;
  jump: { windup: number; speed: number; gravity: number; airAcceleration: number };
  fly: FlyTuning;
  /** For the landing after a jump, and when it arrives. */
  landing: Slam;
  /** For every step. */
  stomp: Slam;
  /** For whatever is in the way of a dash. */
  ram: Slam;
  /** Where the camera is, seen from its eyes. */
  camera: { back: number; right: number; up: number };
  switchTime: number;
  range: number;
  /** For the last arena. Everywhere else nothing hurts it. */
  armor: MechArmorTuning;
  weapons: { missiles: MissilesTuning; laser: LaserTuning; sword: SwordTuning; rail: RailTuning; dagger: DaggerTuning };
}
