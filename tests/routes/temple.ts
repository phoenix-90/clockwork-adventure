import type { Walker } from '../walker';

/**
 * Ways through the floors of the temple, without armor. You arrive at the right side of the back.
 */
const upstairs = (you: Walker): void => {
  you.follow([-17.5, 21], [-17.5, 27.5]);
  you.follow([-2, 27.5]);
};

export const temple: Record<string, (you: Walker) => void> = {
  // The start is seen from the whole level.
  start: (you) => {
    you.follow([0, 60], [0, 40], [0, 15], [-0.75, 14]);
    you.walk(-0.75, 0.2, { jump: ({ z }) => z < 12.3 && z > 11.9 });
    you.walk(1.2, 0.6);
    you.go({ hit: [0, 0, 1] }, 1, () => you.isOn('water gong'));
    you.follow([-0.75, 0.8], [-0.75, 2.6]);
    // The stones that broke are back after a while.
    you.wait(4);
    you.go({ to: [-0.75, 16], jump: ({ z }) => z > 5 }, 4, ({ z }) => z > 14);
    you.follow([17.5, 16.4], [18.8, 12]);
    // Below the laser beams.
    you.go({ to: [18.8, -14], crouch: true }, 14, ({ z }) => z < -13);
    you.follow([17.5, -21], [17.5, -27.5], [3, -27.5]);
  },
  dojo: (you) => {
    you.follow([2, -22], [14, -15]);
    const fence = (x: number, z: number) => {
      you.walk(x, z + -1.4);
      you.waitOut(you.jet(x, 0, z));
      you.walk(x, z + 1.4, { sprint: true });
    };
    fence(14.35, -9);
    fence(11.5, -4);
    you.go({ to: [13, 5], jump: ({ z }) => z > -0.7 && z < 1 }, 4, ({ z }) => z > 4.4);
    you.go({ to: [13, 9.6], crouch: true }, 6, ({ z }) => z > 9);
    you.follow([12, 15], [-13, 15]);
    you.go({ to: [-19, 9] }, 4, ({ z }) => z < 9.6);
    you.go({ to: [-19, -9.8], sprint: true, jump: you.overBeams(-14.35, 0.5, 3) }, 5, ({ z }) => z < -9);
    you.walk(-14.3, -10.9);
    you.go({ hit: [0, 0, -1] }, 1, () => you.isOn('fire gong'));
    you.follow([-19, -9.8]);
    you.go({ to: [-19, 13], sprint: true, jump: you.overBeams(-14.35, 0.5, 3) }, 5, ({ z }) => z > 12);
    upstairs(you);
  },
  works: (you) => {
    you.walk(0, -14.4);
    const lantern = you.lift(0, -0.4, -10.4);
    you.catch(lantern, 0, -0.4, -10.4);
    you.go({ to: you.on(lantern) }, 1.3, ({ z }) => z > -11.2);
    you.ride(lantern, 0, -0.4, -1.2);
    you.follow([0.75, 1.6], [0.75, 4.6], [-1.2, 4.5]);
    you.go({ hit: [0, 0, -1] }, 1, () => you.isOn('wind gong'));
    you.follow([0.75, 4.4], [0.75, 1.4]);
    you.catch(lantern, 0, -0.4, -1.2);
    you.go({ to: you.on(lantern) }, 1.3, ({ z }) => z < -0.4);
    you.ride(lantern, 0, -0.4, -10.4);
    you.follow([0, -14.4], [13, -15.4], [14.35, -10]);
    you.go({ to: [14.35, 10.5] }, 6, ({ z }) => z > 9.8);
    you.follow([14, 15], [4, 24]);
    you.climb(4.6, 28.4, 1.4);
    you.climb(8.4, 28.4, 2.7);
    you.climb(13, 28.4, 4);
    you.walk(13, 28.4);
    you.go({ to: [6, 22] }, 4, ({ y, z }) => y < 0.1 && z < 23);
    upstairs(you);
  },
  garden: (you) => {
    you.follow([2, -22], [-12.4, -15], [-14.4, 4.2]);
    you.go({ hit: [0, 0, 1] }, 1, () => you.isOn('garden gong'));
    you.follow([-10, 6], [-10, 15], [-15, 18]);
    upstairs(you);
  },
  theatre: (you) => {
    you.follow([0, -20], [0, -9.6]);
    for (const [z, side] of [[-7, 1], [0, 1], [7, 1]] as const) {
      you.letSwing(side, 0, 5.6, z);
      you.walk(0, z + 3.4);
    }
    you.follow([0, 14.6], [13.8, 15]);
    you.go({ to: [13.8, 14.4], hit: [0, 0, -1] }, 2, () => you.isOn('stage gong'));
    you.follow([4, 17], [-15, 18]);
    upstairs(you);
  },
  'cog-floor': (you) => {
    you.follow([0, -16], [-0.6, -12.6]);
    you.hop([-1.4, 0, -8], 0.6);
    you.hop([2.2, 0.8, -2.8], 1.4);
    you.hop([-2, 1.4, 2.4], 1.4);
    you.hop([1.4, 0.7, 7.8], 1.4);
    you.hop([0, 0, 14.4], 1.4);
    you.follow([14.35, 14], [14.35, 7]);
    for (const z of [4.6, -1.6]) {
      you.walk(14.35, z + 1.9);
      you.waitOut(you.jet(14.35, 0, z));
      you.walk(14.35, z - 1.9);
    }
    you.go({ to: [14.35, -6.6], hit: [0, 0, -1] }, 2, () => you.isOn('cog gong'));
    for (const z of [-1.6, 4.6]) {
      you.walk(14.35, z - 1.9);
      you.waitOut(you.jet(14.35, 0, z));
      you.walk(14.35, z + 1.9);
    }
    you.follow([12, 14], [-15, 18]);
    upstairs(you);
  },
  armory: (you) => {
    you.follow([2, -22], [17.6, -14], [17.6, -3.6], [10.4, -3], [10.4, 3], [18, 3.6], [18, 11], [14.35, 15.6]);
    you.climb(14.35, 18.4, 1.4);
    you.climb(14.35, 21.6, 2.7);
    you.go({ to: [14.35, 22], hit: [0, 0, 1] }, 2, () => you.isOn('armory gong'));
    you.go({ to: [8, 17] }, 4, ({ x, y }) => x < 9 && y < 0.1);
    you.follow([-15, 18]);
    upstairs(you);
  },
  'blade-bridge': (you) => {
    you.follow([0, -20], [1.7, -14]);
    you.letBeam(1.7, -10.95, 0, 0.5, -8);
    you.go({ to: [1.7, -3.8], jump: you.overBeams(0, 0.5, -8) }, 4, ({ z }) => z > -4.3 && you.level.player.grounded);
    you.go({ to: [1.7, 4.4], crouch: true }, 6, ({ z }) => z > 3.3);
    you.letBeam(1.7, 5.05, 0, 0.5, 8);
    you.go({ to: [1.7, 13], jump: you.overBeams(0, 0.5, 8) }, 4, ({ z }) => z > 12.6 && you.level.player.grounded);
    you.walk(13.8, 15);
    you.go({ to: [13.8, 14.4], hit: [0, 0, -1] }, 2, () => you.isOn('blade gong'));
    you.follow([4, 17], [-15, 18]);
    upstairs(you);
  },
  'drum-hall': (you) => {
    you.follow([4, -23], [12.8, -15], [12.8, -10]);
    // On the side that the drum has just left.
    for (const z of [-7, 0, 7]) {
      you.letSwing(1, 14.35, 5.7, z);
      you.walk(12.8, z + 3.5);
    }
    you.walk(14.35, 17.2);
    you.go({ to: [14.35, 17.8], hit: [0, 0, 1] }, 2, () => you.isOn('drum gong'));
    you.follow([4, 17], [-15, 18]);
    upstairs(you);
  },
  'lantern-maze': (you) => {
    you.follow([4, -22], [10, -13], [10, -7.4], [12.9, -6.7], [12.9, -2.3], [18.6, -2.2], [18.6, 2.2], [15.8, 2.4], [15.8, 6.7], [10, 6.8], [10, 12], [14.35, 18]);
    you.go({ to: [14.35, 18.8], hit: [0, 0, 1] }, 2, () => you.isOn('maze gong'));
    you.follow([4, 17], [-15, 18]);
    upstairs(you);
  },
  'tea-house': (you) => {
    you.follow([4, -22], [13.6, -9], [13.6, 8], [14.35, 10.8]);
    you.go({ to: [14.35, 11.4], hit: [0, 0, 1] }, 2, () => you.isOn('tea gong'));
    you.follow([10.4, 11.6], [10, 15], [-15, 18]);
    upstairs(you);
  },
  'bell-loft': (you) => {
    you.follow([2, -22], [14, -15]);
    you.letBeam(19, -9.3, 14.35, 0.5, -5.6);
    you.go({ to: [19, -0.1], jump: you.overBeams(14.35, 0.5, -5.6) }, 6, ({ z }) => z > -0.3 && you.level.player.grounded);
    you.go({ to: [19, 13], crouch: true }, 6, ({ z }) => z > 12);
    you.follow([12, 14.4], [0, 14.6]);
    you.wait(1.5);
    you.go({ to: [0, 28.4] }, 5, () => you.level.finished);
  },
};
