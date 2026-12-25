import {
  BasicShadowMap,
  DepthTexture,
  HalfFloatType,
  NearestFilter,
  ShaderMaterial,
  WebGLRenderer,
  WebGLRenderTarget,
  type PerspectiveCamera,
  type Scene,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import type { ImpactFrame } from '../combat/ImpactEffects';
import type { SettingsData } from '../core/Settings';
import { GlowEffect, SCREEN_VERTEX_SHADER } from './glow';

/** How bright the tight and the wide halo around light are. */
const HALO_STRENGTHS = [1.8, 1.4];

/** Halos come close to `BRIGHTEST` but never pass it, so big lights do not blind you. */
const FINAL_FRAGMENT_SHADER = `
  uniform sampler2D picture;
  uniform sampler2D tightHalo;
  uniform sampler2D wideHalo;
  uniform vec2 strengths;
  const float BRIGHTEST = 0.32;
  varying vec2 place;
  void main() {
    vec3 color = texture2D(picture, place).rgb;
    vec3 halo = texture2D(tightHalo, place).rgb * strengths.x;
    halo += texture2D(wideHalo, place).rgb * strengths.y;
    color += BRIGHTEST * (1.0 - exp(-halo / BRIGHTEST));
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

/** Something to draw, and from where. */
export interface View {
  scene: Scene;
  camera: PerspectiveCamera;
}

/** Draws the 3D picture, optionally at a low resolution enlarged to full size. */
export class Screen {
  private readonly renderer: WebGLRenderer;
  /** The world is drawn into this first. Then the glow is added on the way to the screen. */
  private readonly picture: WebGLRenderTarget;
  private readonly glow: GlowEffect;
  private readonly finalMaterial: ShaderMaterial;
  private readonly finalQuad: FullScreenQuad;
  private resolution = 0;
  private glowWanted = true;
  private impactFrame: ImpactFrame = 'none';

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas });
    this.renderer.autoClear = false;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = BasicShadowMap;

    const depthTexture = new DepthTexture(1, 1);
    this.picture = new WebGLRenderTarget(1, 1, {
      type: HalfFloatType,
      minFilter: NearestFilter,
      magFilter: NearestFilter,
      depthTexture,
    });
    this.glow = new GlowEffect(this.renderer, depthTexture);
    const [tightHalo, wideHalo] = this.glow.textures;
    this.finalMaterial = new ShaderMaterial({
      vertexShader: SCREEN_VERTEX_SHADER,
      fragmentShader: FINAL_FRAGMENT_SHADER,
      uniforms: {
        picture: { value: this.picture.texture },
        tightHalo: { value: tightHalo },
        wideHalo: { value: wideHalo },
        strengths: { value: HALO_STRENGTHS },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.finalQuad = new FullScreenQuad(this.finalMaterial);
    window.addEventListener('resize', () => this.resize());
  }

  applySettings(settings: Readonly<SettingsData>): void {
    this.resolution = settings.resolution;
    this.glowWanted = settings.glow;
    this.resize();
  }

  /** The width of the screen divided by its height. */
  get aspect(): number {
    return Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight);
  }

  /** Draws the world, and the overlay in front of everything in it. */
  draw(world: View, overlay?: View): void {
    const { renderer, picture, glow } = this;
    for (const camera of [world.camera, overlay?.camera]) {
      if (!camera) continue;
      camera.aspect = this.aspect;
      camera.updateProjectionMatrix();
    }
    // Halos would smear the hard black and white of impact frames.
    const glowing = this.glowWanted && this.impactFrame === 'none';

    renderer.setRenderTarget(picture);
    renderer.clear();
    renderer.render(world.scene, world.camera);
    if (glowing) {
      glow.begin();
      glow.add(world.scene, world.camera);
    }
    if (overlay) {
      renderer.setRenderTarget(picture);
      renderer.clearDepth();
      renderer.render(overlay.scene, overlay.camera);
      if (glowing) {
        glow.cover(overlay.scene, overlay.camera);
        glow.add(overlay.scene, overlay.camera);
      }
    }
    if (glowing) glow.finish();

    this.finalMaterial.uniforms.strengths.value = glowing ? HALO_STRENGTHS : [0, 0];
    renderer.setRenderTarget(null);
    this.finalQuad.render(renderer);
  }

  /** Turns the next picture into hard black and white. The colours are in style.css. */
  showImpactFrame(frame: ImpactFrame): void {
    this.impactFrame = frame;
    this.canvas.dataset.impact = frame;
  }

  private resize(): void {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const fullHeight = height * window.devicePixelRatio;
    const pictureHeight = Math.max(1, Math.round(Math.min(this.resolution || fullHeight, fullHeight)));
    const pictureWidth = Math.max(1, Math.round((pictureHeight * width) / height));

    this.renderer.setSize(pictureWidth, pictureHeight, false);
    this.picture.setSize(pictureWidth, pictureHeight);
    this.glow.setSize(pictureWidth, pictureHeight);
    this.canvas.style.imageRendering = pictureHeight < fullHeight ? 'pixelated' : 'auto';
  }
}
