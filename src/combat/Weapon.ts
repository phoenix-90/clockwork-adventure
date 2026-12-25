import type { Vector3 } from 'three';
import type { AimRay } from '../physics/aim';
import type { CharacterBody } from '../physics/PhysicsWorld';

export interface WeaponTuning {
  name: string;
  /** File name in assets/models, without ".glb". */
  model: string;
}

/** Lets a weapon move whoever uses it. */
export interface Mover {
  readonly velocity: Vector3;
  readonly grounded: boolean;
  /** Changes the speed at once, and lifts you off the floor if it goes up. */
  launch(velocity: Vector3): void;
}

/** Who is using the weapon, and where they aim. */
export interface Wielder {
  body: CharacterBody;
  eyes: Vector3;
  aim: AimRay;
  mover: Mover;
}

export interface WeaponButtons {
  /** Held. */
  attack: boolean;
  /** Held. Block of the sword, scope of the rifle, shock of the gauntlet, rocket of the hammer, both barrels of the cannon. */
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

/** An attack that needs time to come back. */
export interface SpecialStatus {
  kind: 'shock' | 'rocket';
  /** Seconds until you can use it again. */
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
  /** Instead of `level` as a percentage. */
  amount?: string;
  /** Null if the weapon cannot block. */
  block: BlockStatus | null;
  /** Only for weapons with an attack that needs time to come back. */
  special?: SpecialStatus;
  hint: 'none' | 'empty' | 'reloading' | 'cannot-block' | 'cannot-shock' | 'cannot-launch' | 'drained';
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
