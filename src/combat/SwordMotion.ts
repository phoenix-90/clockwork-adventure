import { Euler, MathUtils, Quaternion, Vector3, type Object3D } from 'three';
import { WHIRL_SPEED, type LaserSword } from './LaserSword';
import { swingAt, swingSide } from './swing';
import type { SwordParts } from './SwordParts';
import { SwordTrail } from './SwordTrail';

/** Where the sword is held, relative to the eyes. */
const REST = new Vector3(0.46, -0.46, -0.85);
/** Its turns around x, y and z. The cutting edge points away from you. */
const REST_TURN = new Vector3(0.95, 0.35, 0.35 - Math.PI / 2);
/** Turned to show its side while it unfolds. */
const UNFOLD = new Vector3(0.36, -0.52, -1);
const UNFOLD_TURN = new Vector3(0.95, 0.35, 0.9 - Math.PI / 2);
/** Below the crosshair, so that you can see what you are blocking. */
const BLOCK = new Vector3(0, -0.3, -1.5);
const RAISE_SECONDS = 0.12;

/** A swing turns around this point, on a slope from high on the right to low on the left. */
const SHOULDER = new Vector3(0.12, -0.28, -0.4);
const ARM = new Vector3(0, 0, -0.55);
const SLOPE = 0.38;
/** How far the blade turns to each side, and how far the hand, in radians. */
const BLADE_TURN = 1.15;
const HAND_TURN = 0.6;
/** The blade points up a bit, so that you see it go past. */
const BLADE_LIFT = 0.45;

/** Moves the sword in first person. */
export class SwordMotion {
  readonly trail: SwordTrail;
  private swings = 0;
  /** Where the sword was when the latest swing began. */
  private readonly startPosition = new Vector3();
  private readonly startTurn = new Quaternion();

  constructor(
    private readonly model: Object3D,
    private readonly sword: LaserSword,
    private readonly parts: SwordParts,
  ) {
    model.rotation.order = 'YXZ';
    this.trail = new SwordTrail(sword);
  }

  update(): void {
    const { model, sword } = this;
    if (sword.swingCount !== this.swings) {
      this.swings = sword.swingCount;
      this.startPosition.copy(model.position);
      this.startTurn.copy(model.quaternion);
    }
    this.trail.update((age, points) => {
      this.pose(age);
      model.updateMatrix();
      for (const point of points) point.applyMatrix4(model.matrix);
    });
    this.pose(sword.swingAge);
    if (sword.blockAge !== null) this.block(sword.blockAge);
  }

  private pose(swingAge: number): void {
    this.rest();
    const { windUp, sweep, recovery } = swingAt(swingAge, this.sword.tuning.swing);
    if (recovery >= 1) return;
    const { model } = this;
    const side = swingSide(this.sword);
    const across = side * (2 * sweep - 1);
    const slope = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), SLOPE);
    // The cutting edge goes first.
    const edge = side === 1 ? Math.PI : 0;
    const turn = new Quaternion().setFromEuler(new Euler(BLADE_LIFT, across * BLADE_TURN, 0, 'YXZ'));
    turn.premultiply(slope).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), edge));
    const hand = ARM.clone().applyAxisAngle(new Vector3(0, 1, 0), across * HAND_TURN);
    hand.applyQuaternion(slope).add(SHOULDER);

    const position = this.startPosition.clone().lerp(hand, windUp);
    model.position.lerpVectors(position, model.position, recovery);
    turn.copy(this.startTurn.clone().slerp(turn, windUp));
    model.quaternion.copy(turn.slerp(model.quaternion, recovery));
  }

  private rest(): void {
    const { model, parts } = this;
    const ready = MathUtils.smoothstep(parts.unfolding.progress, 0.7, 1);
    const turn = UNFOLD_TURN.clone().lerp(REST_TURN, ready);
    model.position.lerpVectors(UNFOLD, REST, ready);
    // The blade jerks when it locks.
    model.position.y += parts.snap * 0.03;
    model.rotation.set(turn.x - parts.snap * 0.08, turn.y, turn.z);
  }

  /** From where it is into a wheel in front of you, with the cutting edge first. */
  private block(age: number): void {
    const raised = MathUtils.smoothstep(age / RAISE_SECONDS, 0, 1);
    const upright = new Quaternion().setFromEuler(new Euler(Math.PI / 2, 0, Math.PI));
    const whirl = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), age * WHIRL_SPEED);
    this.model.position.lerp(BLOCK, raised);
    this.model.quaternion.slerp(whirl.multiply(upright), raised);
  }
}
