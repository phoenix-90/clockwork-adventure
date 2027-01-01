import type { Walker } from '../walker';

/** Ways through the pieces of the foundry, without armor. All places are seen from where you come in. */
export const factory: Record<string, (you: Walker) => void> = {
  'press-hall': (you) => {
    you.follow([0, -4], [-10, -9], [-10, -13.5]);
    for (const z of [-18, -25, -32]) {
      const steam = you.jet(-11, 0, z);
      you.walk(-10, z + 2.2);
      you.waitOut(steam);
      you.walk(-10, z - 2.2);
    }
    you.follow([-10, -40], [8, -45], [8, -47.2]);
    you.go({ to: [8, -47.6], jump: () => true, hit: [0, 0.75, -1] }, 6, () => you.isOn('press button'));
    you.follow([0, -46]);
    you.wait(1.5);
    you.walk(0, -49);
  },
  'belt-hall': (you) => {
    you.walk(0, -5.4);
    for (const z of [-10, -16.5]) {
      const steam = you.jet(0, 0, z);
      you.go({ to: [0, z + 2.6], sprint: true }, 6, ({ z: at }) => at < z + 3.6);
      you.go({ to: [0, z + 2.6] }, 6, () => steam.on);
      you.go({ to: [0, z + 2.6] }, 6, () => !steam.on);
      you.go({ to: [0, z - 3], sprint: true }, 3, ({ z: at }) => at < z - 1.4);
    }
    you.go({ to: [0, -23], sprint: true }, 5, ({ z }) => z < -21.5);
    you.letSlam({ to: [0, -23] }, -3.4, 0, -29);
    // Under the hammer, and along the belt that wants to take you away.
    you.go({ to: [-8, -34], jump: ({ z }) => z < -25.2 && z > -26.8, sprint: true }, 5, ({ x, z }) => x < -6 && z < -32.4 && you.level.player.grounded);
    you.walk(-8, -34);
    you.go({ to: [-8, -55], sprint: true, jump: ({ z }) => z < -41 }, 6, ({ z, y }) => z < -53 && y > -0.1 && you.level.player.grounded);
    you.walk(0, -56);
    const steam = you.jet(0, 0, -61.5);
    you.go({ to: [0, -60], crouch: true }, 6, ({ z }) => z < -58.6);
    you.go({ crouch: true }, 6, () => steam.on);
    you.go({ crouch: true }, 6, () => !steam.on);
    you.go({ to: [0, -66], crouch: true }, 6, ({ z }) => z < -65.6);
  },
  'boiler-hall': (you) => {
    you.follow([4, -4], [7, -5]);
    you.climb(9.5, -7, 1.4);
    you.climb(11.6, -11.4, 2.8);
    you.waitOut(you.jet(11.6, 0, -13.9));
    you.climb(11.6, -16.4, 4.2);
    you.climb(10, -21.4, 5.6);
    you.walk(11, -21.8);
    you.hop([2, 7, -17.4], 1.2);
    you.walk(1, -17);
    you.go({ to: [4, -26] }, 4, ({ y }) => y < 0.1);
    you.follow([4, -31], [-6, -31], [-13, -26]);
    you.go({ hit: [-1, 0, 0] }, 2, () => you.isOn('main valve'));
    you.follow([-6, -31], [0, -33.4]);
    you.wait(1.5);
    you.walk(0, -36);
  },
  'casting-hall': (you) => {
    you.follow([0, -4], [-5, -5], [-5, -9.4]);
    const first = you.lift(-5, -0.5, -12.2);
    you.catch(first, -5, -0.5, -12.2);
    you.go({ to: you.on(first) }, 3, ({ z }) => z < -11 && you.level.player.grounded);
    you.ride(first, -5, -0.5, -23);
    you.hop([0, 0, -23], 0.9);
    you.walk(1.2, -23);
    const second = you.lift(5, -0.5, -23);
    you.catch(second, 5, -0.5, -23);
    you.go({ to: you.on(second) }, 3, ({ x }) => x > 3.6 && you.level.player.grounded);
    you.ride(second, 8, 4.5, -35.6);
    you.go({ to: [8, -41] }, 3, ({ y, z }) => z < -39 && Math.abs(y - 4.5) < 0.1);
    you.walk(8, -47.6);
    you.go({ hit: [0, 0, -1] }, 2, () => you.isOn('casting button'));
    you.go({ to: [-0.6, -46] }, 4, ({ y, x }) => y < 0.1 && x < 0.4);
    you.wait(1);
    you.follow([0, -47], [0, -50]);
  },
  'cog-hall': (you) => {
    you.walk(0, -8);
    you.hop([0, 0, -12.4], 0.4);
    // Beside the way of the pendulum, and then behind it.
    you.hop([-4.4, 0.8, -16.9], 1.6);
    you.walk(-4.4, -16.9);
    you.letSwing(-1, -5.2, 10, -18.5);
    you.hop([1, 1.6, -24], 1.6);
    you.hop([9, 1.6, -24], 1.8);
    you.walk(9, -24);
    you.hop([1, 1.6, -24], 1.4);
    you.hop([-3.6, 0.8, -28.9], 1.7);
    you.walk(-3.6, -28.9);
    you.letSwing(-1, -4.4, 10, -30.5);
    you.hop([1.4, 0, -35], 1.6);
    you.hop([0, 0, -40], 1.6);
    you.walk(0, -45.5);
    you.wait(1.5);
    you.walk(0, -48);
  },
  'store-room': (you) => you.follow([0, -4], [-3.4, -10], [-3.4, -28], [0, -32], [0, -37]),
  'rolling-mill': (you) => {
    you.walk(0, -6.6);
    you.letSlam({ to: [0, -6.6] }, 0, 0, -11.6);
    you.go({ to: [0, -22], sprint: true }, 4, ({ z }) => z < -20.6);
    you.follow([0, -22.4], [5.6, -23.4]);
    you.letSlam({ to: [5.6, -23.6] }, 5.6, 0, -29);
    you.go({ to: [5.6, -40], sprint: true }, 4, ({ z }) => z < -38.6);
    you.follow([5.6, -40.4], [0, -43], [0, -47]);
  },
  'crane-yard': (you) => {
    you.follow([0, -4], [0, -8]);
    const first = you.lift(-8, -0.5, -12.4);
    you.catch(first, 0, -0.5, -12.4);
    you.board(first, ({ z }) => z < -8.3);
    // The second one comes to the middle at the same time.
    const second = you.lift(8, -0.5, -18);
    you.ride(first, -8, -0.5, -12.4);
    you.ride(first, 0, -0.5, -12.4);
    you.board(second, ({ z }) => z < -13.8);
    you.ride(second, 8, -0.5, -18);
    const third = you.lift(8, -0.5, -23.6);
    you.board(third, ({ z }) => z < -19.4);
    you.ride(third, 8, 4.5, -23.6);
    you.go({ to: [9, -28] }, 3, ({ y, z }) => z < -27 && Math.abs(y - 5) < 0.1);
    you.walk(9.6, -30.8);
    you.go({ hit: [0, -0.4, -1] }, 2, () => you.isOn('crane lever'));
    you.follow([6, -33]);
    you.go({ to: [3.8, -43], jump: ({ z }) => z < -33.8 }, 4, ({ y }) => y < 0.1 && y > -0.1);
    you.follow([0, -43.4]);
    you.wait(1);
    you.walk(0, -46);
  },
  'chimney-hall': (you) => {
    const step = (degrees: number): [number, number] => [6 * Math.sin((degrees * Math.PI) / 180), -11.5 + 6 * Math.cos((degrees * Math.PI) / 180)];
    you.follow([0, -3], [-9, -5], [-9.4, -11]);
    [-95, -40, 15, 70, 125, 180].forEach((degrees, i) => {
      const [x, z] = step(degrees);
      if (degrees === 70) you.waitOut(you.jet(3.7, 0, -6.2));
      if (i === 0) you.climb(x, z, 1.4);
      else you.hop([x, 1.4 * (i + 1), z], 1);
      you.walk(x, z);
    });
    you.hop([0, 9.3, -23], 1);
    you.go({ to: [-3, -32] }, 4, ({ y }) => y < 0.1);
    you.follow([-3, -34], [0, -39], [0, -42]);
  },
  'pipe-maze': (you) => {
    const crawl = (x: number, z: number) => you.go({ to: [x, z], crouch: true }, 8, (at) => Math.hypot(at.x - x, at.z - z) < 0.4);
    you.follow([0, -3.6], [9, -6.4]);
    crawl(9, -10);
    you.walk(4.4, -12);
    crawl(1, -12);
    you.waitOut(you.jet(-0.9, 0, -12));
    you.go({ to: [-7, -12], jump: ({ x }) => x < -2.2 }, 3, ({ x, y }) => x < -5.4 && y < 0.1);
    you.follow([-9, -13], [-9, -18.4], [-6, -20]);
    crawl(-1.4, -20);
    you.waitOut(you.jet(1, 0, -20));
    you.go({ to: [8, -20], jump: ({ x }) => x > 2.8 }, 3, ({ x, y }) => x > 6.2 && y < 0.1);
    you.walk(9, -21.6);
    crawl(9, -26.4);
    you.walk(7.4, -28);
    crawl(2.6, -28);
    you.follow([0, -29.6], [0, -41]);
  },
  canteen: (you) => you.follow([0, -4], [0, -24], [3.4, -27], [0, -32], [0, -35]),
  'way-out': (you) => you.go({ to: [0, -5] }, 6, () => you.level.finished),
};
