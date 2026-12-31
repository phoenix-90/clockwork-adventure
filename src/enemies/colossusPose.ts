import { MathUtils, Vector3 } from 'three';
import type { Colossus } from './Colossus';
import { since } from './bossScenes';
import { BREAKING, DYING, WAKING } from './colossusScenes';

/**
 * How the colossus holds itself. The rules need it to know where its parts can be hit, and the
 * view draws the same. Everything is in metres and radians, seen from its feet, and it looks towards -Z.
 */
export interface ColossusPose {
  /** How far its body is lowered. */
  drop: number;
  /** How far its body leans ahead. */
  lean: number;
  headYaw: number;
  /** Down is more. */
  headPitch: number;
  /** From 0 (shut) to 1. */
  jaw: number;
  /** The wrists of its left and its right arm. */
  hands: [left: Vector3, right: Vector3];
  /** How far it pulls up its feet in the air. */
  tuck: number;
  /** How quickly it takes on this pose. */
  speed: number;
}

/** Its body leans around this point. The same as the pivot of `body` in the model. */
const WAIST = new Vector3(0, 4.125, 1.25);
/** Where its wrist is while it stands on its claws. */
export const WRIST = new Vector3(3, 1.31, -1.875);
/** Half of the way that a foot or a claw goes along the floor in one step. */
const HALF_STEP = 0.75;
/** The share of the time that a foot is on the floor. */
const ON_FLOOR = 0.62;
const LIFT = 0.8;
/** A blow comes down in this time, at the end of the windup. */
export const BLOW_SECONDS = 0.16;
const LEFT = -1;
const RIGHT = 1;

/** From 0 to 1, slow at both ends. */
const ease = (share: number) => MathUtils.smoothstep(share, 0, 1);

/** Where a foot is compared to standing, after walking so many metres. `phase` from 0 to 1 is its turn. */
export function stepAt(walked: number, phase: number): { forwards: number; up: number } {
  const time = MathUtils.euclideanModulo((walked * ON_FLOOR) / (2 * HALF_STEP) + phase, 1);
  if (time < ON_FLOOR) return { forwards: HALF_STEP * (1 - (2 * time) / ON_FLOOR), up: 0 };
  const swing = (time - ON_FLOOR) / (1 - ON_FLOOR);
  return { forwards: HALF_STEP * (2 * ease(swing) - 1), up: LIFT * Math.sin(Math.PI * swing) };
}

/** `moving` is 0 while it stands still, and 1 while it walks. */
export function poseOf(boss: Colossus, moving: number): ColossusPose {
  const { mood, moodAge, tuning, target, arm, headYaw, headPitch, walked } = boss;
  const walk = (side: number) => {
    const { forwards, up } = stepAt(walked, side === LEFT ? 0 : 0.5);
    return new Vector3(side * WRIST.x, WRIST.y + up * moving, WRIST.z - forwards * moving);
  };
  const pose: ColossusPose = {
    drop: 0.12 + 0.12 * moving * Math.sin(walked * 1.7),
    lean: 0,
    headYaw,
    headPitch: 0.1,
    jaw: 0.1,
    hands: [walk(LEFT), walk(RIGHT)],
    tuck: 0,
    speed: 12,
  };
  const at = (side: number, x: number, y: number, z: number) => new Vector3(side * x, y, z);
  const hand = (side: number) => (side === LEFT ? 0 : 1);
  const both = (x: number, y: number, z: number): ColossusPose['hands'] => [at(LEFT, x, y, z), at(RIGHT, x, y, z)];
  /** On its knees, with its claws on the floor. */
  const kneeling: ColossusPose = { ...pose, drop: 2.9, lean: 0.35, headYaw: 0, headPitch: 0.7, jaw: 0, hands: both(4.2, 1.1, -3), speed: 7 };
  const roaring: ColossusPose = { ...pose, lean: -0.32, headYaw: 0, headPitch: -0.5 + 0.06 * Math.sin(moodAge * 45), jaw: 1, hands: both(3.7, 1.31, -2.4) };
  const clawsDown: ColossusPose = { ...pose, ...DOWN, hands: both(1.9, 1.2, -4.9) };

  switch (mood) {
    case 'smashing': {
      const { windup } = tuning.smash;
      const falling = moodAge > windup - BLOW_SECONDS;
      if (falling) return { ...pose, ...DOWN, hands: withHand(pose.hands, hand(arm), target.clone().setY(1.2)), speed: 26 };
      const raised = ease(moodAge / (windup * 0.6));
      const up = pose.hands[hand(arm)].clone().lerp(at(arm, 3.4, 8.3, -3.2), raised);
      return { ...pose, lean: -0.2 * raised, jaw: 0.5, hands: withHand(pose.hands, hand(arm), up), speed: 14 };
    }
    case 'pounding': {
      const { windup } = tuning.wave;
      if (moodAge > windup - BLOW_SECONDS) return { ...clawsDown, speed: 26 };
      const raised = ease(moodAge / (windup * 0.65));
      const up = (side: number) => pose.hands[hand(side)].clone().lerp(at(side, 2.7, 9, -2.6), raised);
      return { ...pose, lean: -0.42 * raised, headPitch: -0.2, jaw: 0.7, hands: [up(LEFT), up(RIGHT)], speed: 14 };
    }
    case 'breathing': {
      const { windup } = tuning.breath;
      if (moodAge < windup) return { ...pose, lean: -0.12, headPitch: -0.45, headYaw, jaw: 0.6, speed: 9 };
      return { ...pose, drop: 0.7, lean: 0.12, headYaw, headPitch, jaw: 1, speed: 16 };
    }
    case 'charging': {
      if (moodAge < tuning.charge.windup) {
        const back = ease(moodAge / tuning.charge.windup);
        return { ...pose, drop: 0.9 * back, lean: 0.18 * back, headPitch: 0.35, jaw: 0.4, hands: both(3.3, 1.2, -1.9 + back) };
      }
      return { ...pose, drop: 0.8, lean: 0.22, headPitch: 0.35, jaw: 0.8, speed: 20 };
    }
    case 'throwing': {
      const shaking = Math.sin(moodAge * 38) * 0.05;
      return { ...pose, drop: 0.6, lean: 0.3 + shaking, headPitch: 0.3, jaw: 0.5 };
    }
    case 'erupting': {
      // It holds the lava back with all its strength.
      const full = ease(moodAge / tuning.eruption.windup);
      const shaking = Math.sin(moodAge * 52) * 0.05 * full;
      return { ...pose, drop: 1.5 * full, lean: 0.36 * full + shaking, headPitch: 0.6, jaw: 0.2, hands: both(2.6 - shaking, 2.6, -3.6), speed: 14 };
    }
    case 'digging': {
      const { windup } = tuning.geysers;
      if (moodAge > windup - BLOW_SECONDS) return { ...clawsDown, headYaw, headPitch: -0.1, speed: 26 };
      return { ...pose, lean: -0.2, jaw: 0.6, hands: both(2.6, 5.2, -4), speed: 14 };
    }
    case 'leaping': {
      if (!boss.leap) {
        const crouched = ease(moodAge / (tuning.leap.windup * 0.8));
        return { ...pose, drop: 2.4 * crouched, lean: 0.2 * crouched, headPitch: -0.1, jaw: 0.3, hands: both(3.8, 1.31, -1), speed: 14 };
      }
      const share = boss.leap.age / tuning.leap.flightTime;
      if (share < 0.6) return { ...pose, drop: -0.3, lean: -0.15, headPitch: 0.4, jaw: 0.8, hands: both(4, 7.6, -2.4), tuck: 1.5, speed: 12 };
      return { ...pose, drop: 0.4, lean: 0.3, headPitch: 0.4, jaw: 1, hands: both(2.6, 3.4, -4.6), tuck: 0.4, speed: 14 };
    }
    case 'sleeping':
      return kneeling;
    case 'waking': {
      if (moodAge >= WAKING.roars) return roaring;
      const lifted = 0.8 * since(moodAge, WAKING.eye, 0.5);
      // Its head comes up first, and then it stands.
      if (moodAge < WAKING.rises) return { ...kneeling, headPitch: kneeling.headPitch - lifted, speed: 5 };
      return { ...pose, headYaw: 0, headPitch: 0, jaw: 0.3, speed: 3.2 };
    }
    case 'breaking': {
      if (moodAge >= BREAKING.bursts) return { ...roaring, speed: 9 };
      const pain = since(moodAge, BREAKING.cracks, BREAKING.bursts - BREAKING.cracks);
      const shaking = 0.05 * pain * Math.sin(moodAge * 48);
      return { ...kneeling, lean: 0.35 + shaking, headYaw: 0.25 * Math.sin(moodAge * 5) * pain, headPitch: 0.6 - 0.5 * pain, jaw: 0.3 + 0.5 * pain };
    }
    case 'dying': {
      if (boss.leap) return { ...pose, drop: 0.4, lean: 0.3, headPitch: 0.4, jaw: 1, hands: both(4.2, 5.4, -2.4), tuck: 0.8, speed: 8 };
      if (moodAge < DYING.reaches) {
        const swaying = Math.sin(moodAge * 8) * (1 - 0.5 * ease(moodAge / DYING.reaches));
        return { ...pose, drop: 0.5, lean: -0.28 + 0.07 * swaying, headYaw: 0.35 * swaying, headPitch: -0.3, jaw: 0.8, hands: both(3.9, 1.5, -1.1), speed: 9 };
      }
      if (moodAge < DYING.kneels) {
        const { x, z } = target;
        const reached = target.clone().setY(0).setLength(6.4).setY(3.9 + 0.12 * Math.sin(moodAge * 30));
        return { ...pose, drop: 1, lean: 0.2, headYaw: Math.atan2(-x, -z), headPitch: 0.15, jaw: 0.5, hands: withHand(pose.hands, hand(arm), reached), speed: 6 };
      }
      if (moodAge < DYING.glows) return { ...kneeling, lean: 0.44, headPitch: 0.75, jaw: 0.5, speed: 12 };
      const strain = since(moodAge, DYING.glows, DYING.explodes - DYING.glows);
      const shaking = 0.07 * strain * Math.sin(moodAge * 55);
      if (moodAge < DYING.roars) return { ...kneeling, lean: 0.36 + shaking, headPitch: 0.6, jaw: 0.4 };
      if (moodAge < DYING.chokes) return { ...kneeling, drop: 2.5, lean: 0.02 + shaking, headPitch: -0.4 + shaking, jaw: 1, hands: both(3.8, 1.1, -3) };
      return { ...kneeling, lean: 0.46 + shaking, headPitch: 0.8, jaw: 0.6, speed: 11 };
    }
    case 'resting': {
      // Its claws stick in the floor for a while.
      if (!boss.struckWith || moodAge > boss.restsFor * 0.7) return pose;
      if (boss.struckWith === 'erupting') return { ...pose, lean: -0.3, headPitch: -0.5, jaw: 1, hands: both(4.6, 5.6, -1.6), speed: 18 };
      if (boss.struckWith === 'pounding') return clawsDown;
      if (boss.struckWith === 'leaping') return { ...clawsDown, drop: 1.8, hands: both(3, 1.2, -4.4), speed: 24 };
      return { ...pose, ...DOWN, hands: withHand(pose.hands, hand(arm), target.clone().setY(1.2)) };
    }
    case 'stunned': {
      const rocking = 0.04 * Math.sin(moodAge * 5);
      return { ...pose, drop: 2.9, lean: 0.35 + rocking, headYaw: 0.2 * Math.sin(moodAge * 2.4), headPitch: 0.5, jaw: 0.7, hands: both(4.5, 1.1, -3), speed: 7 };
    }
    default:
      return pose;
  }
}

/** Bent over a claw that is in the floor. */
const DOWN = { drop: 1.3, lean: 0.34, headPitch: 0.25, jaw: 0.4 };

function withHand(hands: ColossusPose['hands'], which: number, place: Vector3): ColossusPose['hands'] {
  return which === 0 ? [place, hands[1]] : [hands[0], place];
}

/** Where a point of its body is when it lowers itself and leans. */
export function onBody({ drop, lean }: Pick<ColossusPose, 'drop' | 'lean'>, point: Vector3): Vector3 {
  const moved = point.clone().sub(WAIST).applyAxisAngle(ACROSS, -lean).add(WAIST);
  moved.y -= drop;
  return moved;
}

const ACROSS = new Vector3(1, 0, 0);
