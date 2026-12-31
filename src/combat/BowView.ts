import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, Quaternion, Vector3, type Object3D } from 'three';
import { makeGlow } from '../render/glow';
import { Lightning } from '../render/Lightning';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import type { Arrow, ClockworkBow } from './ClockworkBow';

/** Bigger than on the string, so that you can see it from afar. */
const SIZE = 1.5;
/** It comes off the string, and is on its real way after this many seconds. */
const JOIN_SECONDS = 0.12;
/** The light behind it. Longer for a stronger shot. */
const STREAK = { length: 3.4, width: 0.05, light: 0.8 };
const WIRE_COLOR = '#8fe0ff';
/** Two lines next to each other: the wire itself, and sparks that run along it. */
const WIRE = { jag: 0.03, thickness: 0.035, pieces: 4 };
const SPARKS = { jag: 0.28, thickness: 0.016, pieces: 9 };
const AHEAD = new Vector3(0, 0, -1);

interface DrawnArrow {
  model: Object3D;
  streak: Mesh;
  fromMuzzle: Vector3;
}

/** Draws the arrows that are out, and the wire between enemies. */
export class BowView {
  readonly group = new Group();
  private readonly model: Object3D;
  private readonly streaks: Record<'plain' | 'wire', BufferGeometry>;
  private readonly light = new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, side: DoubleSide, depthWrite: false, fog: false });
  private readonly drawn = new Map<Arrow, DrawnArrow>();
  private readonly wire = new Lightning(WIRE_COLOR, 120);
  private time = 0;

  constructor(
    private readonly bow: ClockworkBow,
    library: ModelLibrary,
  ) {
    const { model, color } = bow.tuning;
    this.model = findPart(library.create(model), 'arrow', model);
    this.model.position.set(0, 0, 0);
    this.model.scale.setScalar(SIZE);
    this.streaks = { plain: streakShape(color), wire: streakShape(WIRE_COLOR) };
    this.group.add(this.wire.mesh);
  }

  /** `muzzle` tells where the arrow leaves the bow, or is null while that is not in your hands. */
  update(blend: number, seconds: number, muzzle: (() => Vector3) | null): void {
    const { bow, drawn, group, wire } = this;
    this.time += seconds;
    const out = new Set(bow.arrows);
    for (const [arrow, { model }] of drawn) {
      if (out.has(arrow)) continue;
      group.remove(model);
      drawn.delete(arrow);
    }
    for (const arrow of out) {
      const { model, streak, fromMuzzle } = drawn.get(arrow) ?? this.add(arrow, muzzle);
      model.position.copy(arrow.drawPosition(blend)).addScaledVector(fromMuzzle, Math.max(0, 1 - arrow.age / JOIN_SECONDS));
      model.quaternion.copy(new Quaternion().setFromUnitVectors(AHEAD, arrow.velocity.clone().normalize()));
      streak.visible = arrow.stuckFor === null;
      streak.scale.z = Math.min(1, arrow.travelled / STREAK.length) * (0.35 + 0.65 * arrow.strength);
    }
    wire.begin(this.time);
    const victims = bow.tie?.victims ?? [];
    victims.forEach((victim, i) => {
      const next = victims[(i + 1) % victims.length];
      if (next === victim || (victims.length === 2 && i === 1)) return;
      wire.add(victim.hitBox.center, next.hitBox.center, WIRE);
      wire.add(victim.hitBox.center, next.hitBox.center, SPARKS);
    });
    wire.end();
  }

  private add(arrow: Arrow, muzzle: (() => Vector3) | null): DrawnArrow {
    const model = new Group().add(this.model.clone(true));
    const streak = makeGlow(new Mesh(this.streaks[arrow.wire ? 'wire' : 'plain'], this.light));
    model.add(streak);
    this.group.add(model);
    const each = { model, streak, fromMuzzle: muzzle ? muzzle().sub(arrow.start) : new Vector3() };
    this.drawn.set(arrow, each);
    return each;
  }
}

/** Two crossed blades of light that end in the dark. The arrow flies towards -Z. */
function streakShape(color: string): BufferGeometry {
  const { length, width, light } = STREAK;
  const bright = new Color(color).multiplyScalar(light).toArray();
  const points = [-width, 0, 0, width, 0, 0, 0, 0, length, 0, -width, 0, 0, width, 0, 0, 0, length];
  const side = [...bright, ...bright, 0, 0, 0];
  return new BufferGeometry()
    .setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
    .setAttribute('color', new BufferAttribute(new Float32Array([...side, ...side]), 3));
}
