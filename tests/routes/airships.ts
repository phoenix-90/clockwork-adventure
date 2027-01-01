import type { Walker } from '../walker';

/** Ways through the ships of the fleet, without armor. All places are seen from the bow where the piece begins. */
export const airships: Record<string, (you: Walker) => void> = {
  start: (you) => you.follow([0, 60], [0, 48]),
  'plank-ship': (you) => {
    // Over the plank between two gusts.
    you.waitOut(you.jet(0, 0, -3.4));
    you.go({ to: [0, -9], sprint: true }, 4, ({ z }) => z < -7);
    you.go({ to: [0, -16], sprint: true }, 4, ({ z }) => z < -15);
    you.follow([2, -19], [2.4, -36], [0, -38], [0, -40]);
  },
  'lift-ship': (you) => {
    const lift = you.lift(0, -0.4, -1.9);
    you.catch(lift, 0, -0.4, -1.9);
    you.go({ to: you.on(lift) }, 1.2, ({ z }) => z < -1.2);
    you.ride(lift, 12, 4.6, -1.9);
    you.follow([16.4, -1.9], [17.6, -15], [20, -17], [20, -22]);
  },
  'wind-ship': (you) => {
    you.go({ to: [0, -4.8], jump: ({ z }) => z < 0.4 }, 6, ({ y }) => y > 10.4);
    you.go({ to: [0, -14] }, 4, ({ y, z }) => z < -11 && Math.abs(y - 10) < 0.1);
    you.follow([-4, -17], [-4, -30], [0, -34], [0, -39]);
  },
  'greenhouse-ship': (you) => you.follow([0, -8], [0, -30], [0, -38]),
  'cargo-ship': (you) => {
    const [first, second] = [you.lift(-3.6, -0.4, -4), you.lift(3.6, 0.2, -9.6)];
    const x = (floor: typeof first) => you.seen(floor.center).x;
    you.go({}, 12, () => x(first) < -3.5);
    you.go({}, 12, () => x(first) > -1.4);
    you.hop([0.6, 0, -4], 0.2);
    you.go({ to: you.on(first) }, 12, () => Math.abs(x(first) - x(second)) < 0.5);
    you.board(second, ({ z }) => z < -5);
    you.go({ to: you.on(second) }, 12, () => Math.abs(x(second)) < 1.4);
    you.hop([x(second), 0, -17], 1.2);
    you.follow([-2.2, -19], [-2.2, -21.4]);
    you.climb(-4.4, -22.6, 1.4);
    you.climb(-4.2, -25.8, 2.8);
    you.climb(-4.4, -28.6, 4.2);
    you.follow([-1, -29], [-1, -31.6]);
    you.go({ to: [-1, -36] }, 3, ({ y }) => y < 0.1);
    you.follow([0, -40], [0, -47]);
  },
  wreck: (you) => {
    you.go({ to: [0, -8.6], jump: ({ z }) => z < -5 }, 3, ({ z }) => z < -7 && you.level.player.grounded);
    you.follow([-2, -10], [-2, -12]);
    you.go({ to: [-2, -16] }, 3, ({ z }) => z < -15.6);
    you.hop([1.4, 0, -19.4], 0.3);
    you.hop([1.4, 0, -23.8], 1);
    you.walk(-2, -24.4);
    for (const z of [-27.4, -31.9, -36.4]) {
      you.walk(-2, z + 1.8);
      you.waitOut(you.jet(-2.4, 0, z));
      you.walk(-2, z - 1.8);
    }
    you.follow([0, -41], [0, -46]);
  },
  'rotor-ship': (you) => {
    you.hop([0, 0, -4.4], 0.2);
    you.waitOut(you.jet(-2.6, 0, -10.4));
    you.hop([-2.6, 0.8, -10.4], 1.4);
    you.hop([1.8, 1.6, -15.6], 1.4);
    you.go({ to: [0, -23] }, 4, ({ y, z }) => z < -20 && Math.abs(y) < 0.1);
    you.follow([-1.6, -26], [-1.6, -40], [0, -45], [0, -50.4]);
  },
  'twin-ship': (you) => {
    you.follow([0, -8.6], [6.5, -9], [6.5, -15], [4.4, -19.2]);
    you.hop([-4.4, 0, -19.2], 1.6);
    you.follow([-6, -22], [-6, -32], [-3.4, -34]);
    you.go({ to: [4.4, -34] }, 2, ({ x }) => x > 3);
    you.follow([6.5, -36], [6.5, -46]);
  },
  'storm-ship': (you) => {
    for (const [from, to, jet] of [[0.4, -10, -4], [-11.6, -22.6, -16], [-24, -32.7, -27.7], [-34.2, -44, -37.7]]) {
      you.walk(0, from);
      you.waitOut(you.jet(0, 0, jet));
      you.go({ to: [0, to - 0.4], sprint: true }, 3, ({ z }) => z < to + 0.4);
    }
    you.walk(0, -53.4);
  },
  'gun-deck': (you) => you.follow([0, -12], [-3.2, -15], [-3.2, -20], [0, -24], [-2.8, -28.6], [-3.4, -33.4], [0, -38], [0, -49.4]),
  'kitchen-ship': (you) => you.follow([0, -10], [0, -32], [0, -39.4]),
  flagship: (you) => {
    const rafts = [you.lift(-7, -2.2, -2), you.lift(-15, -4.4, -8)];
    you.board(rafts[0], ({ x }) => x < -0.6);
    you.go({ to: you.on(rafts[0]) }, 1, () => you.level.player.grounded);
    you.board(rafts[1], ({ x }) => x < -8.4);
    you.go({ to: [-23, -9], jump: ({ x }) => x < -16.4 }, 3, ({ x, y }) => x < -21 && Math.abs(y + 7) < 0.1);
    you.follow([-31, -12], [-35, -19]);
    const lift = you.lift(-38.2, -7.4, -19);
    you.catch(lift, -38.2, -7.4, -19);
    you.go({ to: you.on(lift) }, 1.4, ({ x }) => x < -37.4);
    you.ride(lift, -51.4, -5.4, -19);
    you.follow([-55, -19], [-57, -22.6]);
    you.go({ to: [-57, -23.6], hit: [0, 0, -1] }, 4, () => you.isOn('port engine'));
    you.walk(-54.4, -19);
    you.catch(lift, -51.4, -5.4, -19);
    you.go({ to: you.on(lift) }, 1.4, ({ x }) => x > -52.4);
    you.ride(lift, -38.2, -7.4, -19);
    you.follow([-34, -19], [-28, -18.6], [-24.6, -19], [-24.6, -26], [-22, -29]);
    you.go({ to: [-17.2, -29], jump: ({ x }) => x > -20.6 }, 6, ({ y }) => y > 1.4);
    you.go({ to: [-12.4, -29] }, 4, ({ y, x }) => x > -14 && you.level.player.grounded && Math.abs(y - 0.5) < 0.1);
    you.go({ to: [-11.2, -29], hit: [1, 0, 0] }, 3, () => you.isOn('crane'));
    you.go({ to: [-22, -29] }, 8, ({ x, y }) => x < -20.6 && Math.abs(y + 7) < 0.1);
    you.follow([-24, -35], [-28, -36]);
    you.wait(1.5);
    you.go({ to: [-28, -46] }, 6, () => you.level.finished);
  },
};
