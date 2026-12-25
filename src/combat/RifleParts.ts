import { IcosahedronGeometry, MathUtils, Mesh, MeshBasicMaterial, Vector3, type Object3D } from 'three';
import { makeGlow } from '../render/glow';
import { findPart } from '../render/ModelLibrary';
import { Sparks } from '../render/Sparks';
import { RifleBatteries } from './RifleBatteries';
import type { SteamRifle } from './SteamRifle';

const EMPTY_COLOR = '#2a2f38';
const ORB_SIZE = 0.13;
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
/** Where steam escapes when the bolt closes, in metres from the grip. */
const VENT = new Vector3(-0.07, 0.15, 0.02);
const STEAM_COLOR = '#e6e0d4';
const PUFF = { size: 0.035, lifetime: 0.45, gravity: -0.5 };

/** Moves and lights the parts of a rifle model, in first and third person. */
export class RifleParts {
  /** From 0 (held normally) to 1 (held up for reloading). */
  raised = 0;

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
    private readonly rifle: SteamRifle,
  ) {
    this.bolt = findPart(model, 'bolt', rifle.tuning.model);
    this.boltPlace = this.bolt.position.z;
    this.needle = findPart(model, 'needle', rifle.tuning.model);
    this.batteries = new RifleBatteries(model, rifle);
    for (const child of model.children) {
      if (!(child instanceof Mesh && child.material instanceof MeshBasicMaterial)) continue;
      // Without its texture, it can take on any colour.
      child.material.map = null;
      this.muzzle.push(child.material);
    }
    this.orb.position.set(...rifle.tuning.muzzle);
    model.add(makeGlow(this.orb), this.puffs.mesh);
  }

  /** From 1 (the bolt was just closed) to 0. */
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

  update(seconds: number): void {
    this.batteries.update(seconds);
    this.moveBolt(seconds);
    this.moveNeedle(seconds);
    this.puffs.update(seconds);
    this.light(seconds);
  }

  private moveBolt(seconds: number): void {
    const { reloading, power } = this.rifle;
    const before = this.boltOpen;
    const step = seconds / BOLT_SECONDS;
    this.boltOpen = MathUtils.clamp(before + (reloading ? step : -step), 0, 1);
    this.secondsSinceClosing += seconds;
    if (before > 0 && this.boltOpen === 0) {
      this.secondsSinceClosing = 0;
      this.puffs.burst(VENT, STEAM_COLOR, 18, 0.8);
    }
    this.bolt.rotation.z = -BOLT_LIFT * MathUtils.smoothstep(this.boltOpen, 0, 0.4);
    this.bolt.position.z = this.boltPlace + BOLT_PULL * MathUtils.smoothstep(this.boltOpen, 0.3, 1);

    // The rifle stays up until the bolt is closed, unless you are already shooting again.
    const up = reloading || (this.boltOpen > 0 && power === null);
    this.raised = MathUtils.damp(this.raised, Number(up), RAISE_SPEED, seconds);
  }

  private moveNeedle(seconds: number): void {
    const angle = MathUtils.lerp(NEEDLE_ANGLE, -NEEDLE_ANGLE, this.rifle.charge);
    this.needle.rotation.x = MathUtils.damp(this.needle.rotation.x, angle, NEEDLE_SPEED, seconds);
  }

  private light(seconds: number): void {
    const { rifle, orb } = this;
    const brightness = rifle.power === null ? rifle.charge : 1;
    for (const { color } of this.muzzle) color.set(EMPTY_COLOR).lerp(orb.material.color.set(rifle.color), brightness);
    orb.visible = rifle.poweringUp;
    orb.material.color.set(rifle.color);
    orb.scale.setScalar(ORB_SIZE * (0.25 + 0.75 * rifle.strength) * (0.9 + Math.random() * 0.2));
    orb.rotation.z += seconds * (4 + 14 * rifle.strength);
  }
}
