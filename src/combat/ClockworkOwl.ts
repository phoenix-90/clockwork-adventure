import { MathUtils, Vector3 } from 'three';
import type { Battlefield, Hittable, Landed } from './Battlefield';

export interface OwlTuning {
  damage: number;
  /** Seconds between two pecks. */
  interval: number;
  knockback: number;
  /** In m/s. */
  speed: number;
  /** It lets go of an enemy that is this far from you, in metres. */
  leash: number;
  color: string;
}

/** It circles this far from the enemy and above its middle, in metres, and this many radians per second. */
const CIRCLE = { out: 0.9, up: 0.55, speed: 2.4 };
/** How close it comes to peck, in metres, and the seconds of the dive before that. */
const PECK_OUT = 0.15;
const DIVE_SECONDS = 0.28;
/** So near to its place it can start to peck. */
const ARRIVED = 1.3;
/** On the way home it is this many times faster for each metre, so that it catches up with you. */
const HURRY = 3;
/** Further away than this it is simply back at once. */
const LOST = 80;
const HOME = 0.25;

/** The clockwork owl: it sits on your shoulder, and flies at the enemy that you hit last. */
export class ClockworkOwl {
  readonly position = new Vector3();
  private readonly previousPosition = new Vector3();
  /** Where it looks while it flies, in radians. */
  yaw = 0;
  /** True while it does not sit on your shoulder. */
  away = false;
  /** Seconds since its latest peck. */
  peckAge = Infinity;
  private target: Hittable | null = null;
  private untilPeck = 0;
  private angle = 0;

  constructor(
    private readonly tuning: OwlTuning,
    private readonly battlefield: Battlefield,
  ) {
    battlefield.onLanded.push((hit) => this.notice(hit));
  }

  get hunts(): boolean {
    return this.target !== null;
  }

  drawPosition(blend: number): Vector3 {
    return this.previousPosition.clone().lerp(this.position, blend);
  }

  /** `shoulder` is where it sits. Without the armor, or while you sit in the mech, it is not there. */
  step(dt: number, worn: boolean, shoulder: Vector3): void {
    this.previousPosition.copy(this.position);
    this.peckAge += dt;
    if (!worn) {
      this.sitDown(shoulder);
      return;
    }
    if (this.target && !this.mayHunt(this.target, shoulder)) this.target = null;
    if (this.target) this.hunt(dt, this.target);
    else this.goHome(dt, shoulder);
  }

  reset(): void {
    this.away = false;
    this.target = null;
    this.peckAge = Infinity;
  }

  /** Only what you do yourself counts, and not a turret or a fire that burns on. */
  private notice({ victim, strike }: Landed): void {
    if (strike.move === undefined || strike.move === 'turret' || strike.byMech) return;
    if (this.target !== victim) this.untilPeck = DIVE_SECONDS;
    this.target = victim;
  }

  private mayHunt(target: Hittable, shoulder: Vector3): boolean {
    return target.alive && !this.battlefield.playerIsSafe && target.hitBox.center.distanceTo(shoulder) < this.tuning.leash;
  }

  private hunt(dt: number, target: Hittable): void {
    const { events } = this.battlefield;
    if (!this.away) events.emit({ type: 'owlFlies', point: this.position.clone() });
    this.away = true;
    this.angle += CIRCLE.speed * dt;
    const { hitBox } = target;
    const out = new Vector3(Math.sin(this.angle), 0, Math.cos(this.angle));
    // From far outside, so that this is on the skin of big enemies too.
    const skin = hitBox.nearestPointTo(hitBox.center.clone().addScaledVector(out, 20));
    const circle = skin.clone().addScaledVector(out, CIRCLE.out).setY(skin.y + CIRCLE.up);
    const dive = MathUtils.clamp(1 - this.untilPeck / DIVE_SECONDS, 0, 1);
    const place = circle.lerp(skin.clone().addScaledVector(out, PECK_OUT), dive);
    this.flyTo(place, this.tuning.speed * dt, hitBox.center);
    // Its wait goes on during the flight, but the dive only starts when it is there.
    const arrived = this.position.distanceTo(place) < ARRIVED;
    this.untilPeck = arrived ? this.untilPeck - dt : Math.max(DIVE_SECONDS, this.untilPeck - dt);
    if (this.untilPeck > 0) return;
    const { damage, interval, knockback, color } = this.tuning;
    this.untilPeck += interval;
    this.peckAge = 0;
    events.emit({ type: 'owlPecks', point: skin.clone() });
    this.battlefield.strike({ damage, knockback, color }, skin, out.clone().negate(), target, true);
  }

  private goHome(dt: number, shoulder: Vector3): void {
    if (!this.away) {
      this.sitDown(shoulder);
      return;
    }
    const distance = this.position.distanceTo(shoulder);
    this.flyTo(shoulder, Math.max(this.tuning.speed, distance * HURRY) * dt, shoulder);
    if (distance < LOST && this.position.distanceTo(shoulder) > HOME) return;
    this.sitDown(shoulder);
    this.battlefield.events.emit({ type: 'owlLands', point: shoulder.clone() });
  }

  private sitDown(shoulder: Vector3): void {
    this.away = false;
    this.target = null;
    this.position.copy(shoulder);
    this.previousPosition.copy(shoulder);
  }

  private flyTo(place: Vector3, furthest: number, looksAt: Vector3): void {
    const way = place.clone().sub(this.position);
    this.position.add(way.clampLength(0, furthest));
    const look = looksAt.clone().sub(this.position);
    if (Math.hypot(look.x, look.z) > 0.05) this.yaw = Math.atan2(-look.x, -look.z);
  }
}
