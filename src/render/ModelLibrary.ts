import {
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NearestFilter,
  type MeshStandardMaterial,
  type Object3D,
  type Texture,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AssetError } from '../core/assets';
import type { SettingsData } from '../core/Settings';

/** Boxes whose name starts with this are drawn fully lit. */
const GLOW_PREFIX = 'glow';
const FLASH_SECONDS = 0.15;
const FLASH_BRIGHTNESS = 0.45;

/** All .glb models by name. */
export class ModelLibrary {
  private readonly textures = new Set<Texture>();

  private constructor(private readonly models: Map<string, Object3D>) {
    for (const model of models.values()) {
      model.traverse((part) => {
        if (part instanceof Mesh) this.useGameMaterial(part);
      });
    }
  }

  static async load(names: string[]): Promise<ModelLibrary> {
    const loader = new GLTFLoader();
    const entries = [...new Set(names)].map(async (name) => {
      const file = await loader.loadAsync(`models/${name}.glb`).catch(() => {
        throw new AssetError(`Could not load assets/models/${name}.glb`);
      });
      return [name, file.scene as Object3D] as const;
    });
    return new ModelLibrary(new Map(await Promise.all(entries)));
  }

  /** Makes a new copy with its own materials, so it can flash by itself. */
  create(name: string): Object3D {
    const model = this.models.get(name);
    if (!model) throw new AssetError(`The model "${name}" is not loaded`);
    const copy = model.clone(true);
    copy.traverse((part) => {
      if (part instanceof Mesh) part.material = part.material.clone();
    });
    return copy;
  }

  applySettings(settings: Readonly<SettingsData>): void {
    for (const texture of this.textures) {
      texture.magFilter = settings.crispTextures ? NearestFilter : LinearFilter;
      texture.needsUpdate = true;
    }
  }

  /** Blockbench exports realistic materials. The game uses simpler, flatter ones. */
  private useGameMaterial(mesh: Mesh): void {
    const { map } = mesh.material as MeshStandardMaterial;
    const glows = mesh.name.startsWith(GLOW_PREFIX);
    mesh.material = glows
      ? new MeshBasicMaterial({ map, fog: false })
      : new MeshLambertMaterial({ map });
    mesh.castShadow = !glows;
    if (map) this.textures.add(map);
  }
}

/** Finds a named group in a model, such as an arm that the game moves. */
export function findPart(model: Object3D, name: string, modelName: string): Object3D {
  const part = model.getObjectByName(name);
  if (!part) throw new AssetError(`assets/models/${modelName}.glb needs a group called "${name}"`);
  return part;
}

/** Brightens a model for a moment after it was hit. */
export function flashAfterHit(model: Object3D, secondsSinceHit: number): void {
  const amount = FLASH_BRIGHTNESS * Math.max(0, 1 - secondsSinceHit / FLASH_SECONDS);
  model.traverse((part) => {
    if (part instanceof Mesh && part.material instanceof MeshLambertMaterial) {
      part.material.emissive.setScalar(amount);
    }
  });
}
