import { LatheGeometry, Vector2, Vector3, type BufferGeometry } from 'three';
import type { BouncerData } from './roomData';

/** The outline of a mushroom cap from its stem to its top, as shares of its radius and height. */
const OUTLINE: [out: number, up: number][] = [[0, 0.04], [0.3, 0], [0.92, -0.05], [1, 0.08], [0.95, 0.32], [0.8, 0.62], [0.52, 0.88], [0.22, 0.985], [0, 1]];
const SIDES = 26;
/** Enough for something that round to stand on. */
const SOLID_SIDES = 12;

type CapSize = Pick<BouncerData, 'radius' | 'height'>;

/** The cap of a giant mushroom. Its origin is in the middle of its underside. */
export function capShape({ radius, height }: CapSize): BufferGeometry {
  const shape = new LatheGeometry(OUTLINE.map(([out, up]) => new Vector2(out * radius, up * height)), SIDES);
  const { uv } = shape.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * Math.PI * radius, uv.getY(i) * radius * 2);
  return shape;
}

export function capCorners({ radius, height }: CapSize): Vector3[] {
  return OUTLINE.flatMap(([out, up]) => {
    const sides = out === 0 ? 1 : SOLID_SIDES;
    return Array.from({ length: sides }, (_, i) => {
      const angle = (i / sides) * Math.PI * 2;
      return new Vector3(Math.cos(angle) * out * radius, up * height, Math.sin(angle) * out * radius);
    });
  });
}

/** A place on top of a cap, `out` from 0 (its middle) to 1 (its edge), and the way that it faces there. */
export function onCap({ radius, height }: CapSize, out: number, angle: number): { point: Vector3; normal: Vector3 } {
  const top = OUTLINE.slice(3).reverse();
  const next = Math.max(1, top.findIndex(([share]) => share >= out));
  const [[from, high], [to, low]] = [top[next - 1], top[next]];
  const share = (out - from) / (to - from);
  const way = new Vector3(Math.cos(angle), 0, Math.sin(angle));
  const [run, fall] = [(to - from) * radius, (high - low) * height];
  return {
    point: way.clone().multiplyScalar(out * radius).setY((high + (low - high) * share) * height),
    normal: way.multiplyScalar(fall).setY(run).normalize(),
  };
}
