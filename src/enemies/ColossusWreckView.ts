import { Box3, Euler, Group, IcosahedronGeometry, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, PointLight, Quaternion, Vector3, type Object3D } from 'three';
import { makeGlow } from '../render/glow';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import { scatterPieces, Sparks, type SparkStyle } from '../render/Sparks';
import type { Triple } from '../world/roomData';
import type { Colossus } from './Colossus';
import { FLAT_LIGHT } from './FloorMark';

/** How one piece of it comes to rest. Everything is seen from where the boss knelt, and it looked towards -Z. */
interface Rest {
  part: string;
  at: [x: number, z: number];
  /** In radians. */
  turn: Triple;
  /** How high it flies, and for how many seconds. */
  height: number;
  time: number;
  /** How deep it digs into the floor. */
  sinks: number;
}

/** From the outside in, because each piece is taken out of the one that holds it. */
const RESTS: Rest[] = [
  { part: 'left_forearm', at: [-3.4, -4.6], turn: [-0.4, 0.5, 1.9], height: 4.5, time: 1.25, sinks: 0.3 },
  { part: 'right_forearm', at: [5.4, -3.2], turn: [1.5, -0.7, 0.3], height: 6, time: 1.4, sinks: 0.25 },
  { part: 'left_arm', at: [-4.3, 0.2], turn: [0.3, 0.6, 1.2], height: 2.4, time: 0.95, sinks: 0.35 },
  { part: 'right_arm', at: [3.7, 0.7], turn: [-0.4, -0.3, -1.3], height: 2.8, time: 1, sinks: 0.35 },
  { part: 'leg_1', at: [5.4, 4.4], turn: [0.2, 0.4, -1.1], height: 3, time: 1.1, sinks: 0.15 },
  { part: 'leg_2', at: [-5.2, 3.9], turn: [0.1, -0.5, 1.2], height: 3.4, time: 1.15, sinks: 0.15 },
  { part: 'leg_3', at: [2.4, 6], turn: [1, 0.2, -0.5], height: 4, time: 1.2, sinks: 0.15 },
  { part: 'leg_4', at: [-2.4, 6.2], turn: [1.1, -0.3, 0.6], height: 3.6, time: 1.15, sinks: 0.15 },
  { part: 'head', at: [0.9, -4.7], turn: [-0.35, 0.5, 0.45], height: 3.2, time: 1.1, sinks: 0.3 },
  // The furnace flies the highest.
  { part: 'furnace', at: [-1.7, 4], turn: [0.5, 0.4, -0.75], height: 9, time: 1.7, sinks: 0.45 },
  { part: 'body', at: [0, 0.4], turn: [-0.35, 0.12, 0.62], height: 0.5, time: 0.6, sinks: 0.7 },
];

interface Piece extends Rest {
  object: Object3D;
  /** Where the middle of it is, seen from the point that it turns around, when it lies there. */
  middle: Vector3;
  /** From its lowest point to the point that it turns around. */
  above: number;
  rest: Quaternion;
  from: Vector3;
  fromTurn: Quaternion;
  to: Vector3;
  landed: boolean;
}

/** What is left of the brightness of its metal. */
const BURNT = 0.045;
/** Its cracks and the windows of the furnace still glow: in the beginning, and for good. */
const EMBERS = [1.4, 0.42];
const EMBER_SECONDS = 7;
const FLASH_SECONDS = 0.5;
const FLASH_RADIUS = 11;
const FLASH_LIGHT = 2600;
const EMBER_LIGHT = 14;
const LIGHT_COLOR = '#ff8a3a';
const FIREBALL: SparkStyle = { size: 1.5, lifetime: 1.15, gravity: -2.5 };
const FIRE_COLORS = ['#fff0b0', '#ffb040', '#ff6a1e', '#e23a10'];
const CLOUD: SparkStyle = { size: 1.9, lifetime: 2.3, gravity: -1.1 };
const CLOUD_COLORS = ['#4a4442', '#5d5552', '#37312f'];
const PLUME: SparkStyle = { size: 0.75, lifetime: 3, gravity: -0.9 };
const PLUME_COLOR = '#5d5654';
const PLUME_PER_SECOND = 9;
/** Small fires on the wreck, for this many seconds. */
const BURNING_SECONDS = 9;
const FIRES_PER_SECOND = 16;
const DUST_COLOR = '#a8957a';
/** How far from its middle the smoke and the fires are. */
const HEAP = new Vector3(2.4, 2.2, 2);

/** The end of the boss: it blows up, its pieces fly away, and they lie there as a smoking heap. */
export class ColossusWreckView {
  readonly parts: Object3D[];
  private readonly group = new Group();
  private readonly pieces: Piece[];
  private readonly glows: MeshBasicMaterial[] = [];
  private readonly flash: Mesh<IcosahedronGeometry, MeshBasicMaterial>;
  private readonly light = new PointLight(LIGHT_COLOR, 0, 40);
  private readonly fireball = new Sparks(FIREBALL, 260);
  private readonly cloud = new Sparks(CLOUD, 200);
  private readonly plume = new Sparks(PLUME, 160);
  private age = 0;
  /** False if you skipped the scene. */
  private filmed = true;

  constructor(
    private readonly boss: Colossus,
    library: ModelLibrary,
  ) {
    const { model: name } = boss.tuning;
    const model = library.create(name);
    model.updateMatrixWorld(true);
    findPart(model, 'flames', name).removeFromParent();
    this.pieces = RESTS.map((rest) => this.takeOut(model, rest, name));
    this.flash = makeGlow(new Mesh(new IcosahedronGeometry(1, 3), new MeshBasicMaterial({ ...FLAT_LIGHT, color: '#ffd890' })));
    this.group.add(...this.pieces.map(({ object }) => object), this.flash, this.light);
    this.group.visible = false;
    makeGlow(this.fireball.mesh);
    this.parts = [this.group, this.fireball.mesh, this.cloud.mesh, this.plume.mesh];
  }

  /**
   * Call when it explodes. Its pieces start where they are in `model`. After a skipped scene you can stand
   * right in front of it, so then there is no flash, and nothing that hides everything.
   */
  explode(model: Object3D, sparks: Sparks): void {
    const { boss, pieces, group } = this;
    this.filmed = boss.scene !== null;
    group.visible = true;
    this.age = 0;
    model.updateMatrixWorld(true);
    for (const piece of pieces) {
      const { part, at, middle, above, sinks } = piece;
      findPart(model, part, boss.tuning.model).matrixWorld.decompose(piece.from, piece.fromTurn, new Vector3());
      // The heap lies the way in which it looked.
      piece.rest = boss.rotation.clone().multiply(new Quaternion().setFromEuler(new Euler(...piece.turn)));
      piece.to.copy(boss.floorAround(new Vector3(at[0], 0, at[1])));
      piece.to.sub(middle.clone().setY(0).applyQuaternion(boss.rotation));
      piece.to.y += above - sinks;
      piece.landed = false;
    }
    const heart = this.heart(3.4);
    this.flash.position.copy(heart);
    this.light.position.copy(heart);
    scatterPieces(sparks, heart, 260, 22);
    if (!this.filmed) {
      this.plume.burst(heart, PLUME_COLOR, 50, 6);
      return;
    }
    for (const color of FIRE_COLORS) {
      this.fireball.burst(heart, color, 34, 9);
      this.fireball.burst(heart, color, 26, 20);
    }
    for (const color of CLOUD_COLORS) this.cloud.burst(heart, color, 40, 7);
  }

  /** Call when it is whole again. */
  hide(): void {
    this.group.visible = false;
  }

  /** `sparks` are the small bits of metal that all enemies share. */
  update(seconds: number, time: number, sparks: Sparks, fire: Sparks): void {
    if (this.group.visible) {
      this.age += seconds;
      for (const piece of this.pieces) this.movePiece(piece, sparks);
      this.shine(time);
      if (seconds > 0) this.smoulder(seconds, fire);
    }
    for (const pieces of [this.fireball, this.cloud, this.plume]) pieces.update(seconds);
  }

  /** Takes one piece out of the model, and works out how it will lie on the floor. */
  private takeOut(model: Object3D, rest: Rest, name: string): Piece {
    const object = findPart(model, rest.part, name);
    object.removeFromParent();
    object.position.set(0, 0, 0);
    object.rotation.set(...rest.turn);
    object.updateMatrixWorld(true);
    const box = new Box3().setFromObject(object, true);
    object.traverse((shape) => {
      if (!(shape instanceof Mesh)) return;
      const { material } = shape;
      if (material instanceof MeshStandardMaterial) material.color.multiplyScalar(BURNT);
      if (!(material instanceof MeshBasicMaterial)) return;
      // The light in its head is out, except for the cracks.
      if (rest.part === 'head' && !isCrack(shape)) material.color.setScalar(0.03);
      else this.glows.push(material);
    });
    return {
      ...rest,
      object,
      middle: box.getCenter(new Vector3()),
      above: -box.min.y,
      rest: object.quaternion.clone(),
      from: new Vector3(),
      fromTurn: new Quaternion(),
      to: new Vector3(),
      landed: false,
    };
  }

  private movePiece(piece: Piece, sparks: Sparks): void {
    const { object, from, to, fromTurn, rest, height, time } = piece;
    const share = Math.min(1, this.age / time);
    object.position.lerpVectors(from, to, share).y += height * 4 * share * (1 - share);
    object.quaternion.slerpQuaternions(fromTurn, rest, MathUtils.smoothstep(share, 0, 0.95));
    if (share < 1 || piece.landed) return;
    piece.landed = true;
    const place = to.clone().setY(this.boss.position.y + 0.3);
    this.plume.burst(place, DUST_COLOR, 9, 3);
    sparks.burst(place, '#ffc987', 10, 7);
  }

  private shine(time: number): void {
    const { flash, light, age } = this;
    const burst = this.filmed ? Math.min(1, age / FLASH_SECONDS) : 1;
    flash.visible = burst < 1;
    flash.scale.setScalar(FLASH_RADIUS * (0.15 + 0.85 * Math.sqrt(burst)));
    flash.material.opacity = 0.85 * (1 - burst) ** 1.5;
    const embers = MathUtils.lerp(EMBERS[0], EMBERS[1], MathUtils.smoothstep(age, 0, EMBER_SECONDS));
    this.glows.forEach((material, i) => material.color.setScalar(embers * (1 + 0.22 * Math.sin(time * 2.3 + i * 1.7))));
    light.intensity = EMBER_LIGHT * embers * (0.92 + 0.08 * Math.sin(time * 9)) + FLASH_LIGHT * (1 - burst) ** 2;
  }

  /** Smoke rises from it for as long as it lies there. In the beginning it also burns. */
  private smoulder(seconds: number, fire: Sparks): void {
    const somewhere = () => this.heart(1).add(new Vector3().randomDirection().multiply(HEAP).setY(Math.random() * HEAP.y));
    if (Math.random() < PLUME_PER_SECOND * seconds) this.plume.burst(somewhere(), PLUME_COLOR, 1, 0.4, new Vector3(0.3, 1.4, 0));
    const burning = 1 - this.age / BURNING_SECONDS;
    if (Math.random() < FIRES_PER_SECOND * seconds * burning) fire.burst(somewhere(), FIRE_COLORS[1 + Math.floor(Math.random() * 3)], 2, 0.7, new Vector3(0, 1.4, 0));
  }

  private heart(height: number): Vector3 {
    return this.boss.position.clone().setY(this.boss.position.y + height);
  }
}

function isCrack(shape: Object3D): boolean {
  for (let each: Object3D | null = shape; each; each = each.parent) if (each.name.startsWith('cracks')) return true;
  return false;
}
