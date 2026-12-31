import { MathUtils, Quaternion, Vector3, type Object3D } from 'three';

const UP = new Vector3(0, 1, 0);

/** An arm or a leg: two parts, and the point at its end. Points are seen from the part above. */
export interface Limb {
  upper: Object3D;
  lower: Object3D;
  /** Only arms have a claw that stays level. */
  end: Object3D | null;
  upperRest: Vector3;
  lowerRest: Vector3;
  /** Where the joint in the middle points. */
  bend: Vector3;
}

/**
 * Turns and bends a limb so that its end is at `target`, or as close as it can get. Unlike the limbs of
 * the player, these are not straight in the model. `level` turns the claw back, so that it stays level.
 */
export function bend({ upper, lower, end, upperRest, lowerRest, bend: towards }: Limb, target: Vector3, level: Quaternion): void {
  const [upperLength, lowerLength] = [upperRest.length(), lowerRest.length()];
  const way = target.clone().sub(upper.position);
  const distance = MathUtils.clamp(way.length(), Math.abs(upperLength - lowerLength) + 0.05, (upperLength + lowerLength) * 0.998);
  way.normalize();
  const cosine = MathUtils.clamp((upperLength ** 2 + distance ** 2 - lowerLength ** 2) / (2 * upperLength * distance), -1, 1);
  const side = towards.clone().addScaledVector(way, -towards.dot(way));
  if (side.lengthSq() < 1e-6) side.copy(UP);
  const joint = way.clone().multiplyScalar(upperLength * cosine).addScaledVector(side.normalize(), upperLength * Math.sqrt(1 - cosine ** 2));
  const rest = way.clone().multiplyScalar(distance).sub(joint);
  const turnOf = (from: Vector3, to: Vector3) => new Quaternion().setFromUnitVectors(from.clone().normalize(), to.normalize());
  const upperTurn = turnOf(upperRest, joint);
  const lowerTurn = turnOf(lowerRest, rest);
  upper.quaternion.copy(upperTurn);
  lower.quaternion.copy(upperTurn.invert().multiply(lowerTurn));
  end?.quaternion.copy(lowerTurn.invert().multiply(level));
}
