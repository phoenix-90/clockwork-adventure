import RAPIER from '@dimforge/rapier3d-compat';
import { Quaternion, Vector3 } from 'three';

export interface RayHit {
  point: Vector3;
  distance: number;
  /** Points away from the surface, with length 1. */
  normal: Vector3;
}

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

/** Solid shapes, ray checks and characters. The only file that uses Rapier. */
export class PhysicsWorld {
  private readonly world = new RAPIER.World({ x: 0, y: 0, z: 0 });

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

  addCharacter(shape: CharacterShape): CharacterBody {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    const halfCylinder = shape.height / 2 - shape.radius;
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(halfCylinder, shape.radius),
      body,
    );
    const mover = this.world.createCharacterController(SKIN);
    mover.enableAutostep(shape.stepHeight, shape.radius / 2, false);
    mover.setMaxSlopeClimbAngle((shape.maxSlopeDegrees * Math.PI) / 180);
    mover.setMinSlopeSlideAngle((shape.maxSlopeDegrees * Math.PI) / 180);
    return new CharacterBody(this.world, body, collider, mover, shape.height);
  }

  /** Finds the first solid surface along a ray. `direction` must have length 1. */
  raycast(
    origin: Vector3,
    direction: Vector3,
    maxDistance: number,
    ignore?: CharacterBody,
  ): RayHit | null {
    const hit = this.world.castRayAndGetNormal(
      new RAPIER.Ray(origin, direction),
      maxDistance,
      true,
      undefined,
      undefined,
      ignore?.collider,
    );
    if (!hit) return null;
    const distance = hit.timeOfImpact;
    return {
      distance,
      point: origin.clone().addScaledVector(direction, distance),
      normal: new Vector3(hit.normal.x, hit.normal.y, hit.normal.z),
    };
  }

  /** Makes added shapes and moved characters visible to rays and movement. */
  step(): void {
    this.world.step();
  }

  private addSolid(shape: RAPIER.ColliderDesc, center: Vector3, rotation: Quaternion): void {
    this.world.createCollider(shape.setTranslation(center.x, center.y, center.z).setRotation(rotation));
  }
}

/** An upright capsule that slides along walls, climbs steps and stands on slopes. */
export class CharacterBody {
  /** Position of the feet. */
  readonly position = new Vector3();

  constructor(
    private readonly world: RAPIER.World,
    private readonly body: RAPIER.RigidBody,
    readonly collider: RAPIER.Collider,
    private readonly mover: RAPIER.KinematicCharacterController,
    private readonly height: number,
  ) {}

  teleport(feet: Vector3): void {
    this.position.copy(feet);
    this.syncBody();
  }

  /** Moves as far as the surroundings allow. */
  move(displacement: Vector3, stickToGround: boolean): MoveResult {
    if (stickToGround) this.mover.enableSnapToGround(GROUND_SNAP);
    else this.mover.disableSnapToGround();

    this.mover.computeColliderMovement(this.collider, displacement);
    const movement = this.mover.computedMovement();
    const moved = new Vector3(movement.x, movement.y, movement.z);
    this.position.add(moved);
    this.syncBody();
    return { moved, grounded: this.mover.computedGrounded() };
  }

  private syncBody(): void {
    const { x, y, z } = this.position;
    this.body.setTranslation({ x, y: y + this.height / 2, z }, true);
    this.world.propagateModifiedBodyPositionsToColliders();
  }
}
