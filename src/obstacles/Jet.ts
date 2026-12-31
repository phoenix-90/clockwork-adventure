import { MathUtils, Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';
import { centreOf, toVector, type JetData } from '../world/roomData';
import { isInside, type Passenger } from './Passenger';

/** It shows for this many seconds that it is about to start. */
const WARNING = 0.7;
/** Staying in it hurts again after this many seconds. */
const HURTS_EVERY = 0.6;
/** How quickly wind speeds you up, in m/s². More than gravity, or it could not lift you. */
const WIND_FORCE = 70;
const DEFAULT_DAMAGE = 10;

/** Steam, wind or lasers in a box, all the time or on a beat. */
export class Jet {
  private readonly center: Vector3;
  private readonly size: Vector3;
  private readonly push: Vector3;
  private clock = 0;
  private hurtWait = 0;

  constructor(
    readonly data: JetData,
    private readonly battlefield: Battlefield,
  ) {
    this.center = centreOf(data.at, data.size[1]);
    this.size = toVector(data.size);
    this.push = toVector(data.push);
  }

  get on(): boolean {
    return this.beat < (this.data.on ?? Infinity);
  }

  /** From 0 to 1 while it is about to start. */
  get warning(): number {
    const { on = Infinity, off = 0 } = this.data;
    return this.on ? 0 : MathUtils.clamp((this.beat - (on + off - WARNING)) / WARNING, 0, 1);
  }

  step(dt: number, player: Passenger): void {
    const wasOn = this.on;
    this.clock += dt;
    this.hurtWait -= dt;
    if (!this.on) return;
    if (!wasOn) this.announce();
    if (!isInside(player.collisionBody, this.center, this.size)) return;
    if (this.data.kind === 'wind') this.blow(dt, player);
    else if (this.hurtWait <= 0) this.hurt(player);
  }

  reset(): void {
    this.clock = 0;
    this.hurtWait = 0;
  }

  private get beat(): number {
    const { on, off, delay = 0 } = this.data;
    if (on === undefined || off === undefined) return 0;
    return MathUtils.euclideanModulo(this.clock - delay, on + off);
  }

  private announce(): void {
    const { kind } = this.data;
    if (kind === 'steam') this.battlefield.events.emit({ type: 'steamBlows', point: this.center.clone() });
    if (kind === 'laser') this.battlefield.events.emit({ type: 'laserFires', point: this.center.clone() });
  }

  /** Speeds the player up until they are as fast as the wind. */
  private blow(dt: number, player: Passenger): void {
    // Feet hold on to the floor, so wind along it moves you like a belt instead.
    if (player.grounded && this.push.y === 0) {
      player.drift(this.push.clone().multiplyScalar(dt));
      return;
    }
    const speed = this.push.length();
    const direction = this.push.clone().divideScalar(speed);
    const missing = speed - player.velocity.dot(direction);
    if (missing > 0) player.push(direction.multiplyScalar(Math.min(missing, WIND_FORCE * dt)));
  }

  private hurt({ collisionBody }: Passenger): void {
    this.hurtWait = HURTS_EVERY;
    const { damage = DEFAULT_DAMAGE } = this.data;
    const middle = collisionBody.position.clone();
    middle.y += collisionBody.height / 2;
    const from = middle.clone().sub(this.push.clone().normalize());
    this.battlefield.hurtPlayer(damage, this.push.clone(), middle, from, false);
  }
}
