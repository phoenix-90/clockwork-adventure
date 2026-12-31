import {
  BoxGeometry,
  ExtrudeGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PointLight,
  Shape,
  SphereGeometry,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeGlow } from '../render/glow';
import type { MaterialLibrary } from '../world/MaterialLibrary';
import type { Triple } from '../world/roomData';
import { boxShape } from '../world/shapes';
import { DOOR_AHEAD, type ExitDoor } from './ExitDoor';
import { createNamePlate, PLATE_HEIGHT } from './namePlate';

const LIGHT = '#ffd590';
/** The front of the wall is this far in front of the middle of the door. */
const WALL_FRONT = 0.3;
const POST = { width: 0.42, front: 0.2 };
const BEAM_HEIGHT = 0.36;
const LEAF_DEPTH = 0.16;
const RIVET = 0.045;
/** Even, so that half a turn brings the cog back to the same shape. */
const COG_TEETH = 12;
/** The cog turns during this share of the time, and then the halves slide apart. */
const TURN_SHARE = 0.35;
/** The point light in front of the door, while it is shut and open. */
const BRIGHTNESS = { shut: 26, open: 90 };
const LEAST_PLATE_WIDTH = 4.4;

/** One half of the door. Half of the cog is on it, and turns around the middle of the door. */
interface Leaf {
  side: number;
  group: Group;
  cog: Group;
}

/** Draws the door to the next level: a brass frame with lamps, two halves with a cog, and a name plate. */
export class ExitDoorView {
  readonly group = new Group();
  private readonly leaves: Leaf[];
  private readonly glare: PointLight;

  constructor(
    private readonly door: ExitDoor,
    /** What is written above it. A colon starts a new line. */
    name: string,
    private readonly materials: MaterialLibrary,
  ) {
    const { at, size, turn = 0 } = door.data;
    const [width, height] = size;
    this.group.position.set(...at);
    this.group.rotation.y = MathUtils.degToRad(turn);

    const light = new Mesh(
      new BoxGeometry(...size).translate(0, height / 2, 0),
      new MeshBasicMaterial({ color: LIGHT, transparent: true, opacity: 0.93, fog: false, depthWrite: false }),
    );
    this.glare = new PointLight(LIGHT, BRIGHTNESS.shut, 14);
    this.glare.position.set(0, height * 0.7, DOOR_AHEAD + 1.6);

    this.leaves = [-1, 1].map((side) => this.createLeaf(side, width, height));
    const plate = createNamePlate(name.split(': '), Math.max(LEAST_PLATE_WIDTH, width + 2 * POST.width + 0.2), materials);
    plate.position.set(0, height + BEAM_HEIGHT + PLATE_HEIGHT / 2, DOOR_AHEAD + WALL_FRONT);
    this.group.add(makeGlow(light), this.glare, this.createFrame(width, height), plate, ...this.leaves.map(({ group }) => group));
    this.update(0);
  }

  update(blend: number): void {
    const open = this.door.drawShare(blend);
    const turned = MathUtils.smoothstep(open, 0, TURN_SHARE);
    const apart = MathUtils.smoothstep(open, TURN_SHARE * 0.8, 1);
    for (const { side, group, cog } of this.leaves) {
      group.position.x = (side * apart * this.door.data.size[0]) / 2;
      cog.rotation.z = (1 - turned) * Math.PI;
    }
    this.glare.intensity = MathUtils.lerp(BRIGHTNESS.shut, BRIGHTNESS.open, apart);
  }

  /** Posts, a beam with rivets, and a lamp on each side. */
  private createFrame(width: number, height: number): Group {
    const frame = new Group();
    const front = DOOR_AHEAD + WALL_FRONT;
    const outside = width / 2 + POST.width;
    const brass: BufferGeometry[] = [];
    const bronze: BufferGeometry[] = [];
    const rivets: BufferGeometry[] = [];
    const lamps: BufferGeometry[] = [];

    // Goes a little into the doorway, so that it covers the edge of the wall.
    const depth = POST.front + 0.35;
    const z = front + POST.front - depth / 2;
    brass.push(block([2 * outside + 0.12, BEAM_HEIGHT, depth + 0.06], [0, height + BEAM_HEIGHT / 2 - 0.02, z]));
    const across = Math.round((2 * outside) / 0.42);
    for (let i = 0; i <= across; i++) {
      const x = MathUtils.lerp(-outside + 0.08, outside - 0.08, i / across);
      rivets.push(rivet(x, height + BEAM_HEIGHT / 2, front + POST.front + 0.03));
    }
    for (const side of [-1, 1]) {
      const x = side * (width / 2 + POST.width / 2 - 0.02);
      const post = POST.width;
      brass.push(block([post, height, depth], [x, height / 2, z]));
      bronze.push(block([post + 0.12, 0.34, depth + 0.1], [x, 0.17, z]));
      bronze.push(block([post + 0.08, 0.14, depth + 0.08], [x, height - 0.12, z]));
      for (const share of [0.2, 0.36, 0.52, 0.86]) rivets.push(rivet(x, height * share, front + POST.front));

      const lampAt = height * 0.69;
      const lampZ = front + POST.front + 0.16;
      bronze.push(block([0.1, 0.08, 0.2], [x, lampAt - 0.2, lampZ - 0.08]));
      bronze.push(block([0.28, 0.06, 0.28], [x, lampAt - 0.16, lampZ]));
      bronze.push(block([0.3, 0.08, 0.3], [x, lampAt + 0.17, lampZ]));
      lamps.push(new SphereGeometry(0.15, 12, 8).translate(x, lampAt, lampZ));
    }
    frame.add(this.mesh(brass, 'brass'), this.mesh(bronze, 'dark bronze'), this.mesh(rivets, 'copper'));
    frame.add(makeGlow(new Mesh(mergeGeometries(lamps), new MeshBasicMaterial({ color: '#ffb24d', fog: false }))));
    return frame;
  }

  /** `side` is -1 for the left half and 1 for the right one. */
  private createLeaf(side: number, width: number, height: number): Leaf {
    const half = width / 2;
    const middle = side * (half / 2);
    const face = LEAF_DEPTH / 2;
    const wood = [block([half, height, LEAF_DEPTH], [middle, height / 2, 0])];
    const brass = [block([0.12, height, LEAF_DEPTH + 0.06], [side * 0.06, height / 2, 0])];
    const rivets: BufferGeometry[] = [];
    for (const y of [0.16, height * 0.5, height - 0.18]) {
      brass.push(block([half - 0.12, 0.2, LEAF_DEPTH + 0.04], [side * (half / 2 + 0.06), y, 0]));
      for (const share of [0.3, 0.6, 0.9]) rivets.push(rivet(side * half * share, y, face + 0.02));
    }
    // Grooves between the boards.
    const grooves = [0.36, 0.68].map((share) => block([0.03, height - 0.4, 0.01], [side * half * share, height / 2, face]));

    const radius = Math.min(half * 0.62, height * 0.3);
    const cog = new Group();
    cog.position.set(0, height * 0.5, face + 0.08);
    cog.add(this.mesh([halfCog(radius, side)], 'copper'), this.mesh([halfDisc(radius * 0.52, 0.13, side)], 'brass'));
    cog.add(this.mesh([halfDisc(radius * 0.2, 0.17, side)], 'dark bronze'));

    const group = new Group();
    group.position.z = DOOR_AHEAD;
    group.add(this.mesh(wood, 'dark wood'), this.mesh(brass, 'brass'), this.mesh(rivets, 'copper'), this.mesh(grooves, 'iron'), cog);
    return { side, group, cog };
  }

  private mesh(shapes: BufferGeometry[], material: string): Mesh {
    const mesh = new Mesh(mergeGeometries(shapes), this.materials.get(material));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

function block(size: Triple, middle: Triple): BufferGeometry {
  return boxShape(size).translate(...middle);
}

function rivet(x: number, y: number, z: number): BufferGeometry {
  return new SphereGeometry(RIVET, 8, 6).scale(1, 1, 0.6).translate(x, y, z);
}

/** The left or right half of a cog around 0, cut straight down through the middle. */
function halfCog(radius: number, side: number): BufferGeometry {
  const inner = radius * 0.82;
  const tooth = (Math.PI * 2) / COG_TEETH;
  const start = side > 0 ? -Math.PI / 2 : Math.PI / 2;
  const shape = new Shape().moveTo(0, 0);
  const to = (share: number, distance: number) => {
    const angle = start + share * tooth;
    shape.lineTo(Math.cos(angle) * distance, Math.sin(angle) * distance);
  };
  for (let i = 0; i < COG_TEETH / 2; i++) {
    to(i, inner);
    to(i + 0.22, inner);
    to(i + 0.32, radius);
    to(i + 0.68, radius);
    to(i + 0.78, inner);
  }
  to(COG_TEETH / 2, inner);
  shape.closePath();
  return extrude(shape, 0.1);
}

function halfDisc(radius: number, depth: number, side: number): BufferGeometry {
  const start = side > 0 ? -Math.PI / 2 : Math.PI / 2;
  const shape = new Shape().absarc(0, 0, radius, start, start + Math.PI, false);
  shape.closePath();
  return extrude(shape, depth);
}

function extrude(shape: Shape, depth: number): BufferGeometry {
  return new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -0.05);
}
