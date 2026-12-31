import { MathUtils, Vector3 } from 'three';
import type { CrownEngine } from './CrownEngine';
import { since } from './bossScenes';
import { BREAKING, DYING, IGNITING, WAKING } from './crownScenes';

/**
 * How the Crown Engine holds itself. Lengths are in metres and angles in degrees. An arm hangs down at 0: `Lift` turns
 * it forwards and up, `Out` away from its body, and `Turn` to its left. `Elbow` and `Wrist` bend it forwards.
 */
const STANCE = {
  /** How far its hips go down, and forwards. */
  drop: 1,
  ahead: 0,
  lean: 6,
  /** To its left. */
  twist: 0,
  headUp: 0,
  headTurn: 0,
  /** How far its feet are apart, sideways, and its left foot in front of its right one. */
  wide: 1,
  split: 1.5,
  /** How far it pulls its feet up, in the air. */
  tuck: 0,
  leftLift: 14, leftOut: 16, leftTurn: 0, leftElbow: 34, leftWrist: 0,
  rightLift: 18, rightOut: 14, rightTurn: 0, rightElbow: 30, rightWrist: -26,
  /** Its two arms with the saws do the same. They come over its shoulders. */
  sawLift: 148, sawOut: 26, sawElbow: -62,
};
export type CrownPose = Record<keyof typeof STANCE, number>;
/** What it looks like at some moments. What is left out is as in `STANCE`. */
type Keys = [at: number, pose: Partial<CrownPose>][];

const PARTS = Object.keys(STANCE) as (keyof CrownPose)[];
/** Its waist above its feet, and its hips. */
export const WAIST = 16;
const RAD = MathUtils.degToRad;
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);

const KNEELING: Partial<CrownPose> = { drop: 5.6, split: 6.5, lean: 24, headUp: -24 };
const HANGING: Partial<CrownPose> = { leftLift: 26, leftOut: 10, leftElbow: 14, rightLift: 26, rightOut: 10, rightElbow: 14, rightWrist: -30 };
const ROARING: Partial<CrownPose> = {
  lean: -12, headUp: 22, drop: 1.8, wide: 1.6, sawLift: 168, sawOut: 48, sawElbow: 6,
  leftLift: 38, leftOut: 58, leftElbow: 62, rightLift: 38, rightOut: 58, rightElbow: 62, rightWrist: -10,
};

/** The moves of its attacks. They go on while it rests after them. Times are in seconds from the start of the warning. */
function movesOf(boss: CrownEngine): Keys | null {
  const { tuning } = boss;
  switch (boss.doing) {
    case 'smashing': {
      const { windup: hit, recovery } = tuning.smash;
      const up: Partial<CrownPose> = { rightLift: 168, rightOut: 8, rightElbow: 44, rightWrist: 16, leftLift: 62, leftElbow: 30, lean: -14, twist: -14, drop: 0.4, headUp: 8 };
      const down: Partial<CrownPose> = { rightLift: 58, rightOut: 0, rightElbow: 2, rightWrist: -96, leftLift: -26, leftOut: 40, lean: 44, twist: 12, drop: 4, ahead: 2.5, split: 5, headUp: 24 };
      return [[0, {}], [hit * 0.55, up], [hit * 0.84, { ...up, lean: -18 }], [hit, down], [hit + recovery * 0.55, down], [hit + recovery, {}]];
    }
    case 'swinging': {
      const { windup: hit, recovery } = tuning.swing;
      const back: Partial<CrownPose> = { rightLift: 78, rightOut: 0, rightTurn: -70, rightElbow: 10, rightWrist: -84, twist: -62, lean: 10, drop: 2.6, wide: 1.6, leftLift: 40, leftOut: 34 };
      const over: Partial<CrownPose> = { ...back, rightTurn: 50, twist: 74, lean: 18, leftLift: -30 };
      return [[0, {}], [hit * 0.6, back], [hit * 0.86, { ...back, twist: -70 }], [hit + 0.14, over], [hit + recovery * 0.6, over], [hit + recovery, {}]];
    }
    case 'volleying': {
      const { windup: hit, count, every } = tuning.volley;
      const braced: Partial<CrownPose> = { drop: 3.4, wide: 1.8, lean: 12, leftLift: 20, leftOut: 52, leftElbow: 70, rightOut: 44, headUp: 6 };
      return [[0, {}], [hit * 0.8, braced], [hit + count * every, { ...braced, lean: 4 }], [hit + count * every + 0.6, {}]];
    }
    case 'charging': {
      const { windup: hit } = tuning.charge;
      const low: Partial<CrownPose> = { lean: 46, drop: 4, split: 6, leftLift: -34, leftElbow: 40, rightLift: -40, rightElbow: 30, rightWrist: -10, headUp: 40 };
      return [[0, {}], [hit * 0.5, low], [hit * 0.9, { ...low, ahead: -2.5 }], [hit + 0.15, { ...low, lean: 40, drop: 3, split: 0, ahead: 1 }]];
    }
    case 'sawing': {
      const { windup: hit, every } = tuning.saws;
      const back: Partial<CrownPose> = { sawLift: 172, sawOut: 34, sawElbow: 24, lean: -10, headUp: 8 };
      const thrown: Partial<CrownPose> = { sawLift: 104, sawOut: 12, sawElbow: -22, lean: 22, drop: 2 };
      return [[0, {}], [hit * 0.75, back], [hit + 0.1, thrown], [hit + every + 0.3, thrown], [hit + every + 1.1, {}]];
    }
    case 'hooking': {
      const { windup: hit } = tuning.hook;
      const back: Partial<CrownPose> = { leftLift: -40, leftOut: 30, leftElbow: 60, twist: 46, lean: 4, drop: 2 };
      const thrown: Partial<CrownPose> = { leftLift: 88, leftOut: 0, leftElbow: 0, twist: -34, lean: 14, drop: 2.4, split: 5 };
      if (boss.hook?.caught) return [[0, back]];
      return [[0, {}], [hit * 0.8, back], [hit + 0.08, thrown]];
    }
    case 'calling': {
      const { windup: hit, recovery } = tuning.pistons;
      const up: Partial<CrownPose> = { leftLift: 160, leftOut: 24, leftElbow: 26, lean: -8, drop: 0.6 };
      const down: Partial<CrownPose> = { leftLift: 38, leftOut: 0, leftElbow: 0, lean: 56, drop: 5.6, split: 6.5, twist: -20, headUp: 34 };
      return [[0, {}], [hit * 0.6, up], [hit, down], [hit + recovery * 0.6, down], [hit + recovery, {}]];
    }
    case 'leaping': {
      const { windup: hit, flight, recovery } = tuning.leap;
      const low: Partial<CrownPose> = { drop: 5.6, lean: 30, leftLift: -30, leftOut: 30, rightLift: -24, rightOut: 30, wide: 1.6, headUp: 26 };
      const air: Partial<CrownPose> = { drop: 0, tuck: 3.4, lean: 12, leftLift: 150, leftOut: 34, rightLift: 150, rightOut: 30, rightWrist: -20, sawOut: 50 };
      const lands = hit + flight;
      return [[0, {}], [hit * 0.7, low], [hit, { ...low, drop: 5.9 }], [hit + 0.3, air], [lands - 0.25, { ...air, tuck: 1 }], [lands + 0.06, low], [lands + recovery * 0.6, low], [lands + recovery, {}]];
    }
    case 'comboing': {
      const { windup, every, count, recovery } = tuning.combo;
      const sides: Partial<CrownPose>[] = [
        { leftLift: 84, leftOut: 0, leftTurn: 70, leftElbow: 20, twist: 58, lean: 10, drop: 2.4, split: 4 },
        { leftLift: 74, leftOut: 0, leftTurn: -50, leftElbow: 0, twist: -56, lean: 20, drop: 3, split: 5 },
      ];
      const keys: Keys = [[0, {}], [windup * 0.7, sides[0]]];
      for (let i = 0; i < count; i++) keys.push([windup + i * every - 0.12, sides[i % 2]], [windup + i * every + 0.08, sides[(i + 1) % 2]]);
      const end = windup + (count - 1) * every;
      return [...keys, [end + recovery * 0.35, { ...KNEELING, ...HANGING }], [end + recovery * 0.85, { ...KNEELING, ...HANGING }], [end + recovery, {}]];
    }
    case 'beaming': {
      const { windup: hit, time, recovery } = tuning.beam;
      const low: Partial<CrownPose> = { drop: 6.4, wide: 2.2, split: 2, lean: 38, headUp: 34, leftLift: -20, leftOut: 60, rightLift: -20, rightOut: 60 };
      return [[0, {}], [hit * 0.7, low], [hit + time, low], [hit + time + recovery * 0.2, { ...KNEELING, ...HANGING }], [hit + time + recovery * 0.85, { ...KNEELING, ...HANGING }], [hit + time + recovery, {}]];
    }
    case 'raining': {
      const { windup: hit, count, every, recovery } = tuning.rain;
      const up: Partial<CrownPose> = { ...ROARING, lean: -26, headUp: 34, leftLift: 130, leftElbow: 40, rightLift: 130, rightElbow: 40 };
      const end = hit + count * every;
      return [[0, {}], [hit * 0.35, { lean: 26, drop: 4 }], [hit * 0.9, up], [end, up], [end + recovery * 0.25, { ...KNEELING, ...HANGING }], [end + recovery * 0.85, { ...KNEELING, ...HANGING }], [end + recovery, {}]];
    }
    default:
      return null;
  }
}

const RISING: Partial<CrownPose> = { ...HANGING, headUp: -34, lean: 12, wide: 0.7, split: 0, drop: 1.4 };
const HAMMER_UP: Partial<CrownPose> = { rightLift: 164, rightOut: 18, rightElbow: 14, rightWrist: 46, leftLift: 30, leftOut: 44, leftElbow: 80, lean: -12, headUp: 20, wide: 1.5 };
const SCENES: Record<'waking' | 'breaking' | 'igniting' | 'dying', Keys> = {
  waking: [
    [0, RISING], [WAKING.lights, RISING], [WAKING.lights + 0.4, { ...RISING, headUp: 4, lean: 4 }], [WAKING.roars - 0.15, HAMMER_UP],
    [WAKING.roars + 1.5, { ...HAMMER_UP, lean: -15 }], [WAKING.length, {}],
  ],
  breaking: [
    [0, { lean: -8, headUp: 14 }], [BREAKING.kneels, { ...KNEELING, ...HANGING }], [BREAKING.bursts - 0.4, { ...KNEELING, ...HANGING, lean: 34, headUp: -34 }],
    [BREAKING.bursts + 0.12, { ...ROARING, drop: 3 }], [BREAKING.unfolds, { lean: 18, drop: 2.6, headUp: -10, sawLift: 16, sawOut: 4, sawElbow: 150 }],
    [BREAKING.unfolded, { lean: 10, sawLift: 160, sawOut: 40, sawElbow: -40 }], [BREAKING.roars, ROARING], [BREAKING.roars + 1.3, ROARING], [BREAKING.length, {}],
  ],
  igniting: [
    [0, { lean: -14, twist: 18 }], [IGNITING.staggers + 0.4, { lean: 20, twist: -22, drop: 3, split: 5, rightLift: 40, rightElbow: 8 }],
    [IGNITING.loses + 0.4, { lean: 14, drop: 3.4, split: 5, ...HANGING }], [IGNITING.kicks[0], { lean: 8, drop: 3, split: 5, ...HANGING }],
    [IGNITING.kicks[0] + 0.14, { lean: 0, drop: 3, split: 5, ...HANGING }], [IGNITING.kicks[1], { lean: 9, drop: 3, split: 5, ...HANGING }],
    [IGNITING.kicks[1] + 0.14, { lean: 0, drop: 3, split: 5, ...HANGING }], [IGNITING.opens, { lean: -6, drop: 2.6 }],
    [IGNITING.ignites, { lean: 24, drop: 4, headUp: -20, leftLift: 50, leftElbow: 90, rightLift: 50, rightElbow: 90 }], [IGNITING.ignites + 0.5, ROARING],
    [IGNITING.floods + 0.8, { lean: 6, wide: 1.5, drop: 2.4 }], [IGNITING.roars, ROARING], [IGNITING.length - 0.4, ROARING], [IGNITING.length, {}],
  ],
  dying: [
    [0, { lean: -10, twist: 12 }], [DYING.kneels, { ...KNEELING, ...HANGING, drop: 4.4, lean: 14, headUp: 4 }], [DYING.pierced, { ...KNEELING, ...HANGING, drop: 4.4, lean: 10, headUp: 10 }],
    [DYING.pierced + 0.12, { ...KNEELING, ...HANGING, drop: 4.6, lean: 26, headUp: 26, leftLift: 60, rightLift: 60 }], [DYING.freed, { ...KNEELING, ...HANGING, drop: 4.8, lean: 18, headUp: -4 }],
    [DYING.freed + 0.4, { ...KNEELING, ...HANGING, lean: 6, headUp: 10 }], [DYING.chimneys[0], { ...KNEELING, ...HANGING, lean: 30, headUp: -20 }],
    [DYING.chimneys[3], { ...KNEELING, ...HANGING, drop: 6, lean: 40, headUp: -42 }], [DYING.explodes, { ...KNEELING, ...HANGING, drop: 6, lean: 36, headUp: -36 }],
  ],
};

/** How it holds itself at this moment. */
export function poseOf(boss: CrownEngine): CrownPose {
  const { mood, moodAge } = boss;
  if (mood === 'sleeping') return { ...STANCE, ...RISING };
  if (mood === 'waking' || mood === 'breaking' || mood === 'igniting' || mood === 'dying') return play(SCENES[mood], moodAge);
  if (mood === 'stunned') {
    const lies: Partial<CrownPose> = { ...KNEELING, ...HANGING, lean: 44, headUp: -30, leftLift: 52, rightLift: 52 };
    const { stunTime } = boss.tuning;
    return play([[0, { lean: -22, headUp: 30, leftOut: 60, rightOut: 60 }], [0.45, lies], [stunTime - 0.6, lies], [stunTime, {}]], moodAge);
  }
  const keys = movesOf(boss);
  const pose = keys ? play(keys, boss.doingAge) : { ...STANCE };
  if (mood === 'beaming') pose.twist += MathUtils.radToDeg(boss.beamTurn);
  if (!keys) pose.headTurn = MathUtils.radToDeg(boss.headTurn);
  return pose;
}

/** How deep it is under the sand, in metres. It comes up through the hatch in its first scene. */
export function sunkOf({ mood, moodAge }: CrownEngine): number {
  if (mood === 'sleeping') return DEEP;
  return mood === 'waking' ? DEEP * (1 - since(moodAge, WAKING.rises, WAKING.stands - WAKING.rises)) : 0;
}
const DEEP = 36;

/** Where a point of its upper body is, seen from its feet, which look towards -Z. The point is measured in the model. */
export function onTorso(pose: Pick<CrownPose, 'drop' | 'ahead' | 'lean' | 'twist'>, point: Vector3): Vector3 {
  const local = point.clone().setY(point.y - WAIST);
  local.applyAxisAngle(X, -RAD(pose.lean)).applyAxisAngle(Y, RAD(pose.twist));
  local.y += WAIST - pose.drop;
  local.z -= pose.ahead;
  return local;
}

function play(keys: Keys, age: number): CrownPose {
  const next = keys.findIndex(([at]) => at > age);
  const [, last] = keys[next < 0 ? keys.length - 1 : Math.max(0, next - 1)];
  const pose = { ...STANCE, ...last };
  if (next <= 0) return pose;
  const [[from], [to, wanted]] = [keys[next - 1], keys[next]];
  const share = MathUtils.smoothstep(age, from, to);
  for (const part of PARTS) pose[part] += ((wanted[part] ?? STANCE[part]) - pose[part]) * share;
  return pose;
}

/** Between two poses. It changes the first one. */
export function moveTowards(pose: CrownPose, wanted: CrownPose, share: number): void {
  for (const part of PARTS) pose[part] += (wanted[part] - pose[part]) * share;
}

