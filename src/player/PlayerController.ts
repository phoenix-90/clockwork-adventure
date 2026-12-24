import { Vector3 } from 'three';
import type { AimRay } from '../physics/aim';
import type { CharacterBody, CharacterShape, PhysicsWorld } from '../physics/PhysicsWorld';
import { GrapplingHook, type GrappleTuning, type HookOwner } from './GrapplingHook';
import { loseBlockedVelocity, moveInAir, moveOnGround } from './movement';
import { findWall, kickOffWall, WallImpact, type WallJumpTuning } from './wallJump';

export interface PlayerTuning extends CharacterShape, WallJumpTuning {
  /** Health at the start of a round. */
  maxHealth: number;
  /** Damage for falling into a pit. */
  pitDamage: number;
  eyeHeight: number;
  walkSpeed: number;
  sprintSpeed: number;
  groundAcceleration: number;
  groundFriction: number;
  airAcceleration: number;
  gravity: number;
  maxFallSpeed: number;
  /** You can still jump this long after walking off an edge. */
  coyoteTime: number;
  /** A jump pressed this long before landing or reaching a wall still counts. */
  jumpBufferTime: number;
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
  /** True only in the step the jump key went down. */
  jump: boolean;
  /** Held to fire the hook and stay attached. */
  hookFire: boolean;
  /** Held to reel in while attached. */
  hookReel: boolean;
  aim: AimRay;
}

const CHEST_HEIGHT_SHARE = 0.65;

/** Player movement rules. Has no graphics, so tests can run it directly. */
export class PlayerController {
  readonly velocity = new Vector3();
  readonly hook: GrapplingHook;
  grounded = false;
  /** Real horizontal speed in m/s. Zero when running against a wall. */
  speed = 0;

  private readonly body: CharacterBody;
  private readonly previousPosition = new Vector3();
  private timeSinceGround = Infinity;
  private jumpBuffer = 0;
  private readonly wallImpact: WallImpact;

  constructor(
    private readonly tuning: PlayerTuning,
    private readonly grappleTuning: GrappleTuning,
    private readonly physics: PhysicsWorld,
  ) {
    this.body = physics.addCharacter(tuning);
    this.wallImpact = new WallImpact(tuning);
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
    return this.raised(this.position, this.tuning.height * CHEST_HEIGHT_SHARE);
  }

  get eyes(): Vector3 {
    return this.raised(this.position, this.tuning.eyeHeight);
  }

  /** Smoothed position for drawing, between the last two steps. */
  drawPosition(blend: number): Vector3 {
    return this.previousPosition.clone().lerp(this.position, blend);
  }

  drawEyes(blend: number): Vector3 {
    return this.raised(this.drawPosition(blend), this.tuning.eyeHeight);
  }

  /** True if the hook would reach what the crosshair is on. */
  canHook(aim: AimRay): boolean {
    return this.hook.ready && this.hook.findTarget(aim, this.hookOwner()) !== null;
  }

  /** Throws the player in a direction, as a bite does. */
  push(velocity: Vector3): void {
    this.velocity.add(velocity);
    if (velocity.y > 0) this.grounded = false;
  }

  teleport(feet: Vector3): void {
    this.body.teleport(feet);
    this.previousPosition.copy(feet);
    this.velocity.set(0, 0, 0);
    this.speed = 0;
    this.hook.reset();
    this.grounded = false;
    this.timeSinceGround = Infinity;
    this.jumpBuffer = 0;
    this.wallImpact.clear();
  }

  step(dt: number, intent: PlayerIntent): void {
    this.previousPosition.copy(this.position);
    const buttons = { fire: intent.hookFire, reel: intent.hookReel };
    this.hook.update(dt, buttons, intent.aim, this.hookOwner());

    this.applyWalking(dt, intent);
    this.applyGravity(dt);
    this.applyJump(dt, intent.jump);
    if (this.hook.reeling) this.hook.applyReel(this.velocity, this.chest, dt);

    const displacement = new Vector3();
    if (this.hook.attached) displacement.copy(this.hook.constrain(this.velocity, this.chest, dt));
    displacement.addScaledVector(this.velocity, dt);
    this.move(displacement, dt);
  }

  private applyWalking(dt: number, intent: PlayerIntent): void {
    const { tuning } = this;
    const direction = new Vector3(intent.right, 0, -intent.forward);
    if (direction.length() > 1) direction.normalize();
    direction.applyAxisAngle(new Vector3(0, 1, 0), intent.yaw);
    const speed = intent.sprint ? tuning.sprintSpeed : tuning.walkSpeed;

    if (this.grounded && !this.hook.reeling) {
      const wish = direction.multiplyScalar(speed);
      moveOnGround(this.velocity, wish, tuning.groundAcceleration, tuning.groundFriction, dt);
    } else if (this.hook.attached) {
      const { swingAcceleration, swingMaxSpeed } = this.grappleTuning;
      moveInAir(this.velocity, direction, swingAcceleration, swingMaxSpeed, dt);
    } else {
      moveInAir(this.velocity, direction, tuning.airAcceleration, speed, dt);
    }
  }

  private applyGravity(dt: number): void {
    if (this.grounded) {
      this.velocity.y = 0;
      return;
    }
    const scale = this.hook.reeling ? this.grappleTuning.reelGravityScale : 1;
    const fallen = this.velocity.y - this.tuning.gravity * scale * dt;
    this.velocity.y = Math.max(fallen, -this.tuning.maxFallSpeed);
  }

  private applyJump(dt: number, pressed: boolean): void {
    this.timeSinceGround = this.grounded ? 0 : this.timeSinceGround + dt;
    this.wallImpact.update(dt);
    this.jumpBuffer = pressed ? this.tuning.jumpBufferTime : this.jumpBuffer - dt;
    if (this.jumpBuffer <= 0 || this.hook.attached) return;

    if (this.timeSinceGround <= this.tuning.coyoteTime) {
      this.velocity.y = this.tuning.jumpSpeed;
    } else if (!this.tryWallJump()) {
      return;
    }
    this.jumpBuffer = 0;
    this.timeSinceGround = Infinity;
    this.grounded = false;
  }

  private tryWallJump(): boolean {
    const { tuning } = this;
    const awayFromWall = findWall(this.physics, this.body, tuning.radius + tuning.wallReach);
    if (!awayFromWall) return false;
    kickOffWall(this.velocity, awayFromWall, this.wallImpact, tuning);
    this.wallImpact.clear();
    return true;
  }

  private move(displacement: Vector3, dt: number): void {
    const walking = this.grounded && !this.hook.reeling;
    const result = this.body.move(displacement, walking);
    if (!walking) {
      const before = this.velocity.clone();
      loseBlockedVelocity(this.velocity, displacement, result.moved, dt);
      this.wallImpact.add(before.sub(this.velocity).setY(0));
    }
    this.speed = Math.hypot(result.moved.x, result.moved.z) / dt;
    this.grounded = result.grounded && this.velocity.y <= 0.01;
  }

  private hookOwner(): HookOwner {
    return { body: this.body, chest: this.chest, velocity: this.velocity };
  }

  private raised(feet: Vector3, height: number): Vector3 {
    return new Vector3(feet.x, feet.y + height, feet.z);
  }
}
