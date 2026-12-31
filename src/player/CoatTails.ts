import { MathUtils, Vector3, type Object3D } from 'three';
import type { Limb } from './PlayerRig';

/** The cloth behind the leg, in metres: how far it is from the hip, and how thick a leg is there. */
const BEHIND = { room: 0.24, leg: 0.1 };
/** The same in front. */
const AHEAD = { room: 0.21, leg: 0.1 };
/** It flies up behind you when you run: radians for each m/s, and at most. */
const LIFT = { perSpeed: 0.035, most: 0.42, flutter: 0.045 };
/** When you lie down it sinks onto your legs, by this many radians. */
const SINKS = 0.3;
/** How fast it falls back, per second. A leg moves it at once. */
const FALLS = 7;
/** No further than this, in radians. */
const MOST = { back: 1.5, front: 1.75 };
const ANKLE = new Vector3();
const KNEE = new Vector3();

/** One side of a long coat: a piece in front of the leg, and one behind it. Both hang from the hip. */
export interface CoatSide {
  leg: Limb;
  front: Object3D;
  back: Object3D;
  /** 1 on the right. */
  side: 1 | -1;
}

/** Swings the four pieces of a long coat, so that the legs stay inside while they walk, jump and kneel. */
export class CoatTails {
  private readonly swings: { front: number; back: number; aside: number }[];
  private lift = 0;
  private time = 0;

  constructor(private readonly sides: readonly CoatSide[]) {
    this.swings = sides.map(() => ({ front: 0, back: 0, aside: 0 }));
  }

  /** Call after the legs have moved. `speed` is over the floor, in m/s. `lying` is 1 when you lie down. */
  update(seconds: number, speed: number, lying = 0): void {
    this.time += seconds;
    this.lift = MathUtils.damp(this.lift, Math.min(LIFT.most, speed * LIFT.perSpeed), 5, seconds);
    this.sides.forEach(({ leg, front, back, side }, i) => {
      const swing = this.swings[i];
      leg.upper.updateMatrix();
      leg.lower.updateMatrix();
      // Both seen from the hip.
      const hip = leg.upper.position;
      KNEE.copy(leg.lower.position).applyMatrix4(leg.upper.matrix).sub(hip);
      ANKLE.copy(leg.end.position).applyMatrix4(leg.lower.matrix).applyMatrix4(leg.upper.matrix).sub(hip);
      const flutter = LIFT.flutter * (this.lift / LIFT.most) * Math.sin(this.time * 11 + i * 1.7);
      const behind = Math.max(this.lift + flutter - SINKS * lying, ...[KNEE, ANKLE].map((joint) => pushed(joint.z, joint, BEHIND)));
      const ahead = Math.max(-SINKS * lying, pushed(-KNEE.z, KNEE, AHEAD));
      const aside = Math.max(0, Math.atan2(side * KNEE.x, Math.hypot(KNEE.y, KNEE.z)));
      swing.back = follow(swing.back, Math.min(MOST.back, behind), seconds);
      swing.front = follow(swing.front, Math.min(MOST.front, ahead), seconds);
      swing.aside = follow(swing.aside, aside, seconds);
      back.rotation.set(-swing.back, 0, side * swing.aside);
      front.rotation.set(swing.front, 0, side * swing.aside);
    });
  }
}

/** How far a joint of the leg pushes the cloth, in radians. `out` is how far the joint is on the side of the cloth. */
function pushed(out: number, joint: Vector3, { room, leg }: typeof BEHIND): number {
  const reach = Math.hypot(joint.y, joint.z);
  const angle = Math.atan2(out, -joint.y);
  return angle - Math.asin(MathUtils.clamp((room - leg) / reach, -1, 1));
}

const follow = (now: number, goal: number, seconds: number) => (goal > now ? goal : MathUtils.damp(now, goal, FALLS, seconds));
