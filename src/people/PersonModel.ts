import { BufferAttribute, MathUtils, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, Quaternion, Vector3, type BufferGeometry, type Material, type Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { turnBetween } from '../core/angles';
import { BodyMotion } from '../player/BodyMotion';
import { applyLook, paint } from '../player/characterLook';
import { PlayerRig, SIDES, type Side } from '../player/PlayerRig';
import { makeGlow } from '../render/glow';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import type { PersonLook, PersonPose } from './peopleData';
import type { Person } from './Person';

export const PERSON_MODEL = 'person';

const { clamp, damp } = MathUtils;
const DARK_LEATHER = '#4a2f24';
const PLAIN_CLOTH = '#8a7a64';
/** They cover the legs. A knee that bends through them has the same colour, so nobody sees it. */
const LONG_CLOTHES: readonly string[] = ['robe', 'skirt'];
/** The parts that move. Everything else is joined to the one that it hangs on. */
const MOVING = ['hips', 'body', 'head', 'held', ...SIDES.flatMap((side) => ['arm', 'forearm', 'hand', 'leg', 'shin', 'foot'].map((part) => `${side}_${part}`))];
/** How far the head turns to you, in radians. */
const NECK = 1.1;
/** How far they go down when they duck, in metres, and how far they bend, in radians. */
const DUCK = { drop: 0.42, bend: 0.6 };

/** Where a hand is, and where its elbow points. In metres, for the right side. A left hand is the same mirrored. */
export interface Reach {
  hand: readonly [number, number, number];
  elbow: readonly [number, number, number];
}

const HANGING: Reach = { hand: [0.37, 0.86, -0.06], elbow: [0.4, 0, 1] };
const OVER_HEAD: Reach = { hand: [0.12, 1.36, -0.42], elbow: [1, 0.2, -0.6] };
const TELLING: Reach = { hand: [0.3, 1.08, -0.34], elbow: [0.6, -1, 0.4] };
const POSES: Record<PersonPose, Record<Side, Reach>> = {
  rest: { left: HANGING, right: HANGING },
  hold: { left: HANGING, right: { hand: [0.36, 1.02, -0.3], elbow: [0.4, -1, 0.6] } },
  raise: { left: HANGING, right: { hand: [0.42, 1.56, -0.27], elbow: [1, -0.7, 0] } },
  fold: { left: { hand: [-0.12, 1.13, -0.28], elbow: [1, -0.6, 0.1] }, right: { hand: [-0.12, 1.2, -0.31], elbow: [1, -0.6, 0.1] } },
  hips: { left: { hand: [0.25, 0.95, -0.02], elbow: [1, 0, 0.5] }, right: { hand: [0.27, 0.95, -0.04], elbow: [1, 0, 0.5] } },
  wave: { left: HANGING, right: { hand: [0.44, 1.7, -0.14], elbow: [1, -0.4, 0] } },
  work: { left: { hand: [0.16, 1.02, -0.33], elbow: [0.7, -1, 0.3] }, right: { hand: [0.28, 1.1, -0.36], elbow: [0.7, -1, 0.3] } },
  shiver: { left: { hand: [-0.17, 1.2, -0.27], elbow: [0.8, -1, 0] }, right: { hand: [-0.17, 1.14, -0.3], elbow: [0.8, -1, 0] } },
};

/** The materials that all of them share, by the kind of the material in the model. */
export type PersonMaterials = Map<string, Material>;

/** Somebody to talk to, dressed and joined to few shapes. */
export class PersonModel {
  readonly group: Object3D;
  private readonly rig: PlayerRig;
  private readonly motion: BodyMotion;
  private readonly held: Object3D;
  private time: number;
  private headTurn = 0;
  private headNod = 0;
  private telling = 0;
  /** Instead of the pose of the look: where the hands are now, and how far the body bows, in radians. */
  hands: Record<Side, Reach> | null = null;
  bow = 0;

  constructor(library: ModelLibrary, materials: PersonMaterials, private readonly look: PersonLook, seed: number) {
    this.rig = new PlayerRig(library, PERSON_MODEL);
    this.group = this.rig.group;
    dress(this.group, look);
    joinDressed(this.group, materials);
    this.group.scale.setScalar(look.size ?? 1);
    this.held = findPart(this.group, 'held', PERSON_MODEL);
    this.motion = new BodyMotion(this.rig);
    // Nobody moves at the same time as somebody else.
    this.time = seed * 7.3;
    this.motion.idle.update(seed * 5.1, true);
  }

  update(person: Pick<Person, 'position' | 'yaw' | 'duck' | 'talks' | 'looksAt' | 'face'>, seconds: number): void {
    const { group, motion, rig, look } = this;
    this.time += seconds;
    group.position.copy(person.position);
    group.rotation.y = person.yaw;
    motion.update({ right: 0, forward: 0, climbing: 0, grounded: true, crouch: 0, sliding: false, busy: true, seconds }, 0);
    motion.brace(DUCK.drop * person.duck, 0);
    rig.body.rotation.x -= DUCK.bend * person.duck + this.bow;
    this.turnHead(person, seconds);
    this.telling = damp(this.telling, person.talks ? 1 : 0, 5, seconds);
    const poses = this.hands ?? POSES[look.pose ?? 'rest'];
    for (const side of SIDES) this.moveArm(side, poses[side], person.duck);
    this.holdUpright();
  }

  private turnHead({ looksAt, face, yaw, duck }: Pick<Person, 'looksAt' | 'face' | 'yaw' | 'duck'>, seconds: number): void {
    let [turn, nod] = [0.4 * Math.sin(this.time * 0.37) * Math.sin(this.time * 0.13 + 1), 0];
    if (looksAt) {
      const way = looksAt.clone().sub(face);
      turn = clamp(turnBetween(yaw, Math.atan2(-way.x, -way.z)), -NECK, NECK);
      nod = clamp(Math.atan2(way.y, Math.hypot(way.x, way.z)), -0.5, 0.6);
    }
    this.headTurn = damp(this.headTurn, turn, 5, seconds);
    this.headNod = damp(this.headNod, nod, 5, seconds);
    this.rig.head.rotation.set(this.headNod * (1 - duck), this.headTurn, 0, 'YXZ');
  }

  private moveArm(side: Side, { hand, elbow }: Reach, duck: number): void {
    const { time, look, telling } = this;
    const mirror = side === 'left' ? -1 : 1;
    const point = new Vector3(...hand);
    const joint = new Vector3(...elbow);
    if (look.pose === 'work') point.y += (side === 'right' ? 0.09 : 0.03) * Math.sin(time * 2.6);
    if (look.pose === 'wave' && side === 'right') point.x += 0.13 * Math.sin(time * 6);
    if (look.pose === 'shiver') point.x += 0.008 * Math.sin(time * 41 + mirror);
    if (side === 'left') {
      // Nobody talks without their hands.
      const told = new Vector3(...TELLING.hand);
      told.y += 0.07 * Math.sin(time * 4.3);
      told.x += 0.05 * Math.sin(time * 2.9);
      point.lerp(told, telling);
      joint.lerp(new Vector3(...TELLING.elbow), telling);
    }
    point.lerp(new Vector3(...OVER_HEAD.hand), duck);
    joint.lerp(new Vector3(...OVER_HEAD.elbow), duck);
    this.rig.reach(side, point.setX(point.x * mirror), joint.setX(joint.x * mirror));
  }

  /** What they hold does not tilt with the hand. */
  private holdUpright(): void {
    const { held, group } = this;
    if (!held.parent) return;
    group.updateMatrixWorld(true);
    const hand = held.parent.getWorldQuaternion(new Quaternion()).invert();
    held.quaternion.copy(hand.multiply(group.getWorldQuaternion(new Quaternion())));
  }
}

function dress(model: Object3D, look: PersonLook): void {
  applyLook(model, {
    gender: look.gender,
    skinColor: look.skin,
    hairColor: look.hair,
    hairStyle: look.hairStyle,
    beard: look.beard ?? 'none',
    hat: look.hat ?? 'none',
    hatColor: look.hatColor ?? PLAIN_CLOTH,
  });
  const cloth = look.cloth ?? PLAIN_CLOTH;
  const covered = look.wear?.some((each) => LONG_CLOTHES.includes(each)) ?? false;
  const colors: Record<string, string> = { top: look.top, legs: covered ? cloth : look.legs, boots: look.boots ?? DARK_LEATHER, cloth };
  model.traverse((part) => {
    if (part instanceof Mesh) return;
    const [kind, choice] = part.name.split('_');
    if (kind in colors) paint(part, colors[kind]);
    if (kind === 'wear') part.visible = look.wear?.some((each) => each === choice) ?? false;
    if (kind === 'hold') part.visible = choice === look.hold;
  });
}

/** Takes away what nobody sees, and joins the rest of each moving part. The colours go into the shapes. */
function joinDressed(model: Object3D, materials: PersonMaterials): void {
  model.updateMatrixWorld(true);
  const shapes = new Map<Object3D, Map<string, { material: Material; list: BufferGeometry[] }>>();
  const collect = (part: Object3D, moving: Object3D) => {
    if (!part.visible) return;
    const holder = MOVING.includes(part.name) ? part : moving;
    if (part instanceof Mesh) {
      const { type } = part.material as Material;
      const kinds = shapes.get(holder) ?? new Map<string, { material: Material; list: BufferGeometry[] }>();
      shapes.set(holder, kinds);
      const kind = kinds.get(type) ?? { material: part.material as Material, list: [] };
      kinds.set(type, kind);
      const shape = part.geometry.clone().applyMatrix4(part.matrixWorld).applyMatrix4(holder.matrixWorld.clone().invert());
      kind.list.push(withColor(shape, part.material as MeshLambertMaterial));
    }
    for (const child of part.children) collect(child, holder);
  };
  collect(model, model);
  const movingParts = new Set(MOVING.map((name) => findPart(model, name, PERSON_MODEL)));
  keepOnly(model, movingParts);
  for (const [holder, kinds] of shapes) {
    for (const [type, { material, list }] of kinds) {
      const joined = mergeGeometries(list);
      if (!joined) continue;
      for (const shape of list) shape.dispose();
      const mesh = new Mesh(joined, sharedMaterial(materials, type, material));
      if (mesh.material instanceof MeshBasicMaterial) makeGlow(mesh);
      else mesh.castShadow = true;
      holder.add(mesh);
    }
  }
}

function withColor(shape: BufferGeometry, { color }: MeshLambertMaterial): BufferGeometry {
  const { count } = shape.attributes.position;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
  shape.setAttribute('color', new BufferAttribute(colors, 3));
  return shape;
}

/** Hangs the moving parts on each other, without the groups between them, and takes everything else away. */
function keepOnly(model: Object3D, parts: Set<Object3D>): void {
  for (const part of parts) {
    let holder = part.parent;
    while (holder && holder !== model && !parts.has(holder)) holder = holder.parent;
    if (holder && holder !== part.parent) holder.attach(part);
  }
  for (const holder of [model, ...parts]) for (const child of [...holder.children]) if (!parts.has(child)) holder.remove(child);
}

function sharedMaterial(materials: PersonMaterials, type: string, from: Material): Material {
  const known = materials.get(type);
  if (known) return known;
  const material = from.clone() as MeshLambertMaterial | MeshStandardMaterial | MeshBasicMaterial;
  material.vertexColors = true;
  material.color.set('#ffffff');
  materials.set(type, material);
  return material;
}
