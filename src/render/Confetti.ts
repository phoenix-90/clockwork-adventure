import { Color, DoubleSide, DynamicDrawUsage, InstancedMesh, Matrix4, MeshLambertMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three';

const COUNT = 700;
const COLORS = ['#f2c14e', '#d9482b', '#3fa7a0', '#f3e6c8', '#c9772e', '#8f2f52'];
/** They fall from between these heights, in a circle of this radius. In metres. */
const HEIGHT = [30, 75];
const RADIUS = 52;
const FALLS = [6, 10];
/** Seconds in which they stop coming, and until all of them are gone. */
const LIES = 4;
const UP = new Vector3(0, 1, 0);

interface Scrap {
  from: Vector3;
  speed: number;
  axis: Vector3;
  spin: number;
  phase: number;
}

/** Scraps of paper that rain down once, flutter, and lie on the ground for a while. Decoration only. */
export class Confetti {
  readonly mesh = new InstancedMesh(new PlaneGeometry(0.85, 0.5), new MeshLambertMaterial({ side: DoubleSide }), COUNT);
  private readonly scraps: Scrap[] = [];
  private readonly middle = new Vector3();
  private age = Infinity;

  constructor() {
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    const between = ([least, most]: readonly number[]) => least + (most - least) * Math.random();
    for (let i = 0; i < COUNT; i++) {
      const [angle, out] = [Math.random() * 2 * Math.PI, RADIUS * Math.sqrt(Math.random())];
      this.scraps.push({
        from: new Vector3(Math.sin(angle) * out, between(HEIGHT), Math.cos(angle) * out),
        speed: between(FALLS),
        axis: new Vector3().randomDirection(),
        spin: 2 + 5 * Math.random(),
        phase: Math.random() * 6,
      });
      this.mesh.setColorAt(i, new Color(COLORS[i % COLORS.length]));
    }
  }

  /** Lets it rain on the ground around `middle`. */
  start(middle: Vector3): void {
    this.middle.copy(middle);
    this.age = 0;
  }

  stop(): void {
    this.age = Infinity;
  }

  update(seconds: number): void {
    const { mesh, middle } = this;
    this.age += seconds;
    mesh.visible = this.age < HEIGHT[1] / FALLS[0] + LIES;
    if (!mesh.visible) return;
    const matrix = new Matrix4();
    const flat = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
    this.scraps.forEach(({ from, speed, axis, spin, phase }, i) => {
      const lands = from.y / speed;
      const falls = Math.min(this.age, lands);
      const place = from.clone().add(middle);
      place.y += 0.06 + 0.0004 * i - speed * falls;
      place.x += 1.6 * Math.sin(falls * 1.7 + phase);
      place.z += 1.2 * Math.cos(falls * 1.3 + phase);
      const turn = falls < lands ? new Quaternion().setFromAxisAngle(axis, spin * falls + phase) : new Quaternion().setFromAxisAngle(UP, phase).multiply(flat);
      const size = 1 - Math.min(1, Math.max(0, (this.age - lands - LIES * 0.6) / (LIES * 0.4)));
      mesh.setMatrixAt(i, matrix.compose(place, turn, new Vector3(size, size, size)));
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
}
