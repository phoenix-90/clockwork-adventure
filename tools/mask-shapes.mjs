// More characters: the heads of the Clockwork Knight, the Boiler Stoker, the Porcelain Doll, the Owl Professor, the
// Lantern Keeper and the Clockwork Jester, the mask of the Plague Doctor and the jaw of the Sky Pirate.
// How the groups work is explained in robot-shapes.mjs. What is in a group `crown_…` is hidden under a hat.
import { SIDES } from './body-basics.mjs';
import { blob, drum, gear, loft, shell, soft, strand, torus } from './round-shapes.mjs';
import { box, group } from './shapes.mjs';
import { eyes, forWho, HEAD, metal, neck, SKULL } from './who-basics.mjs';

const softBlob = soft(blob);
const softLoft = soft(loft);
const softStrand = soft(strand);
const TOP = [0, 28, 0];

/** A closed helmet of steel. Two lights burn behind the slit. */
function knightHead() {
  const slit = (side) => [[side * 0.14, 26.42, -2.34], [side * 0.8, 26.46, -2.12], [side * 1.5, 26.6, -1.62]];
  return [
    ...neck(1.1),
    loft('skull', 'gunmetal', [[23.6, 0.9, 0.9, -0.5], [24.4, 1.5, 1.6, -0.25], [26.4, 1.8, 2.02, 0], [28, 1.7, 1.9, 0.1], [28.8, 1, 1.2, 0.1]], SKULL),
    metal('knight', HEAD, [
      loft('helmet', 'plain', [[26.95, 1.92, 2.16, 0.02], [27.02, 2.05, 2.32, 0.02], [27.9, 1.98, 2.22, 0.08], [28.7, 1.5, 1.7, 0.12], [29.25, 0.6, 0.7, 0.15]], SKULL),
      // Below the slit the face comes to a point, like the bow of a ship.
      ...SIDES.map((side) =>
        shell('visor', 'plain', [[23.5, 1.2, 1.5, -0.55, 0, side * 96], [24.2, 1.62, 2.06, -0.4, 0, side * 100], [25.4, 1.94, 2.44, -0.12, 0, side * 104], [26.1, 2, 2.4, 0, 0, side * 104]], { square: 1.7, sides: 10, thickness: 0.24 }),
      ),
      shell('helmet_back', 'plain', [[23.9, 1.8, 2.1, 0.25, 94, 266], [25, 1.92, 2.16, 0.12, 94, 266], [27, 2, 2.24, 0.05, 94, 266]], { square: 2.2, sides: 16, thickness: 0.22 }),
    ]),
    strand('visor_edge', 'gold', [[0, 23.55, -2.1], [0, 24.3, -2.52], [0, 25.4, -2.62], [0, 26.15, -2.46]], [[0.1, 0.08], [0.16, 0.1], [0.16, 0.1], [0.1, 0.08]]),
    ...SIDES.map((side) => strand('slit_edge', 'gold', [[side * 0.05, 26.12, -2.46], [side * 1, 26.16, -2.16], [side * 1.75, 26.3, -1.4]], [0.1, 0.09], { flat: true })),
    ...SIDES.flatMap((side) => [
      drum('hinge', 'gold', 'x', [side * 2.05, 26.5, 0.1], 0.56, 0.34),
      // Holes to breathe through.
      ...[[0.5, 24.9, -2.22], [0.85, 24.6, -1.98], [0.95, 25.2, -2.02], [0.6, 24.3, -2.02]].map(([x, y, z]) => blob('breath_hole', 'hose', [side * x, y, z], [0.12, 0.17, 0.1], {}, 6)),
    ]),
    group('crown_knight', TOP, [metal('knightcrest', TOP, [strand('crest', 'plainShade', [[0, 27.1, -2.3], [0, 28.1, -2.12], [0, 28.9, -1.5], [0, 29.4, 0.1], [0, 28.8, 1.7], [0, 27.4, 2.3]], [0.14, 0.24], { flat: true, around: [0, -30] })])]),
    eyes('knight', SIDES.map((side) => strand('glow_eye', 'plain', slit(side), [[0.05, 0.05], [0.16, 0.08], [0.05, 0.05]], { sides: 6 }))),
  ];
}

/** A small boiler. The fire burns behind the bars of its mouth. */
function stokerHead() {
  return [
    ...neck(1.2),
    metal('stoker', HEAD, [
      loft('boiler', 'plain', [[23.4, 1.3, 1.4, -0.05], [23.7, 1.86, 2.02, -0.02], [25.2, 2.06, 2.24, 0], [27, 2.06, 2.24, 0.04], [28.2, 1.8, 1.98, 0.08], [29, 1.05, 1.15, 0.1], [29.2, 0.4, 0.45, 0.1]], { sides: 20 }),
      // The jaw is a door.
      shell('jaw', 'plainShade', [[23.45, 1.7, 1.9, -0.3, -58, 58], [23.6, 1.98, 2.2, -0.26, -60, 60], [24.1, 2.1, 2.36, -0.14, -60, 60], [24.2, 2, 2.26, -0.12, -58, 58]], { sides: 14, thickness: 0.3 }),
    ]),
    ...[24.35, 27.35].map((y) => torus('boiler_band', 'agedBrass', 'y', [0, y, 0.03], 2.12, 0.13, 0.2, { sides: 24 })),
    ...Array.from({ length: 10 }, (_, i) => {
      const turn = ((i + 0.5) / 10) * Math.PI * 2;
      return blob('rivet', 'gold', [Math.sin(turn) * 2.24, 27.35, 0.03 - Math.cos(turn) * 2.24], 0.15, {}, 6);
    }),
    shell('mouth', 'hose', [[24.55, 2.02, 2.2, 0, -42, 42], [25.55, 2.1, 2.28, 0, -42, 42]], { sides: 12, thickness: 0.1 }),
    ...[-36, -24, -12, 0, 12, 24, 36].map((degrees) => {
      const turn = (degrees * Math.PI) / 180;
      return strand('grille', 'gunmetal', [24.45, 25.65].map((y) => [Math.sin(turn) * 2.2, y, -Math.cos(turn) * 2.42]), 0.12, { steps: 1, sides: 6 });
    }),
    ...[24.5, 25.6].map((y) => strand('grille_bar', 'gold', [-46, -23, 0, 23, 46].map((degrees) => [Math.sin((degrees * Math.PI) / 180) * 2.2, y, -Math.cos((degrees * Math.PI) / 180) * 2.4]), 0.13)),
    // Round windows for eyes, and heavy brows above them.
    ...SIDES.flatMap((side) => [
      torus('window_ring', 'gold', 'z', [side * 0.86, 26.55, -2.12], 0.5, 0.15, 0.2, { sides: 16 }),
      strand('window_brow', 'gunmetal', [[side * 0.2, 26.95, -2.42], [side * 0.9, 27.25, -2.3], [side * 1.6, 27.1, -1.8]], [0.2, 0.16], { flat: true }),
      // Exhaust pipes behind the ears.
      strand('exhaust', 'oldCopper', [[side * 1.9, 24.8, 0.6], [side * 2.7, 24.9, 1.1], [side * 2.75, 26, 1.7], [side * 2.65, 27.1, 2.3]], [0.3, 0.32, 0.32, 0.36], { around: [side * 2, 4] }),
      blob('exhaust_end', 'hose', [side * 2.64, 27.2, 2.36], [0.3, 0.12, 0.3], { rotation: [40, 0, 0] }, 8),
    ]),
    // The pressure.
    drum('gauge', 'gold', 'x', [2.12, 26.1, -0.2], 0.66, 0.4),
    drum('gauge_dial', 'crownDial', 'x', [2.28, 26.1, -0.2], 0.5, 0.16),
    strand('gauge_hand', 'red', [[2.4, 26, -0.2], [2.4, 26.42, -0.42]], 0.06, { steps: 1, sides: 4 }),
    eyes('stoker', [
      ...SIDES.map((side) => blob('glow_window', 'plain', [side * 0.86, 26.55, -2.12], [0.42, 0.42, 0.14], {}, 12)),
      shell('glow_fire', 'plain', [[24.6, 2.06, 2.26, 0, -38, 38], [25.1, 2.12, 2.32, 0, -38, 38], [25.5, 2.1, 2.3, 0, -34, 34]], { sides: 10, thickness: 0.06 }),
    ]),
  ];
}

/** A face of white porcelain with red cheeks. Where it is broken you see the gears. */
function dollHead() {
  const crack = (points, size = 0.055) => strand('crack', 'gunmetal', points, size, { steps: 1, sides: 4 });
  return [
    ...neck(0.75),
    metal('doll', HEAD, [
      loft('head', 'plain', [[23.25, 0.55, 0.5, -1.05], [23.6, 1.02, 0.95, -0.85], [24.4, 1.5, 1.6, -0.45], [25.4, 1.8, 1.98, -0.08], [26.4, 1.88, 2.1, 0], [27.4, 1.86, 2.16, 0.1], [28.3, 1.65, 1.9, 0.15], [28.9, 1.05, 1.25, 0.2], [29.15, 0.4, 0.5, 0.2]], { square: 2.15, sides: 20 }),
      strand('nose', 'plain', [[0, 26.3, -2.08], [0, 25.7, -2.24], [0, 25.42, -2.4], [0, 25.22, -2.15]], [[0.1, 0.1], [0.18, 0.18], [0.24, 0.2], [0.1, 0.1]]),
      ...SIDES.map((side) => blob('ear', 'plain', [side * 1.88, 25.9, 0.2], [0.2, 0.5, 0.34], {}, 8)),
    ]),
    // The jaw moves, like that of a puppet.
    ...SIDES.map((side) => strand('jaw_line', 'gunmetal', [[side * 0.62, 24.75, -1.98], [side * 0.68, 24.1, -1.72], [side * 0.62, 23.5, -1.5]], [0.05, 0.05], { flat: true, sides: 4 })),
    ...SIDES.flatMap((side) => [
      softBlob('cheek', 'rouge', [side * 1.16, 25.2, -1.66], [0.42, 0.38, 0.12], { rotation: [0, side * -34, 0] }, 12),
      blob('eye_white', 'glove', [side * 0.8, 26.34, -1.92], [0.48, 0.36, 0.2], {}, 12),
      strand('lash', 'eye', [[side * 0.32, 26.44, -2.13], [side * 0.8, 26.74, -2.1], [side * 1.32, 26.6, -1.86], [side * 1.55, 26.78, -1.68]], [0.05, 0.08, 0.07, 0.03]),
      strand('brow', 'boot', [[side * 0.45, 27.3, -2.12], [side * 0.9, 27.48, -2], [side * 1.35, 27.34, -1.74]], [0.05, 0.07, 0.03]),
    ]),
    softBlob('lips', 'red', [0, 24.72, -2.02], [0.32, 0.17, 0.14]),
    ...SIDES.map((side) => softBlob('lips', 'red', [side * 0.14, 24.84, -2.04], [0.18, 0.11, 0.12], {}, 8)),
    // The hole in the forehead.
    blob('hole', 'hose', [-1.02, 27.72, -1.68], [0.62, 0.55, 0.3], { rotation: [0, 26, 14] }, 7),
    ...gear('gold', [-1.05, 27.72, -1.96], 0.4, 0.16, 8, 'z'),
    crack([[-0.5, 27.6, -2.06], [-0.2, 27.3, -2.14], [-0.28, 26.95, -2.16], [0.02, 26.75, -2.15]]),
    crack([[-1.4, 27.4, -1.72], [-1.62, 27, -1.6], [-1.55, 26.6, -1.62], [-1.75, 26.1, -1.3], [-1.62, 25.6, -1.36]]),
    crack([[-1.55, 26.6, -1.62], [-1.32, 26.85, -1.84]], 0.045),
    // Curls, in the colour that you choose for the hair.
    group('hair_doll', TOP, [
      softLoft('doll_hair', 'plain', [[23.5, 0.8, 0.5, 1.2], [24.4, 1.5, 0.9, 1.1], [25.4, 1.8, 1.05, 1.1], [26.6, 1.95, 1.5, 0.78], [27.8, 2.02, 1.92, 0.42], [28.6, 1.86, 1.86, 0.36], [29.2, 1.3, 1.45, 0.35], [29.5, 0.5, 0.6, 0.35]], { square: 2.2, sides: 16 }),
      ...SIDES.flatMap((side) => [
        softStrand('doll_fringe', 'plainShade', [[side * 0.08, 28.75, -1.6], [side * 0.9, 28.5, -1.72], [side * 1.75, 27.7, -1.1], [side * 1.95, 26.8, -0.4]], [[0.3, 0.16], [0.46, 0.2], [0.5, 0.2], [0.2, 0.14]]),
        // Ringlets beside the face and in the neck.
        ...[[1.98, -0.35, 0], [2.0, 0.75, 1], [1.3, 1.95, 2]].flatMap(([x, z, i]) => [27, 26.1, 25.2, 24.3, 23.45].map((y, k) => {
          const size = 0.56 - k * 0.055;
          return softBlob('ringlet', (k + i) % 2 ? 'plain' : 'plainShade', [side * (x + 0.1), y - i * 0.12, z], [size, 0.56, size], { rotation: [side * 14, 0, side * 16] }, 8);
        })),
      ]),
      ...[25.6, 24.8, 24, 23.3].map((y, k) => softBlob('ringlet', k % 2 ? 'plain' : 'plainShade', [0, y, 2.05], [0.62 - k * 0.07, 0.54, 0.5 - k * 0.05], {}, 8)),
      group('crown_doll', TOP, [
        softBlob('doll_bun', 'plain', [0, 29.4, 1.3], [1.35, 1, 1.15], {}, 10),
        softStrand('doll_bun_ring', 'plainShade', Array.from({ length: 13 }, (_, i) => [Math.sin((i / 12) * Math.PI * 2) * 1.32, 29.15, 1.3 - Math.cos((i / 12) * Math.PI * 2) * 1.14]), 0.3, { around: [0, 1.3], steps: 1 }),
      ]),
    ]),
    eyes('doll', SIDES.map((side) => blob('glow_eye', 'plain', [side * 0.79, 26.36, -2.05], [0.23, 0.26, 0.12], {}, 12))),
    ...SIDES.map((side) => blob('pupil', 'eye', [side * 0.79, 26.36, -2.15], [0.1, 0.12, 0.05], {}, 8)),
  ];
}

/** A round head with large eyes, a beak and feathers of metal. */
function owlHead() {
  const eye = (side) => [side * 0.98, 26.55, -2];
  /** Rows of feathers over the back and the sides. */
  const feathers = [[24.6, 1.86, 2.0], [25.6, 2.1, 2.24], [26.6, 2.18, 2.34], [27.6, 2.02, 2.2]].flatMap(([y, wide, deep], row) =>
    Array.from({ length: 11 }, (_, i) => {
      const turn = ((66 + ((i + (row % 2) * 0.5) / 11) * 238) * Math.PI) / 180;
      const [x, z] = [Math.sin(turn) * wide, 0.12 - Math.cos(turn) * deep];
      return strand('feather', row % 2 ? 'plainShade' : 'plainMid', [[x * 0.97, y + 0.55, z * 0.97], [x * 1.06, y - 0.1, z * 1.06], [x * 1.07, y - 0.7, z * 1.07]], [[0.44, 0.08], [0.52, 0.1], [0.06, 0.05]], { sides: 6 });
    }),
  );
  return [
    ...neck(1.1),
    metal('owl', HEAD, [
      loft('head', 'plain', [[23.4, 1.1, 1.1, -0.1], [24, 1.66, 1.74, -0.02], [25.2, 2.02, 2.14, 0.05], [26.6, 2.14, 2.26, 0.08], [27.8, 1.96, 2.08, 0.1], [28.7, 1.4, 1.5, 0.12], [29.15, 0.5, 0.55, 0.14]], { sides: 20 }),
      ...feathers,
      // Down on the chest side of the face.
      ...[[-0.5, 24.2], [0.5, 24.2], [0, 23.9], [-1, 24.5], [1, 24.5]].map(([x, y]) => strand('down', 'plainMid', [[x, y + 0.5, -1.85 + Math.abs(x) * 0.2], [x * 1.05, y - 0.1, -1.98 + Math.abs(x) * 0.25], [x * 1.05, y - 0.6, -1.8 + Math.abs(x) * 0.25]], [[0.3, 0.08], [0.4, 0.1], [0.05, 0.05]], { sides: 6 })),
      group('crown_owl', TOP, SIDES.flatMap((side) => [
        strand('ear_tuft', 'plain', [[side * 0.8, 28.1, -1.35], [side * 1.6, 28.9, -1.1], [side * 2.25, 30.3, -0.6]], [[0.5, 0.24], [0.52, 0.22], [0.05, 0.05]]),
        strand('ear_tuft', 'plainShade', [[side * 1.2, 28, -0.9], [side * 1.95, 28.7, -0.5], [side * 2.5, 29.5, 0.1]], [[0.45, 0.2], [0.42, 0.18], [0.05, 0.05]]),
      ])),
    ]),
    ...SIDES.flatMap((side) => [
      drum('eye_cup', 'gunmetal', 'z', [eye(side)[0], eye(side)[1], -1.9], 1.02, 0.7),
      torus('eye_ring', 'gold', 'z', [eye(side)[0], eye(side)[1], -2.28], 0.92, 0.14, 0.16, { sides: 22 }),
      blob('pupil', 'eye', [eye(side)[0], eye(side)[1], -2.44], [0.36, 0.36, 0.12], {}, 12),
      // Small teeth around the ring, like a lens that you can turn.
      ...Array.from({ length: 12 }, (_, i) => {
        const turn = (i / 12) * Math.PI * 2;
        return blob('eye_tooth', 'gold', [eye(side)[0] + Math.cos(turn) * 1.08, eye(side)[1] + Math.sin(turn) * 1.08, -2.24], 0.1, {}, 5);
      }),
    ]),
    strand('brow', 'agedBrass', [[-1.95, 27.95, -1.75], [-0.9, 27.62, -2.3], [0, 26.95, -2.52], [0.9, 27.62, -2.3], [1.95, 27.95, -1.75]], [[0.06, 0.06], [0.2, 0.14], [0.26, 0.16], [0.2, 0.14], [0.06, 0.06]]),
    strand('beak', 'gullBeak', [[0, 26.3, -2.3], [0, 25.8, -2.72], [0, 25.2, -2.8], [0, 24.75, -2.52]], [[0.18, 0.16], [0.36, 0.34], [0.26, 0.26], [0.04, 0.04]], { around: [0, 0] }),
    eyes('owl', SIDES.map((side) => blob('glow_eye', 'plain', [eye(side)[0], eye(side)[1], -2.28], [0.8, 0.8, 0.16], {}, 16))),
  ];
}

/** A lantern. The flame in it has a face. */
function lanternHead() {
  const bars = Array.from({ length: 6 }, (_, i) => {
    const turn = ((i + 0.5) / 6) * Math.PI * 2;
    const at = (out, y) => [Math.sin(turn) * out, y, 0.05 - Math.cos(turn) * out];
    return strand('lantern_bar', 'plainShade', [at(1.78, 24.2), at(2.12, 25.4), at(2.12, 26.6), at(1.86, 27.7)], 0.13, { around: [0, 0.05] });
  });
  return [
    ...neck(0.8),
    metal('lantern', HEAD, [
      loft('lantern_foot', 'plain', [[23.3, 1, 1, 0.05], [23.4, 1.7, 1.7, 0.05], [23.75, 1.96, 1.96, 0.05], [24.15, 1.96, 1.96, 0.05], [24.3, 1.6, 1.6, 0.05]], { sides: 20 }),
      ...bars,
      loft('lantern_top', 'plain', [[27.5, 1.7, 1.7, 0.05], [27.6, 2.2, 2.2, 0.05], [27.95, 2.3, 2.3, 0.05], [28.5, 1.75, 1.75, 0.05], [29, 0.95, 0.95, 0.05], [29.1, 0.5, 0.5, 0.05]], { sides: 20 }),
      group('crown_lantern', TOP, [
        loft('lantern_chimney', 'plainShade', [[28.8, 0.8, 0.8, 0.05], [29.7, 0.66, 0.66, 0.05], [29.75, 1.05, 1.05, 0.05], [30, 0.95, 0.95, 0.05], [30.5, 0.2, 0.2, 0.05]], { sides: 14 }),
        torus('lantern_ring', 'plain', 'z', [0, 31.05, 0.05], 0.62, 0.12, 0.12, { sides: 16 }),
      ]),
    ]),
    ...[24.2, 27.6].map((y) => torus('lantern_band', 'gold', 'y', [0, y, 0.05], 2, 0.1, 0.12, { sides: 24 })),
    loft('burner', 'gunmetal', [[24.2, 0.9, 0.9, 0.05], [24.5, 0.8, 0.8, 0.05], [24.6, 0.4, 0.4, 0.05]], { sides: 12 }),
    drum('valve', 'gold', 'x', [2.2, 23.8, 0.05], 0.42, 0.4),
    eyes('lantern', [
      loft('glow_flame', 'plain', [[24.5, 0.6, 0.6, 0.05], [24.9, 1.25, 1.25, 0.05], [25.6, 1.5, 1.5, 0.05], [26.3, 1.15, 1.15, 0.05, 0.1], [27, 0.55, 0.55, 0.05, 0.25], [27.5, 0.08, 0.08, 0.05, 0.1]], { sides: 14 }),
      ...SIDES.map((side) => strand('glow_flame_tongue', 'plain', [[side * 0.9, 25, 0.1], [side * 1.4, 25.9, 0.1], [side * 1.15, 26.9, 0.05]], [[0.4, 0.4], [0.32, 0.32], [0.04, 0.04]], { around: [0, -20] })),
    ]),
    ...SIDES.map((side) => softBlob('flame_eye', 'boot', [side * 0.55, 25.85, -1.36], [0.24, 0.36, 0.14], { rotation: [0, 0, side * 8] }, 10)),
    softStrand('flame_mouth', 'boot', [[-0.5, 25.25, -1.34], [0, 25.02, -1.45], [0.5, 25.25, -1.34]], [0.05, 0.1, 0.05]),
  ];
}

/** Half of the face is bright and half of it dark, with a grin across both. */
function jesterHead() {
  const FACE = [[23.2, 0.5, 0.5, -1], [23.6, 1, 0.95, -0.85], [24.4, 1.5, 1.6, -0.45], [25.4, 1.8, 2, -0.08], [26.4, 1.88, 2.12, 0], [27.4, 1.86, 2.16, 0.1], [28.3, 1.65, 1.92, 0.15], [28.9, 1.05, 1.27, 0.2], [29.15, 0.4, 0.5, 0.2]];
  const half = (side, color) => shell('face_half', color, FACE.map(([y, wide, deep, ahead]) => [y, wide, deep, ahead, 0, side * 180]), { square: 2.2, sides: 16, thickness: 0.32 });
  const eye = (side) => [side * 0.82, 26.42, -2.02];
  return [
    ...neck(0.85),
    metal('jester', HEAD, [half(1, 'plain')]),
    half(-1, 'crownDark'),
    strand('face_seam', 'gold', [[0, 23.3, -1.5], [0, 24.4, -2.08], [0, 25.4, -2.12], [0, 27.4, -2.1], [0, 28.6, -1.62], [0, 29.2, 0], [0, 28.4, 1.95], [0, 26, 2.14], [0, 24.4, 1.2]], [0.09, 0.07], { flat: true }),
    // Diamonds around the eyes, one the other way round.
    ...SIDES.flatMap((side) => {
      const [x, y, z] = eye(side);
      const points = [[0, 0.95, 0.16], [side * 0.5, 0, 0.12], [0, -1.05, -0.06], [side * -0.5, 0, -0.06], [0, 0.95, 0.16]].map(([dx, dy, dz]) => [x + dx, y + dy, z + dz - 0.02]);
      return [strand('eye_diamond', side > 0 ? 'red' : 'gold', points, 0.09, { steps: 1, sides: 5 }), blob('eye_hole', 'hose', [x, y, z + 0.12], [0.42, 0.34, 0.16], {}, 10)];
    }),
    // The grin.
    softStrand('grin', 'red', [[-1.3, 25.35, -1.66], [-0.75, 24.72, -2.02], [0, 24.5, -2.18], [0.75, 24.72, -2.02], [1.3, 25.35, -1.66]], [[0.04, 0.05], [0.2, 0.1], [0.27, 0.12], [0.2, 0.1], [0.04, 0.05]]),
    ...[-0.72, -0.36, 0, 0.36, 0.72].map((x) => strand('grin_tooth', 'glove', [[x, 24.62 + x * x * 0.45, -2.27 + x * x * 0.24], [x, 24.4 + x * x * 0.45, -2.29 + x * x * 0.24]], [0.13, 0.05], { flat: true, steps: 1, sides: 4 })),
    strand('nose', 'gold', [[0, 26.2, -2.1], [0, 25.7, -2.45], [0, 25.3, -2.75], [0, 25.15, -2.3]], [[0.12, 0.12], [0.2, 0.2], [0.2, 0.18], [0.08, 0.08]]),
    ...SIDES.map((side) => drum('ear', 'gold', 'x', [side * 1.95, 26, 0.15], 0.5, 0.3)),
    eyes('jester', SIDES.map((side) => blob('glow_eye', 'plain', [eye(side)[0], eye(side)[1], -2.08], [0.25, 0.22, 0.12], {}, 10))),
  ];
}

/** A mask of leather with a long beak, for a human. */
function doctorMask() {
  const lens = (side) => [side * 0.92, 26.45, -2.02];
  const strap = (y, tilt) => softStrand('mask_strap', 'strap', Array.from({ length: 21 }, (_, i) => {
    const turn = (i / 20) * Math.PI * 2;
    return [Math.sin(turn) * 2.1, y - Math.cos(turn) * tilt, 0.06 - Math.cos(turn) * 2.32];
  }), [0.26, 0.08], { flat: true, steps: 1 });
  return [
    strap(26.5, 0.1),
    strap(24.6, -0.35),
    softLoft('mask', 'boot', [[23, 0.9, 0.8, -1.35], [23.4, 1.6, 1.46, -0.86], [24.6, 1.92, 2, -0.4], [25.8, 1.96, 2.08, -0.22], [26.8, 1.96, 2.12, -0.14], [27.5, 1.8, 1.95, -0.2], [27.65, 1.2, 1.4, -0.3]], SKULL),
    softStrand('beak', 'boot', [[0, 25.35, -1.6], [0, 25.35, -2.9], [0, 24.95, -4.4], [0, 24.1, -5.9], [0, 23.2, -6.9]], [[1.25, 1.35], [1.02, 1.05], [0.72, 0.72], [0.4, 0.4], [0.06, 0.06]], { around: [0, 40], sides: 12 }),
    // A seam with stitches along the top.
    softStrand('beak_seam', 'strap', [[0, 26.75, -2.2], [0, 26.36, -3], [0, 25.7, -4.5], [0, 24.52, -6]], [0.1, 0.08], { flat: true, around: [0, 40] }),
    ...[[26.42, -2.95], [26.08, -3.65], [25.68, -4.45], [25.1, -5.25]].map(([y, z]) => softStrand('stitch', 'canvas', [[-0.24, y - 0.04, z], [0, y + 0.06, z], [0.24, y - 0.04, z]], 0.05, { steps: 1, sides: 4, around: [0, 40] })),
    ...SIDES.flatMap((side) => [
      ...[[-3.2, 25.2, 0.92], [-3.7, 25.05, 0.8]].map(([z, y, x]) => blob('breath_hole', 'gold', [side * x, y, z], [0.09, 0.14, 0.14], {}, 6)),
      drum('lens_cup', 'antiqueDark', 'z', lens(side), 0.82, 0.52),
      torus('lens_ring', 'antiqueBrass', 'z', [lens(side)[0], lens(side)[1], -2.3], 0.74, 0.14, 0.14, { sides: 18 }),
      ...[45, 135, 225, 315].map((degrees) => blob('lens_bolt', 'gold', [lens(side)[0] + Math.cos((degrees * Math.PI) / 180) * 0.74, lens(side)[1] + Math.sin((degrees * Math.PI) / 180) * 0.74, -2.44], 0.09, {}, 5)),
    ]),
    eyes('doctor', SIDES.map((side) => blob('glow_lens', 'plain', [lens(side)[0], lens(side)[1], -2.26], [0.62, 0.62, 0.12], {}, 14))),
  ];
}

/** A jaw of metal, and rings in the ears. */
function pirateFace() {
  return [
    metal('pirate', HEAD, [
      loft('jaw', 'plain', [[22.95, 0.6, 0.5, -1.15], [23.2, 1.24, 1.08, -0.92], [23.9, 1.68, 1.66, -0.56], [24.35, 1.78, 1.86, -0.38], [24.45, 1.5, 1.6, -0.38]], { square: 2.4, sides: 18 }),
      ...SIDES.map((side) => strand('jaw_side', 'plain', [[side * 1.72, 24.1, -0.7], [side * 1.9, 24.8, -0.35], [side * 1.94, 25.7, -0.1]], [[0.4, 0.14], [0.42, 0.14], [0.3, 0.12]])),
    ]),
    strand('jaw_edge', 'gold', [[-1.78, 24.4, -0.75], [-1.2, 24.4, -1.8], [0, 24.38, -2.3], [1.2, 24.4, -1.8], [1.78, 24.4, -0.75]], 0.1),
    ...[-0.75, -0.25, 0.25, 0.75].map((x) => box('jaw_tooth', x === 0.25 ? 'gold' : 'crownDial', [x - 0.19, 24.36, -2.2 + Math.abs(x) * 0.22], [x + 0.19, 24.66, -1.9 + Math.abs(x) * 0.22])),
    ...SIDES.flatMap((side) => [
      drum('jaw_joint', 'gold', 'x', [side * 1.98, 25.65, -0.08], 0.4, 0.24),
      blob('jaw_bolt', 'gold', [side * 1.1, 23.65, -1.88], 0.13, {}, 6),
      torus('ear_ring', 'gold', 'x', [side * 2.08, 25, 0.4], 0.34, 0.07, 0.07, { sides: 14 }),
    ]),
    softStrand('scar', 'lips', [[1.25, 27.3, -1.86], [1.12, 26.9, -1.98]], 0.06, { steps: 1, sides: 4 }),
    softStrand('scar', 'lips', [[1.12, 25.9, -2], [1.05, 25.2, -1.96]], 0.06, { steps: 1, sides: 4 }),
  ];
}

export const moreHeads = () => [
  forWho(['knight'], HEAD, knightHead()),
  forWho(['stoker'], HEAD, stokerHead()),
  forWho(['doll'], HEAD, dollHead()),
  forWho(['doctor'], HEAD, doctorMask()),
  forWho(['pirate'], HEAD, pirateFace()),
  forWho(['owl'], HEAD, owlHead()),
  forWho(['lantern'], HEAD, lanternHead()),
  forWho(['jester'], HEAD, jesterHead()),
];
