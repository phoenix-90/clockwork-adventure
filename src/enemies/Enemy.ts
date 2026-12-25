import { Quaternion, Vector3 } from 'three';
import type { Attacker, Battlefield, Hittable } from '../combat/Battlefield';
import { Health } from '../combat/Health';
import type { HitBox } from '../physics/PhysicsWorld';
import type { Triple } from '../world/roomData';

/** What every enemy in assets/data/enemies.json has. */
export interface EnemyTuning {
  model: string;
  health: number;
  hitBox: Triple;
  /** Attacks a player it can see within this distance. */
  noticeRange: number;
  /** Gives up when the player is further than this from its home. */
  leash: number;
  /** Seconds until a new one appears. 0 means never. */
  respawnTime: number;
}

/** What an enemy knows about the player. */
export interface Prey {
  chest: Vector3;
  velocity: Vector3;
}

/** After being hit by you it hunts you for this long, wherever you are. */
const ANGRY_SECONDS = 6;
/** Enemies never reappear closer to the player than this. */
const RESPAWN_CLEARANCE = 12;

/** Keeps the middle of an enemy this far from safe zones, so its body stays out as well. */
export const SAFE_ZONE_DISTANCE = 0.75;

/** What all enemies have in common: health, noticing the player, and coming back. */
export abstract class Enemy implements Hittable {
  readonly isMachine = true;
  readonly hitBox: HitBox;
  readonly health: Health;
  readonly position = new Vector3();
  readonly rotation = new Quaternion();
  secondsSinceHit = Infinity;
  /** True while it is after the player. */
  hunting = false;

  private readonly previousPosition = new Vector3();
  private readonly previousRotation = new Quaternion();
  private brokenFor = 0;
  private angryFor = 0;

  constructor(
    readonly home: Vector3,
    readonly tuning: EnemyTuning,
    protected readonly battlefield: Battlefield,
  ) {
    this.health = new Health(tuning.health);
    this.hitBox = battlefield.physics.addHitBox(new Vector3(...tuning.hitBox), true);
    battlefield.add(this);
  }

  /** The middle of its body. */
  abstract get middle(): Vector3;
  protected abstract act(dt: number, prey: Prey): void;
  /** Puts it back at its home, ready for a new fight. */
  protected abstract goHome(): void;
  protected abstract knockBack(push: Vector3): void;

  get alive(): boolean {
    return !this.health.empty;
  }

  drawPosition(blend: number): Vector3 {
    return this.previousPosition.clone().lerp(this.position, blend);
  }

  drawRotation(blend: number): Quaternion {
    return this.previousRotation.clone().slerp(this.rotation, blend);
  }

  takeHit(damage: number, push: Vector3, attacker: Attacker = 'player'): void {
    if (!this.alive) return;
    if (attacker === 'player') this.angryFor = ANGRY_SECONDS;
    this.health.damage(damage);
    this.secondsSinceHit = 0;
    this.knockBack(push);
    if (!this.alive) this.hitBox.setSolid(false);
  }

  step(dt: number, prey: Prey): void {
    if (!this.alive) {
      this.waitForReturn(dt, prey);
      return;
    }
    this.previousPosition.copy(this.position);
    this.previousRotation.copy(this.rotation);
    this.secondsSinceHit += dt;
    this.angryFor -= dt;
    this.hunting = this.wantsToHunt(prey);
    this.act(dt, prey);
    this.hitBox.moveTo(this.middle);
  }

  reset(): void {
    this.health.refill();
    this.hitBox.setSolid(true);
    this.secondsSinceHit = Infinity;
    this.hunting = false;
    this.brokenFor = 0;
    this.angryFor = 0;
    this.goHome();
    this.previousPosition.copy(this.position);
    this.previousRotation.copy(this.rotation);
    this.hitBox.moveTo(this.middle);
  }

  /** Destroys it at once, for example when it falls into a pit. */
  protected breakApart(): void {
    this.health.damage(this.health.current);
    this.hitBox.setSolid(false);
    this.battlefield.events.emit({ type: 'broken', point: this.middle });
  }

  protected canSee(target: Vector3): boolean {
    const eyes = this.middle;
    const toTarget = target.clone().sub(eyes);
    const distance = toTarget.length();
    return !this.battlefield.physics.raycast(eyes, toTarget.normalize(), distance);
  }

  private wantsToHunt({ chest }: Prey): boolean {
    if (this.battlefield.playerIsSafe) return false;
    if (this.angryFor > 0) return true;
    if (this.home.distanceTo(chest) > this.tuning.leash) return false;
    if (this.hunting) return true;
    return this.middle.distanceTo(chest) < this.tuning.noticeRange && this.canSee(chest);
  }

  private waitForReturn(dt: number, { chest }: Prey): void {
    this.brokenFor += dt;
    const { respawnTime } = this.tuning;
    const clear = this.home.distanceTo(chest) > RESPAWN_CLEARANCE;
    if (respawnTime > 0 && this.brokenFor >= respawnTime && clear) this.reset();
  }
}
