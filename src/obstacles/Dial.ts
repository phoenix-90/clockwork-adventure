import { MathUtils, Quaternion, Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';
import type { SolidPiece } from '../physics/PhysicsWorld';
import { toVector, type DialData } from '../world/roomData';
import { dialWay, WEDGE_ANGLE, WEDGES, wedgeOutline, type DialPlace } from './dialShape';

/** A number shakes for this long before it falls. */
export const CRACK_SECONDS = 1.2;
const GRAVITY = 20;
/** It is out of sight after falling this long. */
const FALL_SECONDS = 2.2;
const UP = new Vector3(0, 1, 0);

/** The floor of the last arena: a clock as large as a square. Its numbers can fall out of it. */
export class Dial implements DialPlace {
  readonly center: Vector3;
  readonly inner: number;
  readonly outer: number;
  readonly turn: number;
  /** After midnight its numbers glow red. */
  burning = false;
  private readonly pieces: SolidPiece[];
  /** Seconds since each number that falls began to crack. */
  private readonly ages = new Map<number, number>();

  constructor(
    readonly data: DialData,
    private readonly battlefield: Battlefield,
  ) {
    const { at, inner, outer, thickness, turn = 0 } = data;
    this.center = toVector(at);
    [this.inner, this.outer] = [inner, outer];
    this.turn = MathUtils.degToRad(turn);
    const rotation = new Quaternion().setFromAxisAngle(UP, this.turn);
    const { physics } = battlefield;
    const solid = (outline: Vector3[]) => outline.flatMap((corner) => [corner, corner.clone().setY(-thickness)]);
    const middle = Array.from({ length: WEDGES }, (_, i) => dialWay({ turn: 0 }, (i + 0.5) * WEDGE_ANGLE).multiplyScalar(inner));
    physics.addHull(solid(middle), this.center, rotation);
    this.pieces = Array.from({ length: WEDGES }, (_, i) => physics.addPiece(solid(wedgeOutline(i, inner, outer)), this.center, rotation));
  }

  /** The numbers that are gone or about to fall. */
  get lost(): ReadonlySet<number> {
    return new Set(this.ages.keys());
  }

  /** From 0 (whole) to 1 (falls now). */
  crackedAt(wedge: number): number {
    return Math.min(1, (this.ages.get(wedge) ?? 0) / CRACK_SECONDS);
  }

  /** How far a number has fallen, or null if there is nothing to see. */
  fallenAt(wedge: number): number | null {
    const falling = (this.ages.get(wedge) ?? 0) - CRACK_SECONDS;
    if (falling <= 0) return 0;
    return falling < FALL_SECONDS ? (GRAVITY * falling ** 2) / 2 : null;
  }

  /** These numbers crack, and fall soon after. */
  drop(wedges: readonly number[]): void {
    this.burning = true;
    for (const wedge of wedges) if (!this.ages.has(wedge)) this.ages.set(wedge, 0);
  }

  /** What still has to fall is gone at once, for when you skip the scene. */
  hurry(): void {
    for (const wedge of this.ages.keys()) {
      this.ages.set(wedge, Math.max(this.ages.get(wedge) ?? 0, CRACK_SECONDS + FALL_SECONDS));
      this.pieces[wedge].setSolid(false);
    }
  }

  step(dt: number): void {
    let breaks = false;
    for (const [wedge, age] of this.ages) {
      this.ages.set(wedge, age + dt);
      if (age >= CRACK_SECONDS || age + dt < CRACK_SECONDS) continue;
      this.pieces[wedge].setSolid(false);
      breaks = true;
    }
    if (breaks) this.battlefield.events.emit({ type: 'dialBreaks', point: this.center.clone() });
  }

  reset(): void {
    this.burning = false;
    this.ages.clear();
    for (const piece of this.pieces) piece.setSolid(true);
  }
}
