import { MathUtils, Mesh, MeshBasicMaterial, Vector3, type Color, type Object3D } from 'three';
import { findPart } from '../render/ModelLibrary';
import { Sparks } from '../render/Sparks';
import type { Arsenal } from './Arsenal';
import type { ScatterCannon } from './ScatterCannon';
import { Unfolding } from './Unfolding';

/** Seconds until the barrels click into place when you draw it. Only for show. */
const UNFOLD_SECONDS = 0.55;
const CLOSING = [0.3, 0.72] as const;
/** How far the barrels fold down, in radians. */
const FOLD = 0.85;
/** What happens during a reload, as shares of its time. */
const OPENS = [0, 0.18] as const;
const SHELLS_COME = [0.2, 0.6] as const;
const HAND_LEAVES = [0.06, 0.2] as const;
const HAND_RETURNS = [0.64, 0.8] as const;
const SHUTS = [0.84, 0.97] as const;
/** Where new shells come from, seen from their place in the barrels, in metres. */
const FROM_BELT = new Vector3(-0.1, -0.16, 0.26);
/** Seen from the hinge of the barrels: behind the shells, and the wood below the barrels. */
const BEHIND_SHELLS = new Vector3(0, 0.069, 0.05);
const FOREGRIP = new Vector3(0, -0.02, -0.19);
/** After a shot the coils on the barrels are hot for this long. */
const COOLING_SECONDS = 0.9;
const SNAP_SECONDS = 0.2;
const RAISE_SPEED = 12;
const STEAM_COLOR = '#e6e0d4';
const PUFF = { size: 0.045, lifetime: 0.5, gravity: -0.6 };
const VENT = new Vector3(0, 0.08, -0.2);

/** Moves and lights the parts of a cannon model, in first and third person. */
export class CannonParts {
  readonly unfolding = new Unfolding(UNFOLD_SECONDS);
  /** From 0 (held normally) to 1 (held up for reloading). */
  raised = 0;
  private readonly cannon: ScatterCannon;
  private readonly barrels: Object3D;
  private readonly shells: { part: Object3D; place: Vector3 }[];
  private readonly lights: { material: MeshBasicMaterial; color: Color }[] = [];
  private readonly puffs = new Sparks(PUFF, 50);
  private secondsSinceSnap = Infinity;
  private wasOpen = false;

  constructor(
    model: Object3D,
    private readonly arsenal: Arsenal,
  ) {
    this.cannon = arsenal.cannon;
    const part = (name: string) => findPart(model, name, this.cannon.tuning.model);
    this.barrels = part('barrels');
    this.shells = ['shell_1', 'shell_2'].map(part).map((shell) => ({ part: shell, place: shell.position.clone() }));
    model.traverse((child) => {
      if (!(child instanceof Mesh && child.material instanceof MeshBasicMaterial)) return;
      this.lights.push({ material: child.material, color: child.material.color.clone() });
    });
    model.add(this.puffs.mesh);
  }

  /** From 1 (the barrels just clicked into place) to 0. */
  get snap(): number {
    return Math.max(0, 1 - this.secondsSinceSnap / SNAP_SECONDS);
  }

  /** From 0 (the left hand carries the barrels) to 1 (it brings shells). */
  get reach(): number {
    return this.during(HAND_LEAVES) * (1 - this.during(HAND_RETURNS));
  }

  /** Where the left hand carries the cannon, seen from its grip. */
  get foregrip(): Vector3 {
    return this.onBarrels(FOREGRIP);
  }

  /** Where the left hand is with new shells, seen from the grip. */
  get shellPlace(): Vector3 {
    return this.onBarrels(BEHIND_SHELLS.clone().add(this.shellOffset));
  }

  update(seconds: number): void {
    const { arsenal, cannon, unfolding, barrels } = this;
    unfolding.update(seconds, arsenal.currentId === 'cannon', cannon.lastShot.age < 0.2);
    this.secondsSinceSnap += seconds;
    const open = Math.max(this.during(OPENS) * (1 - this.during(SHUTS)), 1 - unfolding.share(CLOSING));
    if (this.wasOpen && open < 0.02) {
      this.secondsSinceSnap = 0;
      this.puffs.burst(VENT, STEAM_COLOR, 12, 0.7);
    }
    this.wasOpen = open >= 0.02;
    barrels.rotation.x = -FOLD * open;
    this.raised = MathUtils.damp(this.raised, Number(cannon.reload !== null), RAISE_SPEED, seconds);

    // Only the missing ones are new.
    const coming = this.during(SHELLS_COME) > 0;
    this.shells.forEach(({ part, place }, i) => {
      const isNew = i >= cannon.loaded;
      part.visible = !isNew || coming;
      part.position.copy(place);
      if (isNew && coming) part.position.add(this.shellOffset);
    });

    const heat = Math.max(0, 1 - cannon.lastShot.age / COOLING_SECONDS);
    for (const { material, color } of this.lights) material.color.copy(color).multiplyScalar(0.3 + 0.3 * (cannon.loaded / 2) + 1.4 * heat ** 2);
    this.puffs.update(seconds);
  }

  private get shellOffset(): Vector3 {
    return FROM_BELT.clone().multiplyScalar(1 - this.during(SHELLS_COME));
  }

  /** How far a part of the reload is, from 0 to 1. */
  private during([start, end]: readonly [number, number]): number {
    return MathUtils.smoothstep(this.cannon.reload ?? 0, start, end);
  }

  private onBarrels(point: Vector3): Vector3 {
    this.barrels.updateMatrix();
    return point.clone().applyMatrix4(this.barrels.matrix);
  }
}
