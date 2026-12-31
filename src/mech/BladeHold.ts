import { MathUtils, Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import { STEP_SECONDS } from '../core/GameLoop';
import { turnHand } from '../player/FirstPersonArms';
import { bend, type Limb } from '../render/limb';
import {
  approach,
  copyPose,
  DAGGER_GUARD,
  DAGGER_INSIDE,
  DASHING,
  FALLING,
  FLICK,
  FLICK_SECONDS,
  FLYING,
  GUARD,
  GUARD_INSIDE,
  keysOf,
  KNEELING,
  poseAt,
  RUNNING,
  type BladePose,
} from './bladePoses';
import { FINISH } from './finish';
import type { Mech } from './Mech';
import type { Cut } from './MechArms';
import { ARM_SIDES, type ArmSide } from './tuning';

/** From the wrist to the middle of a closed hand, for the right side. See HOLLOW in tools/eva-weapon-shapes.mjs. */
const HOLLOW = new Vector3(-4, -23, 0).divideScalar(16);
/** The left hand is this far behind the right one, on the sword and on the dagger. */
const HANDS_APART = { sword: 2.15, dagger: 1.95 };
/** An arm is never quite straight. */
const REACH = 0.985;
/** The hand turns a little with the edge, as on a real sword. */
const KNUCKLES = 0.55;
/** How quickly the hands go to a handle and let it go, and how quickly the blade goes back to its guard. */
const GRAB_SPEED = 13;
const GUARD_SPEED = 6.5;
/** From the cockpit the hands stay nearer to the middle of the view in a blow: this share of the way to there, and this much higher. */
const NEARER_INSIDE = 0.4;
const HIGHER_INSIDE = 0.9;
/** How a blade that hangs down lies in a fist: it comes out at the thumb, with the edge at the knuckles. */
const IN_FIST = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(-1, 0, 0), new Vector3(0, 0, 1), new Vector3(0, 1, 0)));
const WAY: Record<ArmSide, number> = { left: -1, right: 1 };

/** In the last cut scene the blade leaves light in the air from here to there, in seconds after it was drawn. */
const FINISH_CUTS = [FINISH.pierces - FINISH.draws - 0.14, FINISH.pierces - FINISH.draws + 0.1];

const tipOf = (turn: Quaternion) => new Vector3(0, -1, 0).applyQuaternion(turn);

/** Lets the mech hold its sword or its dagger, with one hand or both, and moves them like a swordsman does. */
export class BladeHold {
  /** Where the blade is, and what the body does with it. Seen from the torso. */
  readonly pose: BladePose = copyPose(GUARD);
  /** From 0 to 1: how far each hand is on the handle. */
  readonly grips: Record<ArmSide, number> = { left: 0, right: 0 };
  /** From 0 to 1: how much its body and its legs take the stance of a swordsman. */
  stance = 0;
  /** True while the blade is quick enough to leave light in the air. */
  cutting = false;

  private last: 'sword' | 'dagger' = 'sword';
  /** The blow that it is in, and the pose in which that began. */
  private cut: Cut | null = null;
  private from: BladePose = copyPose(GUARD);
  private flicks = false;

  constructor(
    private readonly mech: Mech,
    private readonly limbs: Record<ArmSide, Limb>,
    private readonly blades: Record<'sword' | 'dagger', Object3D>,
  ) {}

  /** Call before the body moves. `running` goes from 0 to 1, and `inside` is true if you look out of its head. */
  update(seconds: number, blend: number, running: number, inside: boolean): void {
    const { mech, grips, pose } = this;
    const { arms } = mech;
    const { blade } = arms;
    if (blade) this.last = blade;
    const { cut } = arms;
    const holdsUp = cut?.kind === 'finish' && cut.age > FINISH.raises - FINISH.draws && cut.age < FINISH.lowers - FINISH.draws;
    const oneHand = mech.kneel > 0.3 || mech.phase === 'falling' || holdsUp;
    const leftIsBusy = blade === 'sword' && (arms.raised('left') || arms.switched('left') < 1);
    const wanted = { left: blade !== null && !oneHand && !leftIsBusy, right: blade !== null };
    for (const side of ARM_SIDES) grips[side] = MathUtils.damp(grips[side], Number(wanted[side]), GRAB_SPEED, seconds);
    const stands = blade !== null && mech.phase === 'piloted' && mech.grounded && !mech.sprints && !mech.dash.active;
    this.stance = MathUtils.damp(this.stance, Number(stands), 6, seconds);

    this.cutting = false;
    if (blade && this.follow(blend, inside)) return;
    // Where the blade appears, it does not have to come from anywhere.
    approach(pose, this.guard(running, inside), grips.right < 0.05 ? 1 : 1 - Math.exp(-GUARD_SPEED * seconds));
  }

  /** Bends the arms to the handle, as far as they hold it, and puts the blade into the right hand. Call after the arms have moved. */
  apply(): void {
    const { pose, grips, limbs, last } = this;
    const grip = pose.grip.clone();
    const behind = tipOf(pose.turn).multiplyScalar(-HANDS_APART[last]);
    const placeOf = (side: ArmSide) => (side === 'right' ? grip.clone() : grip.clone().add(behind));
    // If a hand cannot get there, the blade comes nearer.
    for (let i = 0; i < 3; i++) {
      for (const side of ARM_SIDES) {
        if (grips[side] < 0.5) continue;
        const { wrist } = this.holdAt(side, placeOf(side));
        const { upper, upperRest, lowerRest } = limbs[side];
        const way = upper.position.clone().sub(wrist);
        const missing = way.length() - (upperRest.length() + lowerRest.length()) * REACH;
        if (missing > 0) grip.addScaledVector(way.normalize(), missing);
      }
    }
    for (const side of ARM_SIDES) {
      const share = grips[side];
      const { upper, lower, end } = limbs[side];
      if (!end) continue;
      if (share < 0.001) {
        end.quaternion.identity();
        continue;
      }
      const free = [upper.quaternion.clone(), lower.quaternion.clone()];
      const { wrist, turn } = this.holdAt(side, placeOf(side));
      bend(limbs[side], wrist, turn);
      upper.quaternion.slerpQuaternions(free[0], upper.quaternion.clone(), share);
      lower.quaternion.slerpQuaternions(free[1], lower.quaternion.clone(), share);
      end.quaternion.slerpQuaternions(new Quaternion(), end.quaternion.clone(), share);
    }
    this.placeBlades();
  }

  /** Moves the blade through a blow. False if there is none. */
  private follow(blend: number, inside: boolean): boolean {
    const { mech, pose } = this;
    const { cut } = mech.arms;
    if (!cut) {
      this.cut = null;
      return false;
    }
    const begins = cut !== this.cut;
    if (begins) {
      this.cut = cut;
      this.flicks = false;
      this.from = copyPose(pose);
    }
    // The rules only move 60 times a second.
    const age = Math.max(0, cut.age - (1 - blend) * STEP_SECONDS);
    const { reality } = mech.tuning.weapons.dagger;
    const share = age / cut.time;
    if (share < 1) {
      const target = poseAt(this.from, keysOf(cut, reality.charge / cut.time), share);
      if (inside) {
        const near = MathUtils.smoothstep(share, 0, 0.2);
        target.grip.lerp(GUARD_INSIDE.grip, NEARER_INSIDE * near).y += HIGHER_INSIDE * near;
      }
      Object.assign(pose, target);
      const [starts, ends] = cut.kind === 'finish' ? FINISH_CUTS.map((seconds) => seconds / cut.time) : cut.kind === 'reality' ? [reality.charge / cut.time, reality.charge / cut.time + 0.1] : [0.27, 0.62];
      this.cutting = share > starts && share < ends;
      return true;
    }
    const isLast = cut.kind === 'sword' && cut.step === mech.tuning.weapons.sword.cuts.length - 1;
    if (!isLast || mech.sprints || mech.dash.active || age > cut.time + FLICK_SECONDS) return false;
    if (!this.flicks) {
      this.flicks = true;
      this.from = copyPose(pose);
    }
    Object.assign(pose, poseAt(this.from, FLICK, (age - cut.time) / FLICK_SECONDS));
    return true;
  }

  private guard(running: number, inside: boolean): BladePose {
    const { mech, last } = this;
    if (mech.phase === 'falling') return FALLING;
    if (mech.kneel > 0.3) return KNEELING;
    if (inside) return last === 'dagger' ? DAGGER_INSIDE : GUARD_INSIDE;
    if (last === 'dagger') return DAGGER_GUARD;
    if (mech.dash.active) return DASHING;
    if (mech.flying) return FLYING;
    return running > 0.3 ? RUNNING : GUARD;
  }

  /** Where the wrist is, and how the hand turns, to hold the handle at a point. */
  private holdAt(side: ArmSide, point: Vector3): { wrist: Vector3; turn: Quaternion } {
    const { pose, limbs } = this;
    const edge = new Vector3(0, 0, -1).applyQuaternion(pose.turn);
    const along = point.clone().sub(limbs[side].upper.position).normalize().addScaledVector(edge, KNUCKLES);
    const turn = turnHand(tipOf(pose.turn), along);
    return { wrist: point.clone().sub(this.hollow(side).applyQuaternion(turn)), turn };
  }

  private hollow(side: ArmSide): Vector3 {
    return HOLLOW.clone().setX(HOLLOW.x * WAY[side]);
  }

  /** The blade is always in the right hand, wherever that is. */
  private placeBlades(): void {
    const { limbs, blades, pose, grips } = this;
    const { upper, lower, end } = limbs.right;
    if (!end) return;
    const point = this.hollow('right').applyQuaternion(end.quaternion).add(end.position);
    point.applyQuaternion(lower.quaternion).add(lower.position).applyQuaternion(upper.quaternion).add(upper.position);
    const inFist = upper.quaternion.clone().multiply(lower.quaternion).multiply(end.quaternion).multiply(IN_FIST);
    for (const blade of Object.values(blades)) {
      blade.position.copy(point);
      blade.quaternion.slerpQuaternions(inFist, pose.turn, MathUtils.smoothstep(grips.right, 0, 1));
    }
  }
}
