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
  'way-out': (you) => you.go({ to: [0, -5] }, 6, () => you.level.finished),
};
