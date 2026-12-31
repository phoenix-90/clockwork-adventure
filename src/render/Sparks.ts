import {
  BoxGeometry,
  Color,
  DynamicDrawUsage,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from 'three';

interface Spark {
  position: Vector3;
  velocity: Vector3;
  secondsLeft: number;
}

export interface SparkStyle {
  size: number;
  lifetime: number;
  /** In m/s². Negative makes them rise, like steam. */
  gravity: number;
}

const MAX_SPARKS = 300;
export const HOT_METAL: SparkStyle = { size: 0.09, lifetime: 0.45, gravity: 14 };
export const STEAM: SparkStyle = { size: 0.2, lifetime: 0.9, gravity: -2.5 };
/** Big puffs, for steam that hurts. */
export const HOT_CLOUD: SparkStyle = { size: 0.6, lifetime: 0.9, gravity: -1 };
const PIECE_COLORS = ['#cc9a45', '#b86642', '#e2d6be'];

/** Small glowing cubes that burst out of something. Decoration only. */
export class Sparks {
  readonly mesh: InstancedMesh;
  private readonly sparks: Spark[] = [];
  private next = 0;

  /** With more than `capacity` sparks at once, the oldest disappear early. */
  constructor(
    private readonly style: SparkStyle = HOT_METAL,
    private readonly capacity = MAX_SPARKS,
  ) {
    const { size } = style;
    this.mesh = new InstancedMesh(
      new BoxGeometry(size, size, size),
      new MeshBasicMaterial({ fog: false }),
      capacity,
    );
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < capacity; i++) {
      this.sparks.push({ position: new Vector3(), velocity: new Vector3(), secondsLeft: 0 });
      this.mesh.setColorAt(i, new Color());
    }
    this.update(0);
  }

  /** `drift` is a speed that all of them have together, such as for a jet of fire. */
  burst(point: Vector3, color: string, count: number, speed: number, drift?: Vector3): void {
    for (let i = 0; i < count; i++) {
      const spark = this.sparks[this.next];
      spark.position.copy(point);
      spark.velocity.randomDirection().multiplyScalar(speed * (0.4 + Math.random() * 0.6));
      if (drift) spark.velocity.add(drift);
      spark.secondsLeft = this.style.lifetime * (0.5 + Math.random() * 0.5);
      this.mesh.setColorAt(this.next, new Color(color));
      this.next = (this.next + 1) % this.capacity;
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(seconds: number): void {
    const matrix = new Matrix4();
    const upright = new Quaternion();
    this.sparks.forEach((spark, i) => {
      spark.secondsLeft = Math.max(0, spark.secondsLeft - seconds);
      spark.velocity.y -= this.style.gravity * seconds;
      spark.position.addScaledVector(spark.velocity, seconds);
      const size = new Vector3().setScalar(spark.secondsLeft / this.style.lifetime);
      this.mesh.setMatrixAt(i, matrix.compose(spark.position, upright, size));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** A machine falls apart into bits of brass and copper. */
export function scatterPieces(sparks: Sparks, middle: Vector3, count: number, speed: number): void {
  for (const color of PIECE_COLORS) {
    const offset = new Vector3().randomDirection().multiplyScalar(0.3);
    sparks.burst(offset.add(middle), color, Math.round(count / PIECE_COLORS.length), speed);
  }
}
