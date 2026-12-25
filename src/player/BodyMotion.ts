import { MathUtils, Vector3 } from 'three';
import { flight, LEG, legPose, legReach, runShare, stepLength, type LegPose } from './gait';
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
  /** Seconds since the last picture. 0 while paused. */
  seconds: number;
}

const STANDING: LegPose = { hip: 0.05, knee: 0.1, foot: 0 };
/** How far each foot stands to the side, and points outwards. */
const STANCE = 0.06;
const TOES_OUT = 0.22;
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
const BREATHS_PER_SECOND = 0.27;

/** Moves the legs, the hips, the body and free arms while you stand, walk, run, jump and slide. */
export class BodyMotion {
  /** How far the body leans by itself, in radians. Negative is forwards. */
  lean = 0;
  /** From -1 to 1, in time with the steps. For arms that hold something. */
  sway = 0;
  private stride = 0;
  private time = 0;
  /** Shares from 0 to 1. */
  private moving = 0;
  private flying = 0;
  private falling = 0;
  private slide = 0;
  private hipTurn = 0;

  constructor(private readonly rig: PlayerRig) {}

  /** `steady` (0 to 1) keeps the chest still, to aim. */
  update(movement: Movement, steady: number): void {
    const { right, forward, climbing, grounded, crouch, sliding, seconds } = movement;
    const speed = Math.hypot(right, forward);
    const run = runShare(speed) * (1 - crouch);
    this.time += seconds;
    this.moving = damp(this.moving, smoothstep(speed, 0.1, 1.5), QUICK, seconds);
    this.flying = damp(this.flying, grounded ? 0 : 1, QUICK, seconds);
    this.falling = damp(this.falling, climbing < -2 ? 1 : 0, 6, seconds);
    this.slide = damp(this.slide, Number(sliding), QUICK, seconds);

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
    const { rig, moving, stride, flying } = this;
    const still = (1 - moving) * (1 - flying) * (1 - crouch);
    const breath = Math.sin(this.time * BREATHS_PER_SECOND * 2 * Math.PI);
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
    const upright = 1 - Math.max(crouch, this.slide);
    const bounce = flight(stride, run) * moving;
    rig.lift(upright * (1 - flying) * (bounce - standing) + 0.004 * breath * still);

    const beat = Math.sin(stride * 2 * Math.PI + Math.PI / 2);
    this.sway = beat * moving * (1 - flying) * upright;
    // The hip on the side of the leg in front goes ahead, and the shoulders turn against it.
    rig.hips.rotation.set(0, this.hipTurn * upright - 0.13 * this.sway, 0.045 * Math.sin(stride * 2 * Math.PI) * moving * upright);
    const pace = Math.min(1, speed / SPRINT_SPEED) * ahead * moving;
    this.lean = -RUN_LEAN * pace * upright * (1 - 0.5 * steady);
    rig.body.rotation.set(this.lean, lerp(0.16, 0.26, run) * this.sway * (1 - steady), 0);
  }

  /** Each arm swings together with the leg on the other side. */
  private swingArms(run: number, crouch: number): void {
    const { rig, moving, flying, stride } = this;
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
    }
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
