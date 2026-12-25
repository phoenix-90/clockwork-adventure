import { Quaternion, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { STEP_SECONDS } from '../src/core/GameLoop';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import type { PlayerTuning } from '../src/player/PlayerController';
import { readAsset } from './rooms';

const tuning = readAsset<PlayerTuning>('data/player.json');
/** Rounding errors depend on the place, so everything is tried at several places. */
const PLACES = [[0, 0, 0], [21.8, 5, 18], [-25.2, 10, -62], [16.4, 15.5, -72], [33.3, 3.1, 57.7]] as const;

describe('walking against slopes', () => {
  beforeAll(() => PhysicsWorld.prepare());

  /** Walks towards a slope for 2 seconds, from different distances. Returns the greatest height. */
  const climb = (degrees: number, speed: number, sideways: number): number => {
    let highest = 0;
    for (const [x, y, z] of PLACES) {
      for (let i = 0; i < 4; i++) {
        const physics = new PhysicsWorld();
        const slope = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), (degrees * Math.PI) / 180);
        physics.addBox(new Vector3(x, y - 0.5, z), new Vector3(40, 1, 80), new Quaternion());
        // The upper side of this board goes through the point 1 m to the right.
        const middle = new Vector3(0, -0.5, 0).applyQuaternion(slope).add(new Vector3(x + 1, y, z));
        physics.addBox(middle, new Vector3(16, 1, 80), slope);
        const body = physics.addCharacter(tuning);
        body.teleport(new Vector3(x - 1 - i * 0.037, y + 0.02, z));
        physics.step();
        let grounded = true;
        let falling = 0;
        for (let step = 0; step < 2 / STEP_SECONDS; step++) {
          falling = grounded ? 0 : falling - tuning.gravity * STEP_SECONDS;
          const way = new Vector3(speed, falling, sideways).multiplyScalar(STEP_SECONDS);
          grounded = body.move(way, grounded).grounded;
          highest = Math.max(highest, body.position.y - y);
        }
        physics.dispose();
      }
    }
    return highest;
  };

  it.each([15, 30, 45])('goes up a slope of %i degrees', (degrees) => {
    expect(climb(degrees, tuning.walkSpeed, 0)).toBeGreaterThan(2);
  });

  it.each([55, 65, 75, 85])('does not go up a slope of %i degrees', (degrees) => {
    for (const speed of [tuning.walkSpeed, tuning.sprintSpeed]) {
      for (const sideways of [0, 6]) expect(climb(degrees, speed, sideways)).toBeLessThan(0.6);
    }
  });
});
