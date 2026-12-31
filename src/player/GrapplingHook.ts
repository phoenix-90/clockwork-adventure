import { Vector3 } from 'three';
import { crosshairPoint, type AimRay } from '../physics/aim';
import type { CharacterBody, HitShape, MovingBox, PhysicsWorld, RayHit } from '../physics/PhysicsWorld';

export interface GrappleTuning {
  /** Rope length. A hook that gets this far without hitting anything comes back. */
  range: number;
  /** How fast the hook leaves the launcher. */
  launchSpeed: number;
  /** How strongly the flying hook falls. The launcher aims a bit higher for it. */
  hookGravity: number;
  returnAcceleration: number;
  returnSpeed: number;
  /** Seconds between the hook coming home and the next shot. */
  cooldown: number;

  reelAcceleration: number;
  reelSpeed: number;
  reelGravityScale: number;
  minRopeLength: number;

  /** What happens when the hook catches an enemy. */
  enemies: {
    /** How fast small ones come to you. Big ones pull you in at `reelSpeed`. */
    pullSpeed: number;
    pullAcceleration: number;
    /** The hook lets go when the two of you are this close, in metres. */
    arrivalDistance: number;
    /** Seconds in which a small one cannot do anything after it was pulled in. */
    dazeTime: number;
  };

  swingAcceleration: number;
  swingMaxSpeed: number;
}

export interface HookButtons {
  fire: boolean;
  reel: boolean;
}

/** An enemy, as the hook sees it. */
export interface Catch {
  readonly hitBox: HitShape;
  readonly alive: boolean;
  /** Small ones are pulled to you. Big ones pull you to them. */
  readonly small: boolean;
  /** Huge ones let go of you this much further from their middle, in metres. */
  readonly bulk?: number;
  /** The hook bites. */
  provoke(): void;
  /** Moves it with this velocity during the next step, instead of its own. */
  tow(velocity: Vector3): void;
  /** It cannot do anything for some seconds. */
  daze(seconds: number): void;
  /** Small ones fight for you for some seconds when they hear a tune, and big ones dance. False if it does not care. */
  listen?(charm: number, dance: number): boolean;
}

/** The player's side of the rope. */
export interface HookOwner {
  body: CharacterBody;
  chest: Vector3;
  velocity: Vector3;
}

/**
 * stowed: in the launcher. flying: shot and looking for a surface.
 * attached: stuck in a surface. returning: being wound back in.
 */
export type HookPhase = 'stowed' | 'flying' | 'attached' | 'returning';

const REEL_SIDEWAYS_DAMPING = 2;
const HANGING_DAMPING = 8;
const RETURN_SIDEWAYS_DAMPING = 10;
const CATCH_DISTANCE = 0.6;
const MAX_CORRECTION_PER_STEP = 0.2;
/** The claw is this share of the way from the middle of an enemy to the edge of its hit box. */
const GRIP_DEPTH = 0.6;
/** Speed that is left when a big enemy has pulled you in, in m/s. */
const ARRIVAL_SPEED = 4;

/** The hook and its rope: how it flies, where it sticks and how it moves the player. */
export class GrapplingHook {
  readonly position = new Vector3();
  readonly velocity = new Vector3();
  phase: HookPhase = 'stowed';
  reeling = false;
  /** Finds the enemy that a hit box belongs to. Null for everything the hook flies through. */
  findCatch: (hitBox: HitShape) => Catch | null = () => null;
  /** Called each time the hook bites an enemy. */
  onCatch: () => void = () => {};

  private readonly previousPosition = new Vector3();
  private ropeLength = 0;
  /** The door or lift that the hook is stuck in, and where that was. */
  private stuckIn: { box: MovingBox; place: Vector3 } | null = null;
  /** The enemy that the hook holds, and where on it, seen from its middle. */
  private caught: { enemy: Catch; grip: Vector3 } | null = null;
  private pullSpeed = 0;
  /** The enemy that the shot was aimed at. The hook goes along with its movement. */
  private chased: { enemy: Catch; place: Vector3 } | null = null;
  private cooldownLeft = 0;
  private fireWasHeld = false;
  /** Pressing fire early is remembered for as long as the button is held. */
  private shotRequested = false;

  constructor(
    private readonly tuning: GrappleTuning,
    private readonly physics: PhysicsWorld,
  ) {}

  get attached(): boolean {
    return this.phase === 'attached';
  }

  /** True while you hang on the rope. With a small enemy on it, you are free to move. */
  get carriesYou(): boolean {
    return this.attached && !this.caught?.enemy.small;
  }

  /** True while a big enemy pulls you in. */
  get pullsYouToEnemy(): boolean {
    return this.carriesYou && this.caught !== null;
  }

  get ready(): boolean {
    return this.phase === 'stowed' && this.cooldownLeft <= 0;
  }

  /** Smoothed position for drawing, between the last two steps. */
  drawPosition(blend: number): Vector3 {
    return this.previousPosition.clone().lerp(this.position, blend);
  }

  /** Puts the hook back at once, ready to fire. */
  reset(): void {
    this.phase = 'stowed';
    this.reeling = false;
    this.caught = null;
    this.chased = null;
    this.cooldownLeft = 0;
    this.shotRequested = false;
  }

  update(dt: number, buttons: HookButtons, aim: AimRay, owner: HookOwner): void {
    if (buttons.fire && !this.fireWasHeld) this.shotRequested = true;
    if (!buttons.fire) this.shotRequested = false;
    this.fireWasHeld = buttons.fire;

    this.previousPosition.copy(this.position);
    this.goAlong();
    this.stayOnCatch();
    if (this.phase === 'stowed') {
      this.cooldownLeft -= dt;
      if (this.shotRequested && this.ready) this.launch(aim, owner);
    } else if (this.phase !== 'returning' && (!buttons.fire || this.lostHold())) {
      this.startReturn();
    }

    if (this.phase === 'flying') this.fly(dt, owner);
    else if (this.phase === 'returning') this.windIn(dt, owner);
    this.pullTogether(dt, owner);
    this.reeling = this.pullsYouToEnemy || (this.carriesYou && buttons.reel);
  }

  /** Call after the enemies have moved, so that the claw does not lag behind. */
  stayOnCatch(): void {
    if (this.caught) this.position.copy(this.caught.enemy.hitBox.center).add(this.caught.grip);
  }

  /** The point the crosshair is on, or null if the rope cannot reach it. */
  findTarget(aim: AimRay, owner: HookOwner): Vector3 | null {
    const seen = this.lookAlong(aim, owner);
    if (!seen) return null;

    // The rope starts at the player, so something closer may be in the way.
    const toSeen = seen.clone().sub(owner.chest);
    const direction = toSeen.clone().normalize();
    const reach = toSeen.length() + 0.1;
    const reachable = this.look(owner.chest, direction, reach, owner);
    const target = reachable?.point ?? seen;
    return target.distanceTo(owner.chest) <= this.tuning.range ? target : null;
  }

  /** Changes the player's velocity while reeling in. */
  applyReel(velocity: Vector3, chest: Vector3, dt: number): void {
    const toHook = this.position.clone().sub(chest);
    const distance = toHook.length();
    if (distance <= this.tuning.minRopeLength) {
      velocity.multiplyScalar(Math.exp(-HANGING_DAMPING * dt));
      return;
    }
    const { reelAcceleration, reelSpeed } = this.tuning;
    const direction = toHook.divideScalar(distance);
    pullAlong(velocity, direction, reelAcceleration, reelSpeed, REEL_SIDEWAYS_DAMPING, dt);
  }

  /**
   * Keeps the player within rope length. Removes velocity that would stretch the
   * rope, and returns the small extra movement needed to keep it tight.
   */
  constrain(velocity: Vector3, chest: Vector3, dt: number): Vector3 {
    const distance = chest.distanceTo(this.position);
    if (this.reeling) {
      // The rope stays as short as it is now when reeling stops.
      this.ropeLength = Math.max(distance, this.tuning.minRopeLength);
      return new Vector3();
    }

    const outward = chest.clone().sub(this.position).divideScalar(distance || 1);
    const outwardSpeed = velocity.dot(outward);
    if (distance >= this.ropeLength && outwardSpeed > 0) {
      velocity.addScaledVector(outward, -outwardSpeed);
    }

    const next = chest.clone().addScaledVector(velocity, dt).sub(this.position);
    const stretch = next.length() - this.ropeLength;
    if (stretch <= 0) return new Vector3();
    return next.setLength(-Math.min(stretch, MAX_CORRECTION_PER_STEP));
  }

  private launch(aim: AimRay, owner: HookOwner): void {
    const { range, launchSpeed, hookGravity } = this.tuning;
    const farAway = aim.origin.clone().addScaledVector(aim.direction, range);
    const target = this.lookAlong(aim, owner) ?? farAway;
    const path = target.clone().sub(owner.chest);
    const distance = path.length();
    const direction = path.divideScalar(distance || 1);
    const hitBox = this.look(owner.chest, direction, distance + 0.1, owner)?.hitBox;
    const enemy = hitBox && this.findCatch(hitBox);
    this.chased = enemy ? { enemy, place: enemy.hitBox.center.clone() } : null;

    // The hook keeps the player's momentum. The launcher corrects its aim for that,
    // so the hook leaves at launchSpeed and still goes where the crosshair points.
    const along = owner.velocity.dot(direction);
    const across = Math.max(0, owner.velocity.lengthSq() - along * along);
    const speed = along + Math.sqrt(Math.max(1, launchSpeed * launchSpeed - across));
    this.velocity.copy(direction).multiplyScalar(speed);
    this.velocity.y += (hookGravity * distance) / speed / 2;

    this.position.copy(owner.chest);
    this.previousPosition.copy(owner.chest);
    this.phase = 'flying';
    this.shotRequested = false;
  }

  private fly(dt: number, owner: HookOwner): void {
    const fall = 0.5 * this.tuning.hookGravity * dt;
    this.velocity.y -= fall;
    const path = this.velocity.clone().multiplyScalar(dt).add(this.chase());
    this.velocity.y -= fall;
    const distance = path.length();
    const direction = path.clone().divideScalar(distance || 1);
    const hit = this.look(this.position, direction, distance, owner);

    if (hit) {
      this.position.copy(hit.point);
      this.velocity.set(0, 0, 0);
      this.phase = 'attached';
      this.ropeLength = hit.point.distanceTo(owner.chest);
      const box = hit.movingBox;
      this.stuckIn = box ? { box, place: box.center.clone() } : null;
      const enemy = hit.hitBox && this.findCatch(hit.hitBox);
      if (enemy) this.catch(enemy);
      return;
    }
    this.position.add(path);
    if (this.position.distanceTo(owner.chest) >= this.tuning.range) this.startReturn();
  }

  /** How far the enemy it was aimed at has moved since the last step. */
  private chase(): Vector3 {
    if (!this.chased?.enemy.alive) return new Vector3();
    const { enemy, place } = this.chased;
    const moved = enemy.hitBox.center.clone().sub(place);
    place.copy(enemy.hitBox.center);
    return moved;
  }

  private catch(enemy: Catch): void {
    const grip = this.position.clone().sub(enemy.hitBox.center).multiplyScalar(GRIP_DEPTH);
    this.caught = { enemy, grip };
    this.pullSpeed = 0;
    enemy.provoke();
    this.onCatch();
    this.stayOnCatch();
  }

  /** Pulls a small enemy to you, and lets go once you and the enemy are close. */
  private pullTogether(dt: number, owner: HookOwner): void {
    if (!this.attached || !this.caught) return;
    const { enemy } = this.caught;
    const { pullSpeed, pullAcceleration, arrivalDistance, dazeTime } = this.tuning.enemies;
    const toYou = owner.chest.clone().sub(enemy.hitBox.center);
    const toMiddle = toYou.length() - arrivalDistance - (enemy.bulk ?? 0);
    // On something huge, the claw can be far from its middle.
    const toClaw = enemy.bulk === undefined ? Infinity : owner.chest.distanceTo(this.position) - arrivalDistance;
    const missing = Math.min(toMiddle, toClaw);
    if (enemy.small) {
      this.pullSpeed = Math.min(pullSpeed, this.pullSpeed + pullAcceleration * dt);
      enemy.tow(toYou.setLength(Math.max(0, Math.min(this.pullSpeed, missing / dt))));
    }
    if (missing > 0.01) return;
    if (enemy.small) enemy.daze(dazeTime);
    else owner.velocity.clampLength(0, ARRIVAL_SPEED);
    this.startReturn();
  }

  /** A lift takes the hook with it. */
  private goAlong(): void {
    if (!this.attached || !this.stuckIn?.box.carriesHook) return;
    const { box, place } = this.stuckIn;
    this.position.add(box.center).sub(place);
    place.copy(box.center);
  }

  /** A door shakes the hook off when it moves, and a destroyed enemy cannot hold it. */
  private lostHold(): boolean {
    if (this.caught && !this.caught.enemy.alive) return true;
    return this.attached && this.stuckIn !== null && !this.stuckIn.box.center.equals(this.stuckIn.place);
  }

  private startReturn(): void {
    this.phase = 'returning';
    this.reeling = false;
    this.caught = null;
    this.stuckIn = null;
  }

  /** The rope pulls the hook home. A hook still flying outward has to turn around first. */
  private windIn(dt: number, owner: HookOwner): void {
    const { returnAcceleration, returnSpeed, cooldown } = this.tuning;
    const toOwner = owner.chest.clone().sub(this.position);
    const distance = toOwner.length();
    const direction = toOwner.divideScalar(distance || 1);

    const relative = this.velocity.clone().sub(owner.velocity);
    pullAlong(relative, direction, returnAcceleration, returnSpeed, RETURN_SIDEWAYS_DAMPING, dt);
    if (distance <= CATCH_DISTANCE || relative.dot(direction) * dt >= distance) {
      this.phase = 'stowed';
      this.cooldownLeft = cooldown;
      return;
    }
    this.velocity.copy(relative).add(owner.velocity);
    this.position.addScaledVector(this.velocity, dt);
  }

  private lookAlong(aim: AimRay, owner: HookOwner): Vector3 | null {
    return crosshairPoint(this.physics, aim, owner.chest, this.tuning.range, owner.body, 'enemies', this.canCatch);
  }

  /** The first thing on a line that the hook can hold on to. */
  private look(from: Vector3, direction: Vector3, distance: number, owner: HookOwner): RayHit | null {
    return this.physics.raycast(from, direction, distance, owner.body, 'enemies', this.canCatch);
  }

  private readonly canCatch = (hitBox: HitShape): boolean => this.findCatch(hitBox)?.alive === true;
}

/** Speeds something up along a rope, up to `maxSpeed`, and calms sideways movement. */
function pullAlong(
  velocity: Vector3,
  direction: Vector3,
  acceleration: number,
  maxSpeed: number,
  sidewaysDamping: number,
  dt: number,
): void {
  const speed = velocity.dot(direction);
  const sideways = velocity.clone().addScaledVector(direction, -speed);
  velocity.addScaledVector(sideways, Math.exp(-sidewaysDamping * dt) - 1);
  const missingSpeed = Math.max(0, maxSpeed - speed);
  velocity.addScaledVector(direction, Math.min(acceleration * dt, missingSpeed));
}
