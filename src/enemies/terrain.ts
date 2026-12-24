import { Vector3 } from 'three';
import type { PhysicsWorld } from '../physics/PhysicsWorld';

const WORLD_UP = new Vector3(0, 1, 0);
const DOWN = new Vector3(0, -1, 0);
const PROBE_SPACING = 0.5;
const PROBE_DEPTH = 50;
/** How far past the edge of a pit it is safe to stand. */
const EDGE_MARGIN = 1;
/** Walls narrower than twice this are not worth walking along. */
const HALF_WALL_WIDTH = 1.5;
const DETOURS = [0, 20, -20, 40, -40, 60, -60];
const COMPASS = Array.from({ length: 8 }, (_, i) => {
  const angle = (i * Math.PI) / 4;
  return new Vector3(Math.sin(angle), 0, Math.cos(angle));
});

/** A spot on a floor, wall or ceiling. */
export interface Spot {
  point: Vector3;
  normal: Vector3;
}

/** A deadly gap on the straight way to somewhere. */
export interface Pit {
  /** Metres from here to its edge. */
  start: number;
  width: number;
  middle: Vector3;
  /** Direction of the way across, with length 1. */
  across: Vector3;
  /** Safe ground on the other side. */
  landing: Vector3;
}

/** A way past a pit along a wall. */
export interface WallCrossing {
  wall: Spot;
  /** At the foot of the wall, before and after the pit. */
  entry: Vector3;
  exit: Vector3;
}

/** Finds the ground below a point, unless it is deadly. */
export function safeGroundBelow(
  physics: PhysicsWorld,
  point: Vector3,
  dangerHeight: number,
): Vector3 | null {
  const ground = physics.raycast(point, DOWN, PROBE_DEPTH);
  return ground && ground.point.y > dangerHeight ? ground.point : null;
}

/** Finds the first pit between two points. Null if there is none, or no ground behind it. */
export function findPit(
  physics: PhysicsWorld,
  from: Vector3,
  to: Vector3,
  dangerHeight: number,
): Pit | null {
  const across = to.clone().sub(from).setY(0);
  const length = across.length();
  across.normalize();
  const at = (distance: number) => from.clone().addScaledVector(across, distance);
  const groundAt = (distance: number) =>
    safeGroundBelow(physics, at(distance).addScaledVector(WORLD_UP, 1), dangerHeight);
  let start: number | null = null;
  for (let distance = PROBE_SPACING; distance < length + EDGE_MARGIN; distance += PROBE_SPACING) {
    if (!groundAt(distance)) {
      start ??= distance;
    } else if (start !== null) {
      const landing = groundAt(distance + EDGE_MARGIN);
      // Beams and corners are too narrow to land on.
      if (!landing || !isRoomy(physics, landing, dangerHeight)) continue;
      return { start, width: distance - start, middle: at((start + distance) / 2), across, landing };
    }
  }
  return null;
}

/** Finds a direction, close to the straight one, in which the pit is narrow enough to jump. */
export function findNarrowPart(
  physics: PhysicsWorld,
  from: Vector3,
  pit: Pit,
  widest: number,
  dangerHeight: number,
): Pit | null {
  const edge = from.clone().addScaledVector(pit.across, Math.max(0, pit.start - PROBE_SPACING));
  for (const degrees of DETOURS) {
    const angle = (degrees * Math.PI) / 180;
    const direction = pit.across.clone().applyAxisAngle(WORLD_UP, angle);
    const target = edge.clone().addScaledVector(direction, widest + 2 * EDGE_MARGIN);
    const part = findPit(physics, edge, target, dangerHeight);
    if (part && part.width <= widest) return part;
  }
  return null;
}

/** Finds the nearest wall that leads past a pit. */
export function findWallCrossing(
  physics: PhysicsWorld,
  pit: Pit,
  height: number,
  dangerHeight: number,
): WallCrossing | null {
  const middle = pit.middle.clone().setY(height);
  const walls = COMPASS.map((direction) => physics.raycast(middle, direction, PROBE_DEPTH))
    .filter((wall) => wall !== null)
    .filter((wall) => wall.distance > 0 && isWideWall(physics, wall))
    .sort((a, b) => a.distance - b.distance);
  for (const wall of walls) {
    const forward = pit.across.clone().projectOnPlane(wall.normal).setY(0).normalize();
    const start = wall.point.clone().addScaledVector(wall.normal, 0.8);
    if (safeGroundBelow(physics, start, dangerHeight)) continue; // Not above the pit.
    const entry = groundAlong(physics, start, forward.clone().negate(), dangerHeight);
    const exit = groundAlong(physics, start, forward, dangerHeight);
    if (!entry || !exit) continue;
    // Walls that run along the edge of the pit do not lead to the other side.
    if (forward.dot(pit.across) < 0.3) continue;
    if (!isUnbroken(physics, wall, entry, exit)) continue;
    for (const spot of [entry, exit]) spot.addScaledVector(wall.normal, -0.8);
    return { wall, entry, exit };
  }
  return null;
}

/** Finds the nearest wide wall at the height of a point. */
export function findWallNear(physics: PhysicsWorld, point: Vector3, reach: number): Spot | null {
  return nearest(physics, point, COMPASS, reach, (spot) => isWideWall(physics, spot));
}

/** Finds the nearest floor, wall or ceiling around a point. */
export function findSurfaceNear(physics: PhysicsWorld, point: Vector3): Spot | null {
  return nearest(physics, point, [...COMPASS, WORLD_UP, DOWN], PROBE_DEPTH);
}

/** Walks from above a pit until there is ground to stand on. */
function groundAlong(
  physics: PhysicsWorld,
  start: Vector3,
  direction: Vector3,
  dangerHeight: number,
): Vector3 | null {
  for (let distance = 0; distance < PROBE_DEPTH; distance += PROBE_SPACING) {
    const probe = start.clone().addScaledVector(direction, distance);
    if (!safeGroundBelow(physics, probe, dangerHeight)) continue;
    probe.addScaledVector(direction, EDGE_MARGIN);
    const ground = safeGroundBelow(physics, probe, dangerHeight);
    if (ground) return ground;
  }
  return null;
}

/** True if a wall goes on all the way between two points at its foot. */
function isUnbroken(physics: PhysicsWorld, { point, normal }: Spot, from: Vector3, to: Vector3): boolean {
  const steps = Math.ceil(from.distanceTo(to));
  const intoWall = normal.clone().negate();
  for (let i = 0; i <= steps; i++) {
    const beside = from.clone().lerp(to, i / steps).setY(point.y);
    if (!physics.raycast(beside, intoWall, 1.3)) return false;
  }
  return true;
}

/** True if there is safe ground on all sides of a spot. */
function isRoomy(physics: PhysicsWorld, spot: Vector3, dangerHeight: number): boolean {
  return COMPASS.every((direction) => {
    const beside = spot.clone().addScaledVector(direction, 0.8).addScaledVector(WORLD_UP, 1);
    return safeGroundBelow(physics, beside, dangerHeight) !== null;
  });
}

function isWideWall(physics: PhysicsWorld, { point, normal }: Spot): boolean {
  if (Math.abs(normal.y) > 0.3) return false;
  const side = new Vector3().crossVectors(WORLD_UP, normal).normalize();
  const intoWall = normal.clone().negate();
  return [HALF_WALL_WIDTH, -HALF_WALL_WIDTH].every((offset) => {
    const beside = point.clone().addScaledVector(normal, 0.5).addScaledVector(side, offset);
    return physics.raycast(beside, intoWall, 0.7) !== null;
  });
}

function nearest(
  physics: PhysicsWorld,
  point: Vector3,
  directions: readonly Vector3[],
  reach: number,
  accept: (spot: Spot) => boolean = () => true,
): Spot | null {
  let closest: (Spot & { distance: number }) | null = null;
  for (const direction of directions) {
    const hit = physics.raycast(point, direction, closest?.distance ?? reach);
    // Distance 0 means that the point is inside something solid.
    if (hit && hit.distance > 0 && accept(hit)) closest = hit;
  }
  return closest;
}
