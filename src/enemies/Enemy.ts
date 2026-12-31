import { Euler, Quaternion, Vector3 } from 'three';
import type { Attacker, Battlefield, Freeze, Hittable } from '../combat/Battlefield';
import { Health } from '../combat/Health';
import type { HitBox, HitShape } from '../physics/PhysicsWorld';
import type { Catch } from '../player/GrapplingHook';
import type { Loot } from '../rewards/Drops';
import type { Triple } from '../world/roomData';

/** What every enemy in assets/data/enemies.json has. */
export interface EnemyTuning {
  /** For the plate that shows who you look at. */
  name: string;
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

/** What an enemy is up to, as far as you can tell by looking at it. */
export type EnemyMind = 'calm' | 'hunting' | 'guarding' | 'shocked' | 'stunned' | 'charmed' | 'dancing';

/** What an enemy knows about the player. */
export interface Prey {
  chest: Vector3;
  velocity: Vector3;
  /** The direction in which they look. Not needed by most. */
  ahead?: Vector3;
}

/** After being hit by you it hunts you for this long, wherever you are. */
const ANGRY_SECONDS = 6;
/** How it dances: beats in radians per second, metres up, and radians around and to the side. */
const DANCE = { beat: 11, hop: 0.16, turn: 0.5, sway: 0.2 };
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
  /** While a whistle makes it hurry, it does everything this many times as fast. */
  private pace = 1;
  private hurryFor = 0;
  /** While a tune makes it fight for you, and while it dances. */
  private charmedFor = 0;
  private dancingFor = 0;
  /** Set before each step while it is charmed: true if there is somebody it can fight. */
  hasRival = false;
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
  /** The damage of its strongest attack. */
  abstract get attack(): number;
  protected abstract act(dt: number, prey: Prey): void;
  /** Puts it back at its home, ready for a new fight. */
  protected abstract goHome(): void;
  protected abstract knockBack(push: Vector3): void;
  /** Instead of `act`, while the hook tows it at a speed, or while it is dazed. Only for small ones. */
  protected beHelpless(_dt: number, _prey: Prey, _towedAt: Vector3 | null): void {}
  /** Instead of `act`, while a shock holds it still. Only for big ones. */
  protected stayFrozen(_dt: number, _prey: Prey): void {}
  /** Bosses see the player even through the shadow cloak. */
  protected readonly seesThroughCloak: boolean = false;
  /** Gives up an attack that it has not let go yet. Called in every step in which the cloak hides the player from it. */
  protected loseSight(): void {}

  get alive(): boolean {
    return !this.health.empty;
  }

  /** True while a shock runs through it. */
  get shocked(): boolean {
    return this.alive && this.frozenFor > 0 && this.dancingFor <= 0;
  }

  get isBoss(): boolean {
    return this.seesThroughCloak;
  }

  /** True while something pulls it along. */
  get towed(): boolean {
    return this.towedAt !== null;
  }

  /** True while it fights for you. */
  get charmed(): boolean {
    return this.alive && this.charmedFor > 0;
  }

  get dancing(): boolean {
    return this.alive && this.dancingFor > 0;
  }

  /** Nobody big or small can resist a tune, except for bosses. */
  listen(charm: number, dance: number): boolean {
    if (!this.alive || this.seesThroughCloak || this.charmed) return false;
    if (this.small) {
      this.charmedFor = charm;
      this.angryFor = 0;
      this.loseSight();
      return true;
    }
    this.shock({ small: 0, big: dance }, new Vector3());
    if (this.frozenFor <= 0) return false;
    this.dancingFor = dance;
    return true;
  }

  get mind(): EnemyMind {
    if (this.charmed) return 'charmed';
    if (this.dancing) return 'dancing';
    if (this.shocked) return 'shocked';
    return this.hunting ? 'hunting' : 'calm';
  }

  get small(): boolean {
    return this.tuning.small;
  }

  /** Makes it hunt you, wherever you are. */
  provoke(): void {
    this.angryFor = ANGRY_SECONDS;
  }

  /** True while a whistle makes it hurry. */
  get hurried(): boolean {
    return this.alive && this.hurryFor > 0;
  }

  /** Makes it move and attack this many times as fast for some seconds. */
  hurry(pace: number, seconds: number): void {
    this.pace = pace;
    this.hurryFor = seconds;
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
    const place = this.previousPosition.clone().lerp(this.position, blend);
    if (!this.dancing) return place;
    return place.add(new Vector3(0, DANCE.hop * Math.abs(Math.sin(this.dancingFor * DANCE.beat)), 0).applyQuaternion(this.rotation));
  }

  drawRotation(blend: number): Quaternion {
    const turn = this.previousRotation.clone().slerp(this.rotation, blend);
    if (!this.dancing) return turn;
    const beat = this.dancingFor * DANCE.beat;
    return turn.multiply(new Quaternion().setFromEuler(new Euler(0, DANCE.turn * Math.sin(beat / 2), DANCE.sway * Math.sin(beat), 'YXZ')));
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
    if (this.isFooled) {
      // Otherwise it would still know where you are when the cloak ends.
      this.angryFor = 0;
      this.loseSight();
    }
    if (this.towedAt || this.dazedFor > 0) this.beHelpless(dt, prey, this.towedAt);
    else if (this.frozenFor > 0) this.stayFrozen(dt, prey);
    else this.act(this.hurryFor > 0 ? dt * this.pace : dt, prey);
    this.towedAt = null;
    this.dazedFor -= dt;
    this.frozenFor -= dt;
    this.hurryFor -= dt;
    this.charmedFor -= dt;
    this.dancingFor -= dt;
    this.hitBox.moveTo(this.middle);
  }

  reset(): void {
    this.health.refill();
    this.setSolid(true);
    this.secondsSinceHit = Infinity;
    this.hunting = false;
    this.brokenFor = 0;
    this.angryFor = 0;
    this.dazedFor = 0;
    this.frozenFor = 0;
    this.hurryFor = 0;
    this.charmedFor = 0;
    this.dancingFor = 0;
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

  protected leave(): void {
    this.setSolid(false);
    this.onDefeat();
  }

  /** True if a hit box belongs to it. */
  owns(hitBox: HitShape): boolean {
    return hitBox === this.hitBox;
  }

  /** Weapons pass through while it is not solid. */
  protected setSolid(solid: boolean): void {
    this.hitBox.setSolid(solid);
  }

  /** True while the shadow cloak hides the player from it. */
  protected get isFooled(): boolean {
    return this.battlefield.playerIsHidden && !this.seesThroughCloak && !this.charmed;
  }

  /** Only for looking at the player, whom the shadow cloak can hide. */
  protected canSee(player: Vector3): boolean {
    return !this.isFooled && this.isInView(player);
  }

  /** True if nothing solid is between it and a place. */
  protected isInView(target: Vector3): boolean {
    const eyes = this.middle;
    const toTarget = target.clone().sub(eyes);
    const distance = toTarget.length();
    return !this.battlefield.physics.raycast(eyes, toTarget.normalize(), distance);
  }

  private wantsToHunt({ chest }: Prey): boolean {
    if (this.charmed) return this.hasRival;
    if (this.battlefield.playerIsSafe || this.isFooled) return false;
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
