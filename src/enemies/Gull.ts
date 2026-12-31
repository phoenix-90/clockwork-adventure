import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';
import { turnBetween } from '../core/angles';
import type { HitShape } from '../physics/PhysicsWorld';
import { Enemy, SAFE_ZONE_DISTANCE, type EnemyMind, type EnemyTuning, type Prey } from './Enemy';

export interface GullTuning extends EnemyTuning {
  speed: number;
  acceleration: number;
  /** How it flies around its home while it has not seen you. */
  calm: { radius: number; speed: number };
  /** How it flies around you. The height is above the middle of your body. */
  circle: { radius: number; height: number };
  dive: {
    damage: number;
    /** It only dives from within this distance. */
    range: number;
    /** Seconds from the screech to the dive. */
    windup: number;
    speed: number;
    push: number;
    /** Seconds in which its beak is stuck when it missed you. This is the time to hit it. */
    stuck: number;
    /** Seconds until the next dive. */
    wait: number;
  };
}

type Mood = 'circling' | 'screeching' | 'diving' | 'stuck';

/** From its middle to the tip of its beak in the model. */
export const BEAK = 0.8;
/** This much of the beak is in the wood while it is stuck. */
const BEAK_IN_WOOD = 0.2;
const BODY_RADIUS = 0.6;
const WALL_CLEARANCE = 1.8;
/** It stops following you this long before the dive, so that a step aside helps. */
const LOCK_SECONDS = 0.2;
/** It has to be this far above you, or it would not dive. */
const LEAST_HEIGHT = 1.8;
/** From the middle of your body to your feet. */
const FEET = 1.2;
/** How it pulls up out of a dive, in m/s. */
const PULL_UP = 7;
/** Without seeing you, it goes this much higher than usual. */
const LOOKOUT = 4;
/** With less space than this above it, it is under something, and first has to get out. */
const ROOF = 5;
const TURN_SPEED = 7;
/** How far it leans into a curve, in radians for each radian that it still has to turn. */
const BANK = 0.7;
const DRAG = 5;
const UP = new Vector3(0, 1, 0);
const FEELERS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((way) => new Vector3(...way));

/** A bird of brass. It circles above you, screeches, and dives. When it misses, its beak is stuck in the planks. */
export class Gull extends Enemy {
  mood: Mood = 'circling';
  /** Seconds since the mood changed. */
  moodAge = 0;

  private readonly velocity = new Vector3();
  /** The way of its dive, with length 1. */
  private readonly direction = new Vector3(0, -1, 0);
  private yaw = 0;
  private diveWait = 0;
  private side = 1;

  constructor(
    home: Vector3,
    override readonly tuning: GullTuning,
    battlefield: Battlefield,
  ) {
    super(home, tuning, battlefield);
    this.reset();
  }

  get attack(): number {
    return this.tuning.dive.damage;
  }

  get middle(): Vector3 {
    return this.position.clone();
  }

  override get mind(): EnemyMind {
    return this.mood === 'stuck' && !this.shocked ? 'stunned' : super.mind;
  }

  /** From 0 to 1 while it screeches. */
  get winding(): number {
    return this.mood === 'screeching' ? Math.min(1, this.moodAge / this.tuning.dive.windup) : 0;
  }

  get speed(): number {
    return this.velocity.length();
  }

  protected act(dt: number, prey: Prey): void {
    this.moodAge += dt;
    this.diveWait -= dt;
    switch (this.mood) {
      case 'circling':
        this.circle(dt, prey);
        break;
      case 'screeching':
        this.screech(dt, prey);
        break;
      case 'diving':
        this.dive(dt, prey);
        break;
      case 'stuck':
        if (this.moodAge >= this.tuning.dive.stuck || !this.holdsOn()) this.pullUp();
    }
  }

  protected override beHelpless(dt: number, _prey: Prey, towedAt: Vector3 | null): void {
    if (this.mood !== 'circling') this.become('circling');
    this.diveWait = Math.max(this.diveWait, 1);
    if (towedAt) this.velocity.copy(towedAt);
    else this.velocity.multiplyScalar(Math.exp(-DRAG * dt));
    this.move(dt);
    this.lookAlong(dt, null);
  }

  protected goHome(): void {
    this.position.copy(this.home);
    this.velocity.set(0, 0, 0);
    this.rotation.identity();
    this.yaw = 0;
    this.diveWait = this.tuning.dive.wait / 2;
    this.become('circling');
  }

  /** With its beak in the wood, nothing moves it. */
  protected knockBack(push: Vector3): void {
    if (this.mood !== 'stuck' && this.mood !== 'diving') this.velocity.add(push);
  }

  /** A dive goes on, because it no longer steers then. */
  protected override loseSight(): void {
    if (this.mood === 'screeching') this.become('circling');
  }

  private become(mood: Mood): void {
    this.mood = mood;
    this.moodAge = 0;
  }

  private circle(dt: number, { chest }: Prey): void {
    const { speed, calm, circle, dive } = this.tuning;
    const inSight = this.hunting && this.canSee(chest);
    let wish: Vector3;
    if (!this.hunting) {
      wish = this.around(this.home, calm.radius, calm.speed);
    } else {
      const middle = chest.clone();
      middle.y += circle.height + (inSight ? 0 : LOOKOUT);
      wish = this.around(middle, circle.radius, speed);
      const isUnderRoof = !inSight && this.battlefield.physics.raycast(this.position, UP, ROOF) !== null;
      if (isUnderRoof) wish = this.position.clone().sub(chest).setY(0).normalize().multiplyScalar(speed);
    }
    this.avoidWalls(wish);
    this.fly(dt, wish);
    this.lookAlong(dt, this.velocity);

    const near = this.position.distanceTo(chest) < dive.range && this.position.y > chest.y + LEAST_HEIGHT;
    if (!inSight || !near || this.diveWait > 0) return;
    this.become('screeching');
    this.battlefield.events.emit({ type: 'gullScreeches', point: this.middle });
  }

  /** The speed that takes it around a place, always a little ahead of where it is. */
  private around(middle: Vector3, radius: number, speed: number): Vector3 {
    const { x, z } = this.position.clone().sub(middle);
    const angle = Math.atan2(z, x) + 0.6 * this.side;
    const next = new Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(radius).add(middle);
    return next.sub(this.position).setLength(speed);
  }

  private screech(dt: number, { chest }: Prey): void {
    if (!this.hunting || !this.canSee(chest)) {
      this.become('circling');
      return;
    }
    const { windup } = this.tuning.dive;
    this.fly(dt, new Vector3());
    if (this.moodAge < windup - LOCK_SECONDS) this.direction.copy(chest).sub(this.position).normalize();
    this.lookAlong(dt, this.direction);
    if (this.moodAge < windup) return;
    this.become('diving');
    this.battlefield.events.emit({ type: 'gullDives', point: this.middle });
  }

  private dive(dt: number, { chest }: Prey): void {
    const { speed, damage, push } = this.tuning.dive;
    const { direction, position, battlefield } = this;
    this.lookAlong(dt, direction, 3);
    const reach = speed * dt + BEAK;
    if (battlefield.safeZones.findEdge(position, direction, reach)) {
      this.pullUp();
      return;
    }
    const others = (hitBox: HitShape) => hitBox !== this.hitBox && battlefield.isAlive(hitBox);
    const hit = this.charmed
      ? battlefield.physics.raycast(position, direction, reach, undefined, 'enemies', others)
      : battlefield.physics.raycast(position, direction, reach, undefined, 'player');
    if (hit?.player || (hit?.hitBox && this.charmed)) {
      const away = direction.clone().setY(0).normalize().setY(0.5).normalize().multiplyScalar(push);
      battlefield.hurtPlayer(damage, away, hit.point, position.clone());
      this.pullUp();
      return;
    }
    if (hit) {
      position.copy(hit.point).addScaledVector(direction, BEAK_IN_WOOD - BEAK);
      this.velocity.set(0, 0, 0);
      this.setFacing(direction);
      this.become('stuck');
      battlefield.events.emit({ type: 'gullSticks', point: hit.point });
      return;
    }
    this.velocity.copy(direction).multiplyScalar(speed);
    position.addScaledVector(direction, speed * dt);
    // Past you there is only water.
    if (position.y < chest.y - FEET || this.moodAge * speed > this.tuning.dive.range * 1.5) this.pullUp();
  }

  private pullUp(): void {
    this.velocity.copy(this.direction).setY(0).multiplyScalar(PULL_UP).setY(PULL_UP);
    if (this.mood === 'stuck') this.velocity.set(0, PULL_UP, 0);
    this.diveWait = this.tuning.dive.wait * (0.8 + Math.random() * 0.4);
    this.side *= -1;
    this.become('circling');
  }

  /** False if the floor is gone, such as a raft that moved on. */
  private holdsOn(): boolean {
    return this.battlefield.physics.raycast(this.position, this.direction, BEAK + 0.1) !== null;
  }

  private avoidWalls(wish: Vector3): void {
    for (const feeler of FEELERS) {
      const wall = this.battlefield.physics.raycast(this.position, feeler, WALL_CLEARANCE);
      if (wall) wish.addScaledVector(feeler, -(1 - wall.distance / WALL_CLEARANCE) * this.tuning.speed * 1.5);
    }
  }

  private fly(dt: number, wish: Vector3): void {
    this.velocity.add(wish.sub(this.velocity).clampLength(0, this.tuning.acceleration * dt));
    this.move(dt);
  }

  private move(dt: number): void {
    const speed = this.velocity.length();
    if (speed < 0.001) return;
    const { physics, safeZones } = this.battlefield;
    const wall = physics.raycast(this.position, this.velocity.clone().divideScalar(speed), speed * dt + BODY_RADIUS);
    if (wall) this.velocity.projectOnPlane(wall.normal);
    const next = this.position.clone().addScaledVector(this.velocity, dt);
    if (safeZones.contains(next, SAFE_ZONE_DISTANCE)) this.velocity.set(0, 0, 0);
    else this.position.copy(next);
  }

  /** Turns towards a direction, or only levels out without one. */
  private lookAlong(dt: number, direction: Vector3 | null, quickness = 1): void {
    const share = 1 - Math.exp(-TURN_SPEED * quickness * dt);
    let [pitch, bank] = [0, 0];
    if (direction && Math.hypot(direction.x, direction.z) > 0.01) {
      const turn = turnBetween(this.yaw, Math.atan2(-direction.x, -direction.z));
      this.yaw += turn * share;
      pitch = Math.atan2(direction.y, Math.hypot(direction.x, direction.z));
      bank = MathUtils.clamp(turn * BANK, -0.8, 0.8);
    }
    this.rotation.slerp(new Quaternion().setFromEuler(new Euler(pitch, this.yaw, bank, 'YXZ')), share);
  }

  private setFacing({ x, y, z }: Vector3): void {
    if (Math.hypot(x, z) > 0.01) this.yaw = Math.atan2(-x, -z);
    this.rotation.setFromEuler(new Euler(Math.atan2(y, Math.hypot(x, z)), this.yaw, 0, 'YXZ'));
  }
}
