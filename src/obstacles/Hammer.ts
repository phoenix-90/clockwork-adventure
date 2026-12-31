import { MathUtils, Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';
import type { HitBox } from '../physics/PhysicsWorld';
import { centreOf, toVector, type HammerData } from '../world/roomData';
import { isInside, type Passenger } from './Passenger';

/** Seconds that each part of its movement takes. The rest of the time it hangs still. */
const WARNING = 0.45;
const FALL = 0.14;
const REST = 0.45;
const LIFT = 0.9;
/** How fast it throws the player out, in m/s. */
const PUSH = 9;

/** A heavy block that slams down on a beat. It hurts whoever is under it, and is in the way while it is down. */
export class Hammer {
  private readonly box: HitBox;
  private readonly down: Vector3;
  private readonly size: Vector3;
  private readonly previous = new Vector3();
  private clock = 0;
  /** One slam hurts only once. */
  private hasHurt = false;

  constructor(
    readonly data: HammerData,
    private readonly battlefield: Battlefield,
  ) {
    this.down = centreOf(data.at, data.size[1]);
    this.size = toVector(data.size);
    // Soft, so that nobody gets stuck in it.
    this.box = battlefield.physics.addHitBox(this.size, true);
    this.reset();
  }

  drawPosition(blend: number): Vector3 {
    return this.previous.clone().lerp(this.box.center, blend);
  }

  /** From 0 to 1 while it is about to fall. */
  get warning(): number {
    const { every } = this.data;
    return MathUtils.clamp((this.beat - (every - WARNING - FALL)) / WARNING, 0, 1);
  }

  step(dt: number, player: Passenger): void {
    const before = this.beat;
    this.clock += dt;
    const slammed = this.beat < before;
    this.previous.copy(this.box.center);
    this.box.moveTo(this.placeAt(this.beat));
    if (slammed) this.battlefield.events.emit({ type: 'hammerSlams', point: this.down.clone() });

    const falling = this.beat > this.data.every - FALL || slammed;
    if (!falling) this.hasHurt = false;
    else if (!this.hasHurt && isInside(player.collisionBody, this.box.center, this.size)) this.hit(player);
  }

  reset(): void {
    this.clock = 0;
    this.hasHurt = false;
    this.box.moveTo(this.placeAt(this.beat));
    this.previous.copy(this.box.center);
  }

  /** Seconds since the last slam. */
  private get beat(): number {
    const { every, delay = 0 } = this.data;
    return MathUtils.euclideanModulo(this.clock - delay + REST + LIFT, every);
  }

  private placeAt(beat: number): Vector3 {
    const { every, rise } = this.data;
    const lifted = MathUtils.smoothstep(beat, REST, REST + LIFT);
    const fallen = MathUtils.clamp((beat - (every - FALL)) / FALL, 0, 1) ** 2;
    return this.down.clone().setY(this.down.y + rise * (lifted - fallen));
  }

  private hit(player: Passenger): void {
    this.hasHurt = true;
    const { center } = this.box;
    const away = player.collisionBody.position.clone().sub(center).setY(0);
    // Along the way that is shorter, so that you do not have to pass through it.
    if (Math.abs(away.x) / this.size.x > Math.abs(away.z) / this.size.z) away.z = 0;
    else away.x = 0;
    if (away.lengthSq() === 0) away.set(0, 0, 1);
    this.battlefield.hurtPlayer(this.data.damage, away.setLength(PUSH), player.collisionBody.position, center, false);
  }
}
