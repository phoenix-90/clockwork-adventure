import type { Group } from 'three';
import type { PracticeTarget } from '../combat/PracticeTarget';
import type { TargetPicture } from '../combat/PracticeTargetView';
import { makeGlow } from '../render/glow';
import type { FireColors } from './FireBlob';
import { FireBlobView } from './FireBlobView';

/** Draws a practice target that looks like a fire blob. */
export class FireDummyView {
  readonly group: Group;
  private readonly fire: FireBlobView;
  private wasAlive = true;

  constructor(
    private readonly target: PracticeTarget,
    private readonly colors: FireColors,
  ) {
    const ball = {
      get alive() {
        return target.alive;
      },
      radius: target.tuning.size[1] / 2,
      drawPosition: () => target.hitBox.center,
    };
    this.fire = new FireBlobView(ball, colors);
    this.group = makeGlow(this.fire.group);
  }

  update({ seconds, sparks }: TargetPicture): void {
    const { target, colors } = this;
    if (this.wasAlive && !target.alive) {
      for (const color of [colors.center, colors.rim]) sparks.burst(target.hitBox.center, color, 20, 6);
    }
    this.wasAlive = target.alive;
    this.fire.update(1, seconds);
  }
}
