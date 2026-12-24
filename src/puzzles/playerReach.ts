import type { Box3, Vector3 } from 'three';

const PLAYER_HEIGHT = 1.8;

/** How far a box is from the player's body, seen as a line from the feet to the head. */
export function distanceToPlayer(box: Box3, playerFeet: Vector3): number {
  // A box that reaches down by the player's height is as far from the feet as the real one
  // is from the nearest part of the body.
  const lengthened = box.clone();
  lengthened.min.y -= PLAYER_HEIGHT;
  return lengthened.distanceToPoint(playerFeet);
}
