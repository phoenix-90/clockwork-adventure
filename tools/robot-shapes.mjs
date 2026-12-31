// The other characters: the heads and hands of the Clockwork Detective and the Clockwork Butler, the mask of the
// Masked Stranger, and the hands of everybody. The other heads are in mask-shapes.mjs. The game shows them by the names of their groups:
//   who_a_b  is there for the characters a and b
//   metal_…  takes the colour of the metal, eyes_… that of the eyes
import { ARM_X, ELBOW, fingers, SIDES, WRIST } from './body-basics.mjs';
import { blob, drum, gear, loft, shell, soft, strand, torus } from './round-shapes.mjs';
import { moreHeads } from './mask-shapes.mjs';
import { box, group } from './shapes.mjs';
import { eyes, forWho, HEAD, metal, neck, ROBOTS, SKULL } from './who-basics.mjs';

const softLoft = soft(loft);
const softBlob = soft(blob);
const softStrand = soft(strand);
const softShell = soft(shell);

/** A face of brass plates over a skull of dark steel, with narrow burning eyes. */
function detectiveHead() {
  const gaze = (side) => [[side * 0.36, 26.3, -2.06], [side * 0.8, 26.46, -1.98], [side * 1.34, 26.72, -1.66]];
  return [
    ...neck(1),
    ...SIDES.map((side) => strand('neck_piston', 'steel', [[side * 1.25, 22.4, 0.5], [side * 1.2, 24.6, 0.4]], 0.2, { steps: 1 })),
    loft('skull', 'gunmetal', [
      [23.5, 0.7, 0.6, -0.95], [24.3, 1.36, 1.45, -0.45], [25.4, 1.62, 1.85, -0.1], [26.4, 1.72, 1.93, 0], [27.4, 1.76, 2.05, 0.1], [28.3, 1.6, 1.85, 0.15], [28.9, 1, 1.2, 0.2],
    ], SKULL),
    metal('detective', HEAD, [
      // The top of the head, the brow and the back.
      loft('crown_plate', 'plain', [[27.55, 1.78, 2.06, 0.1], [27.65, 1.94, 2.24, 0.1], [28.35, 1.74, 2, 0.15], [28.95, 1.12, 1.3, 0.2], [29.2, 0.4, 0.5, 0.2]], SKULL),
      shell('brow', 'plain', [[26.85, 1.86, 2.16, 0, -66, 66], [27.1, 1.95, 2.28, 0.02, -72, 72], [27.6, 1.92, 2.24, 0.08, -74, 74]], { square: 2.2, sides: 14, thickness: 0.22 }),
      shell('back_plate', 'plain', [[24.6, 1.6, 1.8, 0, 122, 238], [25.6, 1.8, 2.06, 0.06, 116, 244], [27.3, 1.9, 2.2, 0.1, 112, 248]], { square: 2.2, sides: 14, thickness: 0.2 }),
      // Two cheeks that leave the mouth free.
      ...SIDES.map((side) =>
        shell('cheek', 'plain', [[24, 1.45, 1.6, -0.42, side * 38, side * 84], [24.6, 1.66, 1.84, -0.3, side * 32, side * 88], [25.5, 1.8, 2.06, -0.08, side * 20, side * 84], [26.05, 1.84, 2.1, -0.02, side * 16, side * 80]], { square: 2.2, sides: 10, thickness: 0.22 }),
      ),
      strand('nose_ridge', 'plain', [[0, 27.5, -2.16], [0, 26.6, -2.2], [0, 25.6, -2.42], [0, 25.2, -2.2]], [[0.16, 0.12], [0.2, 0.2], [0.32, 0.26], [0.16, 0.1]]),
      loft('chin', 'plain', [[23.05, 0.42, 0.34, -1.45], [23.35, 0.9, 0.76, -1.12], [24, 1.16, 1.12, -0.86], [24.15, 1, 0.96, -0.86]], SKULL),
      ...SIDES.map((side) => drum('ear', 'plain', 'x', [side * 1.96, 26.1, 0.15], 0.92, 0.42)),
    ]),
    // The mouth is a grille.
    ...[-0.6, -0.3, 0, 0.3, 0.6].map((x) => strand('grille', 'gold', [[x, 24.15, -1.95 + Math.abs(x) * 0.2], [x, 25.1, -2.06 + Math.abs(x) * 0.2]], 0.085, { steps: 1, sides: 5 })),
    strand('crest', 'gold', [[0, 27.5, -2.3], [0, 28.5, -1.85], [0, 29.18, -0.6], [0, 29.12, 0.9], [0, 28.2, 2.05], [0, 27, 2.34]], [0.16, 0.12], { flat: true, around: [0, 0.2] }),
    ...SIDES.flatMap((side) => [
      torus('ear_ring', 'gold', 'x', [side * 2.16, 26.1, 0.15], 0.72, 0.12, 0.12, { sides: 16 }),
      ...gear('gold', [side * 2.2, 26.1, 0.15], 0.46, 0.22, 8),
      blob('temple_bolt', 'gold', [side * 1.62, 27.25, -1.35], [0.17, 0.17, 0.17], {}, 6),
    ]),
    eyes('detective', SIDES.map((side) => strand('glow_eye', 'plain', gaze(side), [[0.1, 0.08], [0.19, 0.1], [0.07, 0.06]], { sides: 6 }))),
  ];
}

/** An egg of polished metal with one round eye, and a moustache of brass. */
function butlerHead() {
  const eye = [0, 26.75, -2.02];
  const at = (z) => [eye[0], eye[1], z];
  return [
    ...neck(0.8),
    metal('butler', HEAD, [
      loft('head', 'plain', [
        [23.3, 0.5, 0.5, -0.7], [23.65, 0.98, 0.98, -0.55], [24.4, 1.4, 1.5, -0.3], [25.4, 1.68, 1.88, -0.05], [26.5, 1.8, 2.04, 0.06], [27.6, 1.74, 1.98, 0.1], [28.5, 1.36, 1.56, 0.14], [29, 0.74, 0.86, 0.16], [29.15, 0.3, 0.35, 0.16],
      ], { sides: 20 }),
      ...SIDES.map((side) => drum('ear', 'plain', 'x', [side * 1.86, 26.2, 0.1], 0.56, 0.36)),
    ]),
    // Where the two halves of the head meet.
    shell('seam', 'gunmetal', [[25.02, 1.63, 1.82, -0.1, 0, 359.9], [25.12, 1.66, 1.85, -0.08, 0, 359.9]], { sides: 20, thickness: 0.3 }),
    drum('eye_cup', 'gunmetal', 'z', at(-1.95), 0.98, 0.5),
    torus('eye_ring', 'gold', 'z', at(-2.2), 0.92, 0.15, 0.17, { sides: 20 }),
    torus('eye_ring', 'agedBrass', 'z', at(-2.24), 0.6, 0.07, 0.08, { sides: 16 }),
    // A lid that gives it a patient look.
    { ...shell('eye_lid', 'gold', [[27.0, 1.02, 0.5, -2.05, -88, 88], [27.35, 0.9, 0.62, -2.05, -88, 88], [27.75, 0.5, 0.45, -2.05, -88, 88]], { sides: 10, thickness: 0.12 }) },
    ...SIDES.flatMap((side) => [
      strand('moustache', 'gold', [[side * 0.06, 24.98, -2.02], [side * 0.6, 24.76, -1.98], [side * 1.15, 24.78, -1.72], [side * 1.55, 25.2, -1.5], [side * 1.45, 25.5, -1.6]], [[0.16, 0.16], [0.26, 0.2], [0.19, 0.16], [0.1, 0.1], [0.04, 0.04]]),
      blob('ear_bolt', 'gold', [side * 2.08, 26.2, 0.1], [0.12, 0.26, 0.26], {}, 8),
    ]),
    ...[24.15, 24.38].map((y) => strand('mouth', 'gunmetal', [[-0.55, y, -1.62], [0, y, -1.76], [0.55, y, -1.62]], [0.05, 0.05], { flat: true, sides: 5 })),
    eyes('butler', [blob('glow_eye', 'plain', at(-2.18), [0.5, 0.5, 0.16], {}, 14)]),
  ];
}

/** Goes over the face of a human: a mask of brass with two filters, and round glasses. */
function strangerMask() {
  const strap = Array.from({ length: 21 }, (_, i) => {
    const turn = (i / 20) * Math.PI * 2;
    return [Math.sin(turn) * 2.12, 26.3 + Math.cos(turn) * 0.12, 0.06 - Math.cos(turn) * 2.32];
  });
  const lens = (side) => [side * 0.88, 26.42, -2.1];
  return [
    softStrand('mask_strap', 'strap', strap, [0.36, 0.09], { flat: true, steps: 1 }),
    softLoft('mask_seal', 'hose', [[23, 0.9, 0.8, -1.35], [23.4, 1.62, 1.5, -0.86], [24.6, 1.9, 2.0, -0.4], [25.6, 1.8, 1.9, -0.45], [25.8, 1.2, 1.4, -0.6]], SKULL),
    loft('mask', 'antiqueBrass', [[23.2, 0.6, 0.6, -1.62], [23.6, 1.2, 1.1, -1.42], [24.5, 1.5, 1.6, -1.05], [25.3, 1.3, 1.5, -1.15], [25.9, 0.7, 1, -1.4], [26.1, 0.3, 0.6, -1.6]], SKULL),
    // The valve in the middle and the filters at the cheeks.
    drum('valve', 'gunmetal', 'z', [0, 24.4, -2.72], 0.56, 0.42),
    torus('valve_ring', 'gold', 'z', [0, 24.4, -2.92], 0.44, 0.1, 0.1, { sides: 14 }),
    ...[-0.22, 0, 0.22].map((y) => box('valve_slit', 'gold', [-0.32, 24.4 + y - 0.045, -3], [0.32, 24.4 + y + 0.045, -2.9])),
    ...SIDES.flatMap((side) => {
      const turned = { origin: [side * 1.45, 24.1, -1.9], rotation: [90, side * -38, 0] };
      const piece = (name, color, radius, from, to) => ({
        ...loft(name, color, [[from, radius - 0.08], [from + 0.06, radius], [to - 0.06, radius], [to, radius - 0.08]].map(([along, size]) => [24.1 - along, size]), { x: side * 1.45, z: -1.9, sides: 12 }),
        ...turned,
      });
      return [
        piece('filter', 'verdigris', 0.6, 0, 1.15),
        piece('filter_ring', 'gold', 0.68, 0.1, 0.32),
        piece('filter_cap', 'gunmetal', 0.68, 0.95, 1.25),
        drum('lens_cup', 'antiqueDark', 'z', lens(side), 0.8, 0.5),
        torus('lens_ring', 'antiqueBrass', 'z', [lens(side)[0], lens(side)[1], -2.36], 0.72, 0.13, 0.14, { sides: 16 }),
        blob('mask_bolt', 'gold', [side * 0.95, 25.35, -2.32], [0.13, 0.13, 0.1], {}, 6),
      ];
    }),
    box('lens_bridge', 'antiqueBrass', [-0.2, 26.5, -2.5], [0.2, 26.75, -2.05]),
    eyes('stranger', SIDES.map((side) => blob('glow_lens', 'plain', [lens(side)[0], lens(side)[1], -2.32], [0.6, 0.6, 0.12], {}, 12))),
  ];
}

export { forWho, HUMANS } from './who-basics.mjs';

export const otherHeads = () => [
  forWho(['detective'], HEAD, detectiveHead()),
  forWho(['butler'], HEAD, butlerHead()),
  forWho(['stranger'], HEAD, strangerMask()),
  ...moreHeads(),
];

/** The hands of everyone but the adventurer. */
export function otherHands(side) {
  const x = side * ARM_X;
  const pivot = [x, WRIST, 0];
  const name = side < 0 ? 'left' : 'right';
  const glove = (what, color) => [softBlob(`${what}_palm`, color, [x, 13.05, -0.02], [0.58, 1.05, 1.1]), ...fingers(softStrand, `${what}_finger`, color, side, 0.29)];
  return [
    forWho(['detective', 'knight', 'stoker', 'owl', 'lantern', ...(side < 0 ? ['pirate'] : [])], pivot, [
      drum('wrist', 'gunmetal', 'y', [x, 13.95, 0], 0.62, 0.7),
      blob('palm', 'gunmetal', [x, 13.05, -0.02], [0.52, 1, 1.05]),
      metal(`${name}hand`, pivot, [blob('hand_plate', 'plain', [x + side * 0.32, 13.05, 0], [0.36, 0.86, 0.98]), ...fingers(strand, 'metal_finger', 'plain', side, 0.27)]),
      ...[-0.78, -0.27, 0.27, 0.78].map((z) => blob('knuckle', 'gold', [x + side * 0.26, 12.6, z], [0.2, 0.2, 0.2], {}, 6)),
    ]),
    // Smooth fingers of porcelain, on a joint like a ball.
    forWho(['doll'], pivot, [
      blob('wrist_joint', 'gold', [x, 14, 0], [0.62, 0.5, 0.66], {}, 10),
      metal(`${name}dollhand`, pivot, [blob('palm', 'plain', [x, 13.05, -0.02], [0.52, 1, 1.05]), ...fingers(strand, 'finger', 'plain', side, 0.25)]),
    ]),
    // The pirate lost only the left one.
    ...(side > 0 ? [forWho(['pirate'], pivot, [group(`skin_${name}hand`, pivot, [softBlob('palm', 'plain', [x, 13.05, -0.02], [0.52, 1, 1.05]), ...fingers(softStrand, 'finger', 'plain', side, 0.27)])])] : []),
    forWho(['butler', 'jester'], pivot, [...glove('glove', 'glove'), softLoft('glove_cuff', 'glove', [[13.5, 0.76, 0.92], [13.65, 0.92, 1.02], [14.1, 0.94, 1.04], [14.2, 0.8, 0.88]], { x })]),
    forWho(['stranger', 'doctor'], pivot, [...glove('dark', 'hose'), softLoft('dark_cuff', 'strap', [[13.5, 0.76, 0.92], [13.65, 0.94, 1.04], [14.1, 0.98, 1.08], [14.2, 0.8, 0.88]], { x })]),
  ];
}

/** The bare forearm of a robot, under a sleeve that is rolled up. */
export function metalForearm(side) {
  const x = side * ARM_X;
  const pivot = [x, ELBOW, 0];
  return forWho(ROBOTS, pivot, [
    loft('forearm_core', 'gunmetal', [[17.6, 0.8, 0.85], [15, 0.72, 0.78], [13.7, 0.6, 0.66]], { x }),
    metal('forearm', pivot, [loft('forearm', 'plain', [[17.2, 0.9, 0.95], [16.6, 1.08, 1.14], [16, 1.02, 1.08], [15.6, 0.9, 0.95]], { x })]),
  ]);
}
