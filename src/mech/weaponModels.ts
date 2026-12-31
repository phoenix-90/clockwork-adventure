import { Group, Vector3, type Object3D } from 'three';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import type { MechWeaponId } from './tuning';

/** The parts of the mech that are its weapons. */
export const WEAPON_PARTS: Record<MechWeaponId, string> = {
  missiles: 'left_missiles',
  laser: 'left_laser',
  sword: 'right_sword',
  rail: 'right_rail',
  dagger: 'right_dagger',
};

/** One weapon without the rest of the mech, as large as it is there. It points down, like the arms. */
export function createMechWeapon(models: ModelLibrary, mech: string, id: MechWeaponId): Object3D {
  const part = findPart(models.create(mech), WEAPON_PARTS[id], mech);
  part.removeFromParent();
  part.position.set(0, 0, 0);
  part.quaternion.identity();
  part.visible = true;
  return new Group().add(part);
}

/** The mech without its weapons, for a small statue of it. */
export function createUnarmedMech(models: ModelLibrary, mech: string): Object3D {
  return models.createStill(mech, (model) => {
    for (const id of Object.values(WEAPON_PARTS)) findPart(model, id, mech).removeFromParent();
    model.position.copy(new Vector3());
  });
}
