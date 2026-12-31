import { Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import { DEFAULT_SETTINGS } from '../core/Settings';
import { PLAYER_MODEL } from './characterLook';
import { CoatTails } from './CoatTails';
import { armorFit, dressPlayer, type ArmorFit, type PlayerLook } from './outfitLook';

/** The middle of the hand, seen from the elbow. */
export const HAND = new Vector3(0, -0.28, 0);

export type Side = 'left' | 'right';
export const SIDES: readonly Side[] = ['left', 'right'];

/** An arm or a leg. The parts hang on each other. */
export interface Limb {
  upper: Object3D;
  lower: Object3D;
  end: Object3D;
}

/** The body of the player model with all parts that move. */
export class PlayerRig {
  readonly group: Object3D;
  /** The hips carry the legs. The body carries the arms and the head. */
  readonly hips: Object3D;
  readonly body: Object3D;
  readonly head: Object3D;
  readonly legs: Record<Side, Limb>;
  readonly arms: Record<Side, Limb>;
  /** Height of the hips and of the body when standing up straight. */
  private readonly restHeight: number;
  private readonly restDepth: { hips: number; body: number };
  /** Only the player has a coat that swings. */
  private readonly coat: CoatTails | null = null;
  private readonly fitters: ((fit: ArmorFit) => void)[] = [];
  private fit: ArmorFit = armorFit(DEFAULT_SETTINGS.outfit);

  /** `model` can be another one with the same groups. */
  constructor(library: ModelLibrary, model = PLAYER_MODEL) {
    this.group = library.create(model);
    const part = (name: string) => findPart(this.group, name, model);
    const leg = (side: Side) => ({ upper: part(`${side}_leg`), lower: part(`${side}_shin`), end: part(`${side}_foot`) });
    const arm = (side: Side) => ({ upper: part(`${side}_arm`), lower: part(`${side}_forearm`), end: part(`${side}_hand`) });
    this.hips = part('hips');
    this.body = part('body');
    this.head = part('head');
    this.legs = { left: leg('left'), right: leg('right') };
    this.arms = { left: arm('left'), right: arm('right') };
    for (const side of SIDES) this.arms[side].upper.rotation.order = 'YXZ';
    this.restHeight = this.hips.position.y;
    this.restDepth = { hips: this.hips.position.z, body: this.body.position.z };
    if (model !== PLAYER_MODEL) return;
    this.coat = new CoatTails(
      SIDES.map((side) => ({ leg: this.legs[side], front: part(`${side}_coat_front`), back: part(`${side}_coat_back`), side: side === 'left' ? -1 : 1 })),
    );
    // The model has the clothes of everybody in it.
    this.applyLook(DEFAULT_SETTINGS);
  }

  applyLook(look: Readonly<PlayerLook>): void {
    dressPlayer(this.group, look);
    this.fit = armorFit(look.outfit);
    for (const fitter of this.fitters) fitter(this.fit);
  }

  /** Calls the listener now and whenever the clothes under the armor change. */
  watchFit(fitter: (fit: ArmorFit) => void): void {
    this.fitters.push(fitter);
    fitter(this.fit);
  }

  /** Lets a long coat hang around the legs. Call after they have moved. `speed` is over the floor, in m/s. `lying` is 1 when you lie down. */
  swingCoat(seconds: number, speed: number, lying = 0): void {
    this.coat?.update(seconds, speed, lying);
  }

  /** Moves everything except the feet's goal up or down, in metres. */
  lift(height: number): void {
    this.hips.position.y = this.restHeight + height;
    this.body.position.y = this.restHeight + height;
  }

  /** Moves the same parts ahead of the feet, in metres. */
  shiftAhead(distance: number): void {
    this.hips.position.z = this.restDepth.hips - distance;
    this.body.position.z = this.restDepth.body - distance;
  }

  /** The middle of a hand, in world space. */
  hand(side: Side): Vector3 {
    return this.arms[side].lower.localToWorld(HAND.clone());
  }

  /**
   * Brings a hand to a point, or as close as the arm is long. The elbow points towards `elbow`.
   * Both are seen from the group of the whole model.
   */
  reach(side: Side, target: Vector3, elbow: Vector3): void {
    const toBody = this.groupTo(this.body);
    bendLimb(this.arms[side], HAND, target.clone().applyMatrix4(toBody), elbow.clone().transformDirection(toBody), 1);
  }

  /** Brings an ankle to a point. The knee points towards `knee`. The foot stays level. */
  step(side: Side, target: Vector3, knee: Vector3): void {
    const leg = this.legs[side];
    const toHips = this.groupTo(this.hips);
    bendLimb(leg, leg.end.position, target.clone().applyMatrix4(toHips), knee.clone().transformDirection(toHips), -1);
    // Turned back by everything above it, and then towards the knee.
    const above = new Quaternion().multiplyQuaternions(this.hips.quaternion, leg.upper.quaternion).multiply(leg.lower.quaternion);
    const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(-knee.x, -knee.z));
    leg.end.quaternion.copy(above.invert()).multiply(turn);
  }

  /** From the space of the whole model to that of a part directly inside it. */
  private groupTo(part: Object3D): Matrix4 {
    part.updateMatrix();
    return part.matrix.clone().invert();
  }
}

/**
 * Turns and bends a limb so that its end is at `target`. `end` is the end seen from the lower
 * part. `direction` is 1 if the lower part bends forwards, like an arm, and -1 for a leg.
 */
export function bendLimb(limb: Limb, end: Vector3, target: Vector3, towards: Vector3, direction: 1 | -1): void {
  const upperLength = limb.lower.position.length();
  const lowerLength = end.length();
  const offset = target.clone().sub(limb.upper.position);
  const shortest = Math.abs(upperLength - lowerLength) + 0.05;
  const distance = Math.min(Math.max(offset.length(), shortest), (upperLength + lowerLength) * 0.998);
  const cosine = (upperLength ** 2 + lowerLength ** 2 - distance ** 2) / (2 * upperLength * lowerLength);
  const bend = direction * (Math.PI - Math.acos(cosine));
  limb.lower.rotation.set(bend, 0, 0);

  // The limb as it is bent now, and as it should be: a line to the end, and where the joint points.
  const straight = new Vector3(0, -upperLength - lowerLength * Math.cos(bend), -lowerLength * Math.sin(bend));
  const now = basis(straight, new Vector3(0, -1, 0));
  const wanted = basis(offset, towards);
  limb.upper.quaternion.setFromRotationMatrix(wanted.multiply(now.transpose()));
}

/** Three directions at right angles: along `line`, then as close to `side` as possible. */
function basis(line: Vector3, side: Vector3): Matrix4 {
  const along = line.clone().normalize();
  const across = side.clone().addScaledVector(along, -side.dot(along));
  if (across.lengthSq() < 1e-8) across.set(0, 0, 1).addScaledVector(along, -along.z);
  across.normalize();
  return new Matrix4().makeBasis(along, across, along.clone().cross(across));
}
