import {
  BoxGeometry,
  type BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshLambertMaterial,
  type Scene,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ShapeDetail } from '../core/Settings';
import { makeGlow } from '../render/glow';
import { balloonRibShapes, balloonShape } from '../world/airshipShapes';
import type { MaterialLibrary } from '../world/MaterialLibrary';
import { centreOf, toVector, type Triple } from '../world/roomData';
import { boxShape, cogShape, cylinderShape } from '../world/shapes';
import { createBeam } from './beams';
import type { Belt } from './Belt';
import type { ClockHand } from './ClockHand';
import type { CrumblingFloor } from './CrumblingFloor';
import { DialView } from './DialView';
import { FlowView } from './FlowView';
import type { Hammer } from './Hammer';
import { LaserFenceView } from './LaserFenceView';
import type { Lift } from './Lift';
import type { Obstacles } from './Obstacles';
import type { Pendulum } from './Pendulum';
import { SignalsView } from './SignalsView';
import type { Sweeper } from './Sweeper';
import type { Turntable } from './Turntable';
import type { Wheel } from './Wheel';

/** Metres between the bars on a belt. */
const BAR_SPACING = 1;
const BALLOON_DETAIL: ShapeDetail = 'low';
const ROUND_DETAIL: ShapeDetail = 'high';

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
    for (const turntable of obstacles.turntables) this.addTurntable(turntable);
    for (const wheel of obstacles.wheels) this.addWheel(wheel);
    for (const pendulum of obstacles.pendulums) this.addPendulum(pendulum);
    for (const hand of obstacles.clockHands) this.addClockHand(hand);
    for (const dial of obstacles.dials) {
      const view = new DialView(dial, materials);
      scene.add(...view.parts);
      this.updates.push((_, seconds, time) => view.update(seconds, time));
    }
    for (const signals of obstacles.signals) {
      const view = new SignalsView(signals, materials);
      scene.add(view.group);
      this.updates.push((blend) => view.update(blend));
    }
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
    return this.createPart(boxShape(size), material);
  }

  private createPart(shape: BufferGeometry, material: string): Mesh {
    return withShadow(new Mesh(shape, this.materials.get(material)));
  }

  /** A round part along the Y axis. */
  private createRod(radius: number, length: number, material: string): Mesh {
    return this.createPart(cylinderShape(radius, length, ROUND_DETAIL), material);
  }

  private addTurntable(turntable: Turntable): void {
    const { at, radius, height, teeth, material, axle } = turntable.data;
    const cog = this.createPart(cogShape({ radius, teeth, thickness: height * 0.8 }, ROUND_DETAIL).rotateX(-Math.PI / 2), material);
    // Closes the hole in the middle, and shows how it turns.
    const lid = this.createRod(radius * 0.36, height, 'dark bronze');
    const floor = this.createRod(radius * 0.8, height * 0.7, 'grate');
    const turning = new Group().add(cog, lid, floor);
    for (let i = 0; i < 6; i++) {
      const spoke = this.createBox([radius * 0.46, height, 0.35], 'brass');
      const angle = (i / 6) * Math.PI * 2;
      spoke.position.set(Math.cos(angle) * radius * 0.58, 0, -Math.sin(angle) * radius * 0.58);
      spoke.rotation.y = angle;
      turning.add(spoke);
    }
    turning.position.copy(centreOf(at, height));
    this.scene.add(turning);
    if (axle) {
      const rod = this.createRod(radius * 0.16, axle, 'iron');
      rod.position.set(at[0], at[1] - axle / 2, at[2]);
      this.scene.add(rod);
    }
    this.updates.push((blend) => void (turning.rotation.y = turntable.drawAngle(blend)));
  }

  private addWheel(wheel: Wheel): void {
    const { at, radius, along, size, material, floor, paddles, floors } = wheel.data;
    const across = along === 'x' ? size[2] : size[0];
    // Built facing +Z, like a cog, with a rim on each side of the platforms.
    const turning = new Group();
    for (const side of [-1, 1]) {
      const z = side * (across / 2 + 0.35);
      const rim = this.createPart(new TorusGeometry(radius, 0.2, 6, 40), material);
      const inner = this.createPart(cogShape({ radius: radius * 0.42, teeth: 16, thickness: 0.3 }, ROUND_DETAIL), 'brass');
      rim.position.z = z;
      inner.position.z = z;
      turning.add(rim, inner);
      for (let i = 0; i < floors; i++) {
        const angle = (i / floors) * Math.PI * 2;
        const spoke = this.createBox([radius, 0.26, 0.2], 'dark wood');
        spoke.position.set((Math.cos(angle) * radius) / 2, (Math.sin(angle) * radius) / 2, z);
        spoke.rotation.z = angle;
        turning.add(spoke);
      }
    }
    if (paddles) {
      const count = floors * 3;
      for (let i = 0; i < count; i++) {
        // Not where the platforms hang.
        if (i % 3 === 0) continue;
        const angle = (i / count) * Math.PI * 2;
        for (const side of [-1, 1]) {
          const board = this.createBox([1.2, 0.12, 0.9], 'planks');
          board.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, side * (across / 2 + 0.95));
          board.rotation.z = angle;
          turning.add(board);
        }
      }
    }
    const axle = this.createRod(0.4, across + 2.4, 'iron');
    axle.rotation.x = Math.PI / 2;
    turning.add(axle);
    const upright = new Group().add(turning);
    upright.position.set(...at);
    // Turned so that its +X points along +Z.
    if (along === 'z') upright.rotation.y = -Math.PI / 2;
    this.scene.add(upright);

    const plates = wheel.floors.map(() => {
      const plate = new Group().add(this.createBox(size, floor));
      const hanger = this.createRod(0.1, across + 0.9, 'iron');
      if (along === 'x') hanger.rotation.x = Math.PI / 2;
      else hanger.rotation.z = Math.PI / 2;
      hanger.position.y = -size[1] / 2;
      plate.add(hanger);
      return plate;
    });
    this.scene.add(...plates);
    this.updates.push((blend) => {
      turning.rotation.z = wheel.drawAngle(blend);
      wheel.floors.forEach((each, i) => plates[i].position.copy(each.drawPosition(blend)));
    });
  }

  private addPendulum(pendulum: Pendulum): void {
    const { at, length, radius, thickness, along, material } = pendulum.data;
    // Built facing +Z, so that it swings along X.
    const rod = this.createRod(0.14, length, 'iron');
    rod.position.y = -length / 2;
    const disc = this.createRod(radius, thickness * 0.7, material);
    const rim = this.createPart(new TorusGeometry(radius * 0.94, thickness * 0.36, 6, 32), 'dark bronze');
    const cog = this.createPart(cogShape({ radius: radius * 0.62, teeth: 12, thickness }, ROUND_DETAIL), 'copper');
    disc.rotation.x = Math.PI / 2;
    for (const part of [disc, rim, cog]) part.position.y = -length;
    const joint = this.createRod(0.45, 0.9, 'dark bronze');
    joint.rotation.x = Math.PI / 2;
    const swinging = new Group().add(rod, disc, rim, cog, joint);
    const upright = new Group().add(swinging);
    upright.position.copy(toVector(at));
    if (along === 'z') upright.rotation.y = -Math.PI / 2;
    this.scene.add(upright);
    this.updates.push((blend) => void (swinging.rotation.z = pendulum.drawAngle(blend)));
  }

  /** A pointed hand on one side of the hub, and a round weight on the other. */
  private addClockHand(hand: ClockHand): void {
    const { at, length, width, thickness, material } = hand.data;
    const group = new Group().add(this.createBox([length * 2, thickness, width], material));
    for (const side of [-1, 1]) {
      const edge = this.createBox([length * 2, thickness * 0.5, 0.12], 'brass');
      edge.position.set(0, 0, side * (width / 2 + 0.02));
      group.add(edge);
    }
    const hub = this.createRod(thickness * 1.5, width * 0.5, 'brass');
    hub.rotation.x = Math.PI / 2;
    hub.position.z = -width * 0.5;
    const tip = this.createPart(new CylinderGeometry(0, thickness * 1.6, 1.6, 4), 'brass');
    tip.rotation.z = -Math.PI / 2;
    tip.position.set(length - 0.8, 0, -width / 2 - 0.05);
    const weight = this.createRod(thickness * 1.7, 0.2, 'brass');
    weight.rotation.x = Math.PI / 2;
    weight.position.set(-length + 1, 0, -width / 2 - 0.05);
    group.add(hub, tip, weight);
    group.position.set(...at);
    this.scene.add(group);
    this.updates.push((blend) => void group.quaternion.copy(hand.drawRotation(blend)));
  }

  private addLift(lift: Lift): void {
    const { at, size, material, balloon, chain, spring } = lift.data;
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
    if (chain) {
      const hook = new Vector3(0, height / 2 + 3, 0);
      for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
        group.add(createRope(new Vector3((x * width) / 2.1, height / 2, (z * depth) / 2.1), hook));
      }
      group.add(createRope(hook, new Vector3(0, height / 2 + chain, 0)));
    }
    this.scene.add(group);
    this.updates.push((blend) => group.position.copy(lift.drawPosition(blend)));
    if (spring) {
      const foot = at[1] - spring;
      // As long as it is halfway.
      const long = (at[1] + lift.data.to[1]) / 2 - foot;
      const coils = withShadow(new Mesh(springShape(Math.min(width, depth) * 0.36, long), this.materials.get('copper')));
      this.scene.add(coils);
      this.updates.push((blend) => {
        const { x, y, z } = lift.drawPosition(blend);
        coils.position.set(x, foot, z);
        coils.scale.y = (y - height / 2 - foot) / long;
      });
    }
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
    const { at, size, material, rise, hangsFrom } = hammer.data;
    const [width, height, depth] = size;
    const block = this.createBox(size, material);
    const sole = this.createBox([width + 0.12, 0.35, depth + 0.12], 'hazard');
    sole.position.y = -height / 2 + 0.17;
    const thick = Math.min(width, depth) * 0.22;
    const full = hangsFrom ? hangsFrom - height : rise + 4;
    const rod = withShadow(new Mesh(new CylinderGeometry(thick, thick, full, 8), this.materials.get('iron')));
    rod.position.y = height / 2 + full / 2;
    const group = new Group().add(block, sole, rod);
    this.scene.add(group);
    this.updates.push((blend, _, time) => {
      group.position.copy(hammer.drawPosition(blend));
      if (hangsFrom) {
        // The rest of the rod slides into what it hangs from.
        const length = full - (group.position.y - height / 2 - at[1]);
        rod.scale.y = length / full;
        rod.position.y = height / 2 + length / 2;
      }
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

/** A spring that stands on its origin. */
function springShape(radius: number, long: number): BufferGeometry {
  const [turns, perTurn] = [5, 14];
  const points = Array.from({ length: turns * perTurn + 1 }, (_, i) => {
    const angle = (i / perTurn) * Math.PI * 2;
    return new Vector3(Math.cos(angle) * radius, (i / (turns * perTurn)) * long, Math.sin(angle) * radius);
  });
  return new TubeGeometry(new CatmullRomCurve3(points), turns * perTurn, 0.09, 6);
}

function createRope(from: Vector3, to: Vector3): Mesh {
  const length = from.distanceTo(to);
  const rope = new Mesh(new CylinderGeometry(0.035, 0.035, length, 4), new MeshLambertMaterial({ color: '#5a4630' }));
  rope.position.copy(from).lerp(to, 0.5);
  rope.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), to.clone().sub(from).divideScalar(length));
  return rope;
}
