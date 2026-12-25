import { BoxGeometry, Mesh, MeshBasicMaterial } from 'three';
import { makeGlow } from '../render/glow';

const LASER_COLOR = '#ff3b2c';

/** A laser beam along the X axis, from 0 to `length`. */
export function createBeam(length: number, thickness: number): Mesh<BoxGeometry, MeshBasicMaterial> {
  const shape = new BoxGeometry(length, thickness, thickness).translate(length / 2, 0, 0);
  const beam = new Mesh(shape, new MeshBasicMaterial({ color: LASER_COLOR, fog: false }));
  return makeGlow(beam);
}
