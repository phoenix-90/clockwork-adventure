import { MathUtils, Quaternion, Vector3, type Object3D } from 'three';
import { bend, type Limb } from '../render/limb';
import { findPart } from '../render/ModelLibrary';
import type { CrownPose } from './crownPose';

const SIDES = ['left', 'right'] as const;
type Side = (typeof SIDES)[number];
const wayOf = (side: Side) => (side === 'left' ? -1 : 1);
const RAD = MathUtils.degToRad;

/** Metres that it goes with one step, while it walks and while it runs. */
const STEP = [8, 24];
const FOOT_LIFT = [2, 4.4];
/** The share of two steps that a foot stands on the sand. */
const STANDS = 0.6;
/** Its hips go down with every step. */
const BOB = 0.45;
const LEVEL = new Quaternion();

interface Arm {
  upper: Object3D;
  lower: Object3D;
  hand: Object3D | null;
}

/** The joints of the Crown Engine. It takes a pose, and walks by itself. */
export class CrownRig {
  readonly torso: Object3D;
  readonly head: Object3D;
  readonly sawArms: Record<Side, Object3D>;
  private readonly hips: Object3D;
  private readonly hipsAt: Vector3;
  private readonly arms: Record<Side, Arm>;
  private readonly saws: Record<Side, Arm>;
  private readonly legs: Record<Side, Limb>;
  /** Where its ankles are when it stands. */
  private readonly ankles: Record<Side, Vector3>;
  private cycle = 0;
  private strides = 0;
  private runs = 0;

  constructor(readonly model: Object3D, name: string) {
    const part = (id: string) => findPart(model, id, name);
    const both = <T>(make: (side: Side) => T): Record<Side, T> => ({ left: make('left'), right: make('right') });
    this.hips = part('hips');
    this.hipsAt = this.hips.position.clone();
    this.torso = part('torso');
    this.head = part('head');
    this.arms = both((side) => ({ upper: part(`${side}_arm`), lower: part(`${side}_forearm`), hand: part(`${side}_hand`) }));
    this.saws = both((side) => ({ upper: part(`saw_arm_${side}`), lower: part(`saw_fore_${side}`), hand: null }));
    this.sawArms = both((side) => this.saws[side].upper);
    this.legs = both((side) => {
      const [upper, lower, end] = ['leg', 'shin', 'foot'].map((piece) => part(`${side}_${piece}`));
      return { upper, lower, end, upperRest: lower.position.clone(), lowerRest: end.position.clone(), bend: new Vector3(wayOf(side) * 0.16, 0, -1) };
    });
    this.ankles = both((side) => {
      const { upper, upperRest, lowerRest } = this.legs[side];
      return this.hipsAt.clone().add(upper.position).add(upperRest).add(lowerRest);
    });
  }

  /** `moved` is how far it went since the last picture, in metres. */
  hold(pose: CrownPose, moved: number, seconds: number, runs: boolean): void {
    if (seconds > 0) {
      const speed = moved / seconds;
      this.strides = MathUtils.damp(this.strides, speed > 1 ? 1 : 0, 6, seconds);
      this.runs = MathUtils.damp(this.runs, runs ? 1 : 0, 6, seconds);
      this.cycle = (this.cycle + moved / (2 * MathUtils.lerp(STEP[0], STEP[1], this.runs))) % 1;
    }
    const { hips, torso, head, strides } = this;
    hips.position.copy(this.hipsAt);
    hips.position.y -= pose.drop + BOB * strides * (0.5 + 0.5 * Math.cos(this.cycle * 4 * Math.PI));
    hips.position.z -= pose.ahead;
    torso.rotation.set(-RAD(pose.lean), RAD(pose.twist + 5 * strides * Math.sin(this.cycle * 2 * Math.PI)), 0, 'YXZ');
    head.rotation.set(RAD(pose.headUp), RAD(pose.headTurn), 0, 'YXZ');
    this.moveArm('left', pose.leftLift, pose.leftOut, pose.leftTurn, pose.leftElbow, pose.leftWrist);
    this.moveArm('right', pose.rightLift, pose.rightOut, pose.rightTurn, pose.rightElbow, pose.rightWrist);
    for (const side of SIDES) {
      const { upper, lower } = this.saws[side];
      upper.rotation.set(RAD(pose.sawLift), 0, wayOf(side) * RAD(pose.sawOut), 'YXZ');
      lower.rotation.x = RAD(pose.sawElbow);
      this.stand(side, pose);
    }
  }

  private moveArm(side: Side, lift: number, out: number, turn: number, elbow: number, wrist: number): void {
    const { upper, lower, hand } = this.arms[side];
    upper.rotation.set(RAD(lift), RAD(turn), wayOf(side) * RAD(out), 'YXZ');
    lower.rotation.x = RAD(elbow);
    if (hand) hand.rotation.x = RAD(wrist);
  }

  private stand(side: Side, pose: CrownPose): void {
    const way = wayOf(side);
    const share = (this.cycle + (side === 'left' ? 0 : 0.5)) % 1;
    const stands = share < STANDS;
    const along = stands ? 0.5 - share / STANDS : MathUtils.smoothstep((share - STANDS) / (1 - STANDS), 0, 1) - 0.5;
    const up = stands ? 0 : Math.sin((Math.PI * (share - STANDS)) / (1 - STANDS));
    const step = MathUtils.lerp(STEP[0], STEP[1] * 0.42, this.runs);
    const foot = this.ankles[side].clone();
    foot.x *= pose.wide;
    foot.z += way * pose.split * (1 - this.strides) * 0.5 - along * step * this.strides;
    foot.y += pose.tuck + up * MathUtils.lerp(FOOT_LIFT[0], FOOT_LIFT[1], this.runs) * this.strides;
    bend(this.legs[side], foot.sub(this.hips.position), LEVEL);
  }
}
