import { DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { Settings } from '../core/Settings';
import { BodyMotion } from '../player/BodyMotion';
import { PlayerRig } from '../player/PlayerRig';
import type { ModelLibrary } from '../render/ModelLibrary';
import { element } from './dom';

const WIDTH = 200;
const HEIGHT = 280;
/** Radians per second. */
const TURN_SPEED = 0.6;
const STANDING = { right: 0, forward: 0, climbing: 0, grounded: true, crouch: 0, sliding: false };
/** You see the face first. Models look towards -Z. */
const START_TURN = Math.PI - 0.5;

/** A picture of your character that turns around and follows the settings. */
export function createCharacterPreview(models: ModelLibrary, settings: Settings): HTMLElement {
  const canvas = element('canvas', 'character-preview');
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.setSize(WIDTH, HEIGHT);

  const rig = new PlayerRig(models);
  const motion = new BodyMotion(rig);
  const model = rig.group;
  model.rotation.y = START_TURN;
  const sun = new DirectionalLight('#ffe6c4', 2.6);
  sun.position.set(-2, 3, 4);
  const scene = new Scene();
  scene.add(model, sun, new HemisphereLight('#fff0dc', '#6b4a3a', 1.9));
  const camera = new PerspectiveCamera(28, WIDTH / HEIGHT, 0.1, 20);
  camera.position.set(0, 1.25, 4.3);
  camera.lookAt(0, 0.93, 0);
  settings.watch((values) => rig.applyLook(values));

  let last = performance.now();
  const draw = (now: number) => {
    requestAnimationFrame(draw);
    const seconds = Math.min(0.1, (now - last) / 1000);
    last = now;
    // Nothing to do while the menu is closed.
    if (canvas.offsetParent === null && !canvas.checkVisibility()) return;
    model.rotation.y += TURN_SPEED * seconds;
    motion.update({ ...STANDING, seconds }, 0);
    renderer.render(scene, camera);
  };
  requestAnimationFrame(draw);
  return canvas;
}
