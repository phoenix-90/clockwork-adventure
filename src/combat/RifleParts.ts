import { IcosahedronGeometry, MathUtils, Mesh, MeshBasicMaterial, Vector3, type Object3D } from 'three';
import { makeGlow } from '../render/glow';
import { findPart } from '../render/ModelLibrary';
import { Sparks } from '../render/Sparks';
import type { Arsenal } from './Arsenal';
import { RifleBatteries } from './RifleBatteries';
import type { SteamRifle } from './SteamRifle';
import { springOpen, Unfolding } from './Unfolding';

const EMPTY_COLOR = '#2a2f38';
const ORB_SIZE = 0.13;
/** Seconds to unfold. It is only for show: `switchTime` says when you can shoot. */
const UNFOLD_SECONDS = 0.8;
/** When each part moves, as shares of that time. */
const BARREL_BACK = [0.12, 0.34] as const;
const BARREL_FRONT = [0.3, 0.54] as const;
const SIGHT = [0.42, 0.7] as const;
const LIGHTS = [0.55, 0.85] as const;
const BOLT = [0.7, 0.86] as const;
/** How far the parts of the barrel are pushed in, in metres. */
const BACK_SLIDE = 0.22;
const FRONT_SLIDE = 0.36;
/** How far the scope is folded to the right side, in radians. */
const SIGHT_FOLD = -1.9;
/** To open the bolt, its handle is lifted (in radians) and pulled back (in metres). */
const BOLT_LIFT = 1.2;
const BOLT_PULL = 0.13;
/** The needle of the gauge points this far to each side, in radians. */
const NEEDLE_ANGLE = 2;
/** How quickly things follow. Higher is quicker. */
const RAISE_SPEED = 11;
const NEEDLE_SPEED = 14;
const BOLT_SECONDS = 0.18;
const SNAP_SECONDS = 0.25;
/** Where steam escapes when the barrel locks, and when the bolt closes, in metres from the grip. */
const BARREL_VENT = new Vector3(0, 0.08, -0.82);
const VENT = new Vector3(-0.07, 0.15, 0.02);
const STEAM_COLOR = '#e6e0d4';
const PUFF = { size: 0.035, lifetime: 0.45, gravity: -0.5 };

/** Moves and lights the parts of a rifle model, in first and third person. */
export class RifleParts {
  /** From 0 (held normally) to 1 (held up for reloading). */
  raised = 0;

  readonly unfolding = new Unfolding(UNFOLD_SECONDS);
  private readonly rifle: SteamRifle;
  private readonly barrelBack: Object3D;
  private readonly barrelFront: Object3D;
  private readonly barrelPlaces: [number, number];
  private readonly sight: Object3D;
  private readonly batteries: RifleBatteries;
  private readonly muzzle: MeshBasicMaterial[] = [];
  private readonly bolt: Object3D;
  private readonly boltPlace: number;
  private readonly needle: Object3D;
  private readonly puffs = new Sparks(PUFF, 40);
  private readonly orb = new Mesh(
    new IcosahedronGeometry(1, 0),
    new MeshBasicMaterial({ fog: false }),
  );
  /** From 0 (closed) to 1 (open). */
  private boltOpen = 0;
  private secondsSinceClosing = Infinity;

  constructor(
    model: Object3D,
    private readonly arsenal: Arsenal,
  ) {
    const { rifle } = arsenal;
    this.rifle = rifle;
    this.barrelBack = findPart(model, 'barrel_back', rifle.tuning.model);
    this.barrelFront = findPart(model, 'barrel_front', rifle.tuning.model);
    this.barrelPlaces = [this.barrelBack.position.z, this.barrelFront.position.z];
    this.sight = findPart(model, 'sight', rifle.tuning.model);
    this.bolt = findPart(model, 'bolt', rifle.tuning.model);
    this.boltPlace = this.bolt.position.z;
    this.needle = findPart(model, 'needle', rifle.tuning.model);
    this.batteries = new RifleBatteries(model, rifle);
    this.barrelFront.traverse((child) => {
      if (!(child instanceof Mesh && child.material instanceof MeshBasicMaterial)) return;
      // Without its texture, it can take on any colour.
      child.material.map = null;
      this.muzzle.push(child.material);
    });
    this.orb.position.set(...rifle.tuning.muzzle);
    model.add(makeGlow(this.orb), this.puffs.mesh);
  }

  /** From 1 (the bolt or the barrel just locked) to 0. */
  get snap(): number {
    return Math.max(0, 1 - this.secondsSinceClosing / SNAP_SECONDS);
  }

  /** From 0 to 1 and back, while a battery is pressed in. */
  get press(): number {
    return this.batteries.press;
  }

  /** From 0 to 1 and back, while a hand brings a battery. */
  get reach(): number {
    return Math.sin((this.batteries.arrival ?? 0) * Math.PI);
  }

  /** Where the hand with a new battery is, seen from the rifle. */
  get batteryPlace(): Vector3 {
    return this.batteries.handPlace;
  }

  update(seconds: number): void {
    const { arsenal, rifle, unfolding } = this;
    const inUse = rifle.power !== null || rifle.scoped > 0 || rifle.reloading;
    unfolding.update(seconds, arsenal.currentId === 'rifle', inUse);
    this.secondsSinceClosing += seconds;
    this.unfold();
    this.batteries.update(seconds, unfolding.share(LIGHTS));
    this.moveBolt(seconds);
    this.moveNeedle(seconds);
    this.puffs.update(seconds);
    this.light(seconds);
  }

  private unfold(): void {
    const { unfolding, barrelPlaces } = this;
    this.barrelBack.position.z = barrelPlaces[0] + BACK_SLIDE * (1 - unfolding.share(BARREL_BACK));
    this.barrelFront.position.z = barrelPlaces[1] + FRONT_SLIDE * (1 - unfolding.share(BARREL_FRONT));
    this.sight.rotation.z = SIGHT_FOLD * (1 - springOpen(unfolding.share(SIGHT)));
    if (unfolding.passed(BARREL_FRONT[1])) this.lock(BARREL_VENT);
    if (unfolding.passed(BOLT[1])) this.lock(VENT);
  }

  /** Something snaps into place, with a jerk and a puff of steam. */
  private lock(vent: Vector3): void {
    this.secondsSinceClosing = 0;
    this.puffs.burst(vent, STEAM_COLOR, 12, 0.8);
  }

  private moveBolt(seconds: number): void {
    const { reloading, power } = this.rifle;
    const before = this.boltOpen;
    const step = seconds / BOLT_SECONDS;
    this.boltOpen = MathUtils.clamp(before + (reloading ? step : -step), 0, 1);
    if (before > 0 && this.boltOpen === 0) this.lock(VENT);
    const open = Math.max(this.boltOpen, 1 - this.unfolding.share(BOLT));
    this.bolt.rotation.z = -BOLT_LIFT * MathUtils.smoothstep(open, 0, 0.4);
    this.bolt.position.z = this.boltPlace + BOLT_PULL * MathUtils.smoothstep(open, 0.3, 1);

    // The rifle stays up until the bolt is closed, unless you are already shooting again.
    const up = reloading || (this.boltOpen > 0 && power === null);
    this.raised = MathUtils.damp(this.raised, Number(up), RAISE_SPEED, seconds);
  }

  private moveNeedle(seconds: number): void {
    // The gauge wakes up together with the lights.
    const shown = this.rifle.charge * this.unfolding.share(LIGHTS);
    const angle = MathUtils.lerp(NEEDLE_ANGLE, -NEEDLE_ANGLE, shown);
    this.needle.rotation.x = MathUtils.damp(this.needle.rotation.x, angle, NEEDLE_SPEED, seconds);
  }

  private light(seconds: number): void {
    const { rifle, orb } = this;
    const brightness = rifle.power === null ? rifle.charge * this.unfolding.share(LIGHTS) : 1;
    for (const { color } of this.muzzle) color.set(EMPTY_COLOR).lerp(orb.material.color.set(rifle.color), brightness);
    orb.visible = rifle.poweringUp;
    orb.material.color.set(rifle.color);
    orb.scale.setScalar(ORB_SIZE * (0.25 + 0.75 * rifle.strength) * (0.9 + Math.random() * 0.2));
    orb.rotation.z += seconds * (4 + 14 * rifle.strength);
  }
}
