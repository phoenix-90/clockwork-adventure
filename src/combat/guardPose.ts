import { Matrix4, Quaternion, Vector3 } from 'three';

/** Turns a sword so that its blade points along `blade`, with the cutting edge towards `edge`. */
export function turnSword(blade: Vector3, edge: Vector3): Quaternion {
  const back = blade.clone().normalize().negate();
  const sideways = edge.clone().addScaledVector(back, -edge.dot(back)).normalize();
  const up = back.clone().cross(sideways);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(sideways, up, back));
}
