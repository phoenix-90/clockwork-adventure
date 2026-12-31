// The measurements of the player's body, and what everything that is made to fit it needs.
// Measurements are in Blockbench units: 16 units are 1 metre.
import { loftSurface } from './round-shapes.mjs';

export const SIDES = [-1, 1];
/** How rectangular the chest is. 2 is an ellipse. */
export const CHEST = 2.5;

/** From the belt up to the neck: [height, half width, half depth, forwards]. */
export const MALE_CHEST = [
  [12.8, 3.1, 1.85], [14, 3.1, 1.85], [15.6, 3.2, 1.95], [17.4, 3.75, 2.2, -0.1], [19.4, 4.2, 2.45, -0.15],
  [20.9, 4.2, 2.3], [21.9, 3.5, 1.9, 0.1], [22.7, 2.1, 1.5, 0.15], [23, 1.5, 1.3, 0.15],
];
export const FEMALE_CHEST = [
  [12.8, 3, 1.8], [14, 2.75, 1.7], [15.6, 2.5, 1.6], [17.4, 2.95, 1.85, -0.1], [19.2, 3.4, 2.15, -0.2],
  [20.7, 3.4, 1.95, -0.05], [21.7, 2.9, 1.6, 0.1], [22.6, 1.8, 1.3, 0.15], [23, 1.3, 1.2, 0.15],
];
export const CHESTS = { male: MALE_CHEST, female: FEMALE_CHEST };

export const WAIST = [0, 13, 0];
export const HIP = 12.8;
export const KNEE = 7.2;
export const ANKLE = 1.6;
export const SHOULDER = 22;
export const ELBOW = 17.5;
export const WRIST = 13.9;
/** The middle of an arm and of a leg. */
export const ARM_X = 5.4;
export const LEG_X = 2;

/** The z of the front (-1) or the back (1) of the vest, with the bust. */
export function onVest(gender, x, y, side) {
  const z = loftSurface(CHESTS[gender], CHEST, y, x, side);
  if (gender === 'male') return z;
  const inBust = 1 - ((Math.abs(x) - 1.35) / 1.5) ** 2 - ((y - 19.1) / 1.35) ** 2;
  return side < 0 && inBust > 0 ? Math.min(z, -1.55 - Math.sqrt(inBust)) : z;
}

/** Four fingers and a thumb, half closed around whatever the hand holds. `side` is the arm's. */
export function fingers(make, name, color, side, thickness) {
  const x = side * 5.4;
  const palm = -side;
  return [
    ...[-0.78, -0.27, 0.27, 0.78].map((z, i) => {
      const length = [0.85, 1, 0.95, 0.75][i];
      return make(name, color, [
        [x + side * 0.15, 12.7, z], [x + side * 0.2, 12.7 - length, z], [x + palm * 0.35, 12.45 - length * 1.1, z], [x + palm * 0.75, 12.75 - length * 0.75, z],
      ], [thickness, thickness, thickness * 0.95, thickness * 0.8], { around: [x, 9], sides: 6 });
    }),
    make(name, color, [[x + palm * 0.2, 13.5, -0.8], [x + palm * 0.45, 12.9, -1.25], [x + palm * 0.75, 12.3, -1.1]],
      [thickness * 1.1, thickness * 1.1, thickness * 0.85], { around: [x, 9], sides: 6 }),
  ];
}
