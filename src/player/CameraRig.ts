import { PerspectiveCamera, Vector3 } from 'three';
import type { SettingsData } from '../core/Settings';
import type { CharacterBody, PhysicsWorld } from '../physics/PhysicsWorld';
import type { AimRay } from './GrapplingHook';

const RADIANS_PER_PIXEL = 0.0022;
const MAX_PITCH = Math.PI / 2 - 0.02;
/** Third person looks over the right shoulder. */
const SHOULDER_RIGHT = 0.6;
const SHOULDER_UP = 0.2;
/** Keeps the camera from touching walls. */
const WALL_GAP = 0.2;
/** Closer than this, the player model would fill the screen. */
const HIDE_MODEL_DISTANCE = 1;

/** The player's view, in first or third person. */
export class CameraRig {
  readonly camera = new PerspectiveCamera(80, 1, 0.05, 500);
  yaw = 0;
  pitch = 0;
  modelVisible = false;

  constructor(private readonly physics: PhysicsWorld) {
    this.camera.rotation.order = 'YXZ';
  }

  look(mouseX: number, mouseY: number, settings: Readonly<SettingsData>): void {
    const scale = RADIANS_PER_PIXEL * settings.mouseSensitivity;
    this.yaw -= mouseX * scale;
    this.pitch -= mouseY * scale * (settings.invertY ? -1 : 1);
    this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch));
  }

  face(yaw: number): void {
    this.yaw = yaw;
    this.pitch = 0;
  }

  follow(eyes: Vector3, settings: Readonly<SettingsData>, ignore: CharacterBody): void {
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    this.camera.position.copy(eyes);
    this.modelVisible = false;

    if (settings.view === 'third') {
      const shoulder = new Vector3(SHOULDER_RIGHT, SHOULDER_UP, 0);
      shoulder.applyAxisAngle(new Vector3(0, 1, 0), this.yaw);
      this.slide(shoulder, ignore);
      this.slide(this.direction().multiplyScalar(-settings.cameraDistance), ignore);
      this.modelVisible = this.camera.position.distanceTo(eyes) > HIDE_MODEL_DISTANCE;
    }
    this.camera.updateMatrixWorld();
  }

  /** The line from the camera through the crosshair. */
  aimRay(): AimRay {
    return { origin: this.camera.position.clone(), direction: this.direction() };
  }

  private direction(): Vector3 {
    return new Vector3(0, 0, -1).applyEuler(this.camera.rotation);
  }

  /** Moves the camera by `offset`, stopping before walls. */
  private slide(offset: Vector3, ignore: CharacterBody): void {
    const distance = offset.length();
    const direction = offset.clone().normalize();
    const hit = this.physics.raycast(this.camera.position, direction, distance + WALL_GAP, ignore);
    const free = hit ? Math.max(0, hit.distance - WALL_GAP) : distance;
    this.camera.position.addScaledVector(direction, free);
  }
}
