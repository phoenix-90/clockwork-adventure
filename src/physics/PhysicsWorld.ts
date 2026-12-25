import RAPIER from '@dimforge/rapier3d-compat';
import { Quaternion, Vector3 } from 'three';

export interface RayHit {
  point: Vector3;
  distance: number;
  /** Points away from the surface, with length 1. */
  normal: Vector3;
  /** Set when the ray hit something that can be damaged. */
  hitBox?: HitShape;
  /** Set when the ray hit a part of the level that can move. */
  movingBox?: MovingBox;
  /** True when the ray hit the player. */
  player: boolean;
}

/** Something that a ball touches: the player, or whoever owns the hit box. */
export interface Touched {
  center: Vector3;
  hitBox?: HitShape;
}

/**
 * All see walls and floors. 'enemies' also sees hit boxes, 'player' also sees the player.
 * Both see hit balls.
 */
export type RaySight = 'level' | 'enemies' | 'player';

export interface CharacterShape {
  height: number;
  radius: number;
  stepHeight: number;
  maxSlopeDegrees: number;
}

export interface MoveResult {
  /** How far the character really went after hitting things. */
  moved: Vector3;
  grounded: boolean;
}

/** Gap kept between a character and walls, so it never gets stuck in them. */
const SKIN = 0.02;
const GROUND_SNAP = 0.3;
/** How far a character sinks into a soft box from above until it pushes with full strength. */
const SOFT_DEPTH = 0.5;

/** Kinds of colliders, as bits. Rays choose which kinds they see. */
const LEVEL = 1;
const HIT_BOX = 2;
const CHARACTER = 4;
const HIT_BALL = 8;
/** Hit boxes that push characters away gently instead of blocking them. */
const SOFT_BOX = 16;
const ALL_KINDS = 0xffff;
const collisionGroups = (kind: number, sees = ALL_KINDS) => (kind << 16) | sees;
const RAY_GROUPS: Record<RaySight, number> = {
  level: collisionGroups(ALL_KINDS, LEVEL),
  enemies: collisionGroups(ALL_KINDS, LEVEL | HIT_BOX | SOFT_BOX | HIT_BALL),
  player: collisionGroups(ALL_KINDS, LEVEL | CHARACTER | HIT_BALL),
};
/** Characters bump into everything except hit balls and soft boxes. */
const MOVE_GROUPS = collisionGroups(ALL_KINDS, LEVEL | HIT_BOX | CHARACTER);
const TOUCH_GROUPS = collisionGroups(ALL_KINDS, HIT_BOX | SOFT_BOX | CHARACTER);
const UPRIGHT = { x: 0, y: 0, z: 0, w: 1 };

/** Solid shapes, ray checks and characters. The only file that uses Rapier. */
export class PhysicsWorld {
  private readonly world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  private readonly hitBoxes = new Map<number, HitShape>();
  private readonly movingBoxes = new Map<number, MovingBox>();
  private readonly softBoxes: HitBox[] = [];

  private constructor() {}

  static async create(): Promise<PhysicsWorld> {
    await RAPIER.init();
    return new PhysicsWorld();
  }

  addBox(center: Vector3, size: Vector3, rotation: Quaternion): void {
    this.addSolid(RAPIER.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2), center, rotation);
  }

  addCylinder(center: Vector3, radius: number, height: number, rotation: Quaternion): void {
    this.addSolid(RAPIER.ColliderDesc.cylinder(height / 2, radius), center, rotation);
  }

  /** Adds a box that is as solid as the walls, but can move. */
  addMovingBox(center: Vector3, size: Vector3): MovingBox {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    const shape = RAPIER.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2);
    const collider = this.world.createCollider(
      shape.setCollisionGroups(collisionGroups(LEVEL)),
      body,
    );
    const box = new MovingBox(body);
    box.moveTo(center);
    this.movingBoxes.set(collider.handle, box);
    return box;
  }

  /** Adds a movable box that can be hit by weapons. A soft one does not block characters. */
  addHitBox(size: Vector3, soft = false): HitBox {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    const shape = RAPIER.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2);
    const collider = this.world.createCollider(
      shape.setCollisionGroups(collisionGroups(soft ? SOFT_BOX : HIT_BOX)),
      body,
    );
    const hitBox = new HitBox(body, collider, size.clone());
    this.hitBoxes.set(collider.handle, hitBox);
    if (soft) this.softBoxes.push(hitBox);
    return hitBox;
  }

  /** Adds a ball that can be hit by weapons and lasers, but blocks nobody. */
  addHitBall(): HitBall {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    const shape = RAPIER.ColliderDesc.ball(1).setCollisionGroups(collisionGroups(HIT_BALL));
    const collider = this.world.createCollider(shape, body);
    const ball = new HitBall(body, collider);
    this.hitBoxes.set(collider.handle, ball);
    return ball;
  }

  /** Finds the player or a hit box that overlaps with a ball. */
  findTouched(center: Vector3, radius: number): Touched | null {
    const ball = new RAPIER.Ball(radius);
    const found = this.world.intersectionWithShape(center, UPRIGHT, ball, undefined, TOUCH_GROUPS);
    if (!found) return null;
    const { x, y, z } = found.translation();
    return { center: new Vector3(x, y, z), hitBox: this.hitBoxes.get(found.handle) };
  }

  /** True if the player or a hit box is at least partly in an upright box. */
  isOccupied(center: Vector3, size: Vector3): boolean {
    const box = new RAPIER.Cuboid(size.x / 2, size.y / 2, size.z / 2);
    let occupied = false;
    // Asks every collider, because a search only knows where they were in the last step.
    this.world.forEachCollider((collider) => {
      const kind = collider.collisionGroups() >>> 16;
      if (occupied || !(kind & (HIT_BOX | SOFT_BOX | CHARACTER)) || !collider.isEnabled()) return;
      occupied = collider.intersectsShape(box, center, UPRIGHT);
    });
    return occupied;
  }

  /**
   * Which way soft boxes push a character: level and away from their middles. The length goes
   * from 0 (only touching) to 1 (in the middle of one).
   */
  findSoftPush(character: CharacterBody): Vector3 {
    const push = new Vector3();
    for (const box of this.softBoxes) push.add(box.pushOn(character));
    return push.clampLength(0, 1);
  }

  addCharacter(shape: CharacterShape): CharacterBody {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    const halfCylinder = shape.height / 2 - shape.radius;
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(halfCylinder, shape.radius).setCollisionGroups(
        collisionGroups(CHARACTER),
      ),
      body,
    );
    const mover = this.world.createCharacterController(SKIN);
    mover.enableAutostep(shape.stepHeight, shape.radius / 2, false);
    mover.setMaxSlopeClimbAngle((shape.maxSlopeDegrees * Math.PI) / 180);
    mover.setMinSlopeSlideAngle((shape.maxSlopeDegrees * Math.PI) / 180);
    return new CharacterBody(this.world, body, collider, mover, shape);
  }

  /**
   * Finds the first solid surface along a ray. `direction` must have length 1. The ray goes
   * through hit boxes that `stopsAt` returns false for.
   */
  raycast(
    origin: Vector3,
    direction: Vector3,
    maxDistance: number,
    ignore?: CharacterBody,
    sight: RaySight = 'level',
    stopsAt?: (hitBox: HitShape) => boolean,
  ): RayHit | null {
    const sees =
      stopsAt &&
      ((collider: RAPIER.Collider) => {
        const hitBox = this.hitBoxes.get(collider.handle);
        return !hitBox || stopsAt(hitBox);
      });
    const hit = this.world.castRayAndGetNormal(
      new RAPIER.Ray(origin, direction),
      maxDistance,
      true,
      undefined,
      RAY_GROUPS[sight],
      ignore?.collider,
      undefined,
      sees,
    );
    if (!hit) return null;
    const distance = hit.timeOfImpact;
    return {
      distance,
      point: origin.clone().addScaledVector(direction, distance),
      normal: new Vector3(hit.normal.x, hit.normal.y, hit.normal.z),
      hitBox: this.hitBoxes.get(hit.collider.handle),
      movingBox: this.movingBoxes.get(hit.collider.handle),
      player: hit.collider.collisionGroups() >>> 16 === CHARACTER,
    };
  }

  /** Makes added shapes and moved characters visible to rays and movement. */
  step(): void {
    this.world.step();
  }

  private addSolid(shape: RAPIER.ColliderDesc, center: Vector3, rotation: Quaternion): void {
    shape.setTranslation(center.x, center.y, center.z).setRotation(rotation);
    this.world.createCollider(shape.setCollisionGroups(collisionGroups(LEVEL)));
  }
}

/** An upright part of the level that can move, such as a door. */
export class MovingBox {
  readonly center = new Vector3();

  constructor(private readonly body: RAPIER.RigidBody) {}

  moveTo(center: Vector3): void {
    this.center.copy(center);
    this.body.setTranslation(center, true);
  }
}

/** The part of something that weapons can hit. */
export interface HitShape {
  readonly center: Vector3;
  moveTo(center: Vector3): void;
  /** Weapons pass through while it is not solid. */
  setSolid(solid: boolean): void;
  nearestPointTo(point: Vector3): Vector3;
}

export class HitBall implements HitShape {
  readonly center = new Vector3();
  private radius = 1;

  constructor(
    private readonly body: RAPIER.RigidBody,
    private readonly collider: RAPIER.Collider,
  ) {}

  setRadius(radius: number): void {
    this.radius = radius;
    this.collider.setRadius(radius);
  }

  moveTo(center: Vector3): void {
    this.center.copy(center);
    this.body.setTranslation(center, true);
  }

  setSolid(solid: boolean): void {
    this.collider.setEnabled(solid);
  }

  nearestPointTo(point: Vector3): Vector3 {
    const offset = point.clone().sub(this.center).clampLength(0, this.radius);
    return offset.add(this.center);
  }
}

/** An upright box around something that weapons can hit. */
export class HitBox implements HitShape {
  readonly center = new Vector3();

  constructor(
    private readonly body: RAPIER.RigidBody,
    private readonly collider: RAPIER.Collider,
    readonly size: Vector3,
  ) {}

  moveTo(center: Vector3): void {
    this.center.copy(center);
    this.body.setTranslation(center, true);
  }

  setSolid(solid: boolean): void {
    this.collider.setEnabled(solid);
  }

  nearestPointTo(point: Vector3): Vector3 {
    const half = this.size.clone().multiplyScalar(0.5);
    return point.clone().clamp(this.center.clone().sub(half), this.center.clone().add(half));
  }

  /** See `findSoftPush`. Treats the box as round, so that you glide around its corners. */
  pushOn({ position, height, radius }: CharacterBody): Vector3 {
    const away = position.clone().sub(this.center).setY(0);
    const reach = Math.max(this.size.x, this.size.z) / 2 + radius;
    const distance = away.length();
    const top = Math.min(position.y + height, this.center.y + this.size.y / 2);
    const bottom = Math.max(position.y, this.center.y - this.size.y / 2);
    if (!this.collider.isEnabled() || distance >= reach || top <= bottom) return new Vector3();
    if (distance < 0.001) away.set(0, 0, 1);
    // Starts softly when you land on it, too.
    const share = (1 - distance / reach) * Math.min(1, (top - bottom) / SOFT_DEPTH);
    return away.setLength(share);
  }
}

/** An upright capsule that slides along walls, climbs steps and stands on slopes. */
export class CharacterBody {
  /** Position of the feet. */
  readonly position = new Vector3();
  private currentHeight: number;
  readonly radius: number;

  constructor(
    private readonly world: RAPIER.World,
    private readonly body: RAPIER.RigidBody,
    readonly collider: RAPIER.Collider,
    private readonly mover: RAPIER.KinematicCharacterController,
    { height, radius }: CharacterShape,
  ) {
    this.currentHeight = height;
    this.radius = radius;
  }

  get height(): number {
    return this.currentHeight;
  }

  /** Grows or shrinks at the head. The feet stay where they are. */
  setHeight(height: number): void {
    this.currentHeight = height;
    this.collider.setHalfHeight(height / 2 - this.radius);
    this.syncBody();
  }

  /** True if there is space for this height at its place. */
  fits(height: number): boolean {
    const { x, y, z } = this.position;
    // A little thinner, so that touching the floor or a wall does not count.
    const shape = new RAPIER.Capsule(height / 2 - this.radius, this.radius - SKIN / 2);
    const center = { x, y: y + height / 2, z };
    const inTheWay = this.world.intersectionWithShape(
      center,
      UPRIGHT,
      shape,
      undefined,
      MOVE_GROUPS,
      this.collider,
    );
    return inTheWay === null;
  }

  teleport(feet: Vector3): void {
    this.position.copy(feet);
    this.syncBody();
  }

  /** Moves as far as the surroundings allow. */
  move(displacement: Vector3, stickToGround: boolean): MoveResult {
    if (stickToGround) this.mover.enableSnapToGround(GROUND_SNAP);
    else this.mover.disableSnapToGround();

    this.mover.computeColliderMovement(this.collider, displacement, undefined, MOVE_GROUPS);
    const movement = this.mover.computedMovement();
    const moved = new Vector3(movement.x, movement.y, movement.z);
    this.position.add(moved);
    this.syncBody();
    return { moved, grounded: this.mover.computedGrounded() };
  }

  private syncBody(): void {
    const { x, y, z } = this.position;
    this.body.setTranslation({ x, y: y + this.currentHeight / 2, z }, true);
    this.world.propagateModifiedBodyPositionsToColliders();
  }
}
