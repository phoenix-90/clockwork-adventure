import { Vector3 } from 'three';
import type { PhysicsWorld, RayHit } from '../physics/PhysicsWorld';

const WORLD_UP = new Vector3(0, 1, 0);
/** Height of the rays above the surface. Lower obstacles are simply stepped onto. */
const RAY_HEIGHT = 0.5;
/** How close an obstacle in front has to be before climbing onto it. */
const FRONT_REACH = 0.7;
/** How far below its feet it still finds the surface, for steps and slopes. */
const GROUND_REACH = 0.45;
/** How far from an edge it lands on the other side of it. */
const EDGE_GRIP = 0.3;
/** Surfaces steeper than this are walls. It is the upward part of the surface normal. */
const WALL_STEEPNESS = 0.6;
/** Meeting a surface more directly than this counts as an obstacle, not as brushing past. */
const HEAD_ON = -0.3;
/** With more space than this between wall and target, it climbs down to the target. */
const CLOSE_TO_WALL = 1.5;
/** Obstacles that can be passed within this distance are walked around, not climbed. */
const DETOUR_REACH = 3.2;
/** When the target is this much higher and right above, it looks for a wall to climb. */
const OVERHEAD_HEIGHT = 2.5;
const OVERHEAD_RADIUS = 2;
const WALL_SEARCH_REACH = 30;
const EDGE_SEARCH_REACH = 15;
/** From the middle of the target to just below the ledge it stands on. */
const LEDGE_BELOW_TARGET = 2.2;
const COMPASS = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);
const DETOUR_ANGLES = [35, -35, 60, -60].map((degrees) => (degrees * Math.PI) / 180);

/**
 * Walks over floors, up walls and around edges, like a spider. It has no map: every
 * step it looks at what is in front, below, and behind the next edge.
 */
export class SurfaceCrawler {
  /** The point on the surface it stands on. */
  readonly position = new Vector3();
  /** Points away from that surface. */
  readonly up = new Vector3(0, 1, 0);
  readonly heading = new Vector3(0, 0, 1);
  /** True while it climbs the nearest wall to get to a target above it. */
  private seekingHeight = false;

  constructor(
    private readonly physics: PhysicsWorld,
    /** It does not go down where the ground is lower than this. */
    private readonly dangerHeight: number,
  ) {}

  /** Stands on the ground at or below the given point. */
  place(point: Vector3): void {
    const start = point.clone().addScaledVector(WORLD_UP, RAY_HEIGHT);
    const ground = this.physics.raycast(start, WORLD_UP.clone().negate(), 50);
    this.position.copy(ground?.point ?? point);
    this.up.copy(WORLD_UP);
    this.heading.set(0, 0, 1);
    this.seekingHeight = false;
  }

  /** Moves some distance on the way to `target`. Returns false if it could not. */
  moveTowards(target: Vector3, distance: number): boolean {
    const direction = this.chooseDirection(target);
    if (!direction) return false;
    this.heading.copy(direction);

    const wall = this.look(direction, FRONT_REACH + distance);
    if (wall && wall.normal.dot(direction) < HEAD_ON) {
      this.stepOnto(wall, this.up.clone());
      return true;
    }
    // Slide past a corner that it only brushes against. Slopes are walked up instead.
    if (wall && wall.normal.dot(this.up) < WALL_STEEPNESS) {
      direction.projectOnPlane(wall.normal).addScaledVector(wall.normal, 0.3).normalize();
    }
    return this.stepAlong(direction, distance);
  }

  /** Turns on the spot. */
  face(target: Vector3): void {
    const direction = this.alongSurface(target.clone().sub(this.position));
    if (direction) this.heading.copy(direction);
  }

  private chooseDirection(target: Vector3): Vector3 | null {
    const toTarget = target.clone().sub(this.position);
    const overhead = Math.hypot(toTarget.x, toTarget.z) < OVERHEAD_RADIUS;
    const onFloor = this.up.y > WALL_STEEPNESS;
    // Once on the wall, climb until it is as high as the target.
    this.seekingHeight = this.seekingHeight
      ? toTarget.y > (onFloor ? OVERHEAD_HEIGHT : 0)
      : toTarget.y > OVERHEAD_HEIGHT && overhead;
    if (onFloor) {
      const wall = this.seekingHeight && this.nearestWall(target.y - LEDGE_BELOW_TARGET);
      if (wall) return wall;
      const direct = this.alongSurface(toTarget);
      const sameLevel = Math.abs(toTarget.y) < 2;
      return direct && sameLevel ? this.aroundThinObstacles(direct) : direct;
    }
    // Upside down: keep going to the edge that was chosen on arrival.
    if (this.up.y < -WALL_STEEPNESS) return this.alongSurface(this.heading);

    const upwards = this.alongSurface(WORLD_UP)!;
    const gap = toTarget.dot(this.up);
    // Behind this wall, or above: go over it.
    if (gap <= 0 || this.seekingHeight) return upwards;
    if (gap > CLOSE_TO_WALL && this.isSafeBelow(this.position.clone().addScaledVector(this.up, 0.5))) {
      return upwards.negate();
    }
    return this.alongSurface(toTarget);
  }

  /** The direction to the closest wall that is at least as high as `height`. */
  private nearestWall(height: number): Vector3 | null {
    const eye = this.position.clone().setY(height);
    let nearest: { direction: Vector3; distance: number } | null = null;
    for (const angle of COMPASS) {
      const direction = this.alongSurface(new Vector3(Math.sin(angle), 0, Math.cos(angle)));
      const wall = direction && this.physics.raycast(eye, direction, WALL_SEARCH_REACH);
      if (!wall || wall.distance === 0 || wall.normal.dot(direction) > HEAD_ON) continue;
      if (!nearest || wall.distance < nearest.distance) nearest = { direction, distance: wall.distance };
    }
    return nearest?.direction ?? null;
  }

  /** Climbing a thin post would be a silly way to get past it. */
  private aroundThinObstacles(direct: Vector3): Vector3 {
    const obstacle = this.look(direct, DETOUR_REACH);
    if (!obstacle || obstacle.normal.dot(direct) > HEAD_ON) return direct;
    for (const angle of DETOUR_ANGLES) {
      const detour = direct.clone().applyAxisAngle(this.up, angle);
      if (!this.look(detour, DETOUR_REACH)) return detour;
    }
    return direct;
  }

  private stepAlong(direction: Vector3, distance: number): boolean {
    const next = this.position.clone().addScaledVector(direction, distance);
    const above = next.clone().addScaledVector(this.up, RAY_HEIGHT);
    const down = this.up.clone().negate();
    const ground = this.physics.raycast(above, down, RAY_HEIGHT + GROUND_REACH);
    if (ground) {
      if (ground.distance === 0) return false; // Something solid is in the way.
      this.position.copy(ground.point);
      this.up.copy(ground.normal);
      return true;
    }
    return this.goAroundEdge(next, direction, distance);
  }

  /** The surface ends here: grab the side that faces away from where we came from. */
  private goAroundEdge(next: Vector3, direction: Vector3, distance: number): boolean {
    const beyond = next.clone().addScaledVector(direction, EDGE_GRIP);
    if (this.up.y > WALL_STEEPNESS && !this.isSafeBelow(beyond)) return false;
    beyond.addScaledVector(this.up, -EDGE_GRIP);
    const back = direction.clone().negate();
    const side = this.physics.raycast(beyond, back, EDGE_GRIP * 2 + distance);
    if (!side || side.distance === 0) return false;
    if (this.up.y > WALL_STEEPNESS) this.seekingHeight = false; // It is climbing down now.
    this.stepOnto(side, this.up.clone().negate());
    return true;
  }

  private stepOnto(surface: RayHit, heading: Vector3): void {
    this.position.copy(surface.point);
    this.up.copy(surface.normal);
    this.heading.copy(this.alongSurface(heading) ?? this.heading);
    if (this.up.y < -WALL_STEEPNESS) this.heading.copy(this.nearestEdge() ?? this.heading);
  }

  /** Hanging under a ledge: the shortest way out from under it. */
  private nearestEdge(): Vector3 | null {
    const intoSurface = this.up.clone().negate();
    for (let distance = 0.5; distance < EDGE_SEARCH_REACH; distance += 0.5) {
      for (const angle of COMPASS) {
        const direction = new Vector3(Math.sin(angle), 0, Math.cos(angle));
        if (this.look(direction, distance)) continue;
        const spot = this.position.clone().addScaledVector(direction, distance);
        spot.addScaledVector(this.up, RAY_HEIGHT);
        if (!this.physics.raycast(spot, intoSurface, RAY_HEIGHT + GROUND_REACH)) return direction;
      }
    }
    return null;
  }

  private look(direction: Vector3, distance: number): RayHit | null {
    const eye = this.position.clone().addScaledVector(this.up, RAY_HEIGHT);
    return this.physics.raycast(eye, direction, distance);
  }

  private isSafeBelow(point: Vector3): boolean {
    const ground = this.physics.raycast(point, WORLD_UP.clone().negate(), 50);
    return ground !== null && ground.point.y > this.dangerHeight;
  }

  /** The part of a direction that lies in the surface, or null if there is none. */
  private alongSurface(direction: Vector3): Vector3 | null {
    const flat = direction.clone().projectOnPlane(this.up);
    return flat.length() > 0.001 ? flat.normalize() : null;
  }
}
