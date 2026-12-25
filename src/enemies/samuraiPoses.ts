import { MathUtils, type Object3D } from 'three';
import { findPart } from '../render/ModelLibrary';
import type { Triple } from '../world/roomData';

/** How its right side holds a sword, as turns of each part. The left side mirrors it. */
export interface SamuraiPose {
  arm: Triple;
  forearm: Triple;
  sword: Triple;
  /** How far the body leans back, and how far the head hangs. */
  lean: number;
  nod: number;
  /** Higher is quicker. */
  speed: number;
}

/** Walks around, with its swords low and to the sides. */
export const CALM: SamuraiPose = { arm: [0.05, 0, 0.3], forearm: [0.25, 0, 0], sword: [-0.8, -0.75, 0], lean: 0, nod: 0, speed: 6 };
/** The swords cross in front of its chest. */
export const GUARD: SamuraiPose = { arm: [0.6, 0, 0.1], forearm: [1, 0, -0.25], sword: [-0.1, 0.8, 0], lean: 0, nod: -0.05, speed: 9 };
/** Both swords are over its head. */
export const RAISED: SamuraiPose = { arm: [2.5, 0, 0.35], forearm: [0.55, 0, 0], sword: [-0.5, 0.3, 0], lean: 0.16, nod: 0, speed: 11 };
/** Both have cut, crosswise and down to the floor. */
export const CUT: SamuraiPose = { arm: [0.75, 0, -0.4], forearm: [0.3, 0, -0.2], sword: [-1.4, 0.35, 0], lean: -0.32, nod: 0.1, speed: 24 };
export const STUNNED: SamuraiPose = { arm: [-0.25, 0, 0.5], forearm: [0.1, 0, 0], sword: [-0.45, -0.3, 0], lean: 0.24, nod: -0.4, speed: 12 };

/** How far each leg is ahead in a lunge: left, right. */
export const LUNGE = [0.55, -0.45] as const;

/** The plates over the shoulders follow the arms this much. */
const PLATES_FOLLOW = 0.35;

const SIDES = [{ name: 'left', side: -1 }, { name: 'right', side: 1 }] as const;

interface Limbs {
  side: number;
  arm: Object3D;
  forearm: Object3D;
  sword: Object3D;
  plates: Object3D;
}

/** The parts of a samurai model that move. */
export class SamuraiRig {
  private readonly body: Object3D;
  private readonly head: Object3D;
  private readonly legs: Object3D[];
  private readonly limbs: Limbs[];
  private readonly frontPlate: Object3D;
  private readonly backPlate: Object3D;

  constructor(model: Object3D, modelName: string) {
    const find = (name: string) => findPart(model, name, modelName);
    this.body = find('body');
    this.head = find('head');
    this.legs = [find('left_leg'), find('right_leg')];
    this.frontPlate = find('front_plate');
    this.backPlate = find('back_plate');
    this.limbs = SIDES.map(({ name, side }) => ({
      side,
      arm: find(`${name}_arm`),
      forearm: find(`${name}_forearm`),
      sword: find(`${name}_sword`),
      plates: find(`${name}_plates`),
    }));
  }

  /** Moves everything towards a pose. A `share` of 1 is all the way. `jolt` throws its arms back. */
  pose({ arm, forearm, sword, lean, nod }: SamuraiPose, share: number, jolt = 0): void {
    for (const limb of this.limbs) {
      turn(limb.arm, arm, limb.side, share);
      turn(limb.forearm, forearm, limb.side, share);
      turn(limb.sword, sword, limb.side, share);
      limb.arm.rotation.x -= jolt * share;
      limb.plates.rotation.x = limb.arm.rotation.x * PLATES_FOLLOW;
      limb.plates.rotation.z = limb.arm.rotation.z * PLATES_FOLLOW;
    }
    this.body.rotation.x = MathUtils.lerp(this.body.rotation.x, lean, share);
    this.head.rotation.x = MathUtils.lerp(this.head.rotation.x, nod, share);
  }

  /** Moves the left and the right leg towards these turns, and rolls the body to the side. */
  poseLegs(swings: readonly number[], share: number, roll = 0): void {
    this.legs.forEach((leg, i) => (leg.rotation.x = MathUtils.lerp(leg.rotation.x, swings[i], share)));
    this.body.rotation.z = roll;
    // The legs push the long plates out of their way, whichever way the body leans.
    const turns = this.legs.map((leg) => leg.rotation.x);
    this.frontPlate.rotation.x = Math.max(...turns) * 0.8 - this.body.rotation.x;
    this.backPlate.rotation.x = Math.min(...turns) * 0.8 - this.body.rotation.x;
  }
}

function turn({ rotation }: Object3D, [x, y, z]: Triple, side: number, share: number): void {
  rotation.x = MathUtils.lerp(rotation.x, x, share);
  rotation.y = MathUtils.lerp(rotation.y, y * side, share);
  rotation.z = MathUtils.lerp(rotation.z, z * side, share);
}
