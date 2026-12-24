import { Vector3 } from 'three';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { SurfaceCrawler } from './SurfaceCrawler';
import { findNarrowPart, findPit, findWallCrossing, findWallNear, safeGroundBelow, type Spot } from './terrain';

/** Looking for pits takes many rays, so it is not done every step. */
const LOOK_INTERVAL = 0.1;
/** Wider pits are crossed along a wall. */
const WIDEST_JUMP = 6.5;
/** How close to the edge it jumps. */
const JUMP_EDGE = 1;
/** Height above the ground at which it walks along walls. */
const WALL_HEIGHT = 2.5;
const WALL_REACH = 10;
/** Close enough to the end of its way along a wall. */
const ARRIVED = 0.5;
const LONGEST_WALK = 8;
const WORLD_UP = new Vector3(0, 1, 0);
const HOP_DISTANCE = 3.5;
const HOP_HEIGHT = 1;
const HOP_ANGLES = [0, 0.7, -0.7];
const LONGEST_CROSSING = 20;

/** A way along a wall. */
interface WallRoute {
  wall: Spot;
  /** Where to walk to on the ground, to get onto the wall. */
  entry: Vector3;
  /** Where to leave the wall. Without it, the target is followed. */
  exit?: Vector3;
  height: number;
  secondsLeft: number;
  onWall: boolean;
}

/** Finds a spider's way: along walls when it likes to, and past pits. */
export class SpiderPath {
  /** Set when it stands at a narrow pit and has to jump to this point. */
  jumpTo: Vector3 | null = null;
  private route: WallRoute | null = null;
  /** The other side of the narrow pit ahead. */
  private nextLanding: Vector3 | null = null;
  private secondsSinceLook = Infinity;

  constructor(
    private readonly physics: PhysicsWorld,
    private readonly crawler: SurfaceCrawler,
    private readonly dangerHeight: number,
  ) {}

  get alongWall(): boolean {
    return this.route !== null;
  }

  clear(): void {
    this.route = null;
    this.jumpTo = null;
    this.nextLanding = null;
    this.secondsSinceLook = Infinity;
  }

  /** Goes to `target` along a nearby wall, if there is one. */
  preferWall(target: Vector3): void {
    if (this.route) return;
    const { position, up, onWall } = this.crawler;
    const height = target.y + WALL_HEIGHT - 1;
    let wall: Spot | null = { point: position.clone(), normal: up.clone() };
    if (!onWall) {
      wall = findWallNear(this.physics, position.clone().setY(height), WALL_REACH);
      if (!wall) return;
      const foot = wall.point.clone().addScaledVector(wall.normal, 0.8);
      if (findPit(this.physics, position, foot, this.dangerHeight)) return;
    }
    const entry = wall.point.clone().setY(position.y);
    this.route = { wall, entry, height, secondsLeft: LONGEST_WALK, onWall };
  }

  /** Moves on towards `target`. Returns false if it could not. */
  walk(target: Vector3, distance: number, dt: number): boolean {
    this.jumpTo = null;
    if (this.route) return this.followWall(this.route, target, distance, dt);
    if (this.crawler.onFloor) this.lookForPit(target, dt);
    if (this.jumpTo) return false;
    const moved = this.crawler.moveTowards(target, distance);
    // The edge can come earlier than expected, for example next to a narrow beam.
    if (!moved && this.crawler.onFloor) this.jumpTo = this.nextLanding;
    return moved;
  }

  /** Safe ground a few metres ahead to hop to, for when it is stuck. */
  findHop(target: Vector3): Vector3 | null {
    const { physics, crawler, dangerHeight } = this;
    const ahead = target.clone().sub(crawler.position).setY(0).normalize();
    for (const angle of HOP_ANGLES) {
      const direction = ahead.clone().applyAxisAngle(WORLD_UP, angle);
      const eyes = crawler.position.clone().addScaledVector(crawler.up, 0.6);
      eyes.y += HOP_HEIGHT;
      if (physics.raycast(eyes, direction, HOP_DISTANCE + 0.5)) continue;
      const spot = eyes.addScaledVector(direction, HOP_DISTANCE);
      const ground = safeGroundBelow(physics, spot, dangerHeight);
      if (ground) return ground;
    }
    return null;
  }

  private lookForPit(target: Vector3, dt: number): void {
    this.secondsSinceLook += dt;
    if (this.secondsSinceLook < LOOK_INTERVAL) return;
    this.secondsSinceLook = 0;
    const { physics, dangerHeight, crawler } = this;
    this.nextLanding = null;
    const pit = findPit(physics, crawler.position, target, dangerHeight);
    if (!pit) return;
    const narrow = findNarrowPart(physics, crawler.position, pit, WIDEST_JUMP, dangerHeight);
    if (narrow) {
      if (pit.start <= JUMP_EDGE) this.jumpTo = narrow.landing;
      this.nextLanding = narrow.landing;
      return;
    }
    const height = crawler.position.y + WALL_HEIGHT;
    const crossing = findWallCrossing(physics, pit, height, dangerHeight);
    if (crossing) {
      this.route = { ...crossing, height, secondsLeft: LONGEST_CROSSING, onWall: false };
    }
  }

  private followWall(route: WallRoute, target: Vector3, distance: number, dt: number): boolean {
    const { crawler } = this;
    route.secondsLeft -= dt;
    const holdsWall = this.holds(route.wall);
    // It went around a corner, or takes too long: forget about this wall.
    if (route.secondsLeft <= 0 || (route.onWall && !holdsWall)) {
      this.route = null;
      return crawler.moveTowards(target, distance);
    }
    if (!holdsWall) {
      const moved = crawler.moveTowards(route.entry.clone().setY(crawler.position.y), distance);
      if (!moved) this.jumpToWall(route.wall);
      return moved;
    }
    route.onWall = true;

    const goal = route.exit ?? target;
    const arrived = Math.abs(crawler.sidewaysTo(goal)) < ARRIVED;
    if (arrived && route.exit) {
      this.route = null;
      return crawler.moveTowards(target, distance);
    }
    if (arrived && Math.abs(route.height - crawler.position.y) < ARRIVED) return false;
    return crawler.moveAlongWall(goal, route.height, distance);
  }

  /** For islands: there is no way to walk to the wall. */
  private jumpToWall({ normal }: Spot): void {
    const start = this.crawler.position.clone();
    start.y += 1;
    const wall = this.physics.raycast(start, normal.clone().negate(), WIDEST_JUMP);
    if (wall && wall.distance > 0 && wall.normal.dot(normal) > 0.9) this.jumpTo = wall.point;
  }

  private holds({ point, normal }: Spot): boolean {
    const { position, up, onWall } = this.crawler;
    const gap = position.clone().sub(point).dot(normal);
    return onWall && up.dot(normal) > 0.9 && Math.abs(gap) < 1;
  }
}
