import { Mesh, type Material, type Object3D } from 'three';
import type { ModelLibrary } from '../render/ModelLibrary';
import { PlayerRig } from './PlayerRig';

/**
 * Puts the gauntlet on an arm of its own, because it is hard to recognize when it is empty.
 * The arm hangs down from the origin. `material` replaces its skin and clothes.
 */
export function createGlove(models: ModelLibrary, gauntlet: Object3D, material?: Material): Object3D {
  const { lower } = new PlayerRig(models).arms.right;
  lower.removeFromParent();
  lower.position.set(0, 0, 0);
  lower.rotation.set(0, 0, 0);
  if (material) {
    lower.traverse((part) => {
      if (part instanceof Mesh) part.material = material;
    });
  }
  lower.add(gauntlet);
  return lower;
}
