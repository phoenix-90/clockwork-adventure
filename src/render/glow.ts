import {
  Color,
  HalfFloatType,
  LinearMipmapLinearFilter,
  MeshBasicMaterial,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type DepthTexture,
  type Object3D,
  type PerspectiveCamera,
  type Scene,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/** Things made of light are also in this layer. Everything is in layer 0. */
const GLOW_LAYER = 1;
/**
 * The light is blurred twice: a tight halo, and a wide soft one. The heights are in pixels.
 * Fewer pixels make a wider halo, and it stays equally wide at any picture resolution.
 */
const HALO_HEIGHTS = [150, 40];
const BLACK = new Color(0);

/** Fills the whole screen. `place` goes from 0 to 1 across it. */
export const SCREEN_VERTEX_SHADER = `
  varying vec2 place;
  void main() {
    place = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;
const BLUR_FRAGMENT_SHADER = `
  uniform sampler2D source;
  uniform vec2 pixel;
  varying vec2 place;
  void main() {
    vec3 light = texture2D(source, place).rgb * 0.16;
    for (int i = 1; i <= 5; i++) {
      float weight = 0.16 * exp(-float(i * i) / 12.5);
      light += texture2D(source, place + pixel * float(i)).rgb * weight;
      light += texture2D(source, place - pixel * float(i)).rgb * weight;
    }
    gl_FragColor = vec4(light, 1.0);
  }
`;

/** Marks an object and all its parts as made of light, so that they glow. */
export function makeGlow<T extends Object3D>(object: T): T {
  object.traverse(({ layers }) => layers.enable(GLOW_LAYER));
  return object;
}

/** Collects everything that is made of light, and blurs it into halos. */
export class GlowEffect {
  private readonly light: WebGLRenderTarget;
  private readonly halos = HALO_HEIGHTS.map(() => [createTarget(), createTarget()] as const);
  private readonly blurMaterial = new ShaderMaterial({
    vertexShader: SCREEN_VERTEX_SHADER,
    fragmentShader: BLUR_FRAGMENT_SHADER,
    uniforms: { source: { value: null }, pixel: { value: new Vector2() } },
    depthTest: false,
    depthWrite: false,
  });
  private readonly blurQuad = new FullScreenQuad(this.blurMaterial);
  private readonly shade = new MeshBasicMaterial({ color: BLACK, depthTest: false, depthWrite: false });

  /** `depth` belongs to the picture of the world. It hides light that is behind something. */
  constructor(
    private readonly renderer: WebGLRenderer,
    depth: DepthTexture,
  ) {
    this.light = createTarget();
    this.light.depthBuffer = true;
    this.light.depthTexture = depth;
    // Keeps thin, far lasers from flickering when they are shrunk to the size of a halo.
    this.light.texture.generateMipmaps = true;
    this.light.texture.minFilter = LinearMipmapLinearFilter;
  }

  /** The tight and the wide halo. */
  get textures(): Texture[] {
    return this.halos.map(([, finished]) => finished.texture);
  }

  setSize(width: number, height: number): void {
    this.light.setSize(width, height);
    this.halos.forEach((targets, i) => {
      const haloHeight = HALO_HEIGHTS[i];
      const haloWidth = Math.max(1, Math.round((haloHeight * width) / height));
      for (const target of targets) target.setSize(haloWidth, haloHeight);
    });
  }

  begin(): void {
    this.renderer.setRenderTarget(this.light);
    this.renderer.setClearColor(BLACK);
    this.renderer.clearColor();
  }

  /** Adds the light in a scene, right after the scene was drawn into the picture. */
  add(scene: Scene, camera: PerspectiveCamera): void {
    const { background, matrixWorldAutoUpdate } = scene;
    const { mask } = camera.layers;
    scene.background = null;
    scene.matrixWorldAutoUpdate = false;
    camera.layers.set(GLOW_LAYER);
    this.renderer.setRenderTarget(this.light);
    this.renderer.render(scene, camera);
    camera.layers.mask = mask;
    scene.matrixWorldAutoUpdate = matrixWorldAutoUpdate;
    scene.background = background;
  }

  /** Blocks the light that is behind a scene which is drawn in front of everything. */
  cover(scene: Scene, camera: PerspectiveCamera): void {
    scene.overrideMaterial = this.shade;
    this.renderer.setRenderTarget(this.light);
    this.renderer.render(scene, camera);
    scene.overrideMaterial = null;
  }

  /** Call when all light has been added. */
  finish(): void {
    let source = this.light;
    for (const [halfDone, finished] of this.halos) {
      this.blur(source, halfDone, new Vector2(1 / finished.width, 0));
      this.blur(halfDone, finished, new Vector2(0, 1 / finished.height));
      source = finished;
    }
  }

  private blur(from: WebGLRenderTarget, to: WebGLRenderTarget, pixel: Vector2): void {
    this.blurMaterial.uniforms.source.value = from.texture;
    this.blurMaterial.uniforms.pixel.value = pixel;
    this.renderer.setRenderTarget(to);
    this.blurQuad.render(this.renderer);
  }
}

/** Half floats keep dark, soft edges smooth. */
function createTarget(): WebGLRenderTarget {
  return new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
}
