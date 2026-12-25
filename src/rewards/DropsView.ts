import {
  DynamicDrawUsage,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  OctahedronGeometry,
  Quaternion,
  Vector3,
  type Scene,
} from 'three';
import { makeGlow } from '../render/glow';
import { createMetal } from '../render/metal';
import { cogShape } from '../world/shapes';
import type { Drop, Drops } from './Drops';

const MOST_SHOWN = 300;
const COG = { radius: 0.2, teeth: 8, thickness: 0.07 };
const COG_COLOR = '#ffc65c';
const EXP_SIZE = 0.15;
/** The same as `--exp` in style.css. */
const EXP_COLOR = '#c58bff';
/** Radians per second. */
const TURN_SPEED = 3.5;
const UP = new Vector3(0, 1, 0);

/** Draws the cogs and EXP that enemies left behind. */
export class DropsView {
  private readonly cogs: InstancedMesh;
  private readonly exp: InstancedMesh;

  constructor(
    private readonly drops: Drops,
    scene: Scene,
  ) {
    const metal = createMetal(null);
    metal.color.set(COG_COLOR);
    this.cogs = new InstancedMesh(cogShape(COG, 'low'), metal, MOST_SHOWN);
    const light = new MeshBasicMaterial({ color: EXP_COLOR, fog: false });
    this.exp = makeGlow(new InstancedMesh(new OctahedronGeometry(EXP_SIZE), light, MOST_SHOWN));
    for (const mesh of [this.cogs, this.exp]) {
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      scene.add(mesh);
    }
    this.update(1);
  }

  update(blend: number): void {
    const { lying } = this.drops;
    place(this.cogs, lying.filter(({ kind }) => kind === 'cog'), blend);
    place(this.exp, lying.filter(({ kind }) => kind === 'exp'), blend);
  }
}

function place(mesh: InstancedMesh, drops: readonly Drop[], blend: number): void {
  const matrix = new Matrix4();
  const size = new Vector3(1, 1, 1);
  mesh.count = Math.min(drops.length, MOST_SHOWN);
  for (let i = 0; i < mesh.count; i++) {
    const { position, previousPosition, age } = drops[i];
    const turn = new Quaternion().setFromAxisAngle(UP, age * TURN_SPEED);
    mesh.setMatrixAt(i, matrix.compose(previousPosition.clone().lerp(position, blend), turn, size));
  }
  mesh.instanceMatrix.needsUpdate = true;
}
