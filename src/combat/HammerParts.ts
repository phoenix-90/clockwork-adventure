import { ConeGeometry, MathUtils, Mesh, MeshBasicMaterial, Vector3, type Color, type Object3D } from 'three';
import { makeGlow } from '../render/glow';
import { findPart } from '../render/ModelLibrary';
import { Sparks } from '../render/Sparks';
import type { Arsenal } from './Arsenal';
import { blowOf, hammerPoseAt, mixPose, type Blow, type HammerPose, type HammerPoses } from './hammerPose';
import { HammerTrail } from './HammerTrail';
import type { SteamHammer } from './SteamHammer';

/** The needle of the gauge points this far to each side, in radians. */
const NEEDLE_ANGLE = 2.1;
const NEEDLE_SPEED = 14;
/** How quickly the hammer goes into the pose for building up steam. */
const STEAMING_SPEED = 9;
/** How bright the fire is: at rest, full of steam, and while it flies. */
const LIGHT = { rest: 0.55, full: 1.5, flying: 1.8 };
/** Seen from the grip, in metres: the head, and the end of the rocket. */
const HEAD = new Vector3(0, 0, -0.906);
const NOZZLE = new Vector3(0, 0.31, -0.906);
const FLAME = { radius: 0.085, length: 0.5, color: '#ff9a3c' };
/** A short push of the rocket brings a swing down. */
const THRUST = 0.32;
/** For a swing, the right hand goes up the handle this far, in metres, and slides back on the way down. */
const SLIDE = 0.24;
const STEAM_COLOR = '#e6e0d4';
const PUFF = { size: 0.06, lifetime: 0.5, gravity: -0.8 };
/** Steam leaks out this often in a second while it builds up. */
const LEAKS = 16;

/** Lights up a hammer model, with steam and the flame of the rocket. In first and third person. */
export class HammerParts {
  /** From 0 to 1: how far it is held up to build up steam. */
  steaming = 0;
  /** How far the body goes along with a blow, from -1 (raised) to 1 (struck). */
  effort = 0;
  readonly trail: HammerTrail;
  private readonly hammer: SteamHammer;
  private readonly needle: Object3D;
  private readonly lights: { material: MeshBasicMaterial; color: Color }[] = [];
  private readonly puffs = new Sparks(PUFF, 80);
  private readonly flame = new Mesh(
    // It starts at the nozzle and points away from it.
    new ConeGeometry(FLAME.radius, 1, 8).translate(0, 0.5, 0),
    new MeshBasicMaterial({ color: FLAME.color, fog: false }),
  );
  private brightness = LIGHT.rest;
  private struck = false;
  /** Where it was in the latest picture, and when the latest swing began. */
  private latest: HammerPose | null = null;
  private start: HammerPose | null = null;
  private startEffort = 0;
  private swingAge = Infinity;
  private leak = 0;

  constructor(model: Object3D, { hammer }: Arsenal) {
    this.hammer = hammer;
    this.trail = new HammerTrail(hammer);
    this.needle = findPart(model, 'needle', hammer.tuning.model);
    model.traverse((child) => {
      if (!(child instanceof Mesh && child.material instanceof MeshBasicMaterial)) return;
      this.lights.push({ material: child.material, color: child.material.color.clone() });
    });
    this.flame.position.copy(NOZZLE);
    model.add(makeGlow(this.flame), this.puffs.mesh);
  }

  /** Where it is held now. Call once for every picture. */
  pose(poses: HammerPoses): HammerPose {
    const { swingAge } = this.hammer;
    // A swing can begin before the last blow is over.
    if (swingAge < this.swingAge) {
      this.start = this.latest;
      this.startEffort = this.effort;
    }
    this.swingAge = swingAge;
    const calm = mixPose(poses.rest, poses.steaming, this.steaming);
    const poseOf = (blow: Blow | null) => hammerPoseAt(poses, blow, calm, blow?.rocket ? calm : (this.start ?? calm));
    this.trail.update((ago, points) => {
      const { position, turn } = poseOf(blowOf(this.hammer, ago));
      for (const point of points) point.applyQuaternion(turn).add(position);
    });
    const blow = blowOf(this.hammer);
    this.effort = blow ? effortOf(blow, blow.rocket ? 0 : this.startEffort) : 0;
    this.latest = poseOf(blow);
    return this.latest;
  }

  /** How far the right hand is up the handle, in metres. */
  get slide(): number {
    const blow = blowOf(this.hammer);
    return blow && !blow.rocket ? SLIDE * blow.raise * (1 - blow.strike) : 0;
  }

  update(seconds: number): void {
    const { hammer, puffs } = this;
    const steam = hammer.steam ?? 0;
    this.steaming = MathUtils.damp(this.steaming, Number(hammer.steam !== null), STEAMING_SPEED, seconds);
    const angle = MathUtils.lerp(NEEDLE_ANGLE, -NEEDLE_ANGLE, hammer.leap ? 1 : steam);
    this.needle.rotation.z = MathUtils.damp(this.needle.rotation.z, angle, NEEDLE_SPEED, seconds);

    const strike = blowOf(hammer)?.strike ?? 0;
    const thrusts = strike > 0 && strike < 1;
    const light = hammer.leap || thrusts ? LIGHT.flying : MathUtils.lerp(LIGHT.rest, LIGHT.full, steam);
    this.brightness = MathUtils.damp(this.brightness, light, 12, seconds);
    for (const { material, color } of this.lights) material.color.copy(color).multiplyScalar(this.brightness);

    // A blow shakes steam out of the head.
    const struck = strike >= 1;
    if (struck && !this.struck) puffs.burst(HEAD, STEAM_COLOR, 26, 2.2);
    this.struck = struck;
    this.leak += steam * LEAKS * seconds;
    if (this.leak >= 1) {
      this.leak = 0;
      puffs.burst(NOZZLE, STEAM_COLOR, 2, 0.5 + steam);
    }
    puffs.update(seconds);
    this.burn(hammer.leap ? FLAME.length : thrusts ? THRUST : 0.22 * steam ** 2);
  }

  private burn(length: number): void {
    const { flame } = this;
    flame.visible = length > 0.01;
    const flicker = 0.8 + 0.4 * Math.random();
    flame.scale.set(0.75 + 0.25 * flicker, Math.max(0.01, length * flicker), 0.75 + 0.25 * flicker);
  }
}

function effortOf({ raise, strike, bounce, recovery }: Blow, start: number): number {
  if (strike === 0) return MathUtils.lerp(start, -1, raise);
  return (2 * strike - 0.25 * bounce - 1) * (1 - recovery);
}
