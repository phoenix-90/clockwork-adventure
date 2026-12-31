import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
import { since } from './bossScenes';
import type { Hourkeeper } from './Hourkeeper';
import { BREAKING, DYING, WAKING } from './hourkeeperScenes';

/** Where its joints are in the model, in metres. */
export const JOINTS = { hip: 3.375, waist: 3.656, neck: 5.74, ankle: 0.45, legs: 0.525 };

type Pair = [left: Vector3, right: Vector3];

/**
 * How the Hourkeeper holds itself. The rules need it to know where it can be hit, and the view draws the same.
 * Everything is in radians and in metres of its model, seen from its feet, and it looks towards -Z. The model is drawn
 * smaller, by the `size` in its tuning.
 */
export interface HourkeeperPose {
  /** How far its hips are lowered, and how far they are ahead of its feet. */
  drop: number;
  ahead: number;
  /** How far its body leans ahead, and how far it turns to its left. */
  lean: number;
  twist: number;
  headYaw: number;
  /** Down is more. The head does not lean along with the body. */
  headPitch: number;
  /** Where it holds its swords, where they point, and where their edges are. */
  grips: Pair;
  blades: Pair;
  edges: Pair;
  /** Its ankles. */
  feet: Pair;
  /** How quickly it takes on this pose. */
  speed: number;
}

/** Half of the way that a foot goes along the floor in one step. */
const HALF_STEP = 1.25;
/** The share of the time that a foot is on the floor. */
const ON_FLOOR = 0.6;
const LIFT = 0.75;
/** It runs, so it comes further with each step than its feet go along the floor. */
const LEAP = 1.7;
/** A cut and a blow take this long. They hit in the middle of it. */
export const SWING_SECONDS = 0.16;

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);
const way = (x: number, y: number, z: number) => new Vector3(x, y, z).normalize();
const ease = (share: number) => MathUtils.smoothstep(share, 0, 1);

/** Where a foot is compared to standing, after walking so many metres. `phase` from 0 to 1 is its turn. */
function stepAt(walked: number, phase: number): { forwards: number; up: number } {
  const time = MathUtils.euclideanModulo((walked * ON_FLOOR) / (2 * HALF_STEP) + phase, 1);
  if (time < ON_FLOOR) return { forwards: HALF_STEP * (1 - (2 * time) / ON_FLOOR), up: 0 };
  const swing = (time - ON_FLOOR) / (1 - ON_FLOOR);
  return { forwards: HALF_STEP * (2 * ease(swing) - 1), up: LIFT * Math.sin(Math.PI * swing) };
}

/** The huge sword at an angle around its body: 0 is ahead, and more is to its right. `towards` is where the edge goes. */
function swung(angle: number, height: number, tilt: number, towards: -1 | 1, reach = 2.3): Pick<HourkeeperPose, 'twist'> & { grip: Vector3; blade: Vector3; edge: Vector3 } {
  const out = at(Math.sin(angle), 0, -Math.cos(angle));
  return {
    twist: -angle * 0.42,
    grip: out.clone().multiplyScalar(reach).add(at(0.25, height, -0.7)),
    blade: out.clone().setY(tilt).normalize(),
    edge: at(towards * Math.cos(angle), 0, towards * Math.sin(angle)),
  };
}

const STANDING: Pair = [at(-1.15, JOINTS.ankle, -1.15), at(1.25, JOINTS.ankle, 0.95)];
const LUNGING: Pair = [at(-0.9, JOINTS.ankle, -2.3), at(1.15, JOINTS.ankle, 1.9)];
const KNEELING: Pair = [at(-1, JOINTS.ankle, -1.35), at(0.85, JOINTS.ankle, 1.75)];
const DOWN = at(0, -1, 0);
const UP = at(0, 1, 0);
const AHEAD = at(0, 0, -1);

/** Bent forward, with the huge sword on its shoulder and the short one low in front of it. */
const STANCE: HourkeeperPose = {
  drop: 0.55,
  ahead: 0.05,
  lean: 0.82,
  twist: 0.12,
  headYaw: 0,
  headPitch: 0.12,
  grips: [at(-2.3, 2.45, -2.5), at(3, 4.55, -1.3)],
  blades: [way(-0.3, -0.62, -0.62), way(-0.88, 0.32, 0.22)],
  edges: [at(0, -0.3, -1), UP],
  feet: STANDING,
  speed: 9,
};
/** On one knee behind its sword, which is in the floor. */
const KNEELS: HourkeeperPose = {
  ...STANCE,
  drop: 1.95,
  ahead: 0,
  lean: 0.62,
  twist: 0,
  headPitch: 0.95,
  grips: [at(-2.2, 1.3, -1.3), at(0.45, 3.9, -2.35)],
  blades: [way(-0.35, -0.12, -0.95), DOWN],
  edges: [DOWN, AHEAD],
  feet: KNEELING,
  speed: 5,
};
/** Its arms hang wide, and its open chest is in front. */
const SPENT: HourkeeperPose = {
  ...STANCE,
  drop: 1.15,
  ahead: 0,
  lean: 0.02,
  twist: 0,
  headPitch: 0.4,
  grips: [at(-2.8, 1.9, -0.9), at(2.85, 1.95, -0.7)],
  blades: [way(-0.5, -0.45, -0.75), way(0.45, -0.22, -0.85)],
  edges: [DOWN, DOWN],
  speed: 8,
};
/** Both swords cross over its head. */
const CROSSED: HourkeeperPose = {
  ...STANCE,
  drop: 0.25,
  lean: -0.12,
  twist: 0,
  headPitch: -0.2,
  grips: [at(-1.25, 6.9, -1.4), at(1.25, 6.9, -1.4)],
  blades: [way(0.62, 0.8, -0.1), way(-0.62, 0.8, -0.1)],
  edges: [at(-1, 0, 0), at(1, 0, 0)],
  speed: 9,
};

const withRight = (pose: HourkeeperPose, { grip, blade, edge, twist }: ReturnType<typeof swung>): HourkeeperPose => ({
  ...pose,
  twist,
  grips: [pose.grips[0], grip],
  blades: [pose.blades[0], blade],
  edges: [pose.edges[0], edge],
});

/** From above its head down to the floor in front of it. `share` goes from 0 to 1. */
function overhead(share: number): HourkeeperPose {
  const [grip, blade] = share < 0.5 ? [at(0.7, 6.9, -0.5), way(-0.1, 0.65, 0.75)] : [at(0.35, 2.3, -3.1), way(0, -0.2, -1)];
  return {
    ...STANCE,
    drop: share < 0.5 ? 0.35 : 1.1,
    lean: share < 0.5 ? -0.1 : 0.85,
    twist: 0.1,
    grips: [at(-2.4, 3.4, -0.6), grip],
    blades: [way(-0.6, -0.1, -0.8), blade],
    edges: [DOWN, share < 0.5 ? way(0, 0.75, -0.65) : DOWN],
    feet: share < 0.5 ? STANDING : LUNGING,
    speed: share < 0.5 ? 13 : 30,
  };
}

/** `moving` is 0 while it stands still, and 1 while it walks. */
export function poseOf(boss: Hourkeeper, moving: number): HourkeeperPose {
  const { mood, moodAge, tuning, headYaw } = boss;
  const walked = boss.walked / (tuning.size * LEAP);
  const foot = (which: 0 | 1) => {
    const { forwards, up } = stepAt(walked, which / 2);
    const place = STANDING[which].clone();
    return place.lerp(at(place.x * 0.75, place.y + up, -forwards), moving);
  };
  const breath = 0.03 * Math.sin(moodAge * 2.2);
  const stance: HourkeeperPose = {
    ...STANCE,
    drop: STANCE.drop + breath + 0.1 * moving * Math.sin(walked * 1.5),
    lean: STANCE.lean + 0.1 * moving,
    headYaw,
    feet: [foot(0), foot(1)],
  };

  switch (mood) {
    case 'cutting': {
      const { windup, every } = tuning.cuts;
      const which = Math.max(0, Math.round((moodAge - windup) / every));
      const last = Math.min(which, boss.cuts - 1);
      // Each cut comes from the side where the one before ended.
      const from = last % 2 === 0 ? 1 : -1;
      const cut = moodAge > windup + last * every - SWING_SECONDS / 2;
      if (last === 2) return overhead(cut ? 1 : 0);
      const raised = swung(from * 2, 4.3, 0.28, from === 1 ? -1 : 1, 2);
      const through = swung(-from * 1.35, 2.7, -0.12, from === 1 ? -1 : 1, 2.5);
      const pose = withRight({ ...STANCE, headYaw, lean: cut ? 0.7 : 0.4, feet: cut ? LUNGING : STANDING }, cut ? through : raised);
      return { ...pose, speed: cut ? 24 : 15 };
    }
    case 'thrusting': {
      if (moodAge < tuning.thrust.windup) {
        const back = ease(moodAge / (tuning.thrust.windup * 0.6));
        return { ...STANCE, drop: 1.1, ahead: -0.5 * back, lean: 0.75, twist: -0.65 * back, headYaw, grips: [at(-1.6, 3, -3.1), at(2, 2.9, 0.75)], blades: [way(0.1, 0, -1), way(-0.12, 0.02, -1)], edges: [DOWN, DOWN], feet: LUNGING, speed: 11 };
      }
      return { ...STANCE, drop: 1.05, ahead: 0.8, lean: 0.95, twist: 0.45, grips: [at(-2.6, 3.2, 0.6), at(0.4, 2.7, -4.3)], blades: [way(-0.4, 0, 0.9), way(0, -0.06, -1)], edges: [DOWN, DOWN], feet: LUNGING, speed: 26 };
    }
    case 'sweeping': {
      const { windup, time } = tuning.sweep;
      const low = { ...STANCE, drop: 1.55, lean: 0.8, headYaw, feet: STANDING };
      if (moodAge < windup) return { ...withRight(low, swung(2.15, 1.35, -0.08, -1, 2.1)), speed: 10 };
      const share = MathUtils.clamp((moodAge - windup) / time, 0, 1);
      return { ...withRight(low, swung(boss.sweepAngle(share), 1.15, -0.05, -1, 2.3)), speed: 40 };
    }
    case 'chiming': {
      const strikes = moodAge > tuning.chime.windup - SWING_SECONDS;
      const shaking = 0.05 * Math.sin(moodAge * 40);
      if (!strikes) return { ...CROSSED, grips: [at(-2.3, 6.5, -0.6 + shaking), at(2.3, 6.5, -0.6 - shaking)], blades: [way(-0.35, 0.9, 0.1), way(0.35, 0.9, 0.1)] };
      return { ...CROSSED, speed: 30 };
    }
    case 'calling':
      return {
        ...STANCE,
        drop: 0.2,
        lean: -0.05,
        headPitch: -0.45,
        grips: [at(-2.7, 3.3, -0.4), at(1.35, 7.6, -1)],
        blades: [way(-0.6, -0.5, -0.5), way(-0.04, 1, -0.05 + 0.02 * Math.sin(moodAge * 30))],
        edges: [DOWN, AHEAD],
        speed: 8,
      };
    case 'vanishing': {
      const { gone, windup } = tuning.ambush;
      return overhead(moodAge > gone + windup - SWING_SECONDS / 2 ? 1 : 0);
    }
    case 'hurling': {
      if (moodAge < tuning.hurl.windup) return { ...stance, lean: 0.25, twist: 0.7, grips: [at(-2.3, 5.4, 1), stance.grips[1]], blades: [way(-0.2, 0.7, 0.7), stance.blades[1]], edges: [UP, UP], speed: 11 };
      return { ...stance, lean: 0.7, twist: -0.45, grips: [at(-0.6, 3.9, -4), stance.grips[1]], blades: [way(0, 0, -1), stance.blades[1]], speed: boss.thrown ? 16 : 9 };
    }
    case 'turning':
      return { ...KNEELS, drop: 1.3, lean: 0.55, headPitch: 0.5, grips: [at(-0.5, 4.4, -2.2), at(0.4, 4.1, -2.35)], blades: [way(0.25, -0.95, -0.1), DOWN], speed: 12 };
    case 'open': {
      if (boss.struckWith !== 'thrusting') return { ...SPENT, headYaw: 0.15 * Math.sin(moodAge * 2.6), drop: SPENT.drop + breath };
      // It pulls at its sword, which sticks in the floor.
      const pull = Math.sin(moodAge * 9);
      return { ...SPENT, drop: 1.25, ahead: -0.2 + 0.14 * pull, lean: 0.14 - 0.07 * pull, twist: 0.35, headPitch: 0.3, grips: [at(-2.7, 2.1, -1.2), at(0.6, 2.35, -3.3)], blades: [way(-0.5, -0.45, -0.75), way(0.02, -0.42, -0.9)], feet: LUNGING, speed: 14 };
    }
    case 'resting': {
      if (moodAge > boss.restsFor * 0.6) return stance;
      if (boss.struckWith === 'cutting') {
        const last = boss.cuts - 1;
        return last === 2 ? overhead(1) : withRight({ ...STANCE, lean: 0.7, feet: LUNGING }, swung(last === 0 ? -1.35 : 1.35, 2.7, -0.12, -1, 2.5));
      }
      if (boss.struckWith === 'sweeping') return withRight({ ...STANCE, drop: 1.4, lean: 0.8 }, swung(-2.1, 1.3, 0, -1, 2.2));
      return boss.struckWith === 'vanishing' ? overhead(1) : stance;
    }
    case 'sleeping':
      return KNEELS;
    case 'waking': {
      const lifted = 0.85 * since(moodAge, WAKING.eyes, 0.5);
      if (moodAge < WAKING.rises) return { ...KNEELS, headPitch: KNEELS.headPitch - lifted };
      if (moodAge < WAKING.draws) return { ...KNEELS, drop: 0.7, lean: 0.35, headPitch: 0.1, grips: [at(-2.4, 2.6, -1.4), at(0.7, 4.6, -2.2)], feet: STANDING, speed: 4 };
      // Around its body and onto its shoulder.
      const around = moodAge - WAKING.draws;
      if (around < 0.34) return { ...withRight({ ...STANCE, drop: 0.4, lean: 0.2 }, swung(MathUtils.lerp(-0.6, 2.2, around / 0.34), 4.4, 0.4, 1, 2.2)), speed: 18 };
      return { ...stance, headYaw: 0, headPitch: 0.05, speed: 7 };
    }
    case 'breaking': {
      if (moodAge < BREAKING.back) return { ...SPENT, lean: 0.7, headPitch: 0.8, speed: 14 };
      if (moodAge < BREAKING.burns) return { ...STANCE, drop: 0.15, lean: 0, twist: 0, headPitch: -0.35, grips: [at(-3.1, 4.3, -0.5), at(3.1, 4.3, -0.5)], blades: [way(-0.8, -0.5, -0.3), way(0.8, -0.5, -0.3)], edges: [DOWN, DOWN], speed: 5 };
      const shaking = 0.04 * Math.sin(moodAge * 50);
      return { ...CROSSED, lean: -0.2 + shaking, headPitch: -0.3, speed: 14 };
    }
    case 'dying': {
      if (moodAge < DYING.kneels) {
        const swaying = Math.sin(moodAge * 7);
        return { ...SPENT, drop: 0.8, lean: 0.3 + 0.12 * swaying, twist: 0.2 * swaying, headPitch: 0.5, headYaw: 0.3 * swaying };
      }
      // Once more it tries to get up, with the last turns of its clockwork.
      const last = DYING.ticks.reduce((sum, tick, i) => sum + Math.sin(Math.PI * MathUtils.clamp((moodAge - tick) / 0.4, 0, 1)) * (0.3 - 0.05 * i), 0);
      const sinks = since(moodAge, DYING.ticks[3], DYING.stops - DYING.ticks[3]);
      return { ...KNEELS, drop: 2.05 - last, headPitch: 0.75 - last * 0.8 + 0.4 * sinks, lean: 0.55 + 0.22 * sinks, speed: 9 };
    }
    default:
      return stance;
  }
}

/** How its body is turned. */
export function bodyTurn({ lean, twist }: Pick<HourkeeperPose, 'lean' | 'twist'>): Quaternion {
  return new Quaternion().setFromEuler(new Euler(-lean, twist, 0, 'YXZ'));
}

/** Where a point of its body or its head is in a pose. */
export function onBody(pose: Pick<HourkeeperPose, 'drop' | 'ahead' | 'lean' | 'twist'>, point: Vector3): Vector3 {
  const waist = at(0, JOINTS.waist, 0);
  return point.clone().sub(waist).applyQuaternion(bodyTurn(pose)).add(waist).add(at(0, -pose.drop, -pose.ahead));
}
