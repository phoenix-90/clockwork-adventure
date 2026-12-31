import {
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshLambertMaterial,
  NearestFilter,
  NearestMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  type Texture,
} from 'three';
import { AssetError } from '../core/assets';
import type { SettingsData } from '../core/Settings';

/** The format of assets/data/materials.json. */
export type MaterialsData = Record<
  string,
  {
    texture: string;
    /** Size in metres that one copy of the texture covers. */
    tileSize: number;
    /** 0 (normal) to 1 (fully lit from within). */
    glow?: number;
    /** True for lights, which get a soft halo around them. */
    halo?: boolean;
    /** From 0 (invisible) to 1, for glass that you can look through. */
    opacity?: number;
    /** True for beams of light, whose shape says how strong they are at each point. */
    fades?: boolean;
    /** False for glass and the like, which lets the sun through. */
    castsShadow?: boolean;
  }
>;

/** All room materials by name. */
export class MaterialLibrary {
  private constructor(
    private readonly data: MaterialsData,
    private readonly materials: Map<string, MeshLambertMaterial>,
  ) {}

  static async load(data: MaterialsData): Promise<MaterialLibrary> {
    const loader = new TextureLoader();
    const entries = Object.entries(data).map(async ([name, entry]) => {
      const texture = await loader.loadAsync(entry.texture).catch(() => {
        throw new AssetError(`Could not load assets/${entry.texture} for material "${name}"`);
      });
      texture.wrapS = RepeatWrapping;
      texture.wrapT = RepeatWrapping;
      texture.repeat.setScalar(1 / entry.tileSize);
      texture.colorSpace = SRGBColorSpace;

      const material = new MeshLambertMaterial({ map: texture });
      if (entry.glow) {
        material.emissive.set(0xffffff);
        material.emissiveMap = texture;
        material.emissiveIntensity = entry.glow;
      }
      material.vertexColors = entry.fades ?? false;
      if (entry.opacity !== undefined) {
        material.transparent = true;
        material.opacity = entry.opacity;
        // Or it would hide the glass and the steam behind it.
        material.depthWrite = false;
      }
      return [name, material] as const;
    });
    return new MaterialLibrary(data, new Map(await Promise.all(entries)));
  }

  get(name: string): MeshLambertMaterial {
    const material = this.materials.get(name);
    if (!material) {
      const known = [...this.materials.keys()].join(', ');
      throw new AssetError(`Unknown material "${name}". Known materials: ${known}`);
    }
    return material;
  }

  hasHalo(name: string): boolean {
    return this.data[name]?.halo ?? false;
  }

  castsShadow(name: string): boolean {
    return this.data[name]?.castsShadow ?? true;
  }

  applySettings(settings: Readonly<SettingsData>): void {
    for (const material of this.materials.values()) {
      material.flatShading = settings.shapeDetail !== 'high';
      material.needsUpdate = true;
      if (material.map) setCrisp(material.map, settings.crispTextures);
    }
  }
}

function setCrisp(texture: Texture, crisp: boolean): void {
  texture.magFilter = crisp ? NearestFilter : LinearFilter;
  texture.minFilter = crisp ? NearestMipmapLinearFilter : LinearMipmapLinearFilter;
  texture.needsUpdate = true;
}
