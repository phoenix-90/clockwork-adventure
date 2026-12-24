import { Box3, Ray, Vector3 } from 'three';
import { centreOf, toVector, type SafeZoneData } from './roomData';

/**
 * The places in a room where nothing can hurt the player, and that enemies stay out of.
 * Attacks cannot cross their edges in either direction.
 */
export class SafeZones {
  private readonly boxes: Box3[];

  constructor(zones: readonly SafeZoneData[] = []) {
    this.boxes = zones.map(({ at, size }) =>
      new Box3().setFromCenterAndSize(centreOf(at, size[1]), toVector(size)),
    );
  }

  /** True if a point is in a safe zone, or not further than `margin` from one. */
  contains(point: Vector3, margin = 0): boolean {
    return this.boxes.some((box) => box.distanceToPoint(point) <= margin);
  }

  /** Where a line first goes into or out of a safe zone, or null if it does not. */
  findEdge(origin: Vector3, direction: Vector3, distance: number): Vector3 | null {
    const line = new Ray(origin, direction);
    let nearest: Vector3 | null = null;
    for (const box of this.boxes) {
      const edge = line.intersectBox(box, new Vector3());
      if (!edge || edge.distanceTo(origin) > distance) continue;
      if (!nearest || edge.distanceTo(origin) < nearest.distanceTo(origin)) nearest = edge;
    }
    return nearest;
  }
}
