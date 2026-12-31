import { MathUtils, Vector3 } from 'three';
import type { AimRay } from '../physics/aim';
import type { CharacterBody, CharacterShape, PhysicsWorld } from '../physics/PhysicsWorld';
import type { ArmorId, ArmorTuning } from './armor';
import { Dash } from './Dash';
import { Glide } from './Glide';
import type { PotionsTuning } from './Drinking';
import { GrapplingHook, type GrappleTuning, type HookOwner } from './GrapplingHook';
import { GroundSlam, type SlamTuning } from './GroundSlam';
import { loseBlockedVelocity, moveInAir, moveInSlide, moveOnGround } from './movement';
import { Stance, type StanceTuning } from './Stance';
import { findWall, kickOffWall, WallImpact, type WallJumpTuning } from './wallJump';

export interface PlayerTuning extends CharacterShape, StanceTuning, WallJumpTuning {
  /** Health at the start of a round. */
  maxHealth: number;
  /** Damage for falling into a pit. */
  /** Below this share of your health, from 0 to 1, the edges of the screen pulse red. */
  lowHealth: number;
  pitDamage: number;
  /** Health for every destroyed enemy. Upgrades raise it. */
  healPerKill: number;
  potions: PotionsTuning;
  armor: ArmorTuning;
  sprintSpeed: number;
  /** Speed at which an enemy pushes you out when you are in its middle. Less towards its edge. */
  enemyPushSpeed: number;
  groundAcceleration: number;
  groundFriction: number;
  airAcceleration: number;
  gravity: number;
  maxFallSpeed: number;
  /** You can still jump this long after walking off an edge. */
  coyoteTime: number;
  /** A jump pressed this long before landing or reaching a wall still counts. */
  jumpBufferTime: number;
  slam: SlamTuning;
}

/** What the player wants to do during one step. */
export interface PlayerIntent {
  /** -1 (back) to 1 (forward). */
  forward: number;
  /** -1 (left) to 1 (right). */
  right: number;
  /** Direction the player looks in, in radians. 0 looks along -Z. */
  yaw: number;
  sprint: boolean;
  /** Held to crouch, or to slide while sprinting. Pressed in the air, it is a ground slam. */
  crouch: boolean;
  /** How much slower you walk, from 0 (not at all) to 1 (standing still). */
  slowdown: number;
  /** True only in the step the jump key went down. */
  jump: boolean;
  /** True as long as the jump key is held. The mech flies with it, and you glide with it. Needs the glider wings. */
  rise?: boolean;
  /** True only in the step the dash key went down. Needs the dash legs. */
  dash?: boolean;
  /** True only in the step the key for the cloak went down. Needs the shadow cloak. */
  cloak?: boolean;
  /** The same for the slow watch. */
  watch?: boolean;
  /** Held to fire the hook and stay attached. */
  hookFire: boolean;
  /** Held to reel in while attached. */
  hookReel: boolean;
  aim: AimRay;
}

const CHEST_HEIGHT_SHARE = 0.65;
/** A hop at the start of the pull to a big enemy, in m/s, so that low steps do not stop you. */
const PULL_HOP = 3.5;

/** Player movement rules. Has no graphics, so tests can run it directly. */
export class PlayerController {
  readonly velocity = new Vector3();
  readonly hook: GrapplingHook;
  grounded = false;
  /** Real horizontal speed in m/s. Zero when running against a wall or an enemy. */
  speed = 0;

  /** True only in the step in which you kick off a wall. */
  kicksWall = false;
  /** True only in the step in which you jump off the air. */
  doubleJumps = false;
  /** The armor that you wear. */
  armor: readonly ArmorId[] = [];
  readonly dash: Dash;
  readonly glide: Glide;

  /** How far you fell when you last hit the floor with a ground slam, from the highest point of that jump. In metres. */
  slamHeight = 0;
  /** The highest point since you left the floor. */
  private top = 0;

  private readonly body: CharacterBody;
  private readonly stance: Stance;
  private readonly slam: GroundSlam;
  private readonly previousPosition = new Vector3();
  private timeSinceGround = Infinity;
  private jumpBuffer = 0;
  private readonly wallImpact: WallImpact;
  /** The second jump is used up until you land. */
  private usedAirJump = false;

  constructor(
    private readonly tuning: PlayerTuning,
    private readonly grappleTuning: GrappleTuning,
    private readonly physics: PhysicsWorld,
  ) {
    this.body = physics.addCharacter(tuning);
    this.stance = new Stance(tuning, this.body, physics);
    this.slam = new GroundSlam(tuning.slam, this.body, physics);
    this.wallImpact = new WallImpact(tuning);
    this.dash = new Dash(tuning.armor.legs);
    this.glide = new Glide(tuning.armor.wings);
    this.hook = new GrapplingHook(grappleTuning, physics);
  }

  /** Position of the feet. */
  get position(): Vector3 {
    return this.body.position;
  }

  get collisionBody(): CharacterBody {
    return this.body;
  }

  get chest(): Vector3 {
    return this.raised(this.position, this.body.height * CHEST_HEIGHT_SHARE);
  }

  get eyes(): Vector3 {
    return this.raised(this.position, this.stance.eyeHeight);
  }

  get crouched(): boolean {
    return this.stance.crouched;
  }

  get sliding(): boolean {
    return this.stance.sliding;
  }

  /** True only in the step in which a ground slam hits the floor. */
  get slammed(): boolean {
    return this.slam.landed;
  }

  /** Smoothed position for drawing, between the last two steps. */
  drawPosition(blend: number): Vector3 {
    return this.previousPosition.clone().lerp(this.position, blend);
  }

  drawEyes(blend: number): Vector3 {
    return this.raised(this.drawPosition(blend), this.stance.drawEyeHeight(blend));
  }

  /** From 0 (upright) to 1 (as low as possible), smoothed for drawing. */
  drawCrouch(blend: number): number {
    const { eyeHeight, crouchEyeHeight } = this.tuning;
    return MathUtils.inverseLerp(eyeHeight, crouchEyeHeight, this.stance.drawEyeHeight(blend));
  }

  /** Without the grapple you have no hook to shoot. */
  get wearsHook(): boolean {
    return this.armor.includes('grapple');
  }

  /** True if the hook would reach what the crosshair is on. */
  canHook(aim: AimRay): boolean {
    return this.wearsHook && this.hook.ready && this.hook.findTarget(aim, this.hookOwner()) !== null;
  }

  /** Throws the player in a direction, as a bite does. */
  push(velocity: Vector3): void {
    this.dash.stop(this.velocity);
    this.velocity.add(velocity);
    if (velocity.y > 0) this.grounded = false;
  }

  /** Changes the speed at once, as a rocket does. After it, only the boots let you jump in the air. */
  launch(velocity: Vector3): void {
    this.dash.stop(this.velocity);
    this.velocity.copy(velocity);
    this.slam.cancel();
    if (velocity.y <= 0) return;
    this.stance.stopSliding();
    this.grounded = false;
    this.timeSinceGround = Infinity;
  }

  /** Is taken along by the floor. Call after `step`, so that drawing includes it. */
  ride(displacement: Vector3): void {
    this.body.teleport(this.position.clone().add(displacement));
  }

  /** Like `ride`, but walls stop it. */
  drift(displacement: Vector3): void {
    this.body.move(displacement, this.grounded);
  }

  teleport(feet: Vector3): void {
    this.body.teleport(feet);
    this.top = feet.y;
    this.stance.reset();
    this.previousPosition.copy(feet);
    this.velocity.set(0, 0, 0);
    this.speed = 0;
    this.hook.reset();
    this.grounded = false;
    this.timeSinceGround = Infinity;
    this.jumpBuffer = 0;
    this.wallImpact.clear();
    this.slam.cancel();
    this.dash.reset();
    this.glide.reset();
    this.usedAirJump = false;
  }

  step(dt: number, intent: PlayerIntent): void {
    this.previousPosition.copy(this.position);
    // Taken off in the air, it lets go and comes back.
    const buttons = { fire: intent.hookFire && this.wearsHook, reel: intent.hookReel };
    const pulled = this.hook.pullsYouToEnemy;
    this.hook.update(dt, buttons, intent.aim, this.hookOwner());
    if (this.grounded && !pulled && this.hook.pullsYouToEnemy) this.push(new Vector3(0, PULL_HOP, 0));

    this.applyDash(dt, intent);
    // In a dash you neither crouch nor slam. If you hold the key, that comes right after it.
    const crouch = intent.crouch && !this.dash.active;
    this.slam.update(dt, crouch, this.grounded, this.hook.carriesYou);
    this.stance.slideLasts = this.armor.includes('skates') ? this.tuning.armor.skates.slide : 1;
    const slowed = intent.slowdown > 0;
    if (slowed) this.stance.stopSliding();
    this.stance.update(dt, {
      // On the rope you hang upright.
      crouch: crouch && !this.hook.carriesYou && !this.slam.keepsUpright(this.velocity.y),
      sprint: intent.sprint && !slowed,
      grounded: this.grounded,
      speed: this.speed,
      velocity: this.velocity,
    });
    this.glide.update(this.canGlide && !crouch && (intent.rise ?? false), this.velocity);
    this.applyWalking(dt, intent);
    this.applyGravity(dt);
    this.applyJump(dt, intent.jump);
    if (this.hook.reeling) this.hook.applyReel(this.velocity, this.chest, dt);

    const displacement = new Vector3();
    if (this.hook.carriesYou) displacement.copy(this.hook.constrain(this.velocity, this.chest, dt));
    displacement.addScaledVector(this.velocity, dt);
    this.giveWayToEnemies(dt);
    this.move(displacement, dt);
    this.stance.moveEyes(dt);
  }

  private get canGlide(): boolean {
    return this.armor.includes('wings') && !this.grounded && !this.hook.carriesYou && !this.slam.falling && !this.dash.active;
  }

  private applyDash(dt: number, intent: PlayerIntent): void {
    const { dash, velocity, tuning } = this;
    dash.update(dt, this.grounded, velocity);
    if (this.hook.carriesYou) {
      dash.stop(velocity);
      return;
    }
    if (!intent.dash || !this.armor.includes('legs') || !dash.ready || !this.stance.canStand) return;
    const direction = directionOf(intent);
    if (direction.lengthSq() < 1e-6) direction.copy(directionOf({ ...intent, forward: 1 }));
    dash.start(velocity, direction.normalize(), this.grounded, intent.sprint ? tuning.sprintSpeed : tuning.walkSpeed);
    this.slam.cancel();
    this.stance.stopSliding();
  }

  private applyWalking(dt: number, intent: PlayerIntent): void {
    if (this.dash.active) return;
    const { tuning } = this;
    const direction = directionOf(intent);
    const upright = intent.sprint ? tuning.sprintSpeed : tuning.walkSpeed;
    const speed = (this.crouched ? tuning.crouchSpeed : upright) * (1 - intent.slowdown);

    if (this.grounded && this.sliding) {
      moveInSlide(this.velocity, direction, tuning.slideSteering, tuning.slideDrag / this.stance.slideLasts, dt);
    } else if (this.grounded && !this.hook.reeling) {
      const wish = direction.multiplyScalar(speed);
      moveOnGround(this.velocity, wish, tuning.groundAcceleration, tuning.groundFriction, dt);
    } else if (this.hook.carriesYou) {
      const { swingAcceleration, swingMaxSpeed } = this.grappleTuning;
      moveInAir(this.velocity, direction, swingAcceleration, swingMaxSpeed, dt);
    } else if (this.glide.active) {
      const { steering, speed: glideSpeed } = tuning.armor.wings;
      moveInAir(this.velocity, direction, steering, Math.max(glideSpeed, upright) * (1 - intent.slowdown), dt);
    } else {
      moveInAir(this.velocity, direction, tuning.airAcceleration, speed, dt);
    }
  }

  private applyGravity(dt: number): void {
    if (this.grounded || this.dash.active) {
      this.velocity.y = 0;
      return;
    }
    if (this.slam.falling) {
      this.velocity.y = -this.tuning.slam.speed;
      return;
    }
    if (this.glide.active) {
      this.velocity.y = this.glide.sink(this.velocity.y, this.tuning.gravity, dt);
      return;
    }
    const scale = this.hook.reeling ? this.grappleTuning.reelGravityScale : 1;
    const fallen = this.velocity.y - this.tuning.gravity * scale * dt;
    this.velocity.y = Math.max(fallen, -this.tuning.maxFallSpeed);
  }

  private applyJump(dt: number, pressed: boolean): void {
    this.kicksWall = false;
    this.doubleJumps = false;
    if (this.grounded) this.usedAirJump = false;
    this.timeSinceGround = this.grounded ? 0 : this.timeSinceGround + dt;
    this.wallImpact.update(dt);
    this.jumpBuffer = pressed ? this.tuning.jumpBufferTime : this.jumpBuffer - dt;
    if (this.jumpBuffer <= 0 || this.hook.carriesYou || !this.stance.canStand) return;

    if (this.timeSinceGround <= this.tuning.coyoteTime) {
      this.dash.stop(this.velocity);
      this.velocity.y = this.tuning.jumpSpeed * this.slam.jumpBoost;
    } else if (!this.tryWallJump() && !this.tryDoubleJump()) {
      return;
    }
    this.jumpBuffer = 0;
    this.timeSinceGround = Infinity;
    this.grounded = false;
    this.slam.cancel();
    this.stance.stopSliding();
  }

  private tryWallJump(): boolean {
    const { tuning } = this;
    const awayFromWall = findWall(this.physics, this.body, tuning.radius + tuning.wallReach);
    if (!awayFromWall) return false;
    this.dash.stop(this.velocity);
    kickOffWall(this.velocity, awayFromWall, this.wallImpact, tuning);
    this.wallImpact.clear();
    this.kicksWall = true;
    return true;
  }

  /** With the boots you can jump once more in the air. */
  private tryDoubleJump(): boolean {
    if (!this.armor.includes('boots') || this.usedAirJump || this.landsSoon) return false;
    this.dash.stop(this.velocity);
    this.velocity.y = Math.max(this.velocity.y, this.tuning.armor.boots.jumpSpeed);
    this.usedAirJump = true;
    this.doubleJumps = true;
    return true;
  }

  /** Just above the floor the key means the next jump from the ground, so the second jump is not wasted. */
  private get landsSoon(): boolean {
    const { velocity, position } = this;
    if (velocity.y >= 0) return false;
    // It starts a little above the feet, so that it does not start inside the floor.
    const start = this.raised(position, 0.1);
    return this.physics.raycast(start, new Vector3(0, -1, 0), 0.1 - velocity.y * this.jumpBuffer, this.body) !== null;
  }

  private giveWayToEnemies(dt: number): void {
    const push = this.physics.findSoftPush(this.body);
    if (push.lengthSq() === 0) return;
    this.body.move(push.multiplyScalar(this.tuning.enemyPushSpeed * dt), this.grounded);
  }

  private move(displacement: Vector3, dt: number): void {
    const walking = this.grounded && !this.hook.reeling;
    const result = this.body.move(displacement, walking);
    if (!walking) {
      const before = this.velocity.clone();
      loseBlockedVelocity(this.velocity, displacement, result.moved, dt);
      this.wallImpact.add(before.sub(this.velocity).setY(0));
    }
    this.speed = this.position.clone().sub(this.previousPosition).setY(0).length() / dt;
    this.grounded = result.grounded && this.velocity.y <= 0.01;
    this.slam.afterMove(this.grounded, -result.moved.y);
    const { y } = this.position;
    if (this.slam.landed) this.slamHeight = this.top - y;
    // On the rope or with open wings you do not fall.
    this.top = this.grounded || this.hook.carriesYou || this.glide.active ? y : Math.max(this.top, y);
  }

  private hookOwner(): HookOwner {
    return { body: this.body, chest: this.chest, velocity: this.velocity };
  }

  private raised(feet: Vector3, height: number): Vector3 {
    return new Vector3(feet.x, feet.y + height, feet.z);
  }
}

/** Where the keys point, on the ground. Up to 1 long. */
function directionOf({ forward, right, yaw }: Pick<PlayerIntent, 'forward' | 'right' | 'yaw'>): Vector3 {
  const direction = new Vector3(right, 0, -forward);
  if (direction.length() > 1) direction.normalize();
  return direction.applyAxisAngle(new Vector3(0, 1, 0), yaw);
}
