import { MathUtils, Mesh, MeshBasicMaterial, Vector3, type Color, type Object3D } from 'three';
import { heldAt, mixHeld, turnOf, type HeldPose } from '../render/heldPose';
import { findPart } from '../render/ModelLibrary';
import { Sparks } from '../render/Sparks';
import type { Arsenal } from './Arsenal';
import type { PistonFists } from './PistonFists';

const SIDES = { left: -1, right: 1 } as const;
export type FistSide = keyof typeof SIDES;

/** Poses of the right fist. The left one is its mirror image. */
export interface FistPoses {
  guard: HeldPose;
  out: HeldPose;
  /** The uppercut: down first, and then up. */
  low: HeldPose;
  up: HeldPose;
}

/** Shares of a punch: stretched out, and back again. It takes longer than the next punch, which is for the other hand. */
const PUNCH = { outBy: 0.42, backFrom: 0.5, backBy: 1.9 };
const UPPERCUT = { lowBy: 0.22, upBy: 0.5, backFrom: 0.75, backBy: 1.5 };
/** The block in front goes ahead this far, in metres. */
const RAM = 0.08;
const VENT = new Vector3(0, 0.14, 0.16);
const STEAM_COLOR = '#e6e0d4';

interface Fist {
  part: Object3D;
  ram: Object3D;
  ramAt: number;
  steam: Sparks;
  /** Seconds since its latest punch. */
  age: number;
}

/** Puts both fists where they have to be, in first and third person. */
export class FistsParts {
  private readonly fists: PistonFists;
  private readonly hands: Record<FistSide, Fist>;
  private readonly lights: { material: MeshBasicMaterial; color: Color }[] = [];
  private lastPunchAge = Infinity;

  constructor(model: Object3D, { fists }: Arsenal) {
    this.fists = fists;
    const make = (side: FistSide): Fist => {
      const [part, ram] = [`fist_${side}`, `ram_${side}`].map((name) => findPart(model, name, fists.tuning.model));
      const steam = new Sparks({ size: 0.035, lifetime: 0.35, gravity: -1 }, 40);
      part.add(steam.mesh);
      return { part, ram, ramAt: ram.position.z, steam, age: Infinity };
    };
    this.hands = { left: make('left'), right: make('right') };
    model.traverse((child) => {
      if (!(child instanceof Mesh && child.material instanceof MeshBasicMaterial)) return;
      this.lights.push({ material: child.material, color: child.material.color.clone() });
    });
  }

  part(side: FistSide): Object3D {
    return this.hands[side].part;
  }

  /** From 0 to 1: how much of an attack is going on, for the body. */
  get busy(): number {
    return Math.max(this.reach('left'), this.reach('right'), this.rise);
  }

  /** Turns the body: from -1 (the left one is out) to 1. */
  get twist(): number {
    return this.reach('right') - this.reach('left') + this.rise;
  }

  private get rise(): number {
    const share = this.fists.uppercutAge / this.fists.tuning.uppercut.time;
    return MathUtils.smoothstep(share, UPPERCUT.lowBy, UPPERCUT.upBy) * (1 - MathUtils.smoothstep(share, UPPERCUT.backFrom, UPPERCUT.backBy));
  }

  private reach(side: FistSide): number {
    const share = this.hands[side].age / this.fists.tuning.punch.time;
    return MathUtils.smoothstep(share, 0, PUNCH.outBy) * (1 - MathUtils.smoothstep(share, PUNCH.backFrom, PUNCH.backBy));
  }

  /** `calm` replaces the guard while nothing goes on, if there is one. */
  update(seconds: number, { guard, out, low, up }: FistPoses): void {
    const { fists } = this;
    if (fists.punchAge < this.lastPunchAge) {
      const hand = this.hands[fists.side > 0 ? 'right' : 'left'];
      hand.age = 0;
      hand.steam.burst(VENT, STEAM_COLOR, fists.strong ? 9 : 4, 0.8, new Vector3(0, 0.4, 1.6));
    }
    this.lastPunchAge = fists.punchAge;
    const share = fists.uppercutAge / fists.tuning.uppercut.time;
    const crouch = MathUtils.smoothstep(share, 0, UPPERCUT.lowBy) * (1 - MathUtils.smoothstep(share, UPPERCUT.lowBy, UPPERCUT.upBy));
    for (const side of ['left', 'right'] as const) {
      const hand = this.hands[side];
      hand.age += seconds;
      const reach = this.reach(side);
      let pose = mixHeld(guard, out, reach);
      if (side === 'right') pose = mixHeld(mixHeld(pose, low, crouch), up, this.rise);
      const mirror = SIDES[side];
      hand.part.position.set(pose.place.x * mirror, pose.place.y, pose.place.z);
      hand.part.quaternion.copy(turnOf({ ...pose, yaw: pose.yaw * mirror, roll: pose.roll * mirror }));
      hand.ram.position.z = hand.ramAt - RAM * Math.max(reach, side === 'right' ? this.rise : 0);
      hand.steam.update(seconds);
    }
    const flash = fists.strong ? Math.max(0, 1 - fists.punchAge / 0.35) : 0;
    const light = 0.5 + 1.2 * Math.max(flash, this.rise) + 0.4 * fists.status.level;
    for (const { material, color } of this.lights) material.color.copy(color).multiplyScalar(light);
  }
}

/** In first person, seen from the eyes. */
export const FIRST_PERSON_FISTS: FistPoses = {
  guard: heldAt(0.37, -0.42, -0.74, 0.3, 0.24, -0.2),
  out: heldAt(0.1, -0.2, -1.02, 0.06, 0.06, -0.9),
  low: heldAt(0.26, -0.56, -0.62, -0.2, 0.1, 0.2),
  up: heldAt(0.12, 0.02, -0.8, 1.15, 0.1, 0.1),
};
