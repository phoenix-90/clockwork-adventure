import { BasicShadowMap, WebGLRenderer, type PerspectiveCamera, type Scene } from 'three';
import type { ImpactFrame } from '../combat/ImpactEffects';
import type { SettingsData } from '../core/Settings';

/** Draws the 3D picture, optionally at a low resolution enlarged to full size. */
export class Screen {
  private readonly renderer: WebGLRenderer;
  private resolution = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly camera: PerspectiveCamera,
  ) {
    this.renderer = new WebGLRenderer({ canvas });
    this.renderer.autoClear = false;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = BasicShadowMap;
    window.addEventListener('resize', () => this.resize());
  }

  applySettings(settings: Readonly<SettingsData>): void {
    this.resolution = settings.resolution;
    this.resize();
  }

  /** Draws the world, and the overlay in front of everything in it. */
  draw(world: Scene, overlay?: { scene: Scene; camera: PerspectiveCamera }): void {
    this.renderer.clear();
    this.renderer.render(world, this.camera);
    if (!overlay) return;
    overlay.camera.aspect = this.camera.aspect;
    overlay.camera.updateProjectionMatrix();
    this.renderer.clearDepth();
    this.renderer.render(overlay.scene, overlay.camera);
  }

  /** Turns the picture into hard black and white. The colours are in style.css. */
  showImpactFrame(frame: ImpactFrame): void {
    this.canvas.dataset.impact = frame;
  }

  private resize(): void {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const fullHeight = height * window.devicePixelRatio;
    const pictureHeight = Math.min(this.resolution || fullHeight, fullHeight);
    const pictureWidth = (pictureHeight * width) / height;

    this.renderer.setSize(Math.round(pictureWidth), Math.round(pictureHeight), false);
    this.canvas.style.imageRendering = pictureHeight < fullHeight ? 'pixelated' : 'auto';
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }
}
