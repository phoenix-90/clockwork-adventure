import { DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, Mesh, PointLight, Quaternion, Vector3, type Object3D } from 'three';
import { createMetal } from '../render/metal';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import { cogShape } from '../world/shapes';
import type { Hourkeeper } from './Hourkeeper';

interface Piece {
  from: Vector3;
  to: Vector3;
  size: number;
  height: number;
  /** It begins to fall after this many seconds. */
  delay: number;
  time: number;
  axis: Vector3;
  turns: number;
  /** How it lies on the floor. */
  rest: Quaternion;
}

const COLORS = ['#e0a848', '#c0693e', '#8a8794'];
const PER_COLOR = 34;
const GLOW = '#ff8a3a';
/** What is left of the light of its sword. */
const EMBERS = 0.45;
const FORWARD = new Vector3(0, 0, 1);

/** What is left of the Hourkeeper: a heap of cogs around its huge sword. */
export class HourkeeperRemainsView {
  readonly parts: Object3D[];
  private readonly cogs: InstancedMesh[];
  private readonly pieces: Piece[][] = [];
  private readonly sword: Object3D;
  private readonly lights: MeshBasicMaterial[] = [];
  private readonly light = new PointLight(GLOW, 0, 8);
  private age = Infinity;

  constructor(
    private readonly boss: Hourkeeper,
    library: ModelLibrary,
  ) {
    const { model: name } = boss.tuning;
    this.cogs = COLORS.map((color) => {
      const material = createMetal(null);
      material.color.set(color);
      const mesh = new InstancedMesh(cogShape({ radius: 1, teeth: 12, thickness: 0.24, spokes: 5 }, 'medium'), material, PER_COLOR);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      return mesh;
    });
    this.sword = findPart(library.create(name), 'great_sword', name);
    this.sword.removeFromParent();
    this.sword.traverse((part) => {
      if (part instanceof Mesh && part.material instanceof MeshBasicMaterial) this.lights.push(part.material);
    });
    this.parts = [...this.cogs, this.sword, this.light];
    this.hide();
  }

  hide(): void {
    for (const part of this.parts) part.visible = false;
  }

  /** Call when it falls apart. `sword` is the one in its hand. */
  scatter(sword: Object3D): void {
    this.age = 0;
    const { boss } = this;
    sword.updateWorldMatrix(true, false);
    sword.matrixWorld.decompose(this.sword.position, this.sword.quaternion, this.sword.scale);
    this.light.position.copy(this.sword.position).y -= 0.4;
    COLORS.forEach((_, color) => {
      this.pieces[color] = Array.from({ length: PER_COLOR }, () => {
        const size = 0.07 + 0.22 * Math.random() ** 2.4;
        const angle = Math.random() * 2 * Math.PI;
        const out = 0.15 + 1.5 * Math.random() ** 1.3;
        const from = boss.middle.add(new Vector3((Math.random() - 0.5) * 0.9, (Math.random() - 0.7) * 1.2, (Math.random() - 0.5) * 0.7));
        // The nearer to the middle, the higher the heap is.
        const to = boss.position.clone().add(new Vector3(Math.sin(angle) * out, 0.04 + Math.max(0, 0.8 - out) * 0.45 * Math.random(), Math.cos(angle) * out));
        const lies = new Vector3((Math.random() - 0.5) * 0.7, 1, (Math.random() - 0.5) * 0.7).normalize();
        return { from, to, size, height: 0.15 + 0.8 * Math.random(), delay: 0.5 * Math.random(), time: 0.55 + 0.4 * Math.random(), axis: new Vector3().randomDirection(), turns: 5 + 8 * Math.random(), rest: new Quaternion().setFromUnitVectors(FORWARD, lies) };
      });
    });
    for (const part of this.parts) part.visible = true;
  }

  update(seconds: number, time: number): void {
    if (!this.sword.visible) return;
    this.age += seconds;
    const matrix = new Matrix4();
    this.cogs.forEach((mesh, color) => {
      this.pieces[color].forEach(({ from, to, size, height, delay, time: takes, axis, turns, rest }, i) => {
        const share = Math.min(1, Math.max(0, (this.age - delay) / takes));
        const place = from.clone().lerp(to, share);
        place.y = from.y + (to.y - from.y) * share ** 2 + height * 4 * share * (1 - share);
        const turn = new Quaternion().setFromAxisAngle(axis, turns * (1 - share)).multiply(rest);
        mesh.setMatrixAt(i, matrix.compose(place, turn, new Vector3(size, size, size)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
    const glow = EMBERS * (0.85 + 0.15 * Math.sin(time * 1.9));
    for (const material of this.lights) material.color.setScalar(glow);
    this.light.intensity = 7 * glow;
  }
}
