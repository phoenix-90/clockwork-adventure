import { CylinderGeometry, Group, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CombatEvent } from '../combat/events';
import { makeGlow } from '../render/glow';
import { capShape, onCap } from './caps';
import type { MaterialLibrary } from './MaterialLibrary';
import { toVector, type BouncerData } from './roomData';

const UP = new Vector3(0, 1, 0);
const SPOTS = 9;
/** How a cap gives way when the mech lands on it: how far, how quickly it calms down, and how fast it wobbles. */
const WOBBLE = { depth: 0.42, calms: 3.4, speed: 15, seconds: 2 };

interface Cap {
  group: Group;
  data: BouncerData;
  /** Seconds since the mech landed on it. */
  age: number;
}

/** The caps of the giant mushrooms. They wobble when the mech bounces off them. */
export class BouncersView {
  readonly group = new Group();
  private readonly caps: Cap[];

  constructor(bouncers: readonly BouncerData[], materials: MaterialLibrary) {
    this.caps = bouncers.map((data, i) => {
      const group = new Group();
      group.position.copy(toVector(data.at));
      const cap = new Mesh(capShape(data), materials.get(data.material));
      cap.castShadow = true;
      cap.receiveShadow = true;
      const spots = new Mesh(spotShapes(data, i), materials.get(data.spots));
      if (materials.hasHalo(data.spots)) makeGlow(spots);
      group.add(cap, spots);
      this.group.add(group);
      return { group, data, age: Infinity };
    });
  }

  update(seconds: number, events: readonly CombatEvent[]): void {
    for (const event of events) if (event.type === 'mechBounces') this.press(event.point);
    for (const cap of this.caps) {
      if (cap.age > WOBBLE.seconds) continue;
      cap.age += seconds;
      const deep = cap.age > WOBBLE.seconds ? 0 : WOBBLE.depth * Math.exp(-cap.age * WOBBLE.calms) * Math.cos(cap.age * WOBBLE.speed);
      cap.group.scale.set(1 + deep * 0.22, 1 - deep, 1 + deep * 0.22);
    }
  }

  private press(point: Vector3): void {
    const distance = ({ data }: Cap) => toVector(data.at).distanceTo(point);
    const [first, ...others] = this.caps;
    if (first) others.reduce((nearest, cap) => (distance(cap) < distance(nearest) ? cap : nearest), first).age = 0;
  }
}

/** Round spots all over the top. */
function spotShapes(data: BouncerData, seed: number) {
  const shapes = Array.from({ length: SPOTS }, (_, i) => {
    const out = i === 0 ? 0.08 : 0.34 + ((i * 0.37 + seed * 0.13) % 0.5);
    const { point, normal } = onCap(data, out, i * 2.4 + seed);
    const size = data.radius * (0.09 + ((i * 7 + seed * 3) % 5) * 0.018);
    const turn = new Quaternion().setFromUnitVectors(UP, normal);
    return new CylinderGeometry(size * 0.8, size, data.radius * 0.05, 12).applyMatrix4(new Matrix4().compose(point, turn, new Vector3(1, 1, 1)));
  });
  const all = mergeGeometries(shapes);
  for (const shape of shapes) shape.dispose();
  return all;
}
