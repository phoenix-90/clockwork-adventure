import { MathUtils, Vector3 } from 'three';
import type { Battlefield, Hittable } from '../combat/Battlefield';
import { randomIn, type Range } from '../core/range';
import type { HitBall } from '../physics/PhysicsWorld';
import type { LavaBits, LavaBitsTuning } from './LavaBits';

/** The flame licks change from the base colour to the tip colour. */
export interface FireColors {
  center: string;
  rim: string;
  lickBase: string;
  lickTip: string;
}

export interface FireBlobTuning {
  /** Smallest and largest diameter, compared to the width of the player. */
  size: Range;
  /** How high the middle of a blob jumps above the lava, in metres. */
  jumpHeight: Range;
  /** Two jumps in a row differ by at least this much. */
  jumpDifference: number;
  /** Pulls blobs back down. Lower makes slower, floatier jumps. */
  gravity: number;
  /** Seconds in the lava between two jumps. */
  wait: Range;
  /** Damage of the smallest and the largest blob. */
  playerDamage: Range;
  enemyDamage: Range;
  /** Speed at which it throws back what it touches. */
  push: number;
  bits: LavaBitsTuning;
  colors: FireColors;
}

/** A rectangle of lava that blobs jump out of. */
export interface LavaArea {
  /** On the surface of the lava. */
  middle: Vector3;
  width: number;
  depth: number;
}

const UP = new Vector3(0, 1, 0);
const SPOT_ATTEMPTS = 12;
/** Blobs in the air keep at least this far apart, in metres. */
const NEIGHBOUR_DISTANCE = 2;
/** Bits that splash up when a blob leaves the lava or falls back into it. */
const SPLASH_BITS = 6;
/** The middle and the rim of a blob, for checking that nothing is above it. */
const COLUMN = [
  new Vector3(),
  ...Array.from({ length: 8 }, (_, i) => new Vector3(1, 0, 0).applyAxisAngle(UP, (i * Math.PI) / 4)),
];

/**
 * A ball of fire that jumps straight up out of the lava and falls back into it. It bursts
 * when it touches anyone, or when anything hits it. Each jump has a new size and height.
 */
export class FireBlob implements Hittable {
  readonly isMachine = false;
  readonly hitBox: HitBall;
  readonly position = new Vector3();
  radius = 0;
  /** True from leaving the lava until it lands or bursts. */
  alive = false;

  private readonly previousPosition = new Vector3();
  private speed = 0;
  private wait = 0;
  private lastHeight = 0;

  constructor(
    private readonly tuning: FireBlobTuning,
    private readonly area: LavaArea,
    private readonly battlefield: Battlefield,
    private readonly bits: LavaBits,
    private readonly playerWidth: number,
  ) {
    this.hitBox = battlefield.physics.addHitBall();
    battlefield.add(this);
    this.reset();
  }

  /** From 0 for the smallest blobs to 1 for the largest. */
  get largeness(): number {
    const [smallest, largest] = this.tuning.size;
    return MathUtils.inverseLerp(smallest, largest, (this.radius * 2) / this.playerWidth);
  }

  drawPosition(blend: number): Vector3 {
    return this.previousPosition.clone().lerp(this.position, blend);
  }

  takeHit(): void {
    if (this.alive) this.burst();
  }

  reset(): void {
    this.sink();
    // Otherwise all blobs would jump at the same moment after a restart.
    this.wait = Math.random() * this.tuning.wait[1];
  }

  step(dt: number, others: readonly FireBlob[]): void {
    if (!this.alive) {
      this.wait -= dt;
      if (this.wait <= 0) this.jump(others);
      return;
    }
    this.previousPosition.copy(this.position);
    this.position.y += this.speed * dt - (this.tuning.gravity * dt * dt) / 2;
    this.speed -= this.tuning.gravity * dt;
    this.hitBox.moveTo(this.position);
    if (this.touchSomeone()) return;
    if (this.speed < 0 && this.position.y < this.area.middle.y - this.radius) this.land();
  }

  private jump(others: readonly FireBlob[]): void {
    this.radius = (randomIn(this.tuning.size) * this.playerWidth) / 2;
    const height = this.chooseHeight();
    const spot = this.findSpot(height, others);
    if (!spot) {
      this.wait = 0.5;
      return;
    }
    this.lastHeight = height;
    // It starts just below the surface, where the lava hides it.
    this.position.copy(spot).setY(spot.y - this.radius);
    this.previousPosition.copy(this.position);
    this.speed = Math.sqrt(2 * this.tuning.gravity * (height + this.radius));
    this.alive = true;
    this.hitBox.setRadius(this.radius);
    this.hitBox.moveTo(this.position);
    this.hitBox.setSolid(true);
    this.splash('blobJumps');
  }

  private chooseHeight(): number {
    const { jumpHeight, jumpDifference } = this.tuning;
    let height = randomIn(jumpHeight);
    for (let i = 0; i < SPOT_ATTEMPTS; i++) {
      if (Math.abs(height - this.lastHeight) >= jumpDifference) break;
      height = randomIn(jumpHeight);
    }
    return height;
  }

  /** A random place in the lava with free space all the way up. */
  private findSpot(height: number, others: readonly FireBlob[]): Vector3 | null {
    const { middle, width, depth } = this.area;
    for (let i = 0; i < SPOT_ATTEMPTS; i++) {
      const spot = middle.clone();
      spot.x += (Math.random() - 0.5) * width;
      spot.z += (Math.random() - 0.5) * depth;
      const crowded = others.some(
        ({ alive, position }) =>
          alive && Math.hypot(position.x - spot.x, position.z - spot.z) < NEIGHBOUR_DISTANCE,
      );
      if (!crowded && this.isFreeAbove(spot, height)) return spot;
    }
    return null;
  }

  private isFreeAbove(spot: Vector3, height: number): boolean {
    return COLUMN.every((offset) => {
      const start = spot.clone().addScaledVector(offset, this.radius * 1.1);
      start.y += 0.05;
      return !this.battlefield.physics.raycast(start, UP, height + this.radius);
    });
  }

  private touchSomeone(): boolean {
    const { battlefield, position, radius, largeness, tuning } = this;
    const touched = battlefield.physics.findTouched(position, radius);
    if (!touched) return false;

    const middle = touched.center;
    const push = middle.clone().sub(position).setY(0).normalize().setY(0.4);
    push.multiplyScalar(tuning.push);
    if (touched.hitBox) {
      battlefield.burn(touched.hitBox, MathUtils.lerp(...tuning.enemyDamage, largeness), push);
    } else {
      const damage = MathUtils.lerp(...tuning.playerDamage, largeness);
      battlefield.hurtPlayer(damage, push, position, position);
    }
    this.burst();
    return true;
  }

  private burst(): void {
    const count = MathUtils.lerp(...this.tuning.bits.count, this.largeness);
    this.bits.shower(this.position, this.radius, Math.round(count));
    this.report('blobBursts', this.position);
    this.sink();
  }

  private land(): void {
    this.splash('blobLands');
    this.sink();
  }

  private splash(type: 'blobJumps' | 'blobLands'): void {
    const surface = this.position.clone().setY(this.area.middle.y + 0.1);
    this.bits.shower(surface, 0, SPLASH_BITS);
    this.report(type, surface);
  }

  private sink(): void {
    this.alive = false;
    this.wait = randomIn(this.tuning.wait);
    this.hitBox.setSolid(false);
  }

  private report(type: 'blobJumps' | 'blobLands' | 'blobBursts', point: Vector3): void {
    this.battlefield.events.emit({ type, point: point.clone(), radius: this.radius });
  }
}
