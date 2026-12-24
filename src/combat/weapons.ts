import type { Vector3 } from 'three';
import { aimDirection, type AimRay } from '../physics/aim';
import type { CharacterBody } from '../physics/PhysicsWorld';
import type { Battlefield } from './Battlefield';
import type { LaserBolts } from './LaserBolts';

export interface WeaponTuning {
  name: string;
  /** File name in assets/models, without ".glb". */
  model: string;
  color: string;
  damage: number;
}

export interface SwordTuning extends WeaponTuning {
  swingTime: number;
  /** When the blade hits, as a share of the swing (0 to 1). */
  hitMoment: number;
  reach: number;
  arcDegrees: number;
}

export interface RifleTuning extends WeaponTuning {
  reloadTime: number;
  boltSpeed: number;
  range: number;
  /** Where the bolt leaves the model, in metres from the grip. */
  muzzle: [number, number, number];
}

/** Who is using the weapon, and where they aim. */
export interface Wielder {
  body: CharacterBody;
  eyes: Vector3;
  aim: AimRay;
}

export interface Weapon {
  readonly tuning: WeaponTuning;
  /** From 0 (just used) to 1 (ready to attack). */
  readonly readiness: number;
  update(dt: number, attacking: boolean, wielder: Wielder): void;
  /** Called when the weapon is put away. */
  putAway(): void;
  /** Makes the weapon as good as new. */
  reset(): void;
}

/** Quick swings that hit everything in front of you. */
export class LaserSword implements Weapon {
  /** How far the current swing is, from 0 to 1, or null when not swinging. */
  swing: number | null = null;
  /** Number of swings so far. Swings alternate between left and right. */
  swingCount = 0;

  constructor(
    readonly tuning: SwordTuning,
    private readonly battlefield: Battlefield,
  ) {}

  get readiness(): number {
    return this.swing ?? 1;
  }

  update(dt: number, attacking: boolean, wielder: Wielder): void {
    if (this.swing === null) {
      if (!attacking) return;
      this.swing = 0;
      this.swingCount += 1;
    }
    const before = this.swing;
    this.swing += dt / this.tuning.swingTime;
    const { hitMoment } = this.tuning;
    if (before < hitMoment && this.swing >= hitMoment) this.hit(wielder);
    if (this.swing >= 1) this.swing = null;
  }

  putAway(): void {
    this.swing = null;
  }

  reset(): void {
    this.swing = null;
  }

  private hit({ eyes, aim, body }: Wielder): void {
    const { reach, arcDegrees, damage, color } = this.tuning;
    const direction = aimDirection(this.battlefield.physics, aim, eyes, reach, body);
    this.battlefield.hitArc(eyes, direction, reach, arcDegrees, damage, color);
  }
}

/** Strong single shots. Reloads after every shot, but only while you hold it. */
export class SteamRifle implements Weapon {
  /** From 0 (empty) to 1 (loaded). */
  readiness = 1;

  constructor(
    readonly tuning: RifleTuning,
    private readonly battlefield: Battlefield,
    private readonly bolts: LaserBolts,
  ) {}

  update(dt: number, attacking: boolean, wielder: Wielder): void {
    this.readiness = Math.min(1, this.readiness + dt / this.tuning.reloadTime);
    if (attacking && this.readiness >= 1) this.shoot(wielder);
  }

  putAway(): void {
    // Reloading simply pauses.
  }

  reset(): void {
    this.readiness = 1;
  }

  private shoot({ eyes, aim, body }: Wielder): void {
    const { range, boltSpeed, damage, color } = this.tuning;
    this.bolts.shoot({
      origin: eyes,
      direction: aimDirection(this.battlefield.physics, aim, eyes, range, body),
      speed: boltSpeed,
      range,
      damage,
      color,
      attacker: body,
    });
    this.readiness = 0;
  }
}
