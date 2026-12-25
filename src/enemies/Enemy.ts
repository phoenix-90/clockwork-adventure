import { Quaternion, Vector3 } from 'three';
import type { Attacker, Battlefield, Freeze, Hittable } from '../combat/Battlefield';
import { Health } from '../combat/Health';
import type { HitBox } from '../physics/PhysicsWorld';
import type { Catch } from '../player/GrapplingHook';
import type { Loot } from '../rewards/Drops';
import type { Triple } from '../world/roomData';

/** What every enemy in assets/data/enemies.json has. */
export interface EnemyTuning {
  model: string;
  /** The grappling hook pulls small ones to you. Big ones pull you to them. */
  small: boolean;
  health: number;
  hitBox: Triple;
  /** Attacks a player it can see within this distance. */
  noticeRange: number;
  /** Gives up when the player is further than this from its home. */
  leash: number;
  /** Seconds until a new one appears, in rooms where enemies come back. 0 means never. */
  respawnTime: number;
  /** What it leaves behind when it is destroyed. */
  drops: Loot;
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
export abstract class Enemy implements Hittable, Catch {
  readonly isMachine = true;
  readonly hitBox: HitBox;
  readonly health: Health;
  readonly position = new Vector3();
  readonly rotation = new Quaternion();
  secondsSinceHit = Infinity;
  /** True while it is after the player. */
  hunting = false;
  /** True if a new one appears some time after it was destroyed. */
  returns = false;
  /** Called each time it is destroyed, whatever destroyed it. */
  onDefeat: () => void = () => {};

  private readonly previousPosition = new Vector3();
  private readonly previousRotation = new Quaternion();
  private brokenFor = 0;
  private angryFor = 0;
  private dazedFor = 0;
  private frozenFor = 0;
  /** The speed at which the hook moves it in the next step. */
  private towedAt: Vector3 | null = null;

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
  /** Instead of `act`, while the hook tows it at a speed, or while it is dazed. Only for small ones. */
  protected beHelpless(_dt: number, _prey: Prey, _towedAt: Vector3 | null): void {}
  /** Instead of `act`, while a shock holds it still. Only for big ones. */
  protected stayFrozen(_dt: number, _prey: Prey): void {}

  get alive(): boolean {
    return !this.health.empty;
  }

  /** True while a shock runs through it. */
  get shocked(): boolean {
    return this.alive && this.frozenFor > 0;
  }

  get small(): boolean {
    return this.tuning.small;
  }

  /** Makes it hunt you, wherever you are. */
  provoke(): void {
    this.angryFor = ANGRY_SECONDS;
  }

  tow(velocity: Vector3): void {
    this.towedAt = velocity.clone();
  }

  daze(seconds: number): void {
    this.dazedFor = Math.max(this.dazedFor, seconds);
  }

  shock({ small, big }: Freeze, _push: Vector3): void {
    this.frozenFor = Math.max(this.frozenFor, this.small ? small : big);
    if (this.small) this.daze(small);
  }

  drawPosition(blend: number): Vector3 {
    return this.previousPosition.clone().lerp(this.position, blend);
  }

  drawRotation(blend: number): Quaternion {
    return this.previousRotation.clone().slerp(this.rotation, blend);
  }

  takeHit(damage: number, push: Vector3, attacker: Attacker = 'player'): void {
    if (!this.alive) return;
    if (attacker === 'player') this.provoke();
    this.health.damage(damage);
    this.secondsSinceHit = 0;
    this.knockBack(push);
    if (!this.alive) this.leave();
  }

  step(dt: number, prey: Prey): void {
    if (!this.alive) {
      if (this.returns) this.waitForReturn(dt, prey);
      return;
    }
    this.previousPosition.copy(this.position);
    this.previousRotation.copy(this.rotation);
    this.secondsSinceHit += dt;
    this.angryFor -= dt;
    this.hunting = this.wantsToHunt(prey);
    if (this.towedAt || this.dazedFor > 0) this.beHelpless(dt, prey, this.towedAt);
    else if (this.frozenFor > 0) this.stayFrozen(dt, prey);
    else this.act(dt, prey);
    this.towedAt = null;
    this.dazedFor -= dt;
    this.frozenFor -= dt;
    this.hitBox.moveTo(this.middle);
  }

  reset(): void {
    this.health.refill();
    this.hitBox.setSolid(true);
    this.secondsSinceHit = Infinity;
    this.hunting = false;
    this.brokenFor = 0;
    this.angryFor = 0;
    this.dazedFor = 0;
    this.frozenFor = 0;
    this.towedAt = null;
    this.goHome();
    this.previousPosition.copy(this.position);
    this.previousRotation.copy(this.rotation);
    this.hitBox.moveTo(this.middle);
  }

  /** Destroys it at once, for example when it falls into a pit. */
  protected breakApart(): void {
    this.health.damage(this.health.current);
    this.leave();
    this.battlefield.events.emit({ type: 'broken', point: this.middle });
  }

  private leave(): void {
    this.hitBox.setSolid(false);
    this.onDefeat();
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
