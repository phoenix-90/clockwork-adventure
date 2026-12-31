import {
  CylinderGeometry,
  DataTexture,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  LinearFilter,
  MathUtils,
  Matrix4,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  RGBAFormat,
  Vector3,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CombatEvent } from '../combat/events';
import { BouncersView } from './BouncersView';
import type { MaterialLibrary } from './MaterialLibrary';
import { toVector, type FieldData, type TreeData } from './roomData';
import { WeatherView, type WeatherKind } from './WeatherView';

const UP = new Vector3(0, 1, 0);
const TREE_KINDS = 4;
/** A tree falls over when the mech is this near, and lies this far down, in radians. */
const PUSH_DISTANCE = 4.6;
const LYING = 1.48;
/** Only what happens this near to the ground where they stand, up or down, knocks them over. */
const PUSH_HEIGHT = 9;
/** Blasts knock over what is this near. */
const BLASTS: Partial<Record<CombatEvent['type'], number>> = { mechLands: 13, missileExplodes: 6, mechCuts: 9 };
const BANKS = 40;
const MIST_COLOR = '#d8c6ae';

interface Tree {
  mesh: InstancedMesh;
  index: number;
  at: Vector3;
  turn: number;
  height: number;
  /** Null while it stands. */
  fall: { axis: Vector3; angle: number; speed: number } | null;
}

interface Bank {
  at: Vector3;
  size: Vector3;
  drift: number;
}

/** The bare trees and the mist of the open field, and the weather in the places around it. */
export class FieldView {
  readonly group = new Group();
  private readonly trees: Tree[] = [];
  private readonly banks: Bank[];
  private readonly mist: InstancedMesh;
  private readonly weather: WeatherView[];
  private readonly caps: BouncersView;
  private time = 0;

  constructor(field: FieldData, trees: readonly TreeData[], materials: MaterialLibrary) {
    for (let kind = 0; kind < TREE_KINDS; kind++) {
      const some = trees.filter((_, i) => i % TREE_KINDS === kind);
      if (some.length === 0) continue;
      const mesh = new InstancedMesh(treeShape(kind + 1), materials.get('dead wood'), some.length);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      some.forEach(({ at, height, turn }, index) => {
        const tree: Tree = { mesh, index, at: toVector(at), turn: MathUtils.degToRad(turn), height, fall: null };
        this.trees.push(tree);
        place(tree);
      });
      this.group.add(mesh);
    }
    // In an arena you have to see everything.
    this.banks = field.land.round ? [] : createBanks(field);
    this.mist = new InstancedMesh(
      new PlaneGeometry(1, 1),
      new MeshBasicMaterial({ color: MIST_COLOR, map: createHaze(), transparent: true, opacity: 0.42, depthWrite: false }),
      this.banks.length,
    );
    this.mist.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mist.frustumCulled = false;
    this.group.add(this.mist);
    this.weather = field.places.flatMap((place) => (place.weather ? [new WeatherView(place, place.weather)] : []));
    for (const { points } of this.weather) this.group.add(points);
    this.caps = new BouncersView(field.bouncers, materials);
    this.group.add(this.caps.group);
  }

  /** From 0 to 1: how much of this weather is around you. */
  weatherOf(kind: WeatherKind): number {
    return Math.max(0, ...this.weather.filter((each) => each.kind === kind).map(({ strength }) => strength));
  }

  /** `walker` is where the mech stands on the ground, or null. */
  update(seconds: number, camera: Vector3, walker: Vector3 | null, events: readonly CombatEvent[]): void {
    this.time += seconds;
    for (const event of events) {
      const reach = BLASTS[event.type];
      if (reach && 'point' in event) this.knockOver(event.point, reach);
    }
    for (const each of this.weather) each.update(seconds, camera);
    this.caps.update(seconds, events);
    if (walker) this.knockOver(walker, PUSH_DISTANCE);
    for (const tree of this.trees) {
      const { fall } = tree;
      if (!fall || (fall.angle === LYING && fall.speed === 0)) continue;
      fall.speed += (0.5 + 2.6 * Math.sin(fall.angle)) * seconds;
      fall.angle += fall.speed * seconds;
      if (fall.angle >= LYING) {
        // It bounces a little.
        fall.angle = LYING;
        fall.speed = fall.speed > 0.6 ? fall.speed * -0.22 : 0;
      }
      place(tree);
    }
    const matrix = new Matrix4();
    this.banks.forEach(({ at, size, drift }, i) => {
      const spot = at.clone();
      spot.x += Math.sin(this.time * 0.05 * drift + i) * 9;
      spot.z += Math.cos(this.time * 0.04 * drift + i * 2) * 9;
      const turn = new Quaternion().setFromAxisAngle(UP, Math.atan2(camera.x - spot.x, camera.z - spot.z));
      this.mist.setMatrixAt(i, matrix.compose(spot, turn, size));
    });
    this.mist.instanceMatrix.needsUpdate = true;
  }

  /** All trees stand again. */
  reset(): void {
    for (const tree of this.trees) {
      tree.fall = null;
      place(tree);
    }
  }

  private knockOver(point: Vector3, reach: number): void {
    for (const tree of this.trees) {
      if (tree.fall || Math.hypot(tree.at.x - point.x, tree.at.z - point.z) > reach || Math.abs(tree.at.y - point.y) > PUSH_HEIGHT) continue;
      const away = tree.at.clone().sub(point).setY(0);
      if (away.lengthSq() < 0.01) away.set(1, 0, 0);
      tree.fall = { axis: UP.clone().cross(away).normalize(), angle: 0.02, speed: 0.9 };
    }
  }
}

function place({ mesh, index, at, turn, height, fall }: Tree): void {
  const rotation = new Quaternion().setFromAxisAngle(UP, turn);
  if (fall) rotation.premultiply(new Quaternion().setFromAxisAngle(fall.axis, fall.angle));
  mesh.setMatrixAt(index, new Matrix4().compose(at, rotation, new Vector3().setScalar(height)));
  mesh.instanceMatrix.needsUpdate = true;
}

/** Mist lies along the edges, and thinner over the field. */
function createBanks({ at, size }: FieldData): Bank[] {
  const random = randomNumbers(77);
  const between = (from: number, to: number) => MathUtils.lerp(from, to, random());
  const [x, y, z] = at;
  return Array.from({ length: BANKS }, (_, i) => {
    const inside = i % 4 === 0;
    const angle = (i / BANKS) * Math.PI * 2;
    const out = inside ? between(0.4, 0.7) : between(0.9, 1.05);
    // A square with round corners.
    const round = 1 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))) ** 0.7;
    const height = inside ? between(3, 5) : between(12, 22);
    // Not through the wall next to the sandbox.
    const across = Math.min(x + Math.cos(angle) * round * out * (size[0] / 2), x + size[0] / 2 - 34);
    return {
      at: new Vector3(across, y + height * 0.5, z + Math.sin(angle) * round * out * (size[1] / 2)),
      size: new Vector3(between(55, 95), height, 1),
      drift: between(0.6, 1.6),
    };
  });
}

/** A soft white spot. */
function createHaze(): DataTexture {
  const size = 48;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const distance = Math.hypot((x + 0.5) / size - 0.5, (y + 0.5) / size - 0.5) * 2;
      pixels.set([255, 255, 255, 255 * MathUtils.smoothstep(1 - distance, 0, 0.9)], (y * size + x) * 4);
    }
  }
  const texture = new DataTexture(pixels, size, size, RGBAFormat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** A bare tree that is one metre high. */
function treeShape(seed: number): BufferGeometry {
  const random = randomNumbers(seed * 131);
  const pieces: BufferGeometry[] = [];
  const grow = (from: Vector3, way: Vector3, length: number, radius: number, level: number) => {
    const shape = new CylinderGeometry(radius * 0.62, radius, length, level === 0 ? 7 : 4, 1, true);
    const turn = new Quaternion().setFromUnitVectors(UP, way);
    const middle = from.clone().addScaledVector(way, length / 2);
    pieces.push(shape.applyMatrix4(new Matrix4().compose(middle, turn, new Vector3(1, 1, 1))));
    if (level === 3) return;
    const count = level === 0 ? 4 : 3;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + random() * 2;
      const spread = 0.45 + random() * 0.65;
      const side = new Vector3(Math.cos(angle), 0, Math.sin(angle));
      const branch = way.clone().addScaledVector(side, spread).normalize();
      const start = from.clone().addScaledVector(way, length * (0.6 + 0.38 * random()));
      grow(start, branch, length * (0.5 + 0.22 * random()), radius * 0.55, level + 1);
    }
  };
  // It starts a bit below the ground, so that there is no gap when it falls.
  grow(new Vector3(0, -0.02, 0), new Vector3((random() - 0.5) * 0.18, 1, (random() - 0.5) * 0.18).normalize(), 0.47, 0.034, 0);
  const shape = mergeGeometries(pieces);
  for (const piece of pieces) piece.dispose();
  return shape;
}

/** Repeatable random numbers from 0 to 1. */
function randomNumbers(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}
