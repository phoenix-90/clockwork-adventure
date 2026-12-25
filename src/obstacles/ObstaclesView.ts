import { BoxGeometry, CylinderGeometry, Group, MathUtils, Mesh, MeshLambertMaterial, type Scene, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ShapeDetail } from '../core/Settings';
import { makeGlow } from '../render/glow';
import { balloonRibShapes, balloonShape } from '../world/airshipShapes';
import type { MaterialLibrary } from '../world/MaterialLibrary';
import { centreOf, type Triple } from '../world/roomData';
import { boxShape } from '../world/shapes';
import { createBeam } from './beams';
import type { Belt } from './Belt';
import type { CrumblingFloor } from './CrumblingFloor';
import { FlowView } from './FlowView';
import type { Hammer } from './Hammer';
import { LaserFenceView } from './LaserFenceView';
import type { Lift } from './Lift';
import type { Obstacles } from './Obstacles';
import type { Sweeper } from './Sweeper';

/** Metres between the bars on a belt. */
const BAR_SPACING = 1;
const BALLOON_DETAIL: ShapeDetail = 'low';

type Update = (blend: number, seconds: number, time: number) => void;

/** Draws all obstacles of a room. */
export class ObstaclesView {
  private readonly updates: Update[] = [];
  private time = 0;

  constructor(
    obstacles: Obstacles,
    private readonly materials: MaterialLibrary,
    private readonly scene: Scene,
  ) {
    for (const lift of obstacles.lifts) this.addLift(lift);
    for (const belt of obstacles.belts) this.addBelt(belt);
    for (const hammer of obstacles.hammers) this.addHammer(hammer);
    for (const floor of obstacles.crumbling) this.addCrumblingFloor(floor);
    for (const sweeper of obstacles.sweepers) this.addSweeper(sweeper);
    for (const jet of obstacles.jets) {
      const view = jet.data.kind === 'laser' ? new LaserFenceView(jet) : new FlowView(jet);
      scene.add(view instanceof FlowView ? view.mesh : view.group);
      this.updates.push((_, seconds, time) =>
        view instanceof FlowView ? view.update(seconds) : view.update(time),
      );
    }
  }

  /** `seconds` since the last picture. 0 while nothing moves. */
  update(blend: number, seconds: number): void {
    this.time += seconds;
    for (const update of this.updates) update(blend, seconds, this.time);
  }

  private createBox(size: [number, number, number], material: string): Mesh {
    return withShadow(new Mesh(boxShape(size), this.materials.get(material)));
  }

  private addLift(lift: Lift): void {
    const { size, material, balloon } = lift.data;
    const [width, height, depth] = size;
    const group = new Group().add(this.createBox(size, material));
    if (balloon) {
      const wide = Math.min(width, depth);
      const above = height / 2 + 4.6;
      // Like the long balloon of an airship, but standing up.
      const bag = { size: [wide * 1.1, wide * 1.1, wide * 1.3] as Triple, ribCount: 10, ribSize: 0.06 };
      const cloth = new Mesh(balloonShape(bag, BALLOON_DETAIL), this.materials.get(balloon));
      const ribs = new Mesh(mergeGeometries(balloonRibShapes(bag, BALLOON_DETAIL)), this.materials.get('brass'));
      for (const part of [cloth, ribs]) {
        part.rotation.x = -Math.PI / 2;
        part.position.y = above + wide * 0.55;
        group.add(withShadow(part));
      }
      for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
        const from = new Vector3((x * width) / 2.2, height / 2, (z * depth) / 2.2);
        const to = new Vector3(x * wide * 0.3, above, z * wide * 0.3);
        group.add(createRope(from, to));
      }
    }
    this.scene.add(group);
    this.updates.push((blend) => group.position.copy(lift.drawPosition(blend)));
  }

  /** The belt itself, and bars that move along on it. */
  private addBelt(belt: Belt): void {
    const { at, size, speed, material } = belt.data;
    const [width, height, depth] = size;
    const slab = this.createBox(size, material);
    slab.position.copy(centreOf(at, height));
    this.scene.add(slab);

    const alongX = speed[0] !== 0;
    const length = alongX ? width : depth;
    const direction = Math.sign(alongX ? speed[0] : speed[1]);
    const shape = alongX ? new BoxGeometry(0.16, 0.05, depth * 0.94) : new BoxGeometry(width * 0.94, 0.05, 0.16);
    const count = Math.floor(length / BAR_SPACING);
    const bars = Array.from({ length: count }, () => new Mesh(shape, new MeshLambertMaterial({ color: '#d99a2b' })));
    this.scene.add(...bars);
    this.updates.push(() => {
      bars.forEach((bar, i) => {
        const place = MathUtils.euclideanModulo(i * BAR_SPACING + belt.travelled * direction, count * BAR_SPACING);
        const offset = place - (count * BAR_SPACING) / 2;
        bar.position.set(at[0] + (alongX ? offset : 0), at[1] + height + 0.02, at[2] + (alongX ? 0 : offset));
      });
    });
  }

  private addHammer(hammer: Hammer): void {
    const { size, material, rise } = hammer.data;
    const [width, height, depth] = size;
    const block = this.createBox(size, material);
    const sole = this.createBox([width + 0.12, 0.35, depth + 0.12], 'hazard');
    sole.position.y = -height / 2 + 0.17;
    const thick = Math.min(width, depth) * 0.22;
    const rod = withShadow(new Mesh(new CylinderGeometry(thick, thick, rise + 4, 8), this.materials.get('iron')));
    rod.position.y = height / 2 + (rise + 4) / 2;
    const group = new Group().add(block, sole, rod);
    this.scene.add(group);
    this.updates.push((blend, _, time) => {
      group.position.copy(hammer.drawPosition(blend));
      // Shivers before it falls.
      group.position.x += Math.sin(time * 90) * 0.05 * hammer.warning;
    });
  }

  private addCrumblingFloor(floor: CrumblingFloor): void {
    const { at, size, material } = floor.data;
    const slab = this.createBox(size, material);
    const middle = centreOf(at, size[1]);
    this.scene.add(slab);
    this.updates.push((_, __, time) => {
      const { fallen, cracked } = floor;
      slab.visible = fallen !== null;
      const shake = cracked > 0 && fallen === 0 ? 0.03 + 0.05 * cracked : 0;
      slab.position.copy(middle);
      slab.position.y -= fallen ?? 0;
      slab.position.x += Math.sin(time * 70) * shake;
      slab.rotation.z = Math.sin(time * 55) * shake * 0.4 + (fallen ?? 0) * 0.05;
    });
  }

  private addSweeper(sweeper: Sweeper): void {
    const { length, beams } = sweeper.data;
    const group = new Group();
    for (let i = 0; i < beams; i++) {
      const beam = createBeam(length, 0.13);
      beam.rotation.y = (i / beams) * Math.PI * 2;
      group.add(beam);
    }
    group.position.copy(sweeper.center);
    this.scene.add(makeGlow(group));
    this.updates.push((blend) => void (group.rotation.y = sweeper.drawAngle(blend)));
  }
}

function withShadow(mesh: Mesh): Mesh {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createRope(from: Vector3, to: Vector3): Mesh {
  const length = from.distanceTo(to);
  const rope = new Mesh(new CylinderGeometry(0.035, 0.035, length, 4), new MeshLambertMaterial({ color: '#5a4630' }));
  rope.position.copy(from).lerp(to, 0.5);
  rope.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), to.clone().sub(from).divideScalar(length));
  return rope;
}
