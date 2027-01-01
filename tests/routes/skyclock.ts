import { MathUtils, Vector3 } from 'three';
import type { Walker } from '../walker';

/**
 * Ways through the storeys of the clocktower, without armor. You arrive at the left side of the back, and leave with the
 * stairs on the right wall.
 */
const upstairs = (you: Walker): void => {
  you.follow([12.6, 1.7], [12.6, -10]);
};

/** Waits beside each pendulum until it has just gone by, and then walks past it. */
const passPendulums = (you: Walker, pivots: [x: number, y: number, z: number][], lane: number, to: number): void => {
  for (const [x, y, z] of pivots) {
    const side = Math.sign(to - you.at.x);
    you.walk(x - side * 1.9, lane);
    // It just came through the lane if it is on the other side of the middle, and on its way out.
    const pendulum = you.nearest(you.level.obstacles.pendulums, [x, y, z], ({ data }) => data.at);
    you.go({}, 5, () => Math.abs(pendulum.drawAngle(0)) < 0.3 && Math.abs(pendulum.drawAngle(1)) > 0.3);
    you.go({ to: [x + side * 2.1, lane] }, 1, (at) => (at.x - x) * side > 1.5);
  }
  you.walk(to, lane);
};

export const skyclock: Record<string, (you: Walker) => void> = {
  // The start is seen from the whole level.
  start: (you) => {
    const steam = you.jet(10.5, 0, -3.4);
    you.follow([0, 40], [0, 11], [2.4, 7], [8, 6], [8, 0], [10.5, -1.4]);
    you.waitOut(steam);
    you.wait(0.1);
    you.follow([10.5, -5.4], [7, -7], [10.5, -5.4]);
    you.waitOut(steam);
    you.follow([10.5, -1], [8, 0], [8, 6], [2.4, 7], [-2.6, 7], [-8, 6], [-8, 4]);
    // The door opens when you come near with the key.
    you.wait(1.5);
    you.follow([-8, 0], [-12.6, 1.6], [-12.6, -10]);
  },
  library: (you) => {
    you.follow([-10.2, -9], [-10.2, 6], [-5, 6.2], [-3.4, 9], [0, 9], [4.6, 7.4], [5, 2.2], [10.4, 2.2]);
    upstairs(you);
  },
  'gear-hall': (you) => {
    you.walk(-11.6, -9.4);
    you.hop([-7.6, 1.2, -3], 1.4);
    you.hop([-9, 2.4, 4.6], 1.6);
    you.hop([-2.8, 3.6, 9.4], 1.6);
    you.hop([4.4, 4.8, 6.4], 1.6);
    you.hop([10.4, 6, 6], 1.6);
    you.walk(10, 2.4);
    upstairs(you);
  },
  'living-rooms': (you) => {
    you.follow([-9.6, -9.6], [-10.2, 7], [-18.4, 7], [-10.2, 7], [-10.2, 9], [0, 9], [8, 6], [0, 9], [-4.6, 9], [-10.2, 8.6], [-10.2, -5.6], [-4.6, -6], [0, -6]);
    you.follow([9.6, -4], [10.4, -1]);
    upstairs(you);
  },
  'pendulum-hall': (you) => {
    you.follow([-12.4, -10]);
    passPendulums(you, [-6, 0, 6].map((x) => [x, 9.2, -8.1]), -9.4, 9);
    you.follow([11, -3], [11, 1.6], [6, 4.8], [-10, 4.8], [-10, -1.2], [-12.6, -1.2], [-12.6, 8.6], [-10.6, 9.25]);
    passPendulums(you, [-4.4, 0, 4.4].map((x) => [x, 11.1, 9.25]), 9.25, 10.8);
    you.follow([12.6, 6], [12.6, -10]);
  },
  'weight-shaft': (you) => {
    const [first, second, third, fourth] = [you.lift(-7.9, -0.35, -10.4), you.lift(-3.7, 2.5, -5.3), you.lift(0.6, 4.1, 5), you.lift(4.9, 4.1, 5)];
    you.walk(-10.4, -10.4);
    you.catch(first, -7.9, -0.35, -10.4);
    you.go({ to: you.on(first) }, 1.1, ({ x }) => x > -8.6);
    you.ride(first, -7.9, 2.5, -10.4);
    you.walk(-3.7, -8.2);
    you.catch(second, -3.7, 2.5, -5.3);
    you.go({ to: you.on(second) }, 1.1, ({ z }) => z > -6);
    you.ride(second, -3.7, 5.5, -5.3);
    you.follow([-3.7, -2.6], [-2, 5]);
    you.catch(third, 0.6, 4.1, 5);
    you.board(third, ({ x }) => x > -1.7);
    // The other one comes down while this one goes up.
    const higher = () => you.seen(fourth.center).y - you.seen(third.center).y;
    you.go({ to: you.on(third) }, 12, () => higher() > 0 && higher() < 0.7);
    you.board(fourth, ({ x }) => x > 1.5);
    you.ride(fourth, 4.9, 6.3, 5);
    you.hop([10, 6, 5], 1);
    you.walk(10, 2.4);
    upstairs(you);
  },
  'toy-works': (you) => {
    you.follow([-9.4, -8.6], [-9.4, 4], [-6.4, 4]);
    for (const x of [-2, 3.4]) {
      you.letSlam({ to: [x - 2.3, 4] }, x, 0.2, 4);
      you.walk(x + 2.2, 4, { sprint: true });
    }
    you.follow([10, 4]);
    // The workshop has a door of its own.
    you.follow([10, -9.6], [4, -7.6], [-5, -12.4], [4, -7.6], [10, -9.6], [10, 2.4]);
    upstairs(you);
  },
  'spring-hall': (you) => {
    const [first, second, third] = [you.lift(-7.6, 0.5, -9.8), you.lift(2.6, 2.1, -9.8), you.lift(3.4, 3.6, 3.6)];
    you.walk(-10.6, -10);
    you.catch(first, -7.6, 0.5, -9.8);
    you.board(first, () => true);
    you.ride(first, -7.6, 2.3, -9.8);
    you.hop([-2.6, 2.6, -9.8], 1);
    you.catch(second, 2.6, 2.1, -9.8);
    you.board(second, ({ x }) => x > -1.5);
    you.ride(second, 2.6, 4.2, -9.8);
    you.hop([2.8, 4.5, -3.4], 1);
    you.catch(third, 3.4, 3.6, 3.6);
    you.board(third, ({ z }) => z > -2.3);
    you.ride(third, 3.4, 5.7, 3.6);
    you.hop([10, 6, 3.7], 1);
    you.walk(10, 2.4);
    upstairs(you);
  },
  'chime-tower': (you) => {
    you.follow([-10, -9.6], [-10, 4], [-12.8, 4]);
    you.go({ hit: [-1, 0, 0] }, 2, () => you.isOn('low chime'));
    you.follow([-10, 4], [-10, -9.4]);
    you.climb(-7.4, -11, 1.3);
    you.hop([-3, 2.5, -11.4], 0.8);
    you.hop([1.4, 3.7, -11.8], 0.8);
    you.walk(1.4, -12.6);
    you.go({ hit: [0, 0, -1] }, 2, () => you.isOn('middle chime'));
    you.hop([4.6, 4.9, -7.6], 1);
    you.hop([3.6, 5.5, -2.4], 0.8);
    you.hop([3.8, 6, 3.2], 0.8);
    you.hop([10.4, 6, 6.4], 0.9);
    you.walk(12.8, 8.6);
    you.go({ hit: [1, 0, 0] }, 2, () => you.isOn('high chime'));
    you.walk(10.4, 5.4);
    you.wait(1.2);
    you.follow([10.4, 2], [12.6, 1.7]);
    upstairs(you);
  },
  'elevator-shaft': (you) => {
    you.follow([-10.4, -10], [5, -9], [9, -9], [9, 9], [12.8, 9]);
    you.go({ hit: [1, 0, 0] }, 2, () => you.isOn('elevator button'));
    you.follow([5, 9], [-5, 9], [-5, 0]);
    const elevator = you.lift(0, -0.3, 0);
    you.catch(elevator, 0, -0.3, 0);
    you.walk(-1, 1.4);
    // Past the steam from the back, and then past that from the front.
    you.go({ to: [-1, 1.4] }, 12, ({ y }) => y > 2.75);
    you.go({ to: [1, -1.4] }, 8, ({ y }) => y > 5.95);
    you.follow([1.4, -0.6], [5, 0], [10, 2.4]);
    upstairs(you);
  },
  'mirror-rooms': (you) => {
    const middle: [number, number, number] = [1, 0.55, 0];
    const overBeams = you.overBeams(...middle);
    you.follow([-10.4, -9.6], [-10.4, -3.4], [-7, 0]);
    you.letBeam(-5.7, 0, ...middle);
    you.walk(-4.6, -6, { jump: overBeams });
    you.follow([1, -12.6]);
    you.go({ hit: [0, 0, -1] }, 2, () => you.isOn('mirror button'));
    you.follow([-4.4, -7]);
    you.walk(-4.4, 7, { jump: overBeams });
    you.follow([1, 12.6]);
    you.go({ hit: [0, 0, 1] }, 2, () => you.isOn('mirrored button'));
    you.follow([6.4, 7]);
    you.walk(6.6, 0, { jump: overBeams });
    you.walk(9.8, 0, { jump: overBeams });
    you.walk(9.8, 2.2);
    upstairs(you);
  },
  bedroom: (you) => {
    you.follow([-10, -9.6], [-10, 6], [0.8, 5], [0.8, -2.8]);
    you.climb(0.8, -6, 1);
    you.go({ to: [0.8, -7.6] }, 2, () => you.level.puzzles.heldKeys.length > 0);
    you.follow([0.8, -3], [0.8, 6], [6, 8]);
    you.wait(1.2);
    you.follow([9.6, 8], [10.4, 2.4]);
    upstairs(you);
  },
  'music-rooms': (you) => {
    you.follow([-10.4, -9.6], [-10.4, -2.6], [-4, -3.4], [-4, 6.6], [6.5, 6], [10, 5], [10, 2.4]);
    upstairs(you);
  },
  top: (you) => {
    you.follow([-8, -9], [-1, -9], [2.6, -1], [3, 5], [9, 10], [9.6, 13.2], [12.6, 13.4], [12.6, 1]);
    you.follow([0, 1.4], [-10.4, -3], [-12.6, -2.4], [-12.6, 8.6], [-7, 12.4]);
    // The hand of the clock lifts you to the ledge.
    const hand = you.nearest(you.level.obstacles.clockHands, [0, 12, 12.5], ({ data }) => data.at);
    const degrees = () => {
      const forward = new Vector3(1, 0, 0).applyQuaternion(hand.drawRotation(1));
      return MathUtils.euclideanModulo(MathUtils.radToDeg(Math.atan2(forward.y, -forward.x)), 180);
    };
    you.go({}, 14, () => degrees() > 1 && degrees() < 14);
    you.go({}, 3, () => degrees() < 1 || degrees() > 179);
    you.go({ to: [4.2, 12.4] }, 6, ({ y }) => y > 14);
    you.go({ to: [6.4, 12.4], jump: ({ y }) => y < 14.6 }, 3, ({ y }) => you.level.player.grounded && Math.abs(y - 14.7) < 0.1);
    you.follow([12.6, 12.4], [12.6, 4]);
    // The bell opens the way to the exit.
    you.follow([3, -4.4], [0, -3.4]);
    you.go({ hit: [0, 0, 1] }, 1, () => you.isOn('great bell'));
    you.follow([3, -1], [0, 6]);
    you.go({ to: [0, 14] }, 4, () => you.level.finished);
  },
};
