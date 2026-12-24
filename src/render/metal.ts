import {
  Color,
  DataTexture,
  DataUtils,
  EquirectangularReflectionMapping,
  HalfFloatType,
  LinearFilter,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  RGBAFormat,
  Vector3,
  type BufferGeometry,
  type Object3D,
  type Quaternion,
  type Texture,
} from 'three';

/** 0 is a mirror, 1 is dull. */
const ROUGHNESS = 0.22;
const METALNESS = 0.9;
const REFLECTION_STRENGTH = 1.6;
/** How round the faces of a box look. 0 is flat. */
const ROUNDNESS = 0.3;

const WIDTH = 128;
const HEIGHT = 64;
/** What the metal reflects. The numbers are brightness. */
const CEILING = new Color('#c9a07a').multiplyScalar(1.1);
const WALLS = new Color('#7a4a34').multiplyScalar(0.5);
const LAVA_GLOW = new Color('#ff7a26').multiplyScalar(0.9);
const LAMPS = new Color('#ffe2b8').multiplyScalar(9);
/** Rows of lamps around you, and where they hang: 0 is the horizon, 1 is straight up. */
const LAMP_COUNT = 5;
const LAMP_HEIGHTS = [0.28, 0.5] as const;

let surroundings: Texture | null = null;

/** Shiny metal in the colours of a texture. */
export function createMetal(map: Texture | null): MeshStandardMaterial {
  surroundings ??= paintSurroundings();
  return new MeshStandardMaterial({
    map,
    metalness: METALNESS,
    roughness: ROUGHNESS,
    envMap: surroundings,
    envMapIntensity: REFLECTION_STRENGTH,
  });
}

/** Finds the shiny materials of a model. */
export function findMetal(model: Object3D): MeshStandardMaterial[] {
  const found: MeshStandardMaterial[] = [];
  model.traverse((part) => {
    if (part instanceof Mesh && part.material instanceof MeshStandardMaterial) found.push(part.material);
  });
  return found;
}

/**
 * For things that are drawn in front of a camera that never turns: moves the reflections as
 * if that camera looked around with `view`.
 */
export function turnReflections(metal: readonly MeshStandardMaterial[], view: Quaternion): void {
  const surroundingsSeenFromView = view.clone().invert();
  for (const { envMapRotation } of metal) envMapRotation.setFromQuaternion(surroundingsSeenFromView);
}

/**
 * Makes the faces of a box catch the light as if they were slightly rounded. A flat face
 * reflects the same everywhere, but on a rounded one highlights move across it.
 */
export function roundOff(box: BufferGeometry): void {
  box.computeBoundingBox();
  const { boundingBox, attributes } = box;
  if (!boundingBox) return;
  const middle = boundingBox.getCenter(new Vector3());
  const half = boundingBox.getSize(new Vector3()).multiplyScalar(0.5).clampScalar(0.001, Infinity);
  const { position, normal } = attributes;
  for (let i = 0; i < position.count; i++) {
    const outwards = new Vector3().fromBufferAttribute(position, i).sub(middle).divide(half);
    const facing = new Vector3().fromBufferAttribute(normal, i);
    facing.addScaledVector(outwards.projectOnPlane(facing), ROUNDNESS).normalize();
    normal.setXYZ(i, facing.x, facing.y, facing.z);
  }
}

/**
 * Paints a simple hall for metal to reflect: dark walls, a lighter ceiling with bright lamps,
 * and a glow from below. The strong contrast is what makes metal glint when it moves.
 */
function paintSurroundings(): Texture {
  const pixels = new Uint16Array(WIDTH * HEIGHT * 4);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const color = colorTowards((x + 0.5) / WIDTH, ((y + 0.5) / HEIGHT) * 2 - 1);
      const channels = [color.r, color.g, color.b, 1].map((v) => DataUtils.toHalfFloat(v));
      pixels.set(channels, (y * WIDTH + x) * 4);
    }
  }
  const texture = new DataTexture(pixels, WIDTH, HEIGHT, RGBAFormat, HalfFloatType);
  texture.mapping = EquirectangularReflectionMapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** `around` goes once around you from 0 to 1. `height` is -1 below you and 1 above you. */
function colorTowards(around: number, height: number): Color {
  const [lowest, highest] = LAMP_HEIGHTS;
  const betweenLamps = (around * LAMP_COUNT) % 1 > 0.35;
  if (height > lowest && height < highest && !betweenLamps) return LAMPS;
  return height > 0
    ? WALLS.clone().lerp(CEILING, MathUtils.smoothstep(height, 0.1, 0.7))
    : WALLS.clone().lerp(LAVA_GLOW, MathUtils.smoothstep(-height, 0.2, 0.9));
}
