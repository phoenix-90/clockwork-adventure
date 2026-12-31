import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';
import type { LaserBolts } from '../combat/LaserBolts';
import { Enemy, SAFE_ZONE_DISTANCE, type EnemyTuning, type Prey } from './Enemy';

export interface DroneTuning extends EnemyTuning {
  speed: number;
  acceleration: number;
  /** It backs off when closer than the first distance, and follows beyond the second. */
  keepDistance: [near: number, far: number];
  /** Height above the middle of your body. */
  hoverHeight: number;
  /** Speed at which it circles around you. */
  strafeSpeed: number;
  shotDamage: number;
  shotRange: number;
  /** Seconds between shots, without the time to aim. */
  shotInterval: number;
  /** Its furnace and guns light up for this long before it shoots. */
  aimTime: number;
  boltSpeed: number;
  boltColor: string;
  /** How well it aims ahead of a moving player, from 0 (not at all) to 1 (perfectly). */
  lead: number;
}

/** Where the right gun turns, relative to the middle of the drone, and how far ahead its muzzle is. */
const GUN = new Vector3(0.39, -0.16, 0.01);
const GUN_LENGTH = 0.52;
/** How far the guns can turn down and up, in radians. */
const GUN_PITCH = [-1.1, 0.6] as const;
const WALL_CLEARANCE = 1.6;
/** Stays this far below ceilings, or their beams would hide you from it. */
const HEADROOM = 1.8;
const BODY_RADIUS = 0.8;
const STRAFE_TURN_SECONDS = 3.5;
const TURN_SPEED = 7;
/** How far it leans into its movement, in radians per m/s. */
const LEAN = 0.05;
const WORLD_UP = new Vector3(0, 1, 0);
const FEELERS = [
  new Vector3(1, 0, 0),
  new Vector3(-1, 0, 0),
  new Vector3(0, 1, 0),
  new Vector3(0, -1, 0),
  new Vector3(0, 0, 1),
  new Vector3(0, 0, -1),
];

/** A fragile flying machine that circles at a distance and shoots red lasers. */
export class Drone extends Enemy {
  /** Seconds it has been aiming, or null if it is not. */
  aimingFor: number | null = null;
  /** How far the guns point up, in radians. */
  gunPitch = 0;
  /** The gun that shot last: 1 is the right one, -1 the left one. */
  lastShot = { side: 1, age: Infinity };

  private readonly velocity = new Vector3();
  private yaw = 0;
  private strafeSide = 1;
  private strafeAge = 0;
  private shotWait = 0;

  constructor(
    home: Vector3,
    override readonly tuning: DroneTuning,
    battlefield: Battlefield,
    private readonly bolts: LaserBolts,
  ) {
    super(home, tuning, battlefield);
    this.reset();
  }

  get attack(): number {
    return this.tuning.shotDamage;
  }

  get middle(): Vector3 {
    return this.position.clone();
  }

  /** From 0 to 1 while it aims. */
  get aiming(): number {
    return this.aimingFor === null ? 0 : Math.min(1, this.aimingFor / this.tuning.aimTime);
  }

  get speed(): number {
    return this.velocity.length();
  }

  protected act(dt: number, prey: Prey): void {
    this.lastShot.age += dt;
    const inSight = this.hunting && this.canSee(prey.chest);
    const wish = this.hunting ? this.pursue(dt, prey.chest, inSight) : this.returnHome();
    this.avoidWalls(wish);
    this.fly(dt, wish);
    this.turn(dt, this.hunting ? prey.chest : null);
    this.turnGuns(dt, this.hunting ? prey.chest : null);
    this.shootAt(dt, prey, inSight);
  }

  protected override beHelpless(dt: number, _prey: Prey, towedAt: Vector3 | null): void {
    this.lastShot.age += dt;
    this.aimingFor = null;
    if (towedAt) {
      this.velocity.copy(towedAt);
      this.move(dt);
    } else {
      this.fly(dt, new Vector3());
    }
    this.turn(dt, null);
    this.turnGuns(dt, null);
  }

  protected goHome(): void {
    this.position.copy(this.home);
    this.velocity.set(0, 0, 0);
    this.rotation.identity();
    this.aimingFor = null;
    this.gunPitch = 0;
    this.lastShot.age = Infinity;
    this.shotWait = this.tuning.shotInterval;
  }

  protected knockBack(push: Vector3): void {
    this.velocity.add(push);
  }

  /** The speed it would like to have: not too close, not too far, always circling. */
  private pursue(dt: number, chest: Vector3, inSight: boolean): Vector3 {
    const { keepDistance, hoverHeight, speed, strafeSpeed } = this.tuning;
    const toPrey = chest.clone().sub(this.position);
    const distance = Math.hypot(toPrey.x, toPrey.z);
    const ahead = toPrey.clone().setY(0).normalize();
    const highest = this.spaceAbove() - HEADROOM;
    const climbTo = (height: number) =>
      MathUtils.clamp(Math.min(height, highest) * 2, -speed, speed);
    const climb = climbTo(toPrey.y + hoverHeight);
    // It looks over whatever is in the way.
    if (!inSight) return ahead.multiplyScalar(speed).setY(Math.max(climb, climbTo(speed * 0.2)));

    this.strafeAge += dt;
    if (this.strafeAge > STRAFE_TURN_SECONDS) {
      this.strafeAge = 0;
      this.strafeSide *= -1;
    }
    const [near, far] = keepDistance;
    const tooFar = Math.max(0, distance - far);
    const tooClose = Math.max(0, near - distance);
    const forward = MathUtils.clamp((tooFar - tooClose) * 2, -speed, speed);
    const sideways = new Vector3(-ahead.z, 0, ahead.x).multiplyScalar(strafeSpeed * this.strafeSide);
    return ahead.multiplyScalar(forward).add(sideways).setY(climb);
  }

  /** Metres to the next solid thing above it, as far as it matters for climbing. */
  private spaceAbove(): number {
    const reach = HEADROOM + this.tuning.speed;
    return this.battlefield.physics.raycast(this.position, WORLD_UP, reach)?.distance ?? reach;
  }

  private returnHome(): Vector3 {
    return this.home.clone().sub(this.position).clampLength(0, this.tuning.speed * 0.5);
  }

  private avoidWalls(wish: Vector3): void {
    for (const feeler of FEELERS) {
      const wall = this.battlefield.physics.raycast(this.position, feeler, WALL_CLEARANCE);
      if (!wall) continue;
      const urgency = 1 - wall.distance / WALL_CLEARANCE;
      wish.addScaledVector(feeler, -urgency * this.tuning.speed * 1.5);
    }
  }

  private fly(dt: number, wish: Vector3): void {
    const change = wish.sub(this.velocity).clampLength(0, this.tuning.acceleration * dt);
    this.velocity.add(change);
    this.move(dt);
  }

  private move(dt: number): void {
    const speed = this.velocity.length();
    if (speed < 0.001) return;
    const direction = this.velocity.clone().divideScalar(speed);
    const { physics, safeZones } = this.battlefield;
    const wall = physics.raycast(this.position, direction, speed * dt + BODY_RADIUS);
    // Slide along the wall instead of flying into it.
    if (wall) this.velocity.projectOnPlane(wall.normal);
    const next = this.position.clone().addScaledVector(this.velocity, dt);
    if (safeZones.contains(next, SAFE_ZONE_DISTANCE)) this.velocity.set(0, 0, 0);
    else this.position.copy(next);
  }

  private turn(dt: number, target: Vector3 | null): void {
    if (target) {
      const { x, z } = target.clone().sub(this.position);
      const wanted = Math.atan2(-x, -z);
      const difference = MathUtils.euclideanModulo(wanted - this.yaw + Math.PI, Math.PI * 2) - Math.PI;
      this.yaw += difference * (1 - Math.exp(-TURN_SPEED * dt));
    }
    const local = this.velocity.clone().applyAxisAngle(new Vector3(0, 1, 0), -this.yaw);
    const lean = new Euler(local.z * LEAN, this.yaw, -local.x * LEAN, 'YXZ');
    this.rotation.slerp(new Quaternion().setFromEuler(lean), 1 - Math.exp(-TURN_SPEED * dt));
  }

  private turnGuns(dt: number, target: Vector3 | null): void {
    let wanted = 0;
    if (target) {
      // The guns lean along with the body.
      const local = target.clone().sub(this.position).applyQuaternion(this.rotation.clone().invert());
      wanted = Math.atan2(local.y - GUN.y, Math.hypot(local.x, local.z));
    }
    this.gunPitch = MathUtils.damp(this.gunPitch, MathUtils.clamp(wanted, ...GUN_PITCH), TURN_SPEED, dt);
  }

  private shootAt(dt: number, prey: Prey, inSight: boolean): void {
    const canShoot = inSight && this.position.distanceTo(prey.chest) < this.tuning.shotRange;
    if (!canShoot) {
      this.aimingFor = null;
      return;
    }
    if (this.aimingFor === null) {
      this.shotWait -= dt;
      if (this.shotWait > 0) return;
      this.aimingFor = 0;
      this.battlefield.events.emit({ type: 'droneAims', point: this.middle });
    }
    this.aimingFor += dt;
    if (this.aimingFor >= this.tuning.aimTime) this.shoot(prey);
  }

  private shoot({ chest, velocity }: Prey): void {
    const { boltSpeed, boltColor, shotDamage, shotInterval, lead } = this.tuning;
    const side = -this.lastShot.side;
    const muzzle = new Vector3(0, Math.sin(this.gunPitch), -Math.cos(this.gunPitch)).multiplyScalar(GUN_LENGTH);
    muzzle.add(new Vector3(GUN.x * side, GUN.y, GUN.z));
    const origin = muzzle.applyQuaternion(this.rotation).add(this.position);
    const flightTime = origin.distanceTo(chest) / boltSpeed;
    const target = chest.clone().addScaledVector(velocity, flightTime * lead);
    this.bolts.shoot({
      origin,
      direction: target.sub(origin).normalize(),
      speed: boltSpeed,
      range: 60,
      strike: { damage: shotDamage, color: boltColor, knockback: 0 },
      hits: 'player',
    });
    this.battlefield.events.emit({ type: 'droneShoots', point: origin.clone() });
    this.aimingFor = null;
    this.lastShot = { side, age: 0 };
    this.shotWait = shotInterval * (0.8 + Math.random() * 0.4);
  }
}
