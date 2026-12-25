import { Box3, MathUtils, Vector3 } from 'three';
import { distanceToPlayer } from '../puzzles/playerReach';
import { centreOf, type StandData, type Triple } from '../world/roomData';

/** The space of a shop or a workbench. They only stand along walls, so `turn` goes in steps of 90 degrees. */
export function standBox({ at, turn = 0 }: StandData, [width, height, depth]: Triple): Box3 {
  const sideways = Math.abs(Math.sin(MathUtils.degToRad(turn))) > 0.5;
  return new Box3().setFromCenterAndSize(centreOf(at, height), new Vector3(sideways ? depth : width, height, sideways ? width : depth));
}

/** Things of one kind in a room that you use while you stand next to them. */
export class Stands {
  readonly boxes: readonly Box3[];

  constructor(
    readonly places: readonly StandData[],
    /** Width, height and depth of one that is not turned. */
    size: Triple,
  ) {
    this.boxes = places.map((place) => standBox(place, size));
  }

  /** How far the player is from the nearest one, in metres. */
  distanceTo(playerFeet: Vector3): number {
    return Math.min(...this.boxes.map((box) => distanceToPlayer(box, playerFeet)));
  }
}
