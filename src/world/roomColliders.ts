import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { centreOf, toRotation, toVector, type RoomData } from './roomData';

/** Makes the solid parts of a room solid. */
export function addRoomColliders(room: RoomData, physics: PhysicsWorld): void {
  for (const box of room.boxes) {
    physics.addBox(centreOf(box.at, box.size[1]), toVector(box.size), toRotation(box.turn));
  }
  for (const cylinder of room.cylinders) {
    const { at, radius, height, turn } = cylinder;
    physics.addCylinder(centreOf(at, height), radius, height, toRotation(turn));
  }
  physics.step();
}
