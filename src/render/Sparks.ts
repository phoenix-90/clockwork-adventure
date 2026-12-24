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

const MAX_SPARKS = 300;
const LIFETIME = 0.45;
const SIZE = 0.09;
const GRAVITY = 14;

/** Small glowing cubes that burst out of a hit. Decoration only. */
export class Sparks {
  readonly mesh = new InstancedMesh(
    new BoxGeometry(SIZE, SIZE, SIZE),
    new MeshBasicMaterial({ fog: false }),
    MAX_SPARKS,
  );
  private readonly sparks: Spark[] = [];
  private next = 0;

  constructor() {
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < MAX_SPARKS; i++) {
      this.sparks.push({ position: new Vector3(), velocity: new Vector3(), secondsLeft: 0 });
      this.mesh.setColorAt(i, new Color());
    }
    this.update(0);
  }

  burst(point: Vector3, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const spark = this.sparks[this.next];
      spark.position.copy(point);
      spark.velocity.randomDirection().multiplyScalar(speed * (0.4 + Math.random() * 0.6));
      spark.secondsLeft = LIFETIME * (0.5 + Math.random() * 0.5);
      this.mesh.setColorAt(this.next, new Color(color));
      this.next = (this.next + 1) % MAX_SPARKS;
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(seconds: number): void {
    const matrix = new Matrix4();
    const upright = new Quaternion();
    this.sparks.forEach((spark, i) => {
      spark.secondsLeft = Math.max(0, spark.secondsLeft - seconds);
      spark.velocity.y -= GRAVITY * seconds;
      spark.position.addScaledVector(spark.velocity, seconds);
      const size = new Vector3().setScalar(spark.secondsLeft / LIFETIME);
      this.mesh.setMatrixAt(i, matrix.compose(spark.position, upright, size));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
