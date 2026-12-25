import { Vector3 } from 'three';
import type { LaserSword } from './LaserSword';
import { leavesTrail, slashStart, TRAIL_SECONDS } from './swing';
import { SwingTrail } from './SwingTrail';

/** The light that a swing of the sword leaves in the air. */
export class SwordTrail extends SwingTrail {
  constructor(private readonly sword: LaserSword) {
    super({
      color: sword.tuning.color,
      inner: new Vector3(0, 0, -0.6),
      outer: new Vector3(0, 0, -1.36),
      innerLight: 0.08,
      outerLight: 0.6,
      seconds: TRAIL_SECONDS,
    });
  }

  /**
   * `place` gets the age of a swing and points on the sword, and moves the points to where they
   * were at that time, as seen from the parent of the trail.
   */
  update(place: (age: number, points: Vector3[]) => void): void {
    const { swingAge, tuning } = this.sword;
    const shines = leavesTrail(swingAge, tuning.swing);
    this.draw(shines ? swingAge - slashStart(tuning.swing) : null, (ago, points) => place(swingAge - ago, points));
  }
}
