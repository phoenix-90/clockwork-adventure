import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
} from 'three';
import { makeGlow } from '../render/glow';
import { centreOf, type SafeZoneData } from './roomData';

const COLOR = new Color('#2fae7c').multiplyScalar(0.07);

/**
 * A curtain of light around a safe zone, bright at the bottom and invisible at the top. Where
 * the zone reaches into walls the curtain is hidden, so only its doorways light up.
 */
export function createSafeZoneCurtain({ at, size }: SafeZoneData): Mesh {
  const shape = new BoxGeometry(...size);
  // Only its four sides. Its bottom would be a sheet of light in the air below a bridge.
  shape.setIndex([...shape.index!.array].filter((_, i) => i < 12 || i >= 24));
  const { position } = shape.attributes;
  const colors: number[] = [];
  for (let i = 0; i < position.count; i++) {
    colors.push(...(position.getY(i) < 0 ? COLOR.toArray() : [0, 0, 0]));
  }
  shape.setAttribute('color', new Float32BufferAttribute(colors, 3));

  const material = new MeshBasicMaterial({
    vertexColors: true,
    // Adds light to what is behind it, so black is invisible.
    blending: AdditiveBlending,
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const curtain = new Mesh(shape, material);
  curtain.position.copy(centreOf(at, size[1]));
  return makeGlow(curtain);
}
