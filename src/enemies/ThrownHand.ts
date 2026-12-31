import { Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';

export interface ThrownHandTuning {
  damage: number;
  push: number;
  /** In m/s. */
  speed: number;
  /** How far it flies past you, and how far in all. */
  past: number;
  furthest: number;
  /** Everything within this distance of its middle is hit. */
  radius: number;
  /** Its middle flies this high above the floor. */
  height: number;
}

const WALL_GAP = 0.6;
/** It comes down to its height within this share of its way. */
const SINKS = 0.35;

/** The short sword of the Hourkeeper, which it throws. It spins, and comes back like a boomerang. */
export class ThrownHand {
  readonly position: Vector3;
  readonly previousPosition: Vector3;
  returning = false;
  /** True when it is back. */
  caught = false;
  private readonly from: Vector3;
  private readonly way: Vector3;
  private readonly length: number;
  private flown = 0;
  /** It can hurt you once on its way out and once on its way back. */
  private hasHurt = false;

  constructor(from: Vector3, prey: Vector3, private readonly floor: number, private readonly tuning: ThrownHandTuning, private readonly battlefield: Battlefield) {
    this.from = from.clone();
    this.position = from.clone();
    this.previousPosition = from.clone();
    this.way = prey.clone().sub(from).setY(0);
    this.length = Math.min(tuning.furthest, this.way.length() + tuning.past);
    this.way.normalize();
  }

  /** `hand` is where it is caught. */
  step(dt: number, hand: Vector3): void {
    const { position, tuning, battlefield } = this;
    this.previousPosition.copy(position);
    const step = tuning.speed * dt;
    if (this.returning) {
      const back = hand.clone().sub(position);
      if (back.length() <= step) this.caught = true;
      position.add(back.clampLength(0, step));
    } else {
      this.flown += step;
      const low = this.floor + tuning.height;
      const next = this.from.clone().addScaledVector(this.way, this.flown);
      next.y = low + (this.from.y - low) * Math.max(0, 1 - this.flown / (this.length * SINKS));
      const blocked = battlefield.physics.raycast(position, this.way, step + WALL_GAP) !== null || battlefield.safeZones.contains(next, tuning.radius);
      if (!blocked) position.copy(next);
      if (blocked || this.flown >= this.length) {
        this.returning = true;
        this.hasHurt = false;
      }
    }
    this.hurt();
  }

  private hurt(): void {
    const { battlefield, position, previousPosition, tuning } = this;
    const feet = battlefield.player?.position;
    if (this.hasHurt || !feet) return;
    // Your whole body can be hit, not only your middle.
    const body = position.clone().setY(Math.min(Math.max(position.y, feet.y), feet.y + 1.8));
    body.x = feet.x;
    body.z = feet.z;
    if (body.distanceTo(position) > tuning.radius) return;
    this.hasHurt = true;
    const push = position.clone().sub(previousPosition).setY(0).normalize().setY(0.4).normalize().multiplyScalar(tuning.push);
    battlefield.hurtPlayer(tuning.damage, push, body, previousPosition.clone(), true, true);
  }
}
