import { MathUtils } from 'three';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { centreOf, toVector, type LiftData } from '../world/roomData';
import { MovingFloor } from './MovingFloor';

/** A platform that goes back and forth between two places. It takes along whoever stands on it. */
export class Lift extends MovingFloor {
  constructor(
    readonly data: LiftData,
    physics: PhysicsWorld,
  ) {
    const { size, time, pause, delay = 0 } = data;
    const start = centreOf(data.at, size[1]);
    const end = centreOf(data.to, size[1]);
    /** Waits at one end, goes to the other, waits there, and comes back. */
    super(physics, toVector(size), (clock) => {
      const now = MathUtils.euclideanModulo(clock - delay, 2 * (time + pause));
      const there = MathUtils.clamp((now - pause) / time, 0, 1);
      const back = MathUtils.clamp((now - 2 * pause - time) / time, 0, 1);
      return start.clone().lerp(end, MathUtils.smoothstep(there - back, 0, 1));
    });
  }
}
