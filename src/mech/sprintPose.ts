import { MathUtils } from 'three';

/** The two parts of a leg of the mech, and the height of its ankle while the foot is flat on the ground. */
const THIGH = 5.38;
const SHIN = 5.19;
const ANKLE = 1.81;
/** From the ankle ahead to the toes, which it rolls over. */
const TOES = 2.9;

/** The share of two steps that a foot is on the ground: at full speed, and at the start, when it pushes for longer. */
const CONTACT = [0.16, 0.3];
/** How far behind the hips the toes leave the ground. */
const LEAVES = [5.6, 6.6];
/** How far the toes point down when the foot lands on its front, and when it leaves the ground. */
const LANDS_PITCH = -0.16;
const LEAVES_PITCH = [-0.8, -0.92];

/**
 * The leg in the air, like that of a sprinter: the heel folds up under the hips, the knee comes up to the height of the
 * hips, and then the shin swings ahead and the foot comes down. Angles in degrees, first when, as a share of the time
 * in the air. The first and the last one come from the foot on the ground.
 */
const TIMES = [0, 0.16, 0.3, 0.45, 0.6, 0.74, 0.88, 1];
/** The thigh, from straight down to ahead. */
const THIGHS = [-22, 10, 48, 80, 72, 46];
/** How far the knee is bent. */
const KNEES = [62, 108, 122, 100, 70, 32];
/** How far the foot is stretched. */
const FEET = [30, 18, 4, -6, -8, 2];

export interface SprintLeg {
  /** Where the ankle is, seen from the hip: metres ahead and below. */
  ahead: number;
  below: number;
  /** How far the toes point up, in radians. */
  pitch: number;
  /** Which way the knee points from the hip. */
  knee: { ahead: number; up: number };
}

/**
 * One leg of the sprint. `phase` goes from 0, when the foot lands, to 1, when it lands again. `hip` is the height of the
 * hip above the ground, and `push` is 1 at the very start of a sprint.
 */
export function sprintLeg(phase: number, stride: number, hip: number, push: number): SprintLeg {
  const { lerp } = MathUtils;
  const contact = lerp(CONTACT[0], CONTACT[1], push);
  if (phase < contact) {
    const { ahead, below, pitch } = footOnGround(phase / contact, stride * contact * 2, hip, push);
    const { thigh } = anglesFor(ahead, below);
    return { ahead, below, pitch, knee: { ahead: Math.sin(thigh), up: -Math.cos(thigh) } };
  }
  const share = (phase - contact) / (1 - contact);
  const [from, to] = [1, 0].map((moment) => {
    const foot = footOnGround(moment, stride * contact * 2, hip, push);
    const angles = anglesFor(foot.ahead, foot.below);
    return { ...angles, foot: angles.thigh - angles.knee - foot.pitch };
  });
  const through = (degrees: readonly number[], first: number, last: number) =>
    curve([first, ...degrees.map(MathUtils.degToRad), last], share);
  const thigh = through(THIGHS, from.thigh, to.thigh);
  const knee = Math.max(0, through(KNEES, from.knee, to.knee));
  const shin = thigh - knee;
  return {
    ahead: THIGH * Math.sin(thigh) + SHIN * Math.sin(shin),
    below: THIGH * Math.cos(thigh) + SHIN * Math.cos(shin),
    pitch: shin - through(FEET, from.foot, to.foot),
    knee: { ahead: Math.sin(thigh), up: -Math.cos(thigh) },
  };
}

/**
 * One arm of the sprint, in radians from straight down to ahead. `swing` goes from -1, when the elbow is far behind, to 1,
 * when the hand is in front of the face.
 */
export function sprintArm(swing: number, push: number): { upper: number; lower: number } {
  const { lerp, degToRad } = MathUtils;
  const share = (swing + 1) / 2;
  const upper = lerp(lerp(-68, -80, push), lerp(46, 62, push), share);
  // The elbow opens a little behind the body, most at the start.
  const elbow = lerp(lerp(82, 38, push), lerp(114, 122, push), share);
  return { upper: degToRad(upper), lower: degToRad(upper + elbow) };
}

/** It rolls from the front of the foot over the toes, which stay on their spot while the body goes on. */
function footOnGround(share: number, way: number, hip: number, push: number): Pick<SprintLeg, 'ahead' | 'below' | 'pitch'> {
  const { lerp, smoothstep } = MathUtils;
  // The heel goes down a little, and comes up again.
  const lands = LANDS_PITCH * (1 - 0.7 * Math.sin(Math.PI * Math.min(1, share * 1.6)));
  const pitch = lerp(lands, lerp(LEAVES_PITCH[0], LEAVES_PITCH[1], push), smoothstep(share, 0.3, 1));
  const toes = -lerp(LEAVES[0], LEAVES[1], push) + way * (1 - share);
  const down = -pitch;
  return {
    ahead: toes - TOES * Math.cos(down) + ANKLE * Math.sin(down),
    below: hip - (ANKLE * Math.cos(down) + TOES * Math.sin(down)),
    pitch,
  };
}

/** How a leg has to bend so that its ankle is there. */
function anglesFor(ahead: number, below: number): { thigh: number; knee: number } {
  const distance = Math.min(Math.hypot(ahead, below), (THIGH + SHIN) * 0.998);
  const cosine = MathUtils.clamp((distance ** 2 - THIGH ** 2 - SHIN ** 2) / (2 * THIGH * SHIN), -1, 1);
  const knee = Math.acos(cosine);
  return { knee, thigh: Math.atan2(ahead, below) + Math.atan2(SHIN * Math.sin(knee), THIGH + SHIN * cosine) };
}

/** A smooth line through all values, at the times in `TIMES`. */
function curve(values: readonly number[], at: number): number {
  const last = TIMES.length - 1;
  let i = 0;
  while (i < last - 1 && at > TIMES[i + 1]) i++;
  const slope = (j: number) => {
    const [a, b] = [Math.max(0, j - 1), Math.min(last, j + 1)];
    return (values[b] - values[a]) / (TIMES[b] - TIMES[a]);
  };
  const width = TIMES[i + 1] - TIMES[i];
  const t = MathUtils.clamp((at - TIMES[i]) / width, 0, 1);
  const [t2, t3] = [t * t, t * t * t];
  return (
    (2 * t3 - 3 * t2 + 1) * values[i] +
    (t3 - 2 * t2 + t) * width * slope(i) +
    (3 * t2 - 2 * t3) * values[i + 1] +
    (t3 - t2) * width * slope(i + 1)
  );
}
