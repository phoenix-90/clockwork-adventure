import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Triple } from '../world/roomData';
import { FINISH as TIMES } from './finish';
import type { Cut } from './MechArms';

/**
 * How the mech holds a blade in both hands, and how its body goes with it. Everything is seen from its torso, whose
 * middle is at the waist. It looks towards -Z.
 */
export interface BladePose {
  /** The middle of the right hand, which is next to the guard. The left hand is at the end of the handle. */
  grip: Vector3;
  /** Turns a blade that hangs down with its edge at the front. */
  turn: Quaternion;
  /** How far the torso turns to the left, and bows, in radians. */
  twist: number;
  bow: number;
  /** How far the right foot steps ahead, and how much lower the hips are, in metres. */
  lunge: number;
  drop: number;
}

/** A pose at a moment of a blow, as a share of its time. */
export interface BladeKey {
  at: number;
  pose: BladePose;
}

type Body = Partial<Pick<BladePose, 'twist' | 'bow' | 'lunge' | 'drop'>>;

/** `blade` is where the tip points, and `edge` roughly where the edge looks. */
function hold(grip: Triple, blade: Triple, edge: Triple, { twist = 0, bow = 0, lunge = 0, drop = 0 }: Body = {}): BladePose {
  const y = new Vector3(...blade).normalize().negate();
  const z = new Vector3(...edge).addScaledVector(y, -new Vector3(...edge).dot(y)).normalize().negate();
  const turn = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(z), y, z));
  return { grip: new Vector3(...grip), turn, twist, bow, lunge, drop };
}

const key = (at: number, ...pose: Parameters<typeof hold>): BladeKey => ({ at, pose: hold(...pose) });

/** The blade in front of its body, with the tip towards the eyes of the enemy. */
export const GUARD = hold([1, 1.7, -5.3], [-0.1, 0.62, -0.78], [0, -0.8, -0.6], { twist: -0.12, bow: 0.04 });
/** The same for whoever looks out of its head, with both hands in view. */
export const GUARD_INSIDE = hold([1.3, 6.5, -7.4], [-0.32, 0.8, -0.5], [-0.2, -0.5, -0.8]);
/** While it walks fast, the blade points ahead beside its hip. */
export const RUNNING = hold([2.4, 1, -4.8], [0.12, 0.3, -0.95], [0, -0.95, -0.3], { twist: -0.18, bow: 0.05 });
export const DASHING = hold([1.8, 1.6, -5], [0.05, 0.06, -1], [0, -1, 0], { twist: -0.2 });
export const FLYING = hold([2.6, 0.4, -4.6], [0.22, 0.42, -0.88], [0.1, -0.9, -0.4], { twist: -0.1 });
/** On one knee, the tip is on the ground beside the place where you get in. Only the right hand holds it. */
export const KNEELING = hold([5.2, 1.6, -4.6], [0.5, -0.55, -0.67], [0.2, -0.7, 0.4]);
export const FALLING = hold([9.4, 9, -1.4], [0.3, 0.95, 0.1], [-0.3, 0, -1]);

/** The dagger, low in front of its right hip and ready to go up. */
export const DAGGER_GUARD = hold([1.2, 2.6, -5.4], [-0.34, 0.5, -0.8], [-0.2, -0.8, -0.5], { twist: -0.24, bow: 0.1, drop: 0.3 });
export const DAGGER_INSIDE = hold([1, 6.3, -7.6], [-0.5, 0.62, -0.6], [-0.3, -0.6, -0.7]);

/** The four blows of the sword, one after the other. Each one begins where the last one ended. */
export const SWORD_CUTS: readonly BladeKey[][] = [
  // From the right shoulder down to the left hip.
  [
    key(0.27, [3.4, 6, -3.2], [0.3, 0.82, 0.48], [-0.2, 0.4, -0.9], { twist: -0.52, bow: -0.06, lunge: -0.5, drop: 0.1 }),
    key(0.42, [1, 4, -6.6], [0.12, 0.18, -0.98], [-0.6, -0.8, -0.1], { twist: 0.02, bow: 0.14, lunge: 1.9, drop: 0.9 }),
    key(0.54, [-2, 1, -5.4], [-0.72, -0.4, -0.56], [-0.4, -0.6, 0.6], { twist: 0.5, bow: 0.22, lunge: 2.5, drop: 1.3 }),
    key(1, [-2.5, 0.8, -4.8], [-0.84, -0.42, -0.34], [-0.3, -0.6, 0.7], { twist: 0.56, bow: 0.2, lunge: 2.3, drop: 1.2 }),
  ],
  // Back up, from the left hip to above the right shoulder.
  [
    key(0.24, [-2.4, 0.5, -4.7], [-0.82, -0.52, -0.22], [0.2, 0.3, -0.9], { twist: 0.62, bow: 0.24, lunge: 1.6, drop: 1.5 }),
    key(0.42, [0.8, 2.8, -6.6], [-0.02, -0.08, -1], [0.6, 0.8, 0], { twist: -0.02, bow: 0.08, lunge: 2.4, drop: 0.7 }),
    key(0.55, [3.6, 5.4, -4.8], [0.7, 0.62, -0.36], [0.5, 0.4, 0.8], { twist: -0.48, bow: -0.1, lunge: 2, drop: 0.1 }),
    key(1, [3.9, 5.8, -4], [0.72, 0.68, 0.08], [0.4, 0.2, 0.9], { twist: -0.58, bow: -0.12, lunge: 1.7, drop: 0 }),
  ],
  // Flat, from the right to the left, with the whole body behind it.
  [
    key(0.26, [3.9, 3.6, -3.6], [0.84, 0.16, 0.5], [0.4, 0, -0.9], { twist: -0.78, bow: 0.04, lunge: 0.4, drop: 1.1 }),
    key(0.42, [1.2, 2.8, -6.8], [0.1, 0.02, -1], [-1, 0, -0.1], { twist: 0, bow: 0.14, lunge: 2.6, drop: 1.6 }),
    key(0.55, [-2.4, 2.6, -5.6], [-0.9, 0.02, -0.42], [-0.4, 0, 0.9], { twist: 0.7, bow: 0.12, lunge: 2.8, drop: 1.6 }),
    key(1, [-2.9, 2.7, -4.8], [-0.98, 0.08, 0.02], [0, 0, 1], { twist: 0.86, bow: 0.08, lunge: 2.4, drop: 1.4 }),
  ],
  // High above its head, a moment of rest, and then all the way down.
  [
    key(0.24, [0.5, 9.6, -5], [0.03, 0.72, 0.69], [0, 0.7, -0.7], { twist: -0.06, bow: -0.16, lunge: -0.8, drop: -0.5 }),
    key(0.38, [0.5, 10, -4.8], [0.03, 0.62, 0.78], [0, 0.8, -0.6], { twist: -0.06, bow: -0.2, lunge: -0.9, drop: -0.6 }),
    key(0.46, [0.4, 5.8, -7.6], [0, 0.16, -0.99], [0, -1, -0.1], { twist: 0, bow: 0.22, lunge: 2.6, drop: 1.4 }),
    key(0.54, [0.3, 1.9, -6.2], [0, -0.3, -0.95], [0, -0.9, 0.4], { twist: 0.04, bow: 0.34, lunge: 3.2, drop: 2 }),
    key(1, [0.3, 1.9, -6.1], [0, -0.28, -0.96], [0, -0.9, 0.3], { twist: 0.04, bow: 0.32, lunge: 3, drop: 1.9 }),
  ],
];

/** After the last blow it flicks the blade to the side, before it goes back to its guard. */
export const FLICK_SECONDS = 0.95;
export const FLICK: readonly BladeKey[] = [
  key(0.3, [1.4, 4.2, -6], [-0.3, 0.75, -0.6], [0.5, 0, -0.8], { twist: 0.14, bow: 0.08, lunge: 1.4, drop: 0.8 }),
  key(0.46, [4.2, 1.6, -4.8], [0.78, -0.42, -0.46], [0.5, -0.6, 0.5], { twist: -0.34, bow: 0.06, lunge: 0.8, drop: 0.5 }),
  key(1, [4.3, 1.5, -4.7], [0.8, -0.44, -0.4], [0.5, -0.6, 0.5], { twist: -0.36, bow: 0.05, lunge: 0.6, drop: 0.4 }),
];

/** Out of a dash: from the left hip, once through everyone on the way. */
export const RUSH: readonly BladeKey[] = [
  key(0.12, [-2, 1.6, -4.6], [-0.66, -0.05, 0.75], [-0.7, 0, -0.7], { twist: 0.6, bow: 0.1 }),
  key(0.32, [1, 2.6, -6.8], [-0.05, 0.06, -1], [1, 0.1, 0], { twist: 0, bow: 0.06 }),
  key(0.48, [4.2, 3.4, -5], [0.92, 0.18, -0.34], [0.3, 0.1, 0.9], { twist: -0.6, bow: 0 }),
  key(1, [4.6, 3.6, -4.2], [0.95, 0.24, 0.1], [0, 0.1, 1], { twist: -0.72, bow: -0.02 }),
];

/** The quick cuts of the dagger: down to the left, back up, and a thrust straight ahead. */
export const DAGGER_CUTS: readonly BladeKey[][] = [
  [
    key(0.2, [3.2, 6, -4.6], [0.5, 0.8, -0.2], [-0.4, 0.2, -0.9], { twist: -0.44, lunge: 0.4, drop: 0.5 }),
    key(0.42, [0.4, 3.8, -7.4], [-0.1, 0, -1], [-0.7, -0.7, 0], { twist: 0.04, bow: 0.12, lunge: 2, drop: 1.1 }),
    key(0.62, [-2.4, 1.4, -5.6], [-0.8, -0.36, -0.46], [-0.3, -0.6, 0.6], { twist: 0.5, bow: 0.18, lunge: 2.3, drop: 1.3 }),
    key(1, [-2.5, 1.6, -5.4], [-0.86, -0.3, -0.4], [-0.3, -0.6, 0.6], { twist: 0.5, bow: 0.16, lunge: 2, drop: 1.2 }),
  ],
  [
    key(0.18, [-2.6, 1.4, -5.2], [-0.86, -0.36, -0.3], [0.2, 0.3, -0.9], { twist: 0.56, bow: 0.18, lunge: 1.6, drop: 1.4 }),
    key(0.42, [0.6, 3.6, -7.4], [0, 0, -1], [0.7, 0.7, 0], { twist: 0, bow: 0.06, lunge: 2.4, drop: 0.9 }),
    key(0.62, [3.6, 6, -5.2], [0.74, 0.6, -0.3], [0.5, 0.3, 0.8], { twist: -0.48, lunge: 2.2, drop: 0.5 }),
    key(1, [3.6, 5.8, -5], [0.7, 0.66, -0.24], [0.5, 0.3, 0.8], { twist: -0.46, lunge: 1.9, drop: 0.5 }),
  ],
  [
    key(0.26, [2.6, 3.4, -3.8], [-0.1, 0.04, -1], [0, -1, 0], { twist: -0.5, bow: 0.02, lunge: -0.4, drop: 0.9 }),
    key(0.42, [0.5, 3.8, -8.4], [0, 0.02, -1], [0, -1, 0], { twist: 0.14, bow: 0.2, lunge: 3, drop: 1.5 }),
    key(0.62, [0.5, 3.8, -8.4], [0, 0.02, -1], [0, -1, 0], { twist: 0.16, bow: 0.2, lunge: 3.1, drop: 1.5 }),
    key(1, [0.9, 3.2, -6.4], [-0.1, 0.2, -0.95], [0, -1, -0.2], { twist: 0, bow: 0.12, lunge: 1.8, drop: 1 }),
  ],
];

/**
 * The cut through reality, down from the left shoulder to the right. The world comes apart along it. `charge` is the share
 * of its time that it draws back.
 */
export const realityCut = (charge: number): readonly BladeKey[] => [
  key(charge * 0.45, [-1.8, 6.4, -4.4], [-0.7, 0.5, 0.5], [0.3, 0.3, -0.9], { twist: 0.5, bow: 0.06, lunge: -0.6, drop: 1.3 }),
  key(charge * 0.96, [-2, 6.8, -4.1], [-0.7, 0.42, 0.58], [0.3, 0.3, -0.9], { twist: 0.62, bow: 0.08, lunge: -0.9, drop: 1.7 }),
  key(charge + 0.03, [0.8, 4.2, -7.6], [0, 0.1, -1], [0.9, -0.35, 0], { twist: 0, bow: 0.12, lunge: 2.6, drop: 1.4 }),
  key(charge + 0.08, [4, 1.9, -5.4], [0.88, -0.32, -0.34], [0.3, -0.2, 0.9], { twist: -0.6, bow: 0.14, lunge: 3, drop: 1.6 }),
  key(1, [4.2, 1.8, -5], [0.92, -0.32, -0.18], [0.2, -0.2, 0.9], { twist: -0.68, bow: 0.12, lunge: 2.4, drop: 1.4 }),
];

/** A moment of the last cut scene as a share of the time in which it holds the katana there. */
const finishAt = (seconds: number) => (seconds - TIMES.draws) / (TIMES.ends - TIMES.draws);
const DRAWN: Parameters<typeof hold> = [[3, 2.8, -2.4], [-0.06, 0.02, -1], [0, -1, 0], { twist: -0.62, bow: 0.1, lunge: -0.8, drop: 1.5 }];
const LOWERED: Parameters<typeof hold> = [[4.3, 1.5, -4.7], [0.8, -0.44, -0.4], [0.5, -0.6, 0.5], { twist: -0.2, bow: 0, lunge: 0.4, drop: -0.6 }];
const HELD_UP: Parameters<typeof hold> = [[4.4, 13.5, -3], [0.1, 1, -0.05], [0, 0, -1], { twist: 0.1, bow: -0.14, lunge: 0.6, drop: -0.9 }];

/**
 * The end of the last boss: the katana goes up slowly, comes down for the thrust, stays in the core for a long moment,
 * hangs beside the mech while the boss blows up, and goes up again for the crowd.
 */
export const FINISH: readonly BladeKey[] = [
  key(finishAt(2.45), [3.6, 7.2, -5.2], [0.16, 0.95, 0.24], [0, 0.24, -0.97], { twist: -0.06, bow: -0.08, lunge: -0.6, drop: 0.2 }),
  key(finishAt(TIMES.dashes + 0.1), ...DRAWN),
  key(finishAt(TIMES.pierces - 0.1), ...DRAWN),
  key(finishAt(TIMES.pierces), [0.3, 6.2, -8.8], [-0.02, 0.36, -1], [0, -1, 0], { twist: 0.14, bow: 0.24, lunge: 3.2, drop: 1.9 }),
  key(finishAt(TIMES.pulls), [0.3, 6.1, -8.7], [-0.02, 0.36, -1], [0, -1, 0], { twist: 0.16, bow: 0.26, lunge: 3.3, drop: 2 }),
  key(finishAt(TIMES.pulls + 0.3), [2.8, 2.4, -4], [0, 0.1, -1], [0, -1, 0], { twist: -0.4, bow: 0.06, lunge: 0.6, drop: 0.8 }),
  key(finishAt(TIMES.turned), ...LOWERED),
  key(finishAt(TIMES.raises), ...LOWERED),
  key(finishAt(TIMES.raises + 0.55), ...HELD_UP),
  key(finishAt(TIMES.lowers), ...HELD_UP),
  { at: 1, pose: GUARD },
];

/** The way of a blow, from its first moment to its last. */
export function keysOf({ kind, step }: Pick<Cut, 'kind' | 'step'>, charge: number): readonly BladeKey[] {
  if (kind === 'reality') return realityCut(charge);
  if (kind === 'rush') return RUSH;
  if (kind === 'finish') return FINISH;
  return (kind === 'dagger' ? DAGGER_CUTS : SWORD_CUTS)[step];
}

export function copyPose({ grip, turn, ...body }: BladePose): BladePose {
  return { grip: grip.clone(), turn: turn.clone(), ...body };
}

/** Moves `pose` a share of the way to another one. */
export function approach(pose: BladePose, target: BladePose, share: number): void {
  pose.grip.lerp(target.grip, share);
  pose.turn.slerp(target.turn, share);
  for (const name of ['twist', 'bow', 'lunge', 'drop'] as const) pose[name] += (target[name] - pose[name]) * share;
}

/** Where the blade is at a moment of a blow that began in the pose `from`. It goes smoothly through all keys. */
export function poseAt(from: BladePose, keys: readonly BladeKey[], at: number): BladePose {
  const times = [0, ...keys.map((each) => each.at)];
  const rows = [from, ...keys.map(({ pose }) => pose)].map(numbersOf);
  // Two opposite quaternions are the same turn. The nearer one is the shorter way.
  for (let i = 1; i < rows.length; i++) {
    const same = [3, 4, 5, 6].reduce((sum, n) => sum + rows[i][n] * rows[i - 1][n], 0);
    if (same < 0) for (const n of [3, 4, 5, 6]) rows[i][n] *= -1;
  }
  const last = times.length - 1;
  const time = Math.min(Math.max(at, 0), times[last]);
  let i = 0;
  while (i < last - 1 && time > times[i + 1]) i++;
  const width = times[i + 1] - times[i];
  const t = (time - times[i]) / width;
  const [t2, t3] = [t * t, t * t * t];
  const values = rows[0].map((_, n) => {
    const slope = (j: number) => {
      // It begins and ends without a jerk.
      if (j === 0 || j === last) return 0;
      const [before, after] = [(rows[j][n] - rows[j - 1][n]) / (times[j] - times[j - 1]), (rows[j + 1][n] - rows[j][n]) / (times[j + 1] - times[j])];
      // Where it turns around, it rests. Otherwise it would swing too far.
      return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
    };
    return (
      (2 * t3 - 3 * t2 + 1) * rows[i][n] + (t3 - 2 * t2 + t) * width * slope(i) + (3 * t2 - 2 * t3) * rows[i + 1][n] + (t3 - t2) * width * slope(i + 1)
    );
  });
  const [x, y, z, a, b, c, d, twist, bow, lunge, drop] = values;
  return { grip: new Vector3(x, y, z), turn: new Quaternion(a, b, c, d).normalize(), twist, bow, lunge, drop };
}

function numbersOf({ grip, turn, twist, bow, lunge, drop }: BladePose): number[] {
  return [...grip.toArray(), ...turn.toArray(), twist, bow, lunge, drop] as number[];
}
