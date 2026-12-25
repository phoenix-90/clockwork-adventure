import { MathUtils, Vector3 } from 'three';
import { flight, LEG, legPose, legReach, runShare, stepLength, type LegPose } from './gait';
import { Idle } from './Idle';
import { SIDES, type PlayerRig, type Side } from './PlayerRig';

const { damp, degToRad, lerp, smoothstep } = MathUtils;

/** How the player moves, for drawing it. */
export interface Movement {
  /** Metres per second, seen from the player: to the right and forwards. */
  right: number;
  forward: number;
  /** Up is positive. */
  climbing: number;
  grounded: boolean;
  /** From 0 (upright) to 1 (as low as possible). */
  crouch: number;
  sliding: boolean;
  /** True while you fight or do anything else that needs your attention. */
  busy: boolean;
  /** Seconds since the last picture. 0 while paused. */
  seconds: number;
}

const STANDING: LegPose = { hip: 0.05, knee: 0.1, foot: 0 };
/** How far each foot stands to the side, and points outwards. */
const STANCE = 0.06;
const TOES_OUT = 0.22;
/** Standing still, the feet stay in their places while the hips move above them. In metres. */
const FEET = { apart: 0.04, ahead: 0.05, ankleHeight: 0.1 };
const KNEES_OUT = 0.25;
/** Lower than with straight legs, so that the hips can go to each side. */
const HIP_DROP = -0.028;
const WEIGHT_SHIFT = 0.03;
const WEIGHT_TILT = 0.05;
/** How much of that is left while you are ready to fight. */
const READY_SHIFT = 0.35;
const BREATH_LEAN = 0.02;
/** One knee up and the other leg behind, as in a long jump. */
const JUMP: Record<Side, LegPose> = {
  left: { hip: 1.05, knee: 1.35, foot: -0.5 },
  right: { hip: -0.3, knee: 0.7, foot: -0.9 },
};
/** Legs ready for the ground. */
const FALL: Record<Side, LegPose> = {
  left: { hip: 0.55, knee: 0.7, foot: -0.25 },
  right: { hip: 0.1, knee: 0.5, foot: -0.4 },
};
/** On your back, with one knee up. */
const SLIDE: Record<Side, LegPose> = {
  left: { hip: 0.08, knee: 0.1, foot: 0 },
  right: { hip: 0.6, knee: 1.2, foot: -0.5 },
};
/** When you crawl, less of each step fits under a low roof. */
const CRAWL_STEP = 0.35;
/** How far the body leans forwards at full sprint, in radians. */
const RUN_LEAN = 0.2;
const SPRINT_SPEED = 15;
/** The hips turn towards where you go sideways, up to this angle. */
const MAX_HIP_TURN = degToRad(60);
/** How quickly poses change. Higher is quicker. */
const QUICK = 12;

/** Moves the legs, the hips, the body and free arms while you stand, walk, run, jump and slide. */
export class BodyMotion {
  /** How far the body leans by itself, in radians. Negative is forwards. */
  lean = 0;
  /** From -1 to 1, in time with the steps. For arms that hold something. */
  sway = 0;
  readonly idle = new Idle();
  private stride = 0;
  /** Shares from 0 to 1. */
  private moving = 0;
  private flying = 0;
  private falling = 0;
  private slide = 0;
  private hipTurn = 0;
  private low = 0;

  constructor(private readonly rig: PlayerRig) {}

  /** `steady` (0 to 1) keeps the chest still, to aim. */
  update(movement: Movement, steady: number): void {
    const { right, forward, climbing, grounded, crouch, sliding, seconds } = movement;
    const speed = Math.hypot(right, forward);
    const run = runShare(speed) * (1 - crouch);
    this.idle.update(seconds, movement.busy || speed > 0.1 || !grounded || crouch > 0.05);
    this.moving = damp(this.moving, smoothstep(speed, 0.1, 1.5), QUICK, seconds);
    this.flying = damp(this.flying, grounded ? 0 : 1, QUICK, seconds);
    this.falling = damp(this.falling, climbing < -2 ? 1 : 0, 6, seconds);
    this.slide = damp(this.slide, Number(sliding), QUICK, seconds);

    this.low = Math.max(crouch, this.slide);

    // Walking backwards is the same stride the other way round.
    const backwards = forward < -0.35 * Math.abs(right);
    this.stride += ((backwards ? -1 : 1) * speed * seconds) / (2 * stepLength(speed));
    const direction = speed > 0.3 ? Math.atan2(backwards ? right * -1 : right, Math.abs(forward)) : 0;
    const turn = MathUtils.clamp(-direction, -MAX_HIP_TURN, MAX_HIP_TURN) * (1 - crouch);
    this.hipTurn = damp(this.hipTurn, turn, QUICK, seconds);

    const poses = {
      left: this.poseOf('left', this.stride, run, crouch),
      right: this.poseOf('right', this.stride + 0.5, run, crouch),
    };
    this.placeHips(poses, run, crouch, speed, Math.sign(forward), steady);
    this.swingArms(run, crouch);
  }

  /** How a leg is bent right now, mixed from everything you are doing. */
  private poseOf(side: Side, stride: number, run: number, crouch: number): LegPose {
    const step = legPose(stride, run);
    const crawl = lerp(1, CRAWL_STEP, crouch);
    const walking = { hip: step.hip * crawl, knee: step.knee * crawl, foot: step.foot };
    const inAir = mix(JUMP[side], FALL[side], this.falling);
    return mix(mix(mix(STANDING, walking, this.moving), inAir, this.flying * (1 - crouch)), SLIDE[side], this.slide);
  }

  private placeHips(poses: Record<Side, LegPose>, run: number, crouch: number, speed: number, ahead: number, steady: number): void {
    const { rig, moving, stride, flying, still } = this;
    const { breath, ease, look, check } = this.idle;
    for (const side of SIDES) {
      const { upper, lower, end } = rig.legs[side];
      const { hip, knee, foot } = poses[side];
      const outwards = side === 'left' ? -1 : 1;
      upper.rotation.set(hip, 0, outwards * STANCE * still);
      lower.rotation.set(-knee, 0, 0);
      // The foot is set against the ground, so the leg above it is taken away.
      end.rotation.set(lerp(foot - hip + knee, -0.9, crouch), -outwards * TOES_OUT * still, 0);
    }
    // The foot that reaches the lowest stands on the ground and carries the body.
    const standing = LEG.hipHeight - Math.max(legReach(poses.left), legReach(poses.right));
    const upright = 1 - this.low;
    const bounce = flight(stride, run) * moving;
    rig.lift(lerp(upright * (1 - flying) * (bounce - standing), HIP_DROP + 0.003 * breath, still));

    rig.shiftAhead(0);

    const beat = Math.sin(stride * 2 * Math.PI + Math.PI / 2);
    this.sway = beat * moving * (1 - flying) * upright;
    // The hip on the side of the leg in front goes ahead, and the shoulders turn against it.
    rig.hips.rotation.set(0, this.hipTurn * upright - 0.13 * this.sway, 0.045 * Math.sin(stride * 2 * Math.PI) * moving * upright);
    // The hip above the leg you stand on is higher, and the shoulders make up for it.
    const weight = this.idle.weight * lerp(READY_SHIFT, 1, ease) * still;
    rig.hips.position.x = rig.body.position.x = WEIGHT_SHIFT * weight;
    rig.hips.rotation.z += WEIGHT_TILT * weight;
    this.plantFeet(still);
    const pace = Math.min(1, speed / SPRINT_SPEED) * ahead * moving;
    this.lean = -RUN_LEAN * pace * upright * (1 - 0.5 * steady);
    rig.body.rotation.set(
      this.lean + BREATH_LEAN * breath * still,
      lerp(0.16, 0.26, run) * this.sway * (1 - steady) + 0.22 * look,
      -0.6 * WEIGHT_TILT * weight,
    );
    rig.head.rotation.set(-0.4 * check, 0.6 * look - 0.3 * check, 0);
  }

  /**
   * Puts your weight into a blow: the knees bend and the hips go ahead, in metres. Only while you
   * stand, because the feet stay where they are. Call after `update`.
   */
  brace(drop: number, ahead: number): void {
    const { rig, still } = this;
    rig.hips.position.y -= drop * still;
    rig.body.position.y -= drop * still;
    rig.shiftAhead(ahead * still);
    this.plantFeet(still);
  }

  /** Keeps the feet on their spots, by as much as you stand still. */
  private plantFeet(still: number): void {
    if (still < 0.001) return;
    const { rig } = this;
    for (const side of SIDES) {
      const leg = rig.legs[side];
      const parts = [leg.upper, leg.lower, leg.end];
      const moved = parts.map(({ quaternion }) => quaternion.clone());
      const outwards = side === 'left' ? -1 : 1;
      const foot = new Vector3(leg.upper.position.x + outwards * FEET.apart, FEET.ankleHeight, outwards * FEET.ahead);
      rig.step(side, foot, new Vector3(outwards * KNEES_OUT, 0, -1));
      parts.forEach(({ quaternion }, i) => quaternion.copy(moved[i].slerp(quaternion, still)));
    }
  }

  /** Each arm swings together with the leg on the other side. */
  private swingArms(run: number, crouch: number): void {
    const { rig, moving, flying, stride, still } = this;
    const { breath, check } = this.idle;
    for (const side of SIDES) {
      const outwards = side === 'left' ? -1 : 1;
      const swing = Math.cos((stride + (side === 'left' ? 0.5 : 0)) * 2 * Math.PI) * moving;
      const { upper, lower } = rig.arms[side];
      const walking = { arm: 0.42 * swing, elbow: 0.22 + 0.16 * swing };
      const running = { arm: 0.85 * swing - 0.1, elbow: 1.5 + 0.2 * swing };
      const crawling = { arm: 2.35 + 0.45 * swing, elbow: 0.55 - 0.3 * swing };
      const arm = lerp(lerp(walking.arm, running.arm, run * moving), crawling.arm, crouch * (1 - this.slide));
      const elbow = lerp(lerp(walking.elbow, running.elbow, run * moving), crawling.elbow, crouch * (1 - this.slide));
      // Arms out for balance in the air.
      const spread = 0.1 + 0.75 * flying * (1 - crouch);
      upper.rotation.set(lerp(arm, 0.35, flying * (1 - crouch)) - this.lean, 0, outwards * spread);
      lower.rotation.set(elbow, 0, 0);
      rig.arms[side].end.rotation.set(0, 0, 0);
      upper.rotation.x -= 0.04 * breath * still;
    }
    // With nothing in it, you look at your hand.
    rig.arms.right.upper.rotation.x += 0.35 * check;
    rig.arms.right.lower.rotation.x += 1.2 * check;
  }

  /** From 0 (doing anything else) to 1 (standing still). */
  private get still(): number {
    return (1 - this.moving) * (1 - this.flying) * (1 - this.low);
  }
}

function mix(a: LegPose, b: LegPose, share: number): LegPose {
  return { hip: lerp(a.hip, b.hip, share), knee: lerp(a.knee, b.knee, share), foot: lerp(a.foot, b.foot, share) };
}

/** The speed of the player, split into right and forwards. */
export function seenFrom(yaw: number, velocity: Vector3): { right: number; forward: number } {
  return {
    right: velocity.x * Math.cos(yaw) - velocity.z * Math.sin(yaw),
    forward: -velocity.x * Math.sin(yaw) - velocity.z * Math.cos(yaw),
  };
}
