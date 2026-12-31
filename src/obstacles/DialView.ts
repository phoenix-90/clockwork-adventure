import { BoxGeometry, type BufferGeometry, Color, ExtrudeGeometry, Group, Mesh, type MeshLambertMaterial, type Object3D, Shape, TorusGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MaterialLibrary } from '../world/MaterialLibrary';
import { cogShape } from '../world/shapes';
import type { Dial } from './Dial';
import { dialWay, WEDGE_ANGLE, WEDGES, wedgeOutline } from './dialShape';

const NUMBERS = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
/** The strokes of each letter: how far beside its middle, and how much it leans, both as shares of its height. */
const STROKES: Record<string, [beside: number, lean: number][]> = { I: [[0, 0]], V: [[-0.17, 0.32], [0.17, -0.32]], X: [[0, 0.5], [0, -0.5]] };
const LETTER_WIDTH: Record<string, number> = { I: 0.34, V: 0.84, X: 0.8 };
/** Dark enamel, so that everything that glows on it is easy to see. */
const FACE = new Color('#1d2a72');
const FACE_BURNING = new Color('#4a1a38');
/** How much its numbers shine by themselves, and in which colour: before midnight and after it. */
const SHINES = 0.75;
const CALM = new Color('#ffc46a');
const BURNING = new Color('#ff4a20');
const ABOVE = 0.012;

/** Draws the clock on the floor. Each number is a piece of its own, because some of them fall. */
export class DialView {
  readonly group = new Group();
  private readonly wedges: Group[];
  private readonly face: MeshLambertMaterial;
  private readonly numbers: MeshLambertMaterial;
  private burning = 0;

  constructor(
    private readonly dial: Dial,
    materials: MaterialLibrary,
  ) {
    const { inner, outer, data } = dial;
    const { thickness } = data;
    this.face = materials.get('clock cream').clone();
    this.face.emissiveIntensity = 0;
    this.numbers = materials.get('gold').clone();
    const part = (shape: BufferGeometry, material: MeshLambertMaterial) => {
      const mesh = new Mesh(shape, material);
      mesh.receiveShadow = true;
      return mesh;
    };
    const [gold, dark, brass] = ['gold', 'dark bronze', 'brass'].map((name) => materials.get(name));

    this.wedges = NUMBERS.map((letters, i) => {
      // A small gap between two numbers shows where the floor can break.
      const outline = wedgeOutline(i, inner, outer);
      const wedge = new Group().add(part(slab(outline, thickness), this.face));
      const edge = outline.map((corner, at) => bar(corner, outline[(at + 1) % outline.length], 0.16, 0.05));
      const rim = outline.slice(1, -1).flatMap((corner, at) => (at < 4 ? [bar(corner.clone().multiplyScalar(0.985), outline[at + 2].clone().multiplyScalar(0.985), 0.7, 0.07)] : []));
      wedge.add(part(joined([...rim, ...edge]), gold), part(joined([...numeral(letters, i, (inner + outer) * 0.52, (outer - inner) * 0.36), ...minutes(i, outer * 0.945)]), this.numbers));
      return wedge;
    });

    const corners = Array.from({ length: WEDGES }, (_, i) => dialWay({ turn: 0 }, (i + 0.5) * WEDGE_ANGLE).multiplyScalar(inner));
    const middle = part(slab(corners, thickness), dark);
    const ring = (radius: number, thick: number) => new TorusGeometry(radius, thick, 4, 48).rotateX(Math.PI / 2).scale(1, 0.4, 1);
    const cog = part(cogShape({ radius: inner * 0.62, teeth: 24, thickness: 0.05, spokes: 8 }, 'high').rotateX(-Math.PI / 2).translate(0, ABOVE * 2, 0), brass);
    const star = part(joined(Array.from({ length: WEDGES }, (_, i) => bar(dialWay({ turn: 0 }, i * WEDGE_ANGLE).multiplyScalar(inner * 0.7), dialWay({ turn: 0 }, i * WEDGE_ANGLE).multiplyScalar(inner * 0.92), i % 3 ? 0.14 : 0.34, 0.05))), gold);
    this.group.add(...this.wedges, middle, cog, star, part(ring(inner * 0.965, 0.14), gold), part(ring(inner * 0.4, 0.1), gold));
    this.group.position.copy(dial.center);
    this.group.rotation.y = dial.turn;
  }

  update(seconds: number, time: number): void {
    const { dial } = this;
    this.burning += ((dial.burning ? 1 : 0) - this.burning) * Math.min(1, seconds * 1.6);
    this.face.color.copy(FACE).lerp(FACE_BURNING, this.burning);
    this.numbers.emissive.copy(CALM).lerp(BURNING, this.burning);
    this.numbers.emissiveIntensity = SHINES + this.burning * 0.15 * Math.sin(time * 2.4);
    this.wedges.forEach((wedge, i) => {
      const [cracked, fallen] = [dial.crackedAt(i), dial.fallenAt(i)];
      wedge.visible = fallen !== null;
      const shake = cracked > 0 && fallen === 0 ? 0.03 + 0.07 * cracked : 0;
      wedge.position.set(Math.sin(time * 71 + i) * shake, -(fallen ?? 0) - shake, Math.sin(time * 63 + i * 2) * shake);
      // It tips over the edge on its way down.
      const tilt = (fallen ?? 0) * 0.018;
      const across = dialWay({ turn: 0 }, i * WEDGE_ANGLE + Math.PI / 2);
      wedge.quaternion.setFromAxisAngle(across, tilt);
    });
  }

  get parts(): Object3D[] {
    return [this.group];
  }
}

const joined = (shapes: BufferGeometry[]): BufferGeometry => {
  const whole = mergeGeometries(shapes.map((shape) => (shape.index ? shape.toNonIndexed() : shape)));
  if (!whole) throw new Error('The shapes of the dial do not fit together');
  return whole;
};

/** A flat piece with its top at height 0. */
function slab(outline: Vector3[], thickness: number): BufferGeometry {
  const shape = new Shape();
  // The shape is drawn upright, and then laid down, so its up is towards -Z.
  outline.forEach(({ x, z }, i) => (i === 0 ? shape.moveTo(x, -z) : shape.lineTo(x, -z)));
  return new ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -thickness, 0);
}

/** A thin bar that lies on the dial. */
function bar(from: Vector3, to: Vector3, wide: number, high: number): BufferGeometry {
  const way = to.clone().sub(from);
  return new BoxGeometry(wide, high, way.length()).rotateY(Math.atan2(way.x, way.z)).translate((from.x + to.x) / 2, ABOVE, (from.z + to.z) / 2);
}

/** Roman letters whose tops are towards the rim. */
function numeral(letters: string, hour: number, radius: number, high: number): BufferGeometry[] {
  const width = [...letters].reduce((sum, letter) => sum + LETTER_WIDTH[letter], 0);
  // The long ones have to fit between their edges.
  const size = Math.min(high, (radius * WEDGE_ANGLE * 0.74) / width);
  let across = -width / 2;
  const strokes: BufferGeometry[] = [];
  for (const letter of letters) {
    const middle = across + LETTER_WIDTH[letter] / 2;
    for (const [beside, lean] of STROKES[letter]) {
      strokes.push(new BoxGeometry(size * 0.15, 0.05, size * (1 + Math.abs(lean) * 0.1)).rotateY(lean).translate((middle + beside) * size, ABOVE, -radius));
    }
    for (const end of [-1, 1]) strokes.push(new BoxGeometry(size * LETTER_WIDTH[letter] * 0.86, 0.05, size * 0.07).translate(middle * size, ABOVE * 1.5, -radius + (end * size) / 2));
    across += LETTER_WIDTH[letter];
  }
  return strokes.map((stroke) => stroke.rotateY(-hour * WEDGE_ANGLE));
}

/** The marks of five minutes. */
function minutes(hour: number, radius: number): BufferGeometry[] {
  return [-2, -1, 0, 1, 2].map((minute) =>
    new BoxGeometry(minute === 0 ? 0.5 : 0.16, 0.05, minute === 0 ? 1.1 : 0.7).translate(0, ABOVE, -radius).rotateY(-(hour + minute / 5) * WEDGE_ANGLE));
}
