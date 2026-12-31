import { MathUtils, Mesh, MeshBasicMaterial, Vector3, type Color, type Object3D } from 'three';
import { findPart } from '../render/ModelLibrary';
import { Sparks } from '../render/Sparks';
import type { Arsenal } from './Arsenal';
import type { Revolver } from './Revolver';
import { Unfolding } from './Unfolding';

/** The cylinder spins and clicks to a stop when you draw it. Only for show. */
const DRAW_SECONDS = 0.6;
const DRAW_TURNS = 2;
const CHAMBER = Math.PI / 3;
const TURN_SPEED = 22;
/** How far the cylinder swings out to the left, in radians. */
const SWING_OUT = 1.35;
/** What happens during a reload, as shares of its time. */
const OPENS = [0, 0.15] as const;
const ROUNDS_LEAVE = [0.16, 0.36] as const;
const HAND_COMES = [0.24, 0.44] as const;
const ROUNDS_COME = [0.44, 0.64] as const;
const HAND_LEAVES = [0.68, 0.84] as const;
const SHUTS = [0.78, 0.93] as const;
/** Where the old rounds fall, and how far behind the cylinder the new ones start, in metres. */
const FALL = new Vector3(-0.03, -0.42, 0.2);
const BEHIND = 0.13;
/** Behind the middle of the cylinder: where the hand is that pushes the rounds in. */
const PALM = new Vector3(0, 0, 0.13);
/** The hammer: pulled back, and how long it takes to get there again after a shot, in seconds. */
const COCKED = 0.42;
const COCKING = [0.07, 0.24] as const;
const TRIGGER_PULL = 0.3;
const TRIGGER_SECONDS = 0.14;
/** The needle turns around the way that the dial looks, as in `tools/revolver-shapes.mjs`. In radians. */
const DIAL = new Vector3(0.55, 0.5, 0.67).normalize();
const NEEDLE = { empty: 2.1, full: -1.45, speed: 9, jump: 0.7 };
const SNAP_SECONDS = 0.18;
const RAISE_SPEED = 12;
const COOLING_SECONDS = 1.6;
/** A thin line of smoke rises from the barrel after a shot. */
const SMOKE = { size: 0.016, lifetime: 0.85, gravity: -0.75 };
const SMOKE_COLORS = ['#d8d2c8', '#a8a29a'];
const SMOKE_SECONDS = 1.3;
const PUFFS_PER_SECOND = 34;
/** The left hand flicks a coin up, and comes back, in seconds. */
const TOSS = { up: 0.06, back: 0.42 };

/** Moves and lights the parts of a revolver model, in first and third person. */
export class RevolverParts {
  readonly unfolding = new Unfolding(DRAW_SECONDS);
  /** From 0 (held normally) to 1 (held up for reloading). */
  raised = 0;
  private readonly revolver: Revolver;
  private readonly crane: Object3D;
  private readonly cylinder: Object3D;
  private readonly rounds: { part: Object3D; place: Vector3 }[];
  private readonly cock: Object3D;
  private readonly trigger: Object3D;
  private readonly needle: Object3D;
  private readonly cogs: { part: Object3D; speed: number }[];
  private readonly lights: { material: MeshBasicMaterial; color: Color }[] = [];
  private readonly smoke = new Sparks(SMOKE, 60);
  private readonly mouth: Vector3;
  /** How far the cylinder has turned, in radians, without the turns when you draw it. */
  private turned = 0;
  private pressure = 1;
  private puffs = 0;
  private sinceSnap = Infinity;
  private wasOpen = false;

  constructor(
    model: Object3D,
    private readonly arsenal: Arsenal,
  ) {
    const { revolver } = arsenal;
    this.revolver = revolver;
    const part = (name: string) => findPart(model, name, revolver.tuning.model);
    this.crane = part('crane');
    this.cylinder = part('cylinder');
    this.rounds = [1, 2, 3, 4, 5, 6].map((number) => part(`round_${number}`)).map((round) => ({ part: round, place: round.position.clone() }));
    this.cock = part('cock');
    this.trigger = part('trigger');
    this.needle = part('needle');
    this.cogs = ([['cog_left', 1], ['cog_right', 1], ['cog_top', -1], ['cog_small', 1.5]] as const).map(([name, speed]) => ({ part: part(name), speed }));
    this.mouth = new Vector3(...revolver.tuning.muzzle);
    model.traverse((child) => {
      if (!(child instanceof Mesh && child.material instanceof MeshBasicMaterial)) return;
      this.lights.push({ material: child.material, color: child.material.color.clone() });
    });
    model.add(this.smoke.mesh);
  }

  /** From 1 (the cylinder just clicked into place) to 0. */
  get snap(): number {
    return Math.max(0, 1 - this.sinceSnap / SNAP_SECONDS);
  }

  /** From 0 (the left hand is free) to 1 (it brings new rounds). */
  get reach(): number {
    return this.during(HAND_COMES) * (1 - this.during(HAND_LEAVES));
  }

  /** Where the left hand is with the new rounds, seen from the grip. */
  get roundsPlace(): Vector3 {
    this.crane.updateMatrix();
    const place = this.cylinder.position.clone().add(PALM);
    place.z += BEHIND * (1 - this.during(ROUNDS_COME));
    return place.applyMatrix4(this.crane.matrix);
  }

  /** From 1 (a coin just left the left hand) to 0. */
  get toss(): number {
    if (this.arsenal.currentId !== 'revolver') return 0;
    const { throwAge } = this.revolver;
    return MathUtils.smoothstep(throwAge, 0, TOSS.up) * (1 - MathUtils.smoothstep(throwAge, TOSS.up, TOSS.back));
  }

  update(seconds: number): void {
    const { arsenal, revolver, unfolding, crane, cylinder } = this;
    const { shotAge, loaded, tuning } = revolver;
    unfolding.update(seconds, arsenal.currentId === 'revolver', shotAge < 0.2);
    this.sinceSnap += seconds;
    const open = this.during(OPENS) * (1 - this.during(SHUTS));
    if (this.wasOpen && open < 0.02) this.sinceSnap = 0;
    this.wasOpen = open >= 0.02;
    this.raised = MathUtils.damp(this.raised, Number(revolver.reload !== null), RAISE_SPEED, seconds);

    const before = this.turned;
    this.turned = MathUtils.damp(this.turned, revolver.shots * CHAMBER, TURN_SPEED, seconds);
    const drawing = DRAW_TURNS * 2 * Math.PI * (1 - unfolding.progress) ** 2;
    crane.rotation.z = SWING_OUT * open;
    cylinder.rotation.z = -(this.turned + drawing);
    const moved = this.turned - before + (unfolding.progress < 1 ? 9 * (1 - unfolding.progress) * seconds : 0);
    for (const { part, speed } of this.cogs) part.rotation.x += 2 * speed * moved;
    this.moveRounds();

    this.cock.rotation.x = COCKED * MathUtils.smoothstep(shotAge, COCKING[0], COCKING[1]) - 0.12;
    this.trigger.rotation.x = -TRIGGER_PULL * Math.max(0, 1 - shotAge / TRIGGER_SECONDS);
    this.pressure = MathUtils.damp(this.pressure, loaded / tuning.rounds, NEEDLE.speed, seconds);
    const jump = NEEDLE.jump * Math.max(0, 1 - shotAge / 0.25) * Math.sin(shotAge * 60);
    this.needle.quaternion.setFromAxisAngle(DIAL, MathUtils.lerp(NEEDLE.empty, NEEDLE.full, this.pressure) + jump);

    const heat = Math.max(0, 1 - shotAge / COOLING_SECONDS) ** 2;
    for (const { material, color } of this.lights) material.color.copy(color).multiplyScalar(0.22 + 1.5 * heat);
    this.letSmokeRise(seconds, shotAge);
  }

  /** The old ones fall out of the open cylinder, and the hand pushes six new ones in. */
  private moveRounds(): void {
    const [leaving, coming] = [this.during(ROUNDS_LEAVE), this.during(ROUNDS_COME)];
    const areNew = this.during(HAND_COMES) > 0.5;
    for (const { part, place } of this.rounds) {
      part.visible = areNew || leaving < 1;
      part.position.copy(place);
      if (areNew) part.position.z += BEHIND * (1 - coming);
      else if (leaving > 0) {
        // First straight out, then down. The cylinder is turned, so down is turned back.
        part.position.z += FALL.z * leaving;
        const down = new Vector3(FALL.x, FALL.y, 0).multiplyScalar(Math.max(0, leaving - 0.35) ** 2);
        part.position.add(down.applyAxisAngle(new Vector3(0, 0, 1), -this.cylinder.rotation.z - this.crane.rotation.z));
      }
    }
  }

  private letSmokeRise(seconds: number, shotAge: number): void {
    const left = 1 - shotAge / SMOKE_SECONDS;
    if (left > 0 && this.arsenal.currentId === 'revolver') {
      this.puffs += PUFFS_PER_SECOND * left * seconds;
      for (; this.puffs >= 1; this.puffs--) {
        const sway = new Vector3(0.07 * Math.sin(shotAge * 9), 0.12, 0.02);
        this.smoke.burst(this.mouth, SMOKE_COLORS[Math.random() < 0.6 ? 0 : 1], 1, 0.035, sway);
      }
    }
    this.smoke.update(seconds);
  }

  /** How far a part of the reload is, from 0 to 1. */
  private during([start, end]: readonly [number, number]): number {
    if (this.arsenal.currentId !== 'revolver') return 0;
    return MathUtils.smoothstep(this.revolver.reload ?? 0, start, end);
  }
}
