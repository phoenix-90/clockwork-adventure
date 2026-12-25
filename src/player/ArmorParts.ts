import { Vector3, type Object3D } from 'three';
import type { ModelLibrary } from '../render/ModelLibrary';
import { ARMOR_IDS, type ArmorId, type ArmorTuning } from './armor';
import { SIDES, type Limb, type PlayerRig } from './PlayerRig';

/** The groups of an armor model, and the part of the leg that each goes on. */
const JOINTS: Record<string, keyof Limb> = { leg: 'upper', shin: 'lower', foot: 'end' };

/** Where steam comes out: on which part, and where on it, in metres. `x` is outwards. */
const VENTS: Record<ArmorId, { joint: keyof Limb; at: Vector3 }> = {
  boots: { joint: 'end', at: new Vector3(0.1, -0.09, 0.05) },
  legs: { joint: 'lower', at: new Vector3(0, -0.18, 0.18) },
};

/** The armor on the legs of the player. It moves along with them. */
export class ArmorParts {
  private readonly models: Record<ArmorId, Object3D[]> = { boots: [], legs: [] };

  constructor(
    private readonly rig: PlayerRig,
    library: ModelLibrary,
    tuning: ArmorTuning,
  ) {
    for (const id of ARMOR_IDS) {
      const model = library.create(tuning[id].model);
      for (const side of SIDES) {
        for (const [name, joint] of Object.entries(JOINTS)) {
          const part = model.getObjectByName(`armor_${side}_${name}`);
          if (!part) continue;
          // Its origin is the joint, so it only has to hang on it.
          part.position.set(0, 0, 0);
          rig.legs[side][joint].add(part);
          this.models[id].push(part);
        }
      }
    }
    this.wear([]);
  }

  /** Shows these, and hides the rest. */
  wear(worn: readonly (ArmorId | null)[]): void {
    for (const id of ARMOR_IDS) for (const part of this.models[id]) part.visible = worn.includes(id);
  }

  /** Where the steam of both legs comes out, in world space. */
  vents(id: ArmorId): Vector3[] {
    const { joint, at } = VENTS[id];
    return SIDES.map((side) => this.rig.legs[side][joint].localToWorld(new Vector3(side === 'left' ? -at.x : at.x, at.y, at.z)));
  }
}
