import { Group, MathUtils, Mesh, MeshBasicMaterial, Vector3, type Color, type Object3D } from 'three';
import { makeGlow } from '../render/glow';
import { Lightning } from '../render/Lightning';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import { Puffs } from '../render/Puffs';
import { HOT_METAL, Sparks } from '../render/Sparks';
import type { BigWrench } from './BigWrench';
import type { CombatEvent } from './events';
import type { Turret } from './Turret';

const STEAM = '#e6e0d4';
const SPARK = '#ffd27a';
const TRACE_SECONDS = 0.08;
/** Seen from the middle of a barrel, in metres: its end, and how far a shot throws it back. */
const MUZZLE = new Vector3(0, 0, -0.31);
const KICK = 0.07;
const KICK_SECONDS = 0.16;
/** Its legs are folded up at first, in radians. */
const FOLDED = 1.25;
/** The key turns while the spring runs down, in radians per second, and quickly while you wind it up. */
const KEY = { runs: -2.2, wound: 26, seconds: 0.4 };
/** In its last seconds it gets slow, and its light goes dim. */
const TIRED_SECONDS = 3;

/** Draws the turret of the wrench. */
export class TurretView {
  readonly group = new Group();
  private readonly model: Object3D;
  private readonly head: Object3D;
  private readonly key: Object3D;
  private readonly barrels: { part: Object3D; z: number }[];
  private readonly legs: { part: Object3D; axis: Vector3 }[];
  private readonly lights: { material: MeshBasicMaterial; color: Color }[] = [];
  private readonly steam = new Puffs(50, 'smoke');
  private readonly sparks = new Sparks({ ...HOT_METAL, size: 0.05, lifetime: 0.35 }, 90);
  private readonly lines: Lightning;
  private traces: { from: Vector3; to: Vector3; age: number }[] = [];
  private shots = 0;
  private shown: Turret | null = null;

  constructor(
    private readonly wrench: BigWrench,
    library: ModelLibrary,
  ) {
    const { turret, color } = wrench.tuning;
    this.model = library.create(turret.model);
    const part = (name: string) => findPart(this.model, name, turret.model);
    this.head = part('head');
    // Its foot is turned like it was built, and the head by itself.
    this.head.rotation.order = 'YXZ';
    this.key = part('key');
    this.barrels = [part('barrel_left'), part('barrel_right')].map((barrel) => ({ part: barrel, z: barrel.position.z }));
    this.legs = [part('leg_1'), part('leg_2'), part('leg_3')].map((leg) => ({ part: leg, axis: new Vector3(leg.position.z, 0, -leg.position.x).normalize() }));
    this.model.traverse((child) => {
      if (!(child instanceof Mesh && child.material instanceof MeshBasicMaterial)) return;
      this.lights.push({ material: child.material, color: child.material.color.clone() });
    });
    this.lines = new Lightning(color, 40);
    this.model.visible = false;
    this.group.add(this.model, this.steam.mesh, makeGlow(this.sparks.mesh), this.lines.mesh);
  }

  update(events: readonly CombatEvent[], seconds: number): void {
    const { turret } = this.wrench;
    this.model.visible = turret !== null;
    if (turret) this.draw(turret, seconds);
    this.shown = turret;
    for (const event of events) this.show(event);
    this.lines.begin(0);
    for (const { from, to, age } of this.traces) this.lines.add(from, to, { jag: 0, pieces: 1, thickness: 0.028 * (1 - age / TRACE_SECONDS) });
    this.lines.end();
    for (const trace of this.traces) trace.age += seconds;
    this.traces = this.traces.filter(({ age }) => age < TRACE_SECONDS);
    this.steam.update(seconds);
    this.sparks.update(seconds);
  }

  private draw(turret: Turret, seconds: number): void {
    const { model, head, key } = this;
    const { unfolded, shotAge, secondsLeft, woundAge, age } = turret;
    if (turret !== this.shown) this.shots = 0;
    const open = MathUtils.smoothstep(unfolded, 0, 1);
    model.position.copy(turret.position);
    model.rotation.y = turret.baseYaw;
    model.scale.setScalar(0.35 + 0.65 * Math.min(1, unfolded * 2.5));
    for (const { part, axis } of this.legs) part.quaternion.setFromAxisAngle(axis, -FOLDED * (1 - open));
    const tired = MathUtils.clamp(1 - secondsLeft / TIRED_SECONDS, 0, 1);
    const wobble = tired * 0.12 * Math.sin(age * 22);
    head.rotation.set(turret.pitch - 0.45 * tired * tired, turret.yaw - turret.baseYaw + wobble, 0);
    key.rotation.z += (woundAge < KEY.seconds ? KEY.wound : KEY.runs * (1 - 0.7 * tired)) * seconds;
    this.barrels.forEach(({ part, z }, i) => {
      const kick = this.shots % 2 === i ? Math.max(0, 1 - shotAge / KICK_SECONDS) : 0;
      part.position.z = z + KICK * kick;
    });
    const light = MathUtils.lerp(1.1, 0.2, tired) + (woundAge < KEY.seconds ? 0.8 : 0);
    for (const { material, color } of this.lights) material.color.copy(color).multiplyScalar(light);
    model.updateMatrixWorld(true);
  }

  private show(event: CombatEvent): void {
    if (event.type === 'turretBuilt') {
      this.steam.burst(event.point.clone().setY(event.point.y + 0.3), STEAM, 14, 4, 0.7, 0.7);
      this.sparks.burst(event.point.clone().setY(event.point.y + 0.4), SPARK, 16, 4);
    }
    if (event.type === 'turretShoots') {
      this.shots++;
      const from = this.barrels[this.shots % 2].part.localToWorld(MUZZLE.clone());
      this.traces.push({ from, to: event.to, age: 0 });
      this.sparks.burst(from, SPARK, 6, 2.4);
    }
    if (event.type === 'turretWound') this.sparks.burst(event.point, SPARK, 20, 4.5);
    if (event.type === 'turretStops') {
      this.steam.burst(event.point, STEAM, 16, 3.5, 0.6, 0.9);
      for (const color of ['#cc9a45', '#b86642']) this.sparks.burst(event.point, color, 14, 4);
    }
  }
}
