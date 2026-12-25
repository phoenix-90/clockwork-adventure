import type { Vector3 } from 'three';
import type { AimRay } from '../physics/aim';
import type { CharacterBody } from '../physics/PhysicsWorld';

export interface WeaponTuning {
  name: string;
  /** File name in assets/models, without ".glb". */
  model: string;
}

/** Who is using the weapon, and where they aim. */
export interface Wielder {
  body: CharacterBody;
  eyes: Vector3;
  aim: AimRay;
}

export interface WeaponButtons {
  /** Held. */
  attack: boolean;
  /** Held. Second attack of the sword, scope of the rifle. */
  secondary: boolean;
  /** True only in the step the key went down. */
  reload: boolean;
}

export const NO_BUTTONS: Readonly<WeaponButtons> = {
  attack: false,
  secondary: false,
  reload: false,
};

export interface BlockStatus {
  active: boolean;
  /** Seconds until you can block again. */
  wait: number;
  /** From 0 (just used) to 1 (ready). */
  ready: number;
}

/** What is shown on screen about a weapon. */
export interface WeaponStatus {
  /** From 0 (empty or just used) to 1 (full or ready). */
  level: number;
  /** The part of `level` that the coming shot will use. */
  spending: number;
  color: string;
  /** Number of batteries that `level` is divided into. 0 if the weapon needs none. */
  cells: number;
  /** Null if the weapon cannot block. */
  block: BlockStatus | null;
  hint: 'none' | 'empty' | 'reloading' | 'cannot-block';
}

export interface Weapon {
  readonly tuning: WeaponTuning;
  readonly status: WeaponStatus;
  update(dt: number, buttons: Readonly<WeaponButtons>, wielder: Wielder): void;
  /** True if an attack from here would hit someone. */
  canHit(wielder: Wielder): boolean;
  /** Stops what the weapon is doing: it was put away, or the game was paused. */
  interrupt(): void;
  /** Makes the weapon as good as new. */
  reset(): void;
}
