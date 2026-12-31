import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Matrix4, Mesh, MeshBasicMaterial, Vector3, type Object3D } from 'three';
import { makeGlow } from '../render/glow';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import type { Saw, SawLauncher } from './SawLauncher';

/** Bigger than in the launcher, so that you can see it from afar. */
const SIZE = 2;
/** Tilted to one side, or you would only see its thin edge. In radians. */
const TILT = 0.5;
/** Radians per second. */
const SPIN = 34;
/** It comes out of the launcher, and is on its real way after this many metres. The same on the way back. */
const JOIN_DISTANCE = 5;
/** The light behind it. */
const STREAK = { length: 3, width: 0.3, light: 0.75 };
const UP = new Vector3(0, 1, 0);

interface DrawnSaw {
  group: Group;
  disc: Object3D;
  streak: Mesh;
  /** Tilts both. */
  tilted: Group;
  fromMuzzle: Vector3;
}

/** Draws the saws that are not in the launcher. */
export class SawsView {
  readonly group = new Group();
  private readonly model: Object3D;
  private readonly streak: BufferGeometry;
  private readonly light = new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, side: DoubleSide, depthWrite: false, fog: false });
  private readonly drawn = new Map<Saw, DrawnSaw>();

  constructor(
    private readonly launcher: SawLauncher,
    library: ModelLibrary,
  ) {
    const { model, color } = launcher.tuning;
    this.model = findPart(library.create(model), 'saw_1', model);
    this.model.position.set(0, 0, 0);
    this.model.scale.setScalar(SIZE);
    this.streak = streakShape(color);
  }

  /** `muzzle` tells where the launcher is, or is null while it is not in your hands. */
  update(blend: number, seconds: number, muzzle: (() => Vector3) | null): void {
    const { launcher, drawn, group } = this;
    const out = new Set(launcher.saws);
    for (const [saw, { group: old }] of drawn) {
      if (out.has(saw)) continue;
      group.remove(old);
      drawn.delete(saw);
    }
    if (out.size === 0) return;
    const mouth = muzzle?.() ?? null;
    for (const saw of out) {
      const each = drawn.get(saw) ?? this.add(saw, mouth);
      const place = saw.drawPosition(blend);
      if (saw.phase === 'flying' && saw.bounces === 0) {
        place.addScaledVector(each.fromMuzzle, Math.max(0, 1 - saw.travelled / JOIN_DISTANCE));
      } else if (saw.phase === 'returning' && mouth) {
        const left = place.distanceTo(mouth);
        place.lerp(mouth, 0.5 * Math.max(0, 1 - left / JOIN_DISTANCE));
      }
      each.group.position.copy(place);
      lieAlong(each.group, saw.direction);
      if (saw.phase !== 'stuck') each.disc.rotation.y += SPIN * seconds;
      each.tilted.rotation.z = saw.phase === 'stuck' ? 0 : TILT;
      each.streak.visible = saw.phase !== 'stuck';
      each.streak.scale.z = saw.phase === 'flying' ? Math.min(1, saw.travelled / STREAK.length) : 1;
    }
  }

  private add(saw: Saw, mouth: Vector3 | null): DrawnSaw {
    const group = new Group();
    const disc = this.model.clone(true);
    const streak = makeGlow(new Mesh(this.streak, this.light));
    const tilted = new Group();
    group.add(tilted.add(disc, streak));
    this.group.add(group);
    const each = { group, disc, streak, tilted, fromMuzzle: mouth ? mouth.clone().sub(saw.start) : new Vector3() };
    this.drawn.set(saw, each);
    return each;
  }
}

/** The disc lies as level as its way allows. */
function lieAlong(object: Object3D, direction: Vector3): void {
  const back = direction.clone().negate();
  const right = UP.clone().cross(back);
  if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
  right.normalize();
  object.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(right, back.clone().cross(right), back));
}

/** A flat streak that gets narrow and dark at its end. The saw flies towards -Z. */
function streakShape(color: string): BufferGeometry {
  const { length, width, light } = STREAK;
  const bright = new Color(color).multiplyScalar(light).toArray();
  const points = [-width, 0, 0, width, 0, 0, 0, 0, length];
  return new BufferGeometry()
    .setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
    .setAttribute('color', new BufferAttribute(new Float32Array([...bright, ...bright, 0, 0, 0]), 3));
}
