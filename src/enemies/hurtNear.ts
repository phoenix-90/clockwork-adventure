import type { Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';

export interface FloorBlow {
  radius: number;
  /** Whoever is higher than this above the point is out of reach. */
  height: number;
  damage: number;
  /** Speed in m/s. */
  push: number;
  /** How steep the push is: 0 is level. */
  lift?: number;
}

/** Hurts a player who stands near a point on the floor. Returns true if there was one. */
export function hurtNear(battlefield: Battlefield, point: Vector3, blow: FloorBlow, ahead: Vector3): boolean {
  const feet = battlefield.player?.position;
  if (!feet || feet.y - point.y > blow.height || feet.y - point.y < -1) return false;
  const away = feet.clone().sub(point).setY(0);
  if (away.length() > blow.radius) return false;
  if (away.lengthSq() < 0.01) away.copy(ahead);
  const middle = feet.clone().setY(feet.y + 0.9);
  const push = away.normalize().setY(blow.lift ?? 0.5).normalize().multiplyScalar(blow.push);
  battlefield.hurtPlayer(blow.damage, push, middle, point.clone().setY(point.y + 1));
  return true;
}
