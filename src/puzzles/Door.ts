import { Box3, MathUtils, Vector3 } from 'three';
import type { CombatEvents } from '../combat/events';
import type { MovingBox, PhysicsWorld } from '../physics/PhysicsWorld';
import { centreOf, toVector, type DoorData } from '../world/roomData';
import type { DoorKey } from './DoorKey';
import { distanceToPlayer } from './playerReach';
import type { Switch } from './Switch';

/** Metres per second, up and down. */
const SPEED = 3;
/** The player's key opens the door from this distance. */
const KEY_REACH = 3;
/** An open door goes this much deeper into the wall, or its underside would flicker with the wall's. */
const HIDDEN_DEPTH = 0.02;

/** A solid box that slides up while its switches are on, its lock is open and its gatekeeper agrees. */
export class Door {
  private readonly box: MovingBox;
  /** Its middle and size while it is closed. */
  private readonly middle: Vector3;
  private readonly size: Vector3;
  private readonly doorway: Box3;
  private unlocked = false;
  private opening = false;
  /** How far it is up, in metres. */
  private raised = 0;
  private previousRaised = 0;

  constructor(
    readonly data: DoorData,
    readonly switches: readonly Switch[],
    readonly key: DoorKey | null,
    private readonly physics: PhysicsWorld,
    private readonly events: CombatEvents,
    /** Decides about the gates of an arena, and the door of a train. */
    private readonly mayOpen: () => boolean = () => true,
  ) {
    this.middle = centreOf(data.at, data.size[1]);
    this.size = toVector(data.size);
    this.doorway = new Box3().setFromCenterAndSize(this.middle, this.size);
    this.box = physics.addMovingBox(this.middle, this.size);
    this.reset();
  }

  /** Smoothed position of its middle for drawing, between the last two steps. */
  drawPosition(blend: number): Vector3 {
    return this.raisedBy(MathUtils.lerp(this.previousRaised, this.raised, blend));
  }

  step(dt: number, playerFeet: Vector3): void {
    if (this.key?.taken && distanceToPlayer(this.doorway, playerFeet) <= KEY_REACH) {
      this.unlocked = true;
    }
    const wanted = this.unlocked && this.switches.every(({ on }) => on) && this.mayOpen();
    const opening = wanted || this.wouldCrushSomebody();
    if (opening !== this.opening) {
      this.events.emit({ type: opening ? 'doorOpens' : 'doorCloses', point: this.middle.clone() });
    }
    this.opening = opening;
    this.slideTo(this.raised + (opening ? SPEED : -SPEED) * dt);
  }

  reset(): void {
    this.unlocked = this.key === null;
    // Only a gate of an arena or the door of a train can be open from the start.
    this.opening = this.unlocked && this.switches.length === 0 && this.mayOpen();
    this.slideTo(this.opening ? Infinity : 0);
    this.previousRaised = this.raised;
  }

  private wouldCrushSomebody(): boolean {
    return this.raised > 0 && this.physics.isOccupied(this.middle, this.size);
  }

  private slideTo(height: number): void {
    this.previousRaised = this.raised;
    this.raised = MathUtils.clamp(height, 0, this.size.y + HIDDEN_DEPTH);
    this.box.moveTo(this.raisedBy(this.raised));
  }

  private raisedBy(height: number): Vector3 {
    return this.middle.clone().setY(this.middle.y + height);
  }
}
