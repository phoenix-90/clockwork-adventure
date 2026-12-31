import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { recoilAt } from '../combat/recoil';
import { dampTurn } from '../core/angles';
import type { SettingsData } from '../core/Settings';
import type { CameraPlace } from '../level/SceneCamera';
import type { AimRay } from '../physics/aim';
import type { CharacterBody, PhysicsWorld } from '../physics/PhysicsWorld';

const RADIANS_PER_PIXEL = 0.0022;
const MAX_PITCH = Math.PI / 2 - 0.02;
/** Third person looks over the right shoulder. */
const SHOULDER_RIGHT = 0.6;
const SHOULDER_UP = 0.2;
/** How quickly the camera turns to someone it just locked on to, and how tightly it holds on later. */
const LOCK_SPEED = [9, 60] as const;
/** Very near, looking past the shoulder would turn the camera away too far. The largest sine of that angle. */
const MAX_SHOULDER_TURN = 0.5;
/** Keeps the camera from touching walls. */
const WALL_GAP = 0.2;
/** Closer than this, the player model would fill the screen. */
const HIDE_MODEL_DISTANCE = 1;
/** Nothing is close to the camera of the mech, and with a larger number far things do not flicker. */
const NEAR = 0.05;
const NEAR_IN_MECH = 0.4;
/** Far enough to see from one of the places around the open field to the next. */
const FAR = 1500;
/** The view gets wider by up to so many degrees when the mech is fast. */
const RUSH_DEGREES = 22;
/** The camera of the mech stays this far above the ground. */
const LOWEST = 1.6;
/** Largest turn of the camera when it shakes, in radians. */
const SHAKE_ANGLE = 0.035;

/** The scope of a weapon. */
export interface ScopeView {
  /** From 0 (not used) to 1 (at the eye). */
  raised: number;
  /** How many times larger things look when it is raised. */
  zoom: number;
}

/** The view from the mech. */
export interface MechSeat {
  eyes: Vector3;
  /** Where the camera is in third person, seen from the eyes. */
  offset: { back: number; right: number; up: number };
  /** The height of the ground. */
  ground: number;
  /** From 0 to 1: how much further it sees to the sides, because it is so fast. */
  rush: number;
}

/** The player's view, in first or third person. */
export class CameraRig {
  readonly camera = new PerspectiveCamera(80, 1, NEAR, FAR);
  yaw = 0;
  pitch = 0;
  modelVisible = false;
  private zoom = 1;
  /** How far the camera is moved to the right and up, to look over the shoulder. */
  private shoulder = { right: 0, up: 0 };
  /** The last recoil: its size in radians, its length and its age in seconds. */
  private recoil = { size: 0, time: 1, age: Infinity };

  constructor(private readonly physics: PhysicsWorld) {
    this.camera.rotation.order = 'YXZ';
  }

  look(mouseX: number, mouseY: number, settings: Readonly<SettingsData>): void {
    // Zoomed in, the same movement on screen needs a smaller turn.
    const scale = (RADIANS_PER_PIXEL * settings.mouseSensitivity) / this.zoom;
    this.yaw -= mouseX * scale;
    this.pitch -= mouseY * scale * (settings.invertY ? -1 : 1);
    this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch));
  }

  face(yaw: number): void {
    this.yaw = yaw;
    this.pitch = 0;
  }

  /** Turns so that the crosshair is on `target`. `grip` goes from 0 (softly) to 1 (tightly). */
  track(target: Vector3, eyes: Vector3, grip: number, seconds: number): void {
    const { right, up } = this.shoulder;
    const offset = target.clone().sub(eyes);
    const distance = Math.max(0.01, Math.hypot(offset.x, offset.z));
    // The camera is beside your eyes, so it has to turn a bit further.
    const sine = MathUtils.clamp(right / distance, -MAX_SHOULDER_TURN, MAX_SHOULDER_TURN);
    const yaw = Math.atan2(-offset.x, -offset.z) + Math.asin(sine);
    const pitch = Math.atan2(offset.y - up, distance * Math.sqrt(1 - sine ** 2));
    const speed = MathUtils.lerp(...LOCK_SPEED, grip);
    this.yaw = dampTurn(this.yaw, yaw, speed, seconds);
    this.pitch = MathUtils.clamp(MathUtils.damp(this.pitch, pitch, speed, seconds), -MAX_PITCH, MAX_PITCH);
  }

  /** Throws the view and the aim up for a moment. They come back by themselves. */
  kick(degrees: number, time: number): void {
    this.recoil = { size: MathUtils.degToRad(degrees), time, age: 0 };
  }

  /** Call for every picture. */
  settle(seconds: number): void {
    this.recoil.age += seconds;
  }

  /** Raising a scope moves the third person camera to the eyes. */
  follow(
    eyes: Vector3,
    settings: Readonly<SettingsData>,
    ignore: CharacterBody,
    scope: ScopeView,
  ): void {
    this.applyZoom(settings.fieldOfView, MathUtils.lerp(1, scope.zoom, scope.raised));
    this.camera.rotation.set(this.viewPitch, this.yaw, 0);
    this.camera.position.copy(eyes);
    this.modelVisible = false;
    this.shoulder = { right: 0, up: 0 };

    const back = 1 - scope.raised;
    if (settings.view === 'third' && back > 0) {
      const shoulder = new Vector3(SHOULDER_RIGHT * back, SHOULDER_UP * back, 0);
      shoulder.applyAxisAngle(new Vector3(0, 1, 0), this.yaw);
      this.slide(shoulder, ignore);
      const moved = this.camera.position.clone().sub(eyes);
      this.shoulder = { right: Math.hypot(moved.x, moved.z), up: moved.y };
      this.slide(this.direction().multiplyScalar(-settings.cameraDistance * back), ignore);
      this.modelVisible = this.camera.position.distanceTo(eyes) > HIDE_MODEL_DISTANCE;
    }
    this.camera.updateMatrixWorld();
  }

  /** Moves the view up into the mech. Call after `follow`, with null if you are not in it. */
  board(seat: MechSeat | null, settings: Readonly<SettingsData>, ignore: CharacterBody): void {
    const { camera } = this;
    camera.near = seat ? NEAR_IN_MECH : NEAR;
    if (!seat) return;
    camera.position.copy(seat.eyes);
    camera.fov += RUSH_DEGREES * seat.rush;
    camera.updateProjectionMatrix();
    if (settings.view === 'third') {
      const { back, right, up } = seat.offset;
      this.slide(new Vector3(right, up, 0).applyAxisAngle(new Vector3(0, 1, 0), this.yaw), ignore);
      const way = this.direction().multiplyScalar(-back);
      // Looking up, the camera comes closer instead of going below the ground.
      const room = camera.position.y - seat.ground - LOWEST;
      if (way.y < -room) way.multiplyScalar(room / -way.y);
      this.slide(way, ignore);
    }
    camera.updateMatrixWorld();
  }

  /** Turns the view softly in a direction. */
  turnTo(yaw: number, pitch: number, seconds: number): void {
    this.yaw = dampTurn(this.yaw, yaw, 3.5, seconds);
    this.pitch = MathUtils.damp(this.pitch, pitch, 3.5, seconds);
  }

  /** Turns the picture a little, without changing where you aim. Call after `follow`. */
  shake(amount: number): void {
    const angle = () => (Math.random() * 2 - 1) * SHAKE_ANGLE * amount / this.zoom;
    this.camera.rotation.set(this.viewPitch + angle(), this.yaw + angle(), angle() * 1.5);
    this.camera.updateMatrixWorld();
  }

  /** Nods, without changing where you aim. Radians, up is positive. Call after `shake`. */
  nod(angle: number): void {
    this.camera.rotation.x += angle / this.zoom;
    this.camera.updateMatrixWorld();
  }

  /** Shows the world from another place, for a cut scene. Call after everything else. */
  film({ position, rotation, fieldOfView, back }: CameraPlace, eyes: Vector3, shake: number): void {
    const { camera } = this;
    camera.position.lerpVectors(position, camera.position, back);
    camera.quaternion.slerpQuaternions(rotation, camera.quaternion.clone(), back);
    camera.fov = MathUtils.lerp(fieldOfView, camera.fov, back);
    camera.updateProjectionMatrix();
    const angle = () => (Math.random() * 2 - 1) * SHAKE_ANGLE * shake;
    camera.rotateX(angle()).rotateY(angle()).rotateZ(angle());
    camera.updateMatrixWorld();
    this.modelVisible = camera.position.distanceTo(eyes) > HIDE_MODEL_DISTANCE;
  }

  /** The line from the camera through the crosshair. */
  aimRay(): AimRay {
    return { origin: this.camera.position.clone(), direction: this.direction() };
  }

  /** Where you really look, with the recoil. */
  private get viewPitch(): number {
    const { size, time, age } = this.recoil;
    return Math.min(MAX_PITCH, this.pitch + size * recoilAt(age, time));
  }

  private direction(): Vector3 {
    const pitch = this.viewPitch;
    const flat = Math.cos(pitch);
    return new Vector3(
      -Math.sin(this.yaw) * flat,
      Math.sin(pitch),
      -Math.cos(this.yaw) * flat,
    );
  }

  private applyZoom(fieldOfView: number, zoom: number): void {
    const halfHeight = Math.tan(MathUtils.degToRad(fieldOfView) / 2) / zoom;
    this.zoom = zoom;
    this.camera.fov = MathUtils.radToDeg(Math.atan(halfHeight)) * 2;
    this.camera.updateProjectionMatrix();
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
