import {
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  NearestFilter,
  type Object3D,
  type Texture,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AssetError } from '../core/assets';
import type { SettingsData } from '../core/Settings';
import { makeGlow } from './glow';
import { createMetal, roundOff } from './metal';

/** What a model is made of. On metal ones, everything shines that does not glow or is matte. */
export type Finish = 'matte' | 'metal';

/** Boxes whose name starts with this are made of light: fully lit, with a halo. */
const GLOW_PREFIX = 'glow';
/** On a metal model, boxes whose name starts with this do not shine, like wood and leather. */
const MATTE_PREFIX = 'matte';
/** Each side of a box has its own four corners. */
const BOX_POINTS = 24;
const FLASH_SECONDS = 0.15;
const FLASH_BRIGHTNESS = 0.45;

/** All .glb models by name. */
export class ModelLibrary {
  private readonly textures = new Set<Texture>();
  private readonly stillModels = new Map<string, Object3D>();

  private constructor(
    private readonly models: Map<string, Object3D>,
    finishes: Map<string, Finish>,
  ) {
    for (const [name, model] of models) {
      const finish = finishes.get(name) ?? 'matte';
      model.traverse((part) => {
        if (part instanceof Mesh) this.useGameMaterial(part, finish);
      });
      joinBoxes(model);
    }
  }

  static async load(names: Record<Finish, string[]>): Promise<ModelLibrary> {
    const loader = new GLTFLoader();
    const finishes = new Map<string, Finish>([
      ...names.matte.map((name) => [name, 'matte'] as const),
      ...names.metal.map((name) => [name, 'metal'] as const),
    ]);
    const entries = [...finishes.keys()].map(async (name) => {
      const file = await loader.loadAsync(`models/${name}.glb`).catch(() => {
        throw new AssetError(`Could not load assets/models/${name}.glb`);
      });
      return [name, file.scene as Object3D] as const;
    });
    return new ModelLibrary(new Map(await Promise.all(entries)), finishes);
  }

  /** Makes a new copy with its own materials, so it can flash by itself. */
  create(name: string): Object3D {
    const model = this.models.get(name);
    if (!model) throw new AssetError(`The model "${name}" is not loaded`);
    return copyModel(model);
  }

  /**
   * Like `create`, but only its rotors can move. Everything else is joined, to draw it faster.
   * `pose` can turn its parts before that.
   */
  createStill(name: string, pose?: (model: Object3D, name: string) => void): Object3D {
    const key = pose ? `${name}, posed` : name;
    let still = this.stillModels.get(key);
    if (!still) {
      const model = this.create(name);
      pose?.(model, name);
      still = joinGroups(model);
      this.stillModels.set(key, still);
    }
    return copyModel(still);
  }

  applySettings(settings: Readonly<SettingsData>): void {
    for (const texture of this.textures) {
      texture.magFilter = settings.crispTextures ? NearestFilter : LinearFilter;
      texture.needsUpdate = true;
    }
  }

  /** Blockbench exports realistic materials. The game uses its own ones. */
  private useGameMaterial(mesh: Mesh, finish: Finish): void {
    const { map } = mesh.material as MeshStandardMaterial;
    const glows = mesh.name.startsWith(GLOW_PREFIX);
    if (glows) {
      mesh.material = new MeshBasicMaterial({ map, fog: false });
      makeGlow(mesh);
    } else if (finish === 'metal' && !mesh.name.startsWith(MATTE_PREFIX)) {
      mesh.material = createMetal(map);
      // Other shapes than boxes are already round where they should be.
      if (mesh.geometry.attributes.position.count === BOX_POINTS) roundOff(mesh.geometry);
    } else {
      mesh.material = new MeshLambertMaterial({ map });
    }
    mesh.castShadow = !glows;
    if (map) this.textures.add(map);
  }
}

function copyModel(model: Object3D): Object3D {
  const copy = model.clone(true);
  copy.traverse((part) => {
    if (part instanceof Mesh) part.material = part.material.clone();
  });
  return copy;
}

/** The materials of everything in a part that is made of light. */
export function lightsOf(part: Object3D): MeshBasicMaterial[] {
  const lights: MeshBasicMaterial[] = [];
  part.traverse((each) => {
    if (each instanceof Mesh && each.material instanceof MeshBasicMaterial) lights.push(each.material);
  });
  return lights;
}

/** All groups whose name starts with "rotor". */
export function findRotors(model: Object3D): Object3D[] {
  const rotors: Object3D[] = [];
  model.traverse((part) => {
    if (part.name.startsWith('rotor') && !(part instanceof Mesh)) rotors.push(part);
  });
  return rotors;
}

/** Takes all boxes out of their groups and joins them. Rotors stay apart, so they can spin. */
function joinGroups(model: Object3D): Object3D {
  const rotors = findRotors(model);
  for (const rotor of rotors) model.attach(rotor).remove(rotor);
  const boxes: Mesh[] = [];
  model.traverse((part) => {
    if (part instanceof Mesh) boxes.push(part);
  });
  for (const box of boxes) model.attach(box);
  model.clear();
  if (boxes.length > 0) model.add(...boxes);
  joinBoxes(model);
  if (rotors.length > 0) model.add(...rotors);
  return model;
}

/**
 * Joins the boxes of each group that look the same. They always move together, and drawing
 * one big shape is much faster than drawing many small ones.
 */
function joinBoxes(group: Object3D): void {
  const alike = new Map<string, Mesh[]>();
  for (const child of [...group.children]) {
    if (!(child instanceof Mesh) || child.children.length > 0) {
      joinBoxes(child);
      continue;
    }
    const { type, map } = child.material as MeshLambertMaterial;
    const look = `${type} ${map?.uuid}`;
    alike.set(look, [...(alike.get(look) ?? []), child]);
  }
  for (const [first, ...others] of alike.values()) {
    if (others.length === 0) continue;
    const shapes = [first, ...others].map((mesh) => {
      mesh.updateMatrix();
      return mesh.geometry.clone().applyMatrix4(mesh.matrix);
    });
    const joined = mergeGeometries(shapes);
    if (!joined) continue; // Different kinds of shapes stay separate.
    first.geometry = joined;
    first.position.set(0, 0, 0);
    first.quaternion.identity();
    first.scale.set(1, 1, 1);
    group.remove(...others);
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
    if (!(part instanceof Mesh)) return;
    const { material } = part;
    if (material instanceof MeshLambertMaterial || material instanceof MeshStandardMaterial) {
      material.emissive.setScalar(amount);
    }
  });
}
