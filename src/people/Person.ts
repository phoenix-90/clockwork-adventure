import { MathUtils, Vector3 } from 'three';
import { dampTurn } from '../core/angles';
import { toVector, type PersonPlacement } from '../world/roomData';
import type { PersonData } from './peopleData';

/** They look at you if you are nearer than this, in metres, and turn around to you while you talk. */
const NOTICES = 6;
const TURN_SPEED = 6;
/** They duck when the mech moves nearer than this, or comes down there. */
const FEARS = 20;
const DUCKS_FOR = 0.9;

/** What makes them duck. */
export interface Danger {
  position: Vector3;
  moves: boolean;
}

/** Somebody who stands around and talks. Nothing can hurt them. */
export class Person {
  readonly position: Vector3;
  /** Where they look when nobody is there. */
  readonly homeYaw: number;
  yaw: number;
  /** From 0 to 1: how far they duck. */
  duck = 0;
  talks = false;
  /** Where the head turns to, or null. */
  looksAt: Vector3 | null = null;
  /** How often you talked to them. */
  private talked = 0;
  private scared = 0;

  constructor(
    readonly placement: PersonPlacement,
    readonly data: PersonData,
  ) {
    this.position = toVector(placement.at);
    // At 0 they look to the start, like targets, but models look the other way.
    this.homeYaw = MathUtils.degToRad((placement.turn ?? 0) + 180);
    this.yaw = this.homeYaw;
  }

  get id(): string {
    return this.placement.who;
  }

  /** The middle of the face. */
  get face(): Vector3 {
    return this.position.clone().setY(this.position.y + 1.6 * (this.data.look.size ?? 1));
  }

  /** Metres to the player, or infinite if they are not on the same floor. */
  distanceTo(feet: Vector3): number {
    return Math.abs(feet.y - this.position.y) > 2 ? Infinity : Math.hypot(feet.x - this.position.x, feet.z - this.position.z);
  }

  /** What they say this time. `isDone` is true once the quest of their place is done. */
  nextTalk(isDone: boolean): string[] {
    const { says = [], after } = this.data;
    const talks = isDone && after ? [after, ...says] : says;
    return talks[this.talked++ % talks.length];
  }

  /** `player` is where the eyes of the player are, or null while they are in the mech. */
  step(dt: number, player: Vector3 | null, danger: Danger | null): void {
    const near = danger !== null && danger.moves && danger.position.distanceTo(this.position) < FEARS;
    this.scared = near ? DUCKS_FOR : Math.max(0, this.scared - dt);
    this.duck = MathUtils.damp(this.duck, this.scared > 0 ? 1 : 0, 9, dt);
    const sees = player !== null && player.distanceTo(this.position) < NOTICES;
    this.looksAt = sees ? player.clone() : null;
    const wanted = sees && this.talks ? Math.atan2(this.position.x - player.x, this.position.z - player.z) : this.homeYaw;
    this.yaw = dampTurn(this.yaw, wanted, TURN_SPEED, dt);
  }
}
