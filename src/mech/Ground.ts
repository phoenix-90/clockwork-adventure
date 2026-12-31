import { MathUtils, Vector3 } from 'three';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { drownsOrBurns, waterAbove } from '../world/hot';
import type { BouncerData, FieldData } from '../world/roomData';

/** What is lower than this does not stop the mech. It steps on it, or over it if it is small. */
export const KNEE_HEIGHT = 5;
/** Its middle stays this far away from the edges of the land. */
const EDGE = 15;
/** In a round arena there is a wall at the edge, so it can go nearer: its body stays this far away from it. */
const WALL_GAP = 1.5;
/** It feels for the ground here, around its middle. */
const SOLES = [[0, 0], [2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]];
/** It stands on what this many of them touch, so that a small rock does not lift it. */
const SOLES_NEEDED = 3;
/** Far enough to feel the ground from anywhere. */
const DEEPEST = 700;
/** It bumps into walls at these heights above its feet: just over the knee, at the hips and at the shoulders. */
const BODY_HEIGHTS = [KNEE_HEIGHT + 0.3, 13, 21];
const HEAD_HEIGHT = 25;
const WAYS = Array.from({ length: 12 }, (_, i) => new Vector3(Math.cos((i / 12) * Math.PI * 2), 0, Math.sin((i / 12) * Math.PI * 2)));
const DOWN = new Vector3(0, -1, 0);
const UP = new Vector3(0, 1, 0);
/** It lands only where the ground is this even, in metres, and no more than this much higher or lower than you. */
const EVEN = 1.2;
const LEVEL_WITH_YOU = 12;
/** It stands on a cap of a mushroom if it is no more than this far below or above it. */
const ON_CAP = 1.5;

/** Feels where the mech can go: over the land, on top of whatever is solid, and not through walls. */
export class Ground {
  private readonly low: { x: number; z: number };
  private readonly high: { x: number; z: number };

  constructor(
    readonly field: FieldData,
    private readonly physics: PhysicsWorld,
    private readonly bodyRadius: number,
  ) {
    const { from, to } = field.land;
    this.low = { x: from[0], z: from[1] };
    this.high = { x: to[0], z: to[1] };
  }

  /** It cannot fly higher than this. */
  get ceiling(): number {
    return this.field.land.ceiling;
  }

  /** True above the land, at any height. */
  contains({ x, z }: Vector3): boolean {
    const { land, at } = this.field;
    if (land.round) return Math.hypot(x - at[0], z - at[2]) < land.round;
    return x > this.low.x && x < this.high.x && z > this.low.z && z < this.high.z;
  }

  /** The height of what it would stand on at this place. Whatever is higher than its knees is a wall instead. */
  below(place: Vector3): number {
    const heights = SOLES.map(([x, z]) => this.feel(place.x + x, place.y + KNEE_HEIGHT, place.z + z));
    return heights.sort((a, b) => b - a)[SOLES_NEEDED - 1];
  }

  /** The cap of a mushroom that is right below it, or null. */
  capBelow(place: Vector3): BouncerData | null {
    return (
      this.field.bouncers.find(({ at: [x, y, z], radius, height }) => {
        const near = Math.hypot(place.x - x, place.z - z) < radius;
        return near && place.y > y - ON_CAP && place.y < y + height + ON_CAP;
      }) ?? null
    );
  }

  /** The height of the water that this place is in, or null. */
  waterAbove(place: Vector3): number | null {
    return waterAbove(this.field.hot, place);
  }

  /** True where somebody on foot would drown or burn. */
  isDeadly(place: Vector3): boolean {
    return drownsOrBurns(this.field.hot, place);
  }

  /** How far its head can go up from here, but not further than `most`. */
  roomAbove(place: Vector3, most: number): number {
    const from = HEAD_HEIGHT - 4;
    const free = SOLES.map(([x, z]) => {
      const hit = this.physics.raycast(new Vector3(place.x + x, place.y + from, place.z + z), UP, most + 4);
      return hit ? hit.distance - 4 : most;
    });
    return MathUtils.clamp(Math.min(...free), 0, most);
  }

  /** The nearest place to this one that is on the land and not in a wall. */
  free(place: Vector3): Vector3 {
    const free = place.clone();
    // More than once, because one wall can push it into another.
    for (let i = 0; i < 3; i++) {
      this.stayOnLand(free);
      const push = this.deepestPush(free);
      if (!push) return free;
      free.add(push);
    }
    this.stayOnLand(free);
    return free;
  }

  /** The height of the floor for somebody small, or null if there is none near this height. */
  floorNear(place: Vector3, reach = 3): number | null {
    const hit = this.physics.raycast(place.clone().setY(place.y + reach), DOWN, reach * 2);
    return hit && hit.distance > 0.01 ? hit.point.y : null;
  }

  /** True if nothing solid is between two places. */
  sees(from: Vector3, to: Vector3): boolean {
    const way = to.clone().sub(from);
    const distance = way.length();
    return !this.physics.raycast(from, way.divideScalar(distance), distance);
  }

  /** The floor at a place where it can come down from the sky, or null if it is not even or not level with `near`. */
  landingAt(place: Vector3, near: number): Vector3 | null {
    if (!this.contains(place)) return null;
    const from = near + LEVEL_WITH_YOU;
    const heights = SOLES.flatMap(([x, z]) => [1, 2].map((far) => this.feel(place.x + x * far, from, place.z + z * far)));
    const [low, high] = [Math.min(...heights), Math.max(...heights)];
    if (high - low > EVEN || low < near - LEVEL_WITH_YOU || high > from - 0.1) return null;
    const spot = place.clone().setY(this.below(place.clone().setY(high)));
    // You could not get to it through deep water.
    if (this.waterAbove(spot) !== null && this.isDeadly(spot)) return null;
    return this.free(spot).distanceTo(spot) < 0.1 ? spot : null;
  }

  private feel(x: number, y: number, z: number): number {
    const hit = this.physics.raycast(new Vector3(x, y, z), DOWN, DEEPEST);
    return hit ? hit.point.y : -DEEPEST;
  }

  private stayOnLand(place: Vector3): void {
    const { land, at } = this.field;
    if (land.round) {
      const out = new Vector3(place.x - at[0], 0, place.z - at[2]).clampLength(0, land.round - this.bodyRadius - WALL_GAP);
      place.x = at[0] + out.x;
      place.z = at[2] + out.z;
      return;
    }
    place.x = MathUtils.clamp(place.x, this.low.x + EDGE, this.high.x - EDGE);
    place.z = MathUtils.clamp(place.z, this.low.z + EDGE, this.high.z - EDGE);
  }

  /** Away from the wall that is the furthest inside of it, or null if there is none. */
  private deepestPush(place: Vector3): Vector3 | null {
    const { bodyRadius, physics } = this;
    let deepest = 0.001;
    let push: Vector3 | null = null;
    for (const height of BODY_HEIGHTS) {
      const from = place.clone().setY(place.y + height);
      for (const way of WAYS) {
        const hit = physics.raycast(from, way, bodyRadius);
        if (!hit) continue;
        const depth = bodyRadius - hit.distance;
        if (depth <= deepest) continue;
        const away = hit.normal.clone().setY(0);
        if (hit.distance < 0.01 || away.lengthSq() < 0.01) away.copy(way).negate();
        deepest = depth;
        push = away.setLength(depth);
      }
    }
    return push;
  }
}
