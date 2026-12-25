import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { balloonCorners, hullCorners } from './airshipShapes';
import { centreOf, toRotation, toVector, type RoomData } from './roomData';
import { ballCorners, taperCorners } from './shapes';

type SolidParts = Pick<RoomData, 'boxes' | 'cylinders' | 'tapers' | 'balls' | 'hulls' | 'balloons' | 'belts'>;

/** Makes the solid parts of a room solid. */
export function addRoomColliders(room: SolidParts, physics: PhysicsWorld): void {
  const isSolid = ({ solid }: { solid?: boolean }) => solid !== false;
  for (const { at, size, turn } of [...room.boxes, ...room.belts].filter(isSolid)) {
    physics.addBox(centreOf(at, size[1]), toVector(size), toRotation(turn));
  }
  for (const { at, radius, height, turn } of room.cylinders.filter(isSolid)) {
    physics.addCylinder(centreOf(at, height), radius, height, toRotation(turn));
  }
  for (const taper of room.tapers.filter(isSolid)) {
    const { at, size, turn } = taper;
    physics.addHull(taperCorners(taper), centreOf(at, size[1]), toRotation(turn));
  }
  for (const { at, size, turn } of room.balls.filter(isSolid)) {
    physics.addHull(ballCorners(size), toVector(at), toRotation(turn));
  }
  for (const hull of room.hulls.filter(isSolid)) {
    physics.addHull(hullCorners(hull), centreOf(hull.at, hull.size[1]), toRotation(hull.turn));
  }
  for (const balloon of room.balloons.filter(isSolid)) {
    physics.addHull(balloonCorners(balloon), toVector(balloon.at), toRotation(balloon.turn));
  }
  physics.step();
}
