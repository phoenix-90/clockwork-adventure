import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import type { CameraPlace } from '../level/SceneCamera';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { Triple } from '../world/roomData';
import type { Mech } from './Mech';
import { placeAt, type Stunt } from './PilotPath';

const UP = new Vector3(0, 1, 0);
const WALL_GAP = 0.6;
/** The camera stays this far above the ground. */
const LOWEST = 0.45;
/** What it looks at while the pilot is still somewhere behind the mech. */
const CHEST: Triple = [0, 8.5, -3];
/** Where it stands, seen from the mech, for the way in: first far away, and closer for the somersault. */
const FAR: Triple = [-7.5, 5, -19];
const NEAR: Triple = [-6, 10.4, -12.4];
/** For the way out: up to the pilot in the chest, and then low in front of where they land. Seen from the landing. */
const BELOW: Triple = [3.4, 5.6, -2.2];
const CLOSE: Triple = [1.15, 0.72, -3.5];

/** Films how the pilot gets in and out, also for those who play in first person. */
export class PilotCamera {
  /** 1, or -1 if something is in the way on that side. */
  private side = 1;
  private filming = false;

  constructor(private readonly physics: PhysicsWorld) {}

  /** Null while nobody gets in or out. */
  film(mech: Mech, stunt: Stunt | null, blend: number): CameraPlace | null {
    const share = mech.filmShare(blend);
    if (share === null || !stunt) {
      this.filming = false;
      return null;
    }
    const kneeling = { position: mech.drawPosition(blend), yaw: mech.drawYaw(blend) };
    const chest = placeAt(kneeling, CHEST);
    if (!this.filming) {
      const free = (side: number) => this.isFree(chest, placeAt(kneeling, mirrored(mech.phase === 'boarding' ? FAR : [6, 1.5, -20], side)));
      this.side = !free(1) && free(-1) ? -1 : 1;
      this.filming = true;
    }
    const pilot = stunt.position.clone().add(new Vector3(0, 0.95, 0));
    const shot = mech.phase === 'boarding' ? this.wayIn(kneeling, chest, pilot) : this.wayOut(kneeling, mech, pilot);
    const position = this.keepFree(shot.look, shot.position);
    const rotation = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(position, shot.look, UP));
    return { position, rotation, fieldOfView: shot.fieldOfView, back: 1 - share };
  }

  private wayIn(mech: Pick<Stunt, 'position' | 'yaw'>, chest: Vector3, pilot: Vector3): Shot {
    // The higher the pilot is, the closer the camera comes.
    const height = MathUtils.smoothstep(pilot.y - mech.position.y, 1.5, 10.5);
    const from = new Vector3(...mirrored(FAR, this.side)).lerp(new Vector3(...mirrored(NEAR, this.side)), height);
    return { position: placeAt(mech, from.toArray()), look: pilot.clone().lerp(chest, 0.4 * (1 - height)), fieldOfView: MathUtils.lerp(56, 50, height) };
  }

  private wayOut(mech: Pick<Stunt, 'position' | 'yaw'>, { landing }: Mech, pilot: Vector3): Shot {
    const height = MathUtils.smoothstep(pilot.y - landing.y, 1.2, 9);
    const from = new Vector3(...mirrored(CLOSE, this.side)).lerp(new Vector3(...mirrored(BELOW, this.side)), height);
    // Higher than the middle of the pilot, so that you also see the mech behind them.
    const look = pilot.clone().add(new Vector3(0, 0.25 * (1 - height), 0));
    return { position: placeAt({ position: landing, yaw: mech.yaw }, from.toArray()), look, fieldOfView: MathUtils.lerp(52, 56, height) };
  }

  private isFree(from: Vector3, to: Vector3): boolean {
    const way = to.clone().sub(from);
    const distance = way.length();
    return !this.physics.raycast(from, way.divideScalar(distance), distance);
  }

  /** Closer if a wall is in the way, and never below the ground. */
  private keepFree(look: Vector3, wanted: Vector3): Vector3 {
    const way = wanted.clone().sub(look);
    const distance = way.length();
    way.divideScalar(distance);
    const hit = this.physics.raycast(look, way, distance + WALL_GAP);
    const place = look.clone().addScaledVector(way, hit ? Math.max(1.6, hit.distance - WALL_GAP) : distance);
    const ground = this.physics.raycast(place.clone().add(UP), UP.clone().negate(), 1 + LOWEST);
    if (ground && ground.distance > 0.01) place.y = Math.max(place.y, ground.point.y + LOWEST);
    return place;
  }
}

interface Shot {
  position: Vector3;
  look: Vector3;
  fieldOfView: number;
}

const mirrored = ([x, y, z]: Triple, side: number): Triple => [x * side, y, z];
