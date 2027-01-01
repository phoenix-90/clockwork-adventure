import type { Walker } from '../walker';

/** Jumps over the low beams of the signals and ducks under the high ones, while going from place to place. */
export function underSignals(you: Walker, ...places: [x: number, z: number][]): void {
  const [signals] = you.level.obstacles.signals;
  const { train, player } = you.level;
  /** Seconds until a beam of this kind is here. */
  const comes = (high: boolean) => {
    const z = player.position.z;
    const next = signals.at(train!.travelled).filter((signal) => signal.high === high && signal.z < z + 1.5).map((signal) => (z - signal.z) / (train!.speed - player.velocity.z));
    return Math.min(Infinity, ...next);
  };
  for (const [x, z] of places) {
    for (let i = 0; ; i++) {
      if (i > 900) throw new Error(`Still at ${you.at.toArray()} on the roof`);
      const { at } = you;
      if (Math.hypot(at.x - x, at.z - z) < 0.4) break;
      you.step({ to: [x, z], jump: () => comes(false) < 0.35, crouch: comes(true) < 0.35 });
    }
  }
}

/** Stays where you are until no signal comes for a while. Meanwhile you jump and duck too. */
function letSignal(you: Walker): void {
  const [signals] = you.level.obstacles.signals;
  const { player } = you.level;
  for (let i = 0; i < 900; i++) {
    const next = signals.next(player.position.z + 2);
    const distance = next ? player.position.z - next.z : Infinity;
    if (distance > 34 && player.grounded) return;
    // On the stairs they go by over your head.
    you.step({ jump: ({ y }) => y > 6 && distance < 9 && !next!.high, crouch: distance < 9 && next!.high });
  }
  throw new Error('There is always a signal');
}

/** Ways through the cars of the train, without armor. All places are seen from where you come in. */
export const express: Record<string, (you: Walker) => void> = {
  // The start is seen from the whole level.
  start: (you) => {
    if (you.level.train!.left) throw new Error('It left without you');
    you.follow([0, 4], [0, -9]);
    if (!you.level.train!.left) throw new Error('It does not leave');
    you.follow([0, -16.6]);
  },
  'dining-car': (you) => you.follow([0, -4], [0, -26], [2.6, -28.4], [0, -32.4], [0, -35.4]),
  'luggage-car': (you) => {
    you.follow([0, -4], [0, -9], [1, -10]);
    you.climb(3.3, -10, 1.2);
    you.climb(3.4, -13.2, 2.4);
    you.climb(3.3, -16.6, 3.4);
    you.walk(3.3, -17);
    you.go({}, 1, () => you.level.puzzles.heldKeys.length > 0);
    you.go({ to: [0.4, -18] }, 3, ({ y, x }) => y < 0.1 && x < 1.2);
    you.follow([-0.8, -23], [0, -30.6]);
    you.wait(1.2);
    you.walk(0, -35.4);
  },
  'mail-car': (you) => {
    you.follow([0, -4], [0, -9.4]);
    for (const z of [-12, -17.6, -23.2]) {
      you.go({ to: [0, z + 2.4] }, 5, (at) => Math.abs(at.z - z - 2.4) < 0.4);
      you.letSlam({ to: [0, z + 2.3] }, 0, 0.14, z);
      you.go({ to: [0, z - 2.6] }, 3, (at) => at.z < z - 1.8);
    }
    you.follow([0, -28], [0, -38], [0, -41.4]);
  },
  'boiler-car': (you) => {
    const past = (x: number, z: number) => {
      const steam = you.jet(x, 0, z);
      const way = Math.sign(you.at.z - z);
      you.walk(x, z + way * 1.6);
      you.waitOut(steam);
      you.walk(x, z - way * 1.6);
    };
    you.follow([0, -4], [-3.1, -9]);
    past(-3.1, -13.4);
    you.walk(-3.1, -19);
    you.go({ hit: [-1, 0, 0] }, 2, () => you.isOn('left valve'));
    past(-3.1, -23.6);
    you.follow([-3.1, -29.4], [3.1, -29.4]);
    past(3.1, -25.6);
    you.walk(3.1, -21.4);
    you.go({ hit: [1, 0, 0] }, 2, () => you.isOn('right valve'));
    past(3.1, -25.6);
    you.follow([3.1, -29.6], [0, -34.6]);
    you.wait(1.2);
    you.walk(0, -39.4);
  },
  'roof-run': (you) => {
    you.follow([0, -4.2], [2.9, -4.2]);
    letSignal(you);
    you.walk(2.9, -10.4);
    letSignal(you);
    underSignals(you, [2.9, -14.6]);
    if (you.at.y < 6) throw new Error('Not on the roof');
    underSignals(you, [0, -17], [0, -29]);
    letSignal(you);
    // Only one jump, also if you land a bit further away.
    you.leap(0, -37, 6.1, ({ z }) => z < -30 && z > -32);
    underSignals(you, [0, -38.6], [0.4, -48.4]);
    letSignal(you);
    you.go({ to: [0, -54] }, 4, ({ y }) => y < 0.1);
    you.walk(0, -58.6);
  },
  'kitchen-car': (you) => {
    you.walk(0, -4);
    for (const [x, z] of [[2.7, -10], [-2.7, -17], [2.7, -24]]) {
      const steam = you.jet(x, 0.2, z);
      you.walk(x, z + 2);
      you.waitOut(steam);
      you.walk(x, z - 2);
    }
    you.follow([0, -28], [0, -35], [0, -37.4]);
  },
  'coal-car': (you) => {
    you.follow([0, -4], [0, -6.4]);
    you.climb(0, -9, 1.1);
    you.climb(0, -11.6, 2.2);
    you.hop([0, 2.2, -16], 1.4);
    for (const z of [-17.3, -20.7]) {
      // On the side that the bucket has just left.
      you.walk(-1.2, z + 1.6);
      you.letSwing(1, 0, 9.6, z);
      you.walk(-1.2, z - 1.5);
    }
    you.hop([0, 2.2, -26], 0.2);
    you.follow([0, -28], [0, -33], [0, -37.4]);
  },
  'cattle-car': (you) => you.follow([0, -4], [3, -7], [3, -12], [-3, -14], [-3, -18], [3, -19.6], [3, -23], [-3, -25], [-3, -28.4], [0, -30], [0, -37.4]),
  'vault-car': (you) => {
    const post: [number, number, number] = [0, 0.55, -15.6];
    you.follow([0, -4], [3.2, -7], [3.2, -10]);
    you.letBeam(0, -11, ...post);
    you.walk(-3, -15.6, { jump: you.overBeams(...post) });
    you.walk(-3, -20.2, { jump: you.overBeams(...post) });
    you.go({ to: [-3.2, -20.6] }, 3, () => you.level.puzzles.heldKeys.length > 0);
    you.walk(0, -22.6);
    you.wait(1.2);
    you.follow([0, -35], [0, -39.4]);
  },
  'observation-car': (you) => you.follow([0, -4], [0, -10.6], [0, -16], [0, -24], [0, -30], [0, -37.4]),
  'sleeping-car': (you) => you.follow([0, -4.6], [2.6, -7], [2.6, -28], [0, -31], [0, -33.2]),
  engine: (you) => {
    you.follow([0, -4], [0, -34]);
    you.go({ hit: [0, 0, -1] }, 2, () => you.isOn('big brake'));
    you.follow([2, -36.6], [0, -40]);
    you.go({}, 8, () => you.level.train!.arrived);
    you.go({ to: [0, -43.2] }, 5, () => you.level.finished);
  },
};
