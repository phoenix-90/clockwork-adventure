import { BoxGeometry, Color, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ALLY_COLOR } from '../combat/Battlefield';
import { makeGlow } from '../render/glow';
import type { Enemy } from './Enemy';

const MOST = 60;
/** Notes around each enemy, and how they go around it: metres, turns and beats in radians per second. */
const NOTES = 4;
const PATH = { above: 0.35, turn: 1.8, bob: 0.12, beat: 5.5, size: 0.9 };
const DANCE_COLOR = '#ffd27a';

/** Notes that float around everyone who hears a tune: pink around those who fight for you, golden around dancers. */
export class NotesView {
  readonly mesh: InstancedMesh;
  private time = 0;

  constructor() {
    this.mesh = makeGlow(new InstancedMesh(noteShape(), new MeshBasicMaterial({ fog: false }), MOST));
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    for (let i = 0; i < MOST; i++) this.mesh.setColorAt(i, new Color());
  }

  /** They always face the camera. */
  update(enemies: readonly Enemy[], blend: number, seconds: number, facing: Quaternion): void {
    const { mesh } = this;
    this.time += seconds;
    let next = 0;
    for (const enemy of enemies) {
      if (!enemy.charmed && !enemy.dancing) continue;
      const [width, height] = enemy.tuning.hitBox;
      const middle = enemy.middle.add(enemy.drawPosition(blend)).sub(enemy.position);
      const color = new Color(enemy.charmed ? ALLY_COLOR : DANCE_COLOR);
      for (let i = 0; i < NOTES && next < MOST; i++, next++) {
        const angle = this.time * PATH.turn + (i / NOTES) * 2 * Math.PI;
        const place = new Vector3(Math.cos(angle) * (width / 2 + 0.25), height / 2 + PATH.above + PATH.bob * Math.sin(this.time * PATH.beat + i * 1.7), Math.sin(angle) * (width / 2 + 0.25)).add(middle);
        mesh.setMatrixAt(next, new Matrix4().compose(place, facing, new Vector3().setScalar(PATH.size)));
        mesh.setColorAt(next, color);
      }
    }
    mesh.count = next;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}

/** Two notes with a beam between them. In metres. */
function noteShape(): BufferGeometry {
  const heads = [-0.08, 0.08].map((x) => new SphereGeometry(0.055, 8, 6).scale(1.25, 0.9, 0.5).translate(x, 0, 0));
  const stems = [-0.02, 0.14].map((x) => new BoxGeometry(0.02, 0.26, 0.02).translate(x, 0.13, 0));
  const beam = new BoxGeometry(0.18, 0.05, 0.02).translate(0.06, 0.25, 0);
  return mergeGeometries([...heads, ...stems, beam].map((shape) => shape.toNonIndexed()));
}
