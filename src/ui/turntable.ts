import { DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, WebGLRenderer, type Object3D } from 'three';
import { element } from './dom';

export interface TurntableSize {
  width: number;
  height: number;
  /** How far away the camera is, in metres. */
  distance: number;
}

/** Radians per second. */
const TURN_SPEED = 0.6;
/** You see the face first. Models look towards -Z. */
const START_TURN = Math.PI - 0.5;

/** A picture of a character that turns around. `move` is called for every picture while you can see it. */
export function createTurntable(model: Object3D, { width, height, distance }: TurntableSize, move: (seconds: number) => void): HTMLElement {
  const canvas = element('canvas', 'character-preview');
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.setSize(width, height);

  model.rotation.y = START_TURN;
  const sun = new DirectionalLight('#ffe6c4', 2.6);
  sun.position.set(-2, 3, 4);
  const scene = new Scene();
  scene.add(model, sun, new HemisphereLight('#fff0dc', '#6b4a3a', 1.9));
  const camera = new PerspectiveCamera(28, width / height, 0.1, 20);
  camera.position.set(0, 1.25, distance);
  camera.lookAt(0, 0.93, 0);

  let last = performance.now();
  const draw = (now: number) => {
    requestAnimationFrame(draw);
    const seconds = Math.min(0.1, (now - last) / 1000);
    last = now;
    // Nothing to do while the menu is closed.
    if (canvas.offsetParent === null && !canvas.checkVisibility()) return;
    model.rotation.y += TURN_SPEED * seconds;
    move(seconds);
    renderer.render(scene, camera);
  };
  requestAnimationFrame(draw);
  return canvas;
}
