import { Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';

export interface WaveTuning {
  damage: number;
  /** Speed in m/s at which it throws you back. */
  push: number;
  /** How fast and how far it runs over the floor. */
  speed: number;
  furthest: number;
  /** Jump higher than this. */
  height: number;
  /** From its front to its back. */
  thickness: number;
}

/** The wave is made of this many pieces, each of which goes on by itself. */
export const WAVE_PIECES = 48;
/** It starts as wide as the claws that made it. */
const START_RADIUS = 1.5;
const DOWN = new Vector3(0, -1, 0);
/** Things lower than this do not stop it. */
const STEP = 0.4;

/** A ring that races over the floor. It stops at walls and edges, so you can also stand behind something. */
export class ShockWave {
  radius = START_RADIUS;
  previousRadius = START_RADIUS;
  /** Which pieces still go on. The first one is towards +X, and the next ones towards +Z. */
  readonly going: boolean[] = Array.from({ length: WAVE_PIECES }, () => true);

  constructor(
    readonly center: Vector3,
    protected readonly tuning: WaveTuning,
    protected readonly battlefield: Battlefield,
    /** It hurts you only once. */
    protected hasHurt = false,
  ) {}

  get over(): boolean {
    return this.radius >= this.tuning.furthest || !this.going.some(Boolean);
  }

  /** From 0 to 1 on its way. */
  get age(): number {
    return this.radius / this.tuning.furthest;
  }

  step(dt: number): void {
    this.previousRadius = this.radius;
    this.radius += this.tuning.speed * dt;
    for (let i = 0; i < WAVE_PIECES; i++) this.going[i] &&= this.canGoOn(i);
    this.hurt();
  }

  private canGoOn(piece: number): boolean {
    const { center, previousRadius, radius, battlefield } = this;
    const ahead = directionOf(piece);
    const from = center.clone().addScaledVector(ahead, previousRadius);
    from.y += STEP;
    if (battlefield.physics.raycast(from, ahead, radius - previousRadius)) return false;
    if (battlefield.safeZones.findEdge(from, ahead, radius - previousRadius)) return false;
    return battlefield.physics.raycast(from.addScaledVector(ahead, radius - previousRadius), DOWN, STEP * 2) !== null;
  }

  protected hurt(): void {
    const { battlefield, center, radius, tuning } = this;
    const feet = battlefield.player?.position;
    if (this.hasHurt || !feet) return;
    const height = feet.y - center.y;
    const away = feet.clone().sub(center).setY(0);
    if (height > tuning.height || height < -STEP || Math.abs(away.length() - radius) > tuning.thickness / 2) return;
    const turn = Math.atan2(away.z, away.x) / (2 * Math.PI);
    if (!this.going[Math.round((turn + 1) * WAVE_PIECES) % WAVE_PIECES]) return;
    this.hasHurt = true;
    const point = feet.clone().setY(feet.y + 0.5);
    const push = away.normalize().setY(0.6).normalize().multiplyScalar(tuning.push);
    battlefield.hurtPlayer(tuning.damage, push, point, center.clone().setY(point.y));
  }
}

/** Where a piece of the wave goes. */
export function directionOf(piece: number): Vector3 {
  const angle = (piece / WAVE_PIECES) * 2 * Math.PI;
  return new Vector3(Math.cos(angle), 0, Math.sin(angle));
}
