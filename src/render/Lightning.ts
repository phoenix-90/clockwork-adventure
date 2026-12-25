import { BoxGeometry, Color, DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { makeGlow } from './glow';

export interface ArcStyle {
  /** How far it strays from the straight line, in metres. */
  jag: number;
  /** In metres. */
  thickness: number;
  /** The number of straight pieces. */
  pieces: number;
}

/** Lightning takes a new way this often in a second. */
const FLICKER = 22;
const FORWARD = new Vector3(0, 0, 1);

/** Draws jagged lines of light. Fill it again for every picture: `begin`, then `add`, then `end`. */
export class Lightning {
  readonly mesh: InstancedMesh;
  private count = 0;
  private random = createRandom(0);

  /** `capacity` is the most pieces at once. */
  constructor(
    color: string,
    private readonly capacity: number,
  ) {
    // Nearly white, as the halo gives it its colour.
    const material = new MeshBasicMaterial({ color: new Color(color).lerp(new Color('#ffffff'), 0.45), fog: false });
    this.mesh = makeGlow(new InstancedMesh(new BoxGeometry(1, 1, 1), material, capacity));
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  /** `time` in seconds. The lines only change when it goes on. */
  begin(time: number): void {
    this.count = 0;
    this.random = createRandom(Math.floor(time * FLICKER));
  }

  add(from: Vector3, to: Vector3, { jag, thickness, pieces }: ArcStyle): void {
    let start = from;
    for (let i = 1; i <= pieces; i++) {
      const end = from.clone().lerp(to, i / pieces);
      // It starts out nearly straight: close to your eyes the same distance looks much larger.
      const reach = jag * Math.min(1, (1.6 * i) / pieces) * Math.min(1, 0.3 + (2 * (pieces - i)) / pieces);
      if (i < pieces) end.add(new Vector3(this.stray(reach), this.stray(reach), this.stray(reach)));
      this.addPiece(start, end, thickness);
      start = end;
    }
  }

  end(): void {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  private stray(jag: number): number {
    return (this.random() * 2 - 1) * jag;
  }

  private addPiece(start: Vector3, end: Vector3, thickness: number): void {
    const way = end.clone().sub(start);
    const length = way.length();
    if (this.count >= this.capacity || length < 1e-4) return;
    const turn = new Quaternion().setFromUnitVectors(FORWARD, way.divideScalar(length));
    const middle = start.clone().lerp(end, 0.5);
    // A little longer, so that there are no gaps at the corners.
    const size = new Vector3(thickness, thickness, length + thickness * 0.6);
    this.mesh.setMatrixAt(this.count++, new Matrix4().compose(middle, turn, size));
  }
}

/** Repeatable random numbers from 0 to 1. */
function createRandom(seed: number): () => number {
  let state = (seed * 2654435761) >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}
