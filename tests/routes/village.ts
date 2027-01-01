import { Vector3 } from 'three';
import type { Walker } from '../walker';

/** Ways through the places of the village, without armor. */
export const village: Record<string, (you: Walker) => void> = {
  start: (you) => you.go({ to: [0, 78] }, 5, ({ z }) => z < 79),
  docks: (you) => {
    you.go({ to: [0, -28] }, 6, ({ z }) => z < -27.4);
    you.follow([0, -32.6]);
    const [first, second] = [you.lift(-5, -2.6, -36.8), you.lift(5, -2.6, -41.6)];
    const x = (raft: typeof first) => you.seen(raft.center).x;
    you.go({}, 12, () => Math.abs(x(first)) < 0.8);
    you.board(first, () => false);
    you.go({ to: you.on(first) }, 12, () => Math.abs(x(first) - x(second)) < 1);
    you.board(second, () => false);
    you.go({ to: you.on(second) }, 12, () => Math.abs(x(second)) < 2);
    you.go({ to: [0, -47], jump: ({ z }) => z < -42.4 }, 3, ({ y, z }) => z < -45 && Math.abs(y + 1.2) < 0.1);
    you.follow([0, -52], [0, -57.6]);
  },
  wheels: (you) => {
    const wheel = (z: number) => you.nearest(you.level.obstacles.wheels, [0, 4.4, z], ({ data }) => data.at);
    you.go({ to: [0, 0.5] }, 2, ({ z }) => z > -0.2);
    you.rideWheel(wheel(-4.9), 0, 9.4);
    you.go({ to: [0, -16], jump: () => true }, 3, ({ y, z }) => z < -12.6 && Math.abs(y - 8.2) < 0.1);
    you.walk(0, -20.8);
    // There is a gap to jump over.
    you.rideWheel(wheel(-28.8), 7.6, 1.2, ({ z }) => z > -23 && z < -21);
    you.go({ to: [0, -35.6], jump: () => true }, 3, ({ y, z }) => z < -34 && Math.abs(y) < 0.1);
    you.follow([0, -37.6]);
  },
  market: (you) => {
    you.follow([0, -4], [5, -9], [6, -14], [15, -15], [17.9, -18.6]);
    you.go({ hit: [1, 0, 0] }, 1, () => you.isOn('market button'));
    you.follow([15, -15], [6, -14], [2, -11], [-4.6, -13.4]);
    you.climb(-7.2, -13.4, 1.4);
    you.climb(-7, -11.6, 2.8);
    you.climb(-10.1, -11, 4.3);
    you.follow([-13.6, -12], [-14.6, -8.4]);
    you.go({ hit: [1, 0, 0] }, 1, () => you.isOn('roof button'));
    you.follow([-13.6, -12]);
    you.go({ to: [-4, -13.6] }, 3, ({ y, x }) => y < 0.1 && x > -4.6);
    you.go({ to: [-3, -20] }, 3, ({ z }) => z < -19);
    you.follow([-12.6, -24.4], [-16.4, -24.6]);
    you.follow([-16.4, -33]);
    you.go({ hit: [1, 0, 0] }, 1, () => you.isOn('sea button'));
    you.wait(4.2);
    you.follow([-16.4, -24.6], [-12.6, -24.4], [-3, -23], [2.4, -34]);
    you.wait(1);
    you.follow([2.4, -37]);
  },
  boatyard: (you) => {
    you.walk(-1.4, -4);
    const pontoons = [-1.4, 1.4, -1.2].map((x, i) => you.lift(x, -2.5, -7.6 - i * 4));
    pontoons.forEach((pontoon, i) => {
      // Waits for a wave that lifts the next one.
      const stay = i > 0 ? { to: you.on(pontoons[i - 1]) } : {};
      you.go(stay, 8, () => pontoon.center.y < -1.5);
      you.go(stay, 8, () => pontoon.center.y > -1.3);
      you.board(pontoon, ({ z }) => z < -4.5 - i * 4 + (i ? 0.2 : 0));
    });
    you.go({ to: you.on(pontoons[2]) }, 8, ({ y }) => y > -0.8);
    you.go({ to: [0, -20.4], jump: ({ z }) => z < -16 }, 3, ({ y, z }) => z < -18.6 && Math.abs(y) < 0.1);
    for (const z of [-24.4, -30.6]) {
      you.walk(5, z + 2.6);
      you.letSlam({}, 5, 0, z);
      you.walk(5, z - 2.6, { sprint: true });
    }
    you.follow([0, -36], [0, -38.6]);
  },
  'bell-pier': (you) => {
    you.walk(0, -5);
    for (const z of [-9, -16, -23]) {
      you.walk(0, z + 3.2);
      you.waitOut(you.jet(0, 0, z));
      you.walk(0, z - 3.2);
    }
    you.follow([0, -32], [6.6, -34]);
    you.go({ to: [15, -34] }, 3, ({ x }) => x > 14);
    you.go({ to: [16.4, -34], hit: [1, 0, 0] }, 3, () => you.isOn('fog bell'));
    you.wait(5);
    you.go({ to: [6, -34] }, 4, ({ x }) => x < 7);
    you.follow([0, -38], [0, -41.6]);
  },
  'tea-pier': (you) => you.follow([0, -12], [0, -24], [0, -32.6]),
  'fish-market': (you) => {
    you.follow([0, -4], [0, -8]);
    you.go({ to: [0, -17], jump: ({ z }) => z < -10.4 }, 3, ({ y, z }) => z < -15.8 && Math.abs(y) < 0.1);
    you.follow([0.4, -22], [-1, -26.6], [-2.8, -29], [-1, -32]);
    const ferry = you.lift(-4, -1.6, -37.5);
    you.go({}, 12, () => Math.abs(you.seen(ferry.center).x + 1) < 0.6);
    you.board(ferry, ({ z }) => z < -32.6);
    you.go({ to: [0, -45], jump: ({ z }) => z < -38.8 }, 3, ({ y, z }) => z < -42.2 && Math.abs(y) < 0.1);
    you.follow([0, -49.6]);
  },
  'sunken-street': (you) => {
    you.follow([0, -2], [0, -9], [-2, -12.4], [-2, -21.4], [-0.6, -23.6], [7.4, -23.6], [8.4, -28.6]);
    you.go({ to: [8.4, -35], jump: ({ z }) => z < -29.4 }, 3, ({ y, z }) => z < -33 && Math.abs(y + 0.75) < 0.12);
    you.follow([8, -37.4]);
    you.go({ to: [2, -41] }, 3, ({ x, y }) => x < 3.4 && Math.abs(y + 2) < 0.1);
    you.follow([0, -45], [0, -51.6]);
  },
  'rope-works': (you) => {
    you.follow([0, -3], [0.4, -4.4]);
    you.climb(2.4, -6, 1.4);
    you.climb(3.6, -9.2, 2.8);
    you.climb(1.4, -12, 4.2);
    you.climb(1, -15.6, 5.4);
    you.walk(0, -20.8);
    const [first, second] = [you.lift(-3.4, 5, -25.2), you.lift(3.4, 5, -31)];
    const x = (floor: typeof first) => you.seen(floor.center).x;
    you.go({}, 12, () => Math.abs(x(first)) < 1);
    you.board(first, ({ z }) => z < -21.5);
    you.go({ to: you.on(first) }, 12, () => Math.abs(x(first) - x(second)) < 1);
    you.board(second, ({ z }) => z < -26.4);
    you.go({ to: you.on(second) }, 12, () => Math.abs(x(second)) < 1.6);
    you.go({ to: [0, -37], jump: ({ z }) => z < -32.2 }, 3, ({ y, z }) => z < -34.8 && Math.abs(y - 5.4) < 0.1);
    you.follow([0, -42]);
    you.go({ to: [0, -48] }, 3, ({ y }) => Math.abs(y) < 0.1);
    you.follow([0, -53.6]);
  },
  'water-mill': (you) => {
    you.follow([0, -3], [0, -4.6]);
    you.hop([2, 0, -9.6], 0.9);
    you.hop([-1.8, 0.7, -15.4], 1.2);
    you.go({ to: [0, -23], jump: ({ z }) => z < -19 }, 4, ({ y, z }) => z < -21.4 && Math.abs(y) < 0.1);
    you.walk(-3.85, -26.3);
    you.letSlam({}, -3.85, 0, -28.9);
    you.walk(-3.85, -31.6, { sprint: true });
    you.walk(5.6, -33);
    you.go({ hit: [1, 0, 0] }, 1, () => you.isOn('mill button'));
    you.walk(0, -33);
    you.wait(1.5);
    you.walk(0, -39.6);
  },
  bathhouse: (you) => you.follow([0, -10], [0, -28], [0, -36.6]),
  lighthouse: (you) => {
    const [middleX, middleZ] = [0, -26.8];
    const around = (degrees: number): [number, number] => [middleX + Math.cos((degrees * Math.PI) / 180) * 6.4, middleZ - Math.sin((degrees * Math.PI) / 180) * 6.4];
    you.walk(0, -4);
    you.waitOut(you.jet(0, 0, -8.8));
    you.follow([0, -18], [7.6, -20], [8.4, -26.8], [7.4, -33.6], [3, -33.8]);
    you.walk(...around(92));
    const steam = you.jet(0, 13, -33.2);
    for (let degrees = 100; degrees <= 625; degrees += 5) {
      if (degrees === 435) {
        you.go({ to: around(430) }, 5, () => steam.on);
        you.go({ to: around(430) }, 5, () => !steam.on);
      }
      // The two gaps. A rotten plank is in the middle of the second one.
      if ((degrees > 190 && degrees < 230) || (degrees > 330 && degrees < 385 && degrees !== 360)) continue;
      const edge = { 230: 203, 360: 325, 385: 355 }[degrees];
      // Whoever comes in a run flies past the plank.
      if (degrees === 360) you.wait(0.3);
      const passed = ({ x, z }: Vector3) => ((Math.atan2(middleZ - z, x - middleX) * 180) / Math.PI + 720 - edge!) % 360 < 18;
      you.go({ to: around(degrees), jump: (at) => edge !== undefined && passed(at) }, 3, ({ x, z }) => you.level.player.grounded && Math.hypot(x - around(degrees)[0], z - around(degrees)[1]) < 0.7);
    }
    you.walk(0, -22.8);
    you.wait(1.5);
    you.go({ to: [0, -35.8] }, 4, () => you.level.finished);
  },
};
