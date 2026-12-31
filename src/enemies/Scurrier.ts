import { MathUtils, Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';
import type { RayHit } from '../physics/PhysicsWorld';
import { SAFE_ZONE_DISTANCE, type Prey } from './Enemy';
import { Flight, leapVelocity } from './Flight';
import { Walker, type WalkerTuning } from './Walker';

/** A jump at you, with a bite if it gets there. */
export interface BiteTuning {
  damage: number;
  /** It jumps from within this distance. */
  range: number;
  windup: number;
  push: number;
  /** Seconds until the next one. */
  wait: number;
}

const TURN_SPEED = 12;
/** From its middle to yours when it bites. */
const BITE_REACH = 0.85;
/** It bounces off you with this speed, in m/s: back and up. */
const BOUNCE = [3, 3.5] as const;
/** It looks for things in its way at these heights above its feet, so that it does not get between the bars of a railing. */
const PROBES = [0.15, 0.45, 0.54];
/** If it did not get this far in some seconds, it is stuck and hops. */
const STUCK = { distance: 0.3, seconds: 0.7, forwards: 3.5, up: 6.5 };
/** It sees a wall in its way from this far, and then runs along it for at least so many seconds. */
const WALL_AHEAD = 1.1;
const WALL_SECONDS = 0.35;
/** It remembers for this long, in seconds, which way around a wall it chose. */
const HAND_SECONDS = 3;
const BODY_RADIUS = 0.4;
const PUSH_SHARE = 0.6;

/** A small enemy that runs over the floor, finds its way around things, and jumps at you. The hook can pull it along. */
export abstract class Scurrier extends Walker {
  protected biteWait = 0;
  protected flight: Flight | null = null;
  private hasBitten = false;
  /** The way along a wall that it follows, and for how much longer. */
  private readonly alongWall = new Vector3();
  private wallFor = 0;
  /** On which side of it the wall is, 1 or -1, and for how long it still remembers that. */
  private hand = 1;
  private handFor = 0;
  /** Where it was some moments ago, to notice that it is stuck. */
  private readonly wasAt = new Vector3();
  private wasAtAge = 0;

  constructor(home: Vector3, tuning: WalkerTuning, battlefield: Battlefield, private readonly dangerHeight: number, turnAtHome = 0) {
    super(home, tuning, battlefield, turnAtHome);
  }

  /** It is in the air now without having wanted that. */
  protected abstract startFalling(): void;
  /** It is back on the floor. */
  protected abstract land(): void;
  /** While the hook pulls it. By then it falls already. */
  protected whileHelpless(_dt: number): void {}

  /** The hook pulls it along. When it lets go, it drops to the ground. */
  protected override beHelpless(dt: number, _prey: Prey, towedAt: Vector3 | null): void {
    this.whileHelpless(dt);
    if (towedAt) {
      this.startFalling();
      this.drift(dt, towedAt.clone());
      // It does not take the speed along, or it would fly past you.
      this.startFlight(new Vector3());
    } else if (this.flight) {
      this.fly(dt);
    } else {
      this.slideOn(dt);
    }
  }

  protected override goHome(): void {
    super.goHome();
    this.flight = null;
    this.biteWait = 0;
    this.wallFor = 0;
    this.handFor = 0;
    this.startRunning();
  }

  protected override knockBack(push: Vector3): void {
    if (this.flight) this.flight.velocity.addScaledVector(push, PUSH_SHARE);
    else super.knockBack(push);
  }

  /** Call when it begins to run. Standing still before that does not mean that it was stuck. */
  protected startRunning(): void {
    this.wasAtAge = 0;
    this.wasAt.copy(this.position);
  }

  /** Gets past whatever is in the way. Returns false if nothing is, and then it can run where it likes. */
  protected getPast(dt: number, way: Vector3): boolean {
    return this.hopsFree(dt, way) || this.followWall(dt, way);
  }

  /** Returns false if it cannot get any further. */
  protected run(dt: number, target: Vector3): boolean {
    const before = this.position.clone();
    if (!this.walkAround(dt, target)) return false;
    // It looks where it really goes, also around corners.
    this.turnTo(dt, this.position.clone().sub(before).multiplyScalar(100).add(this.position));
    return true;
  }

  protected returnHome(dt: number): void {
    if (this.atHome) return;
    const way = this.home.clone().sub(this.position).setY(0);
    if (!this.getPast(dt, way)) this.run(dt, this.home);
  }

  protected leapAt(target: Vector3, wait: number): void {
    this.startFlight(leapVelocity(this.middle, target));
    this.hasBitten = false;
    this.biteWait = wait * (0.8 + Math.random() * 0.4);
  }

  /** Bites if it has reached you, once in each jump. Returns true if it did. */
  protected biteOnce({ chest }: Prey, { damage, push }: BiteTuning): boolean {
    const { middle, battlefield, flight } = this;
    const way = chest.clone().sub(middle);
    if (this.hasBitten || !flight || way.length() > BITE_REACH) return false;
    if (battlefield.safeZones.findEdge(middle, way.clone().normalize(), way.length())) return false;
    this.hasBitten = true;
    const away = way.setY(0).lengthSq() > 0.001 ? way.normalize() : this.facing;
    battlefield.hurtPlayer(damage, away.clone().setY(0.3).normalize().multiplyScalar(push), chest, middle);
    const [back, up] = BOUNCE;
    flight.velocity.copy(away).multiplyScalar(-back).setY(up);
    return true;
  }

  protected fly(dt: number): void {
    const { flight } = this;
    if (!flight) return;
    const hit = flight.step(dt);
    this.placeMiddle(flight.position);
    if (hit && hit.normal.y > 0.5) {
      this.position.copy(hit.point);
      this.flight = null;
      this.land();
    } else if (hit) {
      // It drops down along a wall, and from a ceiling.
      flight.velocity.projectOnPlane(hit.normal);
    }
    if (this.position.y < this.dangerHeight) this.breakApart();
  }

  protected turnTo(dt: number, target: Vector3): void {
    this.turnBy(this.turnTowards(target) * (1 - Math.exp(-TURN_SPEED * dt)));
  }

  /** The nearest thing at any of the heights. */
  protected override wallAhead(ahead: Vector3, distance: number): RayHit | null {
    const { physics } = this.battlefield;
    const hits = PROBES.map((up) => physics.raycast(this.position.clone().setY(this.position.y + up), ahead, distance));
    return hits.reduce((nearest, hit) => (hit && (!nearest || hit.distance < nearest.distance) ? hit : nearest), null);
  }

  /** Jumps up when it gets nowhere, such as on the bar of a railing. Returns true if it did. */
  private hopsFree(dt: number, way: Vector3): boolean {
    this.wasAtAge += dt;
    if (this.wasAtAge < STUCK.seconds) return false;
    const stuck = this.position.distanceTo(this.wasAt) < STUCK.distance;
    this.wasAt.copy(this.position);
    this.wasAtAge = 0;
    if (!stuck) return false;
    this.startFlight(way.clone().setLength(STUCK.forwards).setY(STUCK.up));
    this.startFalling();
    return true;
  }

  /** Runs along a wall that is in the way, until it gets past it. Returns false if there is none. */
  private followWall(dt: number, way: Vector3): boolean {
    this.wallFor -= dt;
    this.handFor -= dt;
    const wall = way.lengthSq() < 0.01 ? null : this.wallAhead(way.clone().normalize(), Math.min(WALL_AHEAD, way.length()));
    if (wall && wall.distance > 0 && Math.abs(wall.normal.y) < 0.5) {
      const along = new Vector3(wall.normal.z, 0, -wall.normal.x).normalize();
      // At first it goes the shorter way. Then the wall stays on the same side of it, also around the end of the wall.
      if (this.handFor <= 0) this.hand = along.dot(way) < 0 ? -1 : 1;
      this.alongWall.copy(along).multiplyScalar(this.hand);
      this.wallFor = WALL_SECONDS;
      this.handFor = HAND_SECONDS;
    }
    if (this.wallFor <= 0) return false;
    // In a corner it turns back.
    if (this.wallAhead(this.alongWall, WALL_AHEAD) || !this.run(dt, this.position.clone().add(this.alongWall))) {
      this.alongWall.negate();
      this.hand *= -1;
    }
    return true;
  }

  private startFlight(velocity: Vector3): void {
    const { physics, safeZones } = this.battlefield;
    this.flight = new Flight(physics, this.middle, velocity, (point) => safeZones.contains(point, SAFE_ZONE_DISTANCE));
  }

  /** Moves without falling, and along walls. */
  private drift(dt: number, velocity: Vector3): void {
    const { physics, safeZones } = this.battlefield;
    const speed = velocity.length();
    if (speed < 0.001) return;
    const wall = physics.raycast(this.middle, velocity.clone().divideScalar(speed), speed * dt + BODY_RADIUS);
    if (wall) velocity.projectOnPlane(wall.normal);
    const next = this.position.clone().addScaledVector(velocity, dt);
    if (!safeZones.contains(next, SAFE_ZONE_DISTANCE)) this.position.copy(next);
  }

  private placeMiddle(middle: Vector3): void {
    this.position.copy(middle).setY(middle.y - this.middleHeight);
  }
}

/** A share from 0 to 1 of the time that something takes. */
export const shareOf = (age: number, seconds: number): number => MathUtils.clamp(age / seconds, 0, 1);
