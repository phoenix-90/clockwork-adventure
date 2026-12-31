import { MathUtils, Vector3 } from 'three';
import type { Attacker, Battlefield, Blast } from '../combat/Battlefield';
import { Enemy, SAFE_ZONE_DISTANCE, type EnemyTuning, type Prey } from './Enemy';

export interface BalloonMineTuning extends EnemyTuning {
  speed: number;
  acceleration: number;
  /** Height above the middle of your body. */
  hoverHeight: number;
  /** It starts to tick when it is this close to you. */
  triggerRange: number;
  /** Seconds from the first tick to the explosion. */
  fuseTime: number;
  /** It is light, so hits push it this many times further than other enemies. */
  pushShare: number;
  blast: Blast;
}

const BODY_RADIUS = 0.8;
/** While it ticks, it only follows you at this share of its speed. */
const TICKING_SPEED = 0.5;
/** Seconds between two ticks: the first ones, and right before the explosion. */
const TICKS = [0.3, 0.08] as const;
/** After a hit it only drifts, and loses this share of its speed each second. */
const DRAG = 0.65;
/** How quickly it stops after the hook has let go of it. */
const DAZED_DRAG = 6;
/** It looks for you over things in its way, but not from higher above you than this. */
const HIGHEST_VIEW = 6;

/** A bomb on a balloon. It drifts towards you, ticks, and explodes, which hurts other enemies too. */
export class BalloonMine extends Enemy {
  /** Seconds it has been ticking, or null if it is not. */
  private litFor: number | null = null;
  private nextTick = 0;
  /** A hit lit it, so it also explodes without seeing you. */
  private litByHit = false;
  /** A hit sent it flying, so it no longer steers. */
  private adrift = false;
  private readonly velocity = new Vector3();

  constructor(
    home: Vector3,
    override readonly tuning: BalloonMineTuning,
    battlefield: Battlefield,
  ) {
    super(home, tuning, battlefield);
    this.reset();
  }

  get attack(): number {
    return this.tuning.blast.damage;
  }

  get middle(): Vector3 {
    return this.position.clone();
  }

  /** From 0 when it starts to tick to 1 when it explodes. */
  get swelling(): number {
    return this.litFor === null ? 0 : Math.min(1, this.litFor / this.tuning.fuseTime);
  }

  /** Any hit that does not destroy it makes it tick. */
  override takeHit(damage: number, push: Vector3, attacker?: Attacker): void {
    if (!this.alive) return;
    super.takeHit(damage, push, attacker);
    if (!this.alive) {
      this.explode();
      return;
    }
    this.light();
    this.litByHit = true;
  }

  protected act(dt: number, { chest }: Prey): void {
    if (this.adrift) this.velocity.multiplyScalar((1 - DRAG) ** dt);
    else this.steer(dt, chest);
    this.drift(dt);
    this.watch(dt, chest);
  }

  /** It still ticks and explodes, so pulling one in is a risk. */
  protected override beHelpless(dt: number, { chest }: Prey, towedAt: Vector3 | null): void {
    if (towedAt) {
      this.velocity.copy(towedAt);
      this.adrift = false;
    } else {
      this.velocity.multiplyScalar(this.adrift ? (1 - DRAG) ** dt : Math.exp(-DAZED_DRAG * dt));
    }
    this.drift(dt);
    this.watch(dt, chest);
  }

  /** The fuse goes out, unless a hit lit it. */
  protected override loseSight(): void {
    if (!this.litByHit) this.litFor = null;
  }

  /** Starts to tick when you are near, and explodes in the end. */
  private watch(dt: number, chest: Vector3): void {
    if (this.hunting && this.position.distanceTo(chest) < this.tuning.triggerRange && this.canSee(chest)) this.light();
    this.tick(dt);
  }

  protected goHome(): void {
    this.position.copy(this.home);
    this.velocity.set(0, 0, 0);
    this.rotation.identity();
    this.litFor = null;
    this.litByHit = false;
    this.adrift = false;
  }

  protected knockBack(push: Vector3): void {
    this.velocity.addScaledVector(push, this.tuning.pushShare);
    this.adrift = true;
  }

  private steer(dt: number, chest: Vector3): void {
    const { speed, acceleration, hoverHeight } = this.tuning;
    const wish = this.hunting
      ? chest.clone().setY(chest.y + hoverHeight).sub(this.position)
      : this.home.clone().sub(this.position);
    // It rises over whatever is in the way.
    if (this.hunting && !this.canSee(chest) && this.position.y < chest.y + HIGHEST_VIEW) {
      wish.setY(0).clampLength(0, speed).setY(speed);
    }
    wish.clampLength(0, this.litFor === null ? speed : speed * TICKING_SPEED);
    this.velocity.add(wish.sub(this.velocity).clampLength(0, acceleration * dt));
  }

  private drift(dt: number): void {
    const speed = this.velocity.length();
    if (speed < 0.001) return;
    const { physics, safeZones } = this.battlefield;
    const direction = this.velocity.clone().divideScalar(speed);
    const wall = physics.raycast(this.position, direction, speed * dt + BODY_RADIUS);
    if (wall) this.velocity.projectOnPlane(wall.normal);
    const next = this.position.clone().addScaledVector(this.velocity, dt);
    if (safeZones.contains(next, SAFE_ZONE_DISTANCE)) this.velocity.set(0, 0, 0);
    else this.position.copy(next);
  }

  private light(): void {
    if (this.litFor !== null) return;
    this.litFor = 0;
    this.nextTick = 0;
  }

  private tick(dt: number): void {
    if (this.litFor === null) return;
    if (this.litFor >= this.nextTick) {
      this.battlefield.events.emit({ type: 'mineTicks', point: this.middle });
      this.nextTick += MathUtils.lerp(...TICKS, this.swelling);
    }
    this.litFor += dt;
    if (this.litFor < this.tuning.fuseTime) return;
    this.breakApart();
    this.explode();
  }

  /** Only call once it is no longer alive, or it would hit itself. */
  private explode(): void {
    this.battlefield.events.emit({ type: 'mineExplodes', point: this.middle });
    this.battlefield.explode(this.middle, this.tuning.blast);
  }
}
