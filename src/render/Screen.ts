import { BasicShadowMap, WebGLRenderer, type PerspectiveCamera, type Scene } from 'three';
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
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = BasicShadowMap;
    window.addEventListener('resize', () => this.resize());
  }

  applySettings(settings: Readonly<SettingsData>): void {
    this.resolution = settings.resolution;
    this.camera.fov = settings.fieldOfView;
    this.resize();
  }

  draw(scene: Scene): void {
    this.renderer.render(scene, this.camera);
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
