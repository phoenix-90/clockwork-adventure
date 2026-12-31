import { Box3, MathUtils, Vector3 } from 'three';
import type { CombatEvents } from '../combat/events';
import type { MovingBox, PhysicsWorld } from '../physics/PhysicsWorld';
import type { PlayerController } from '../player/PlayerController';
import { distanceToPlayer } from '../puzzles/playerReach';
import { centreOf, toVector, type ExitData } from '../world/roomData';

/** The door is this far in front of the middle of the light, in metres. */
export const DOOR_AHEAD = 0.7;
/** How thick it is with its cog. It slides into the wall, so the wall has to be thicker. */
export const DOOR_DEPTH = 0.4;
/** It opens when the player is this near and sees it. */
const OPENS_AT = 6;
/** Seconds until it is open. Short, because a sprint from there takes less than half a second. */
const TIME = 0.75;

/** The door to the next level, with the light behind it that takes you there. */
export class ExitDoor {
  private readonly light: Box3;
  private readonly doorway: Box3;
  /** Right in front of the door. Whoever sees this place sees the door. */
  private readonly front: Vector3;
  private readonly box: MovingBox;
  private opening = false;
  private share = 0;
  private previousShare = 0;

  constructor(
    readonly data: ExitData,
    private readonly physics: PhysicsWorld,
    private readonly events: CombatEvents,
    /** False while a boss still has to be destroyed. */
    private readonly mayOpen: () => boolean,
  ) {
    const { at, size, turn = 0 } = data;
    const [width, height] = size;
    const middle = centreOf(at, height);
    const ahead = new Vector3(0, 0, 1).applyAxisAngle(new Vector3(0, 1, 0), MathUtils.degToRad(turn));
    const doorMiddle = middle.clone().addScaledVector(ahead, DOOR_AHEAD);
    const doorSize = new Vector3(width, height, DOOR_DEPTH);
    this.light = new Box3().setFromCenterAndSize(middle, toVector(size));
    this.doorway = new Box3().setFromCenterAndSize(doorMiddle, doorSize);
    this.front = doorMiddle.clone().addScaledVector(ahead, DOOR_DEPTH);
    this.box = physics.addMovingBox(doorMiddle, doorSize);
  }

  /** How far it is open for drawing, from 0 to 1, between the last two steps. */
  drawShare(blend: number): number {
    return MathUtils.lerp(this.previousShare, this.share, blend);
  }

  /** True while the player is in the light behind the door. */
  isEntered(playerFeet: Vector3): boolean {
    return this.mayOpen() && distanceToPlayer(this.light, playerFeet) === 0;
  }

  step(dt: number, player: Pick<PlayerController, 'position' | 'eyes'>): void {
    const near = this.mayOpen() && distanceToPlayer(this.doorway, player.position) <= OPENS_AT;
    const opening = near && (this.opening || this.isSeenFrom(player.eyes));
    if (opening !== this.opening) {
      this.events.emit({ type: opening ? 'doorOpens' : 'doorCloses', point: this.front.clone() });
    }
    this.opening = opening;
    this.previousShare = this.share;
    this.share = MathUtils.clamp(this.share + (opening ? dt : -dt) / TIME, 0, 1);
    // Nobody is held up by a door that is already opening.
    this.box.setSolid(!opening && this.share === 0);
  }

  reset(): void {
    this.opening = false;
    this.share = 0;
    this.previousShare = 0;
    this.box.setSolid(true);
  }

  /** Behind another door that is still shut, it waits, so that you do not miss how it opens. */
  private isSeenFrom(eyes: Vector3): boolean {
    const way = this.front.clone().sub(eyes);
    const distance = way.length();
    return distance < 0.01 || !this.physics.raycast(eyes, way.normalize(), distance);
  }
}
