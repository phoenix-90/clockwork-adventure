import { Box3, Vector3 } from 'three';
import { centreOf, toVector, type SafeZoneData } from './roomData';

/** The places in a room where nothing can hurt the player, and that enemies stay out of. */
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
}
