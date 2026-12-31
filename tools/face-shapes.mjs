// What the player can wear on the face, each in a group `face_…`. It is made for the face in player-shapes.mjs.
import { SIDES } from './body-basics.mjs';
import { blob, drum, loft, shell, soft, strand, torus } from './round-shapes.mjs';
import { group } from './shapes.mjs';
import { HEAD } from './who-basics.mjs';

const softBlob = soft(blob);
const softLoft = soft(loft);
const softStrand = soft(strand);
const softShell = soft(shell);
const SKIN = { square: 2.2, sides: 16 };
/** In front of an eye. */
const eye = (side, ahead = 0) => [side * 0.82, 26.36, -2.32 - ahead];

/** Around the head, a bit lower on one side when it has a `tilt`. */
const band = (name, color, height, size, tilt = 0) =>
  softStrand(name, color, Array.from({ length: 25 }, (_, i) => {
    const turn = (i / 24) * Math.PI * 2;
    return [Math.sin(turn) * 1.98, height + Math.sin(turn) * tilt, 0.06 - Math.cos(turn) * 2.26];
  }), size, { flat: true, steps: 1 });

export const facePieces = () => [
  group('face_monocle', HEAD, [
    torus('monocle_ring', 'gold', 'z', eye(1, 0.1), 0.66, 0.12, 0.13, { sides: 18 }),
    drum('monocle_glass', 'ninjaLens', 'z', eye(1, 0.02), 0.6, 0.08),
    softStrand('monocle_chain', 'gold', [[1.4, 26.1, -2.35], [2.1, 25, -1.7], [2.2, 23.8, -1.2], [1.8, 22.9, -1.3]], 0.07),
  ]),
  group('face_glasses', HEAD, [
    ...SIDES.flatMap((side) => [
      torus('glasses_ring', 'gold', 'z', eye(side, 0.12), 0.66, 0.1, 0.1, { sides: 18 }),
      drum('glasses_glass', 'ninjaLens', 'z', eye(side, 0.04), 0.6, 0.06),
      strand('glasses_arm', 'gold', [[side * 1.46, 26.45, -2.35], [side * 1.95, 26.5, -1.5], [side * 2, 26.5, 0.1], [side * 1.98, 26.1, 0.7]], 0.08),
    ]),
    strand('glasses_bridge', 'gold', [[-0.22, 26.5, -2.45], [0, 26.68, -2.55], [0.22, 26.5, -2.45]], 0.09),
  ]),
  group('face_eyepatch', HEAD, [
    band('patch_band', 'boot', 27, [0.15, 0.07], -0.35),
    softBlob('patch', 'boot', [-0.84, 26.42, -2.02], [0.76, 0.72, 0.3], {}, 12),
    softStrand('patch_edge', 'strap', Array.from({ length: 13 }, (_, i) => {
      const turn = (i / 12) * Math.PI * 2;
      return [-0.84 + Math.cos(turn) * 0.62, 26.42 + Math.sin(turn) * 0.58, -2.18 + (Math.cos(turn) < 0 ? 0.14 : 0)];
    }), 0.06, { steps: 1, sides: 5 }),
    blob('patch_stud', 'gold', [-0.84, 26.42, -2.33], [0.16, 0.16, 0.08], {}, 6),
  ]),
  // A mask for a ball, over the eyes only.
  group('face_halfmask', HEAD, [
    ...SIDES.flatMap((side) => [
      softStrand('mask', 'glove', [[side * 0.06, 26.95, -2.28], [side * 0.8, 27.12, -2.2], [side * 1.55, 27.15, -1.75], [side * 2, 27.3, -1]], [[0.34, 0.12], [0.36, 0.12], [0.42, 0.12], [0.1, 0.08]]),
      softStrand('mask', 'glove', [[side * 0.06, 26.2, -2.42], [side * 0.45, 25.78, -2.3], [side * 1.1, 25.72, -2.06], [side * 1.6, 26.1, -1.72], [side * 1.86, 26.7, -1.3]], [[0.3, 0.12], [0.34, 0.12], [0.34, 0.12], [0.36, 0.12], [0.2, 0.1]]),
      torus('mask_edge', 'gold', 'z', eye(side, -0.04), 0.52, 0.07, 0.1, { sides: 16, oval: 0.74 }),
      softStrand('mask_feather', 'red', [[side * 1.8, 27.2, -1.35], [side * 2.5, 28.1, -1.2], [side * 2.9, 29.3, -0.7]], [[0.16, 0.08], [0.36, 0.1], [0.05, 0.05]]),
    ]),
    softBlob('mask_nose', 'glove', [0, 26.45, -2.32], [0.3, 0.72, 0.28], {}, 8),
    blob('mask_jewel', 'red', [0, 27.25, -2.45], [0.2, 0.28, 0.12], {}, 6),
    band('mask_band', 'boot', 26.7, [0.14, 0.06]),
  ]),
  // Covers the nose and the mouth.
  group('face_breather', HEAD, [
    band('breather_band', 'strap', 25.1, [0.26, 0.08]),
    softLoft('breather_seal', 'hose', [[23.3, 0.7, 0.6, -1.55], [23.7, 1.3, 1.15, -1.15], [24.7, 1.55, 1.5, -0.85], [25.5, 1.1, 1.25, -1.15], [25.8, 0.4, 0.6, -1.6]], SKIN),
    shell('breather_plate', 'antiqueBrass', [[23.7, 1.2, 1.25, -1.2, -62, 62], [24.6, 1.42, 1.62, -0.98, -64, 64], [25.3, 1.1, 1.45, -1.12, -56, 56]], { sides: 12, thickness: 0.18 }),
    ...SIDES.flatMap((side) => [drum('breather_filter', 'gunmetal', 'z', [side * 0.85, 24.35, -2.5], 0.52, 0.5), torus('breather_ring', 'gold', 'z', [side * 0.85, 24.35, -2.74], 0.42, 0.09, 0.09, { sides: 12 })]),
  ]),
];
