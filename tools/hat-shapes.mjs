// The hats of the player. Each is a group `hat_…`, and what is in its group `dyed_…` takes the
// colour that you choose. They fit over the hair that stays visible under a hat.
import { blob, drum, gear, loft, shell, soft, strand, torus } from './round-shapes.mjs';
import { box, group } from './shapes.mjs';

const softLoft = soft(loft);
const softBlob = soft(blob);
const softStrand = soft(strand);
const softShell = soft(shell);

const SIDES = [-1, 1];
/** About as rectangular as the skull. */
export const HEAD = { square: 2.2, sides: 20 };
const PIVOT = [0, 28, 0];

/** A hat with parts in the colour that you choose, and parts that always look the same. */
export const hat = (name, dyed, fixed) => group(`hat_${name}`, PIVOT, [group(`dyed_${name}`, PIVOT, dyed), ...fixed]);

/** Lifts the left and right edge of a brim, by `lift` at a distance of `reach`. */
const curlSides = (part, lift, reach) => ({
  ...part,
  points: part.points.map(([x, y, z]) => [x, y + lift * (Math.abs(x) / reach) ** 3, z]),
});

/** Lines over the top of a crown, from the front to the back or at other angles. */
function seams(crown, turns, out = 0.02) {
  return turns.map((turn) =>
    softStrand('hat_seam', 'plainShade', crown.map(([y, wide, deep, move = 0]) => [Math.sin(turn) * (wide + out), y + out, move - Math.cos(turn) * (deep + out)]),
      [0.13, 0.09], { flat: true, sides: 6 }),
  );
}

function topHat() {
  const brim = softLoft('hat_brim', 'plain', [
    [27.92, 2.2, 2.4, 0.1], [27.86, 3.5, 3.75, 0.1], [27.98, 3.68, 3.95, 0.1], [28.12, 3.5, 3.75, 0.1], [28.14, 2.2, 2.4, 0.1],
  ], HEAD);
  return hat('tophat', [
    curlSides(brim, 0.55, 3.7),
    softLoft('hat_crown', 'plain', [
      [28, 2.48, 2.72, 0.1], [29.2, 2.4, 2.62, 0.1], [30.6, 2.46, 2.68, 0.1], [31.7, 2.68, 2.9, 0.1], [31.86, 2.58, 2.8, 0.1], [31.86, 2.2, 2.4, 0.1], [31.76, 1, 1.1, 0.1],
    ], HEAD),
  ], [
    softLoft('hat_band', 'oldCopper', [[28.1, 2.5, 2.74, 0.1], [28.16, 2.6, 2.84, 0.1], [29, 2.55, 2.78, 0.1], [29.06, 2.42, 2.66, 0.1]], HEAD),
    box('hat_buckle', 'gold', [-0.62, 28.1, -2.98], [0.62, 29.08, -2.66]),
    box('hat_buckle_hole', 'boot', [-0.34, 28.36, -3.03], [0.34, 28.82, -2.7]),
    ...gear('brass', [2.66, 29.25, -0.35], 0.92, 0.26, 9),
  ]);
}

function bowler() {
  // The edge of the brim curls up all around.
  const brim = softLoft('hat_brim', 'plain', [
    [27.92, 2.2, 2.4, 0.1], [27.9, 2.95, 3.2, 0.1], [28.16, 3.26, 3.52, 0.1], [28.4, 3.24, 3.5, 0.1], [28.42, 3.12, 3.38, 0.1], [28.16, 2.9, 3.15, 0.1], [28.12, 2.2, 2.4, 0.1],
  ], HEAD);
  return hat('bowler', [
    curlSides(brim, 0.3, 3.2),
    softLoft('hat_crown', 'plain', [
      [28, 2.46, 2.7, 0.1], [28.9, 2.5, 2.74, 0.1], [29.7, 2.4, 2.62, 0.1], [30.4, 2.06, 2.25, 0.1], [30.9, 1.5, 1.64, 0.1], [31.18, 0.8, 0.88, 0.1], [31.24, 0.3, 0.33, 0.1],
    ], HEAD),
  ], [
    softLoft('hat_band', 'gunmetal', [[28.1, 2.5, 2.74, 0.1], [28.15, 2.57, 2.81, 0.1], [28.85, 2.58, 2.82, 0.1], [28.9, 2.46, 2.7, 0.1]], HEAD),
    // A flat bow on the left.
    ...SIDES.map((side) => softBlob('hat_bow', 'gunmetal', [-2.62, 28.52, 0.1 + side * 0.5], [0.14, 0.36, 0.5])),
    softBlob('hat_knot', 'darkIron', [-2.7, 28.52, 0.1], [0.14, 0.3, 0.2]),
  ]);
}

function flatCap() {
  const crown = [
    [27.8, 2.42, 2.62, 0.1], [28.3, 2.62, 2.86, 0.02], [28.9, 2.9, 3.16, -0.08], [29.5, 2.72, 2.95, -0.05], [30, 2, 2.15, 0.05], [30.26, 1, 1.05, 0.1], [30.3, 0.3, 0.3, 0.1],
  ];
  return hat('flatcap', [
    softLoft('hat_crown', 'plain', crown, HEAD),
    softLoft('hat_edge', 'plainShade', [[27.74, 2.4, 2.6, 0.1], [27.8, 2.5, 2.7, 0.1], [28.22, 2.62, 2.84, 0.06], [28.28, 2.5, 2.7, 0.06]], HEAD),
    ...seams(crown.slice(1), Array.from({ length: 8 }, (_, i) => ((i + 0.5) / 8) * Math.PI * 2)),
    softBlob('hat_button', 'plainShade', [0, 30.32, 0.1], [0.36, 0.16, 0.36]),
    softBlob('hat_peak', 'plainShade', [0, 27.92, -2.75], [1.95, 0.17, 1.25], { rotation: [-13, 0, 0] }, 16),
  ], []);
}

function aviatorCap() {
  const crown = [[27.6, 2.5, 2.68, 0.12], [28.3, 2.5, 2.68, 0.12], [29, 2.24, 2.4, 0.16], [29.6, 1.62, 1.75, 0.2], [30, 0.85, 0.9, 0.2], [30.08, 0.3, 0.3, 0.2]];
  const stud = (x, y, z) => blob('hat_stud', 'gold', [x, y, z], 0.17, {}, 8);
  return hat('aviator', [
    softLoft('hat_crown', 'plain', crown, HEAD),
    // Around the back of the head, from ear to ear.
    softShell('hat_neck', 'plain', [
      [27.8, 2.5, 2.68, 0.12, 62, 298], [26.8, 2.52, 2.72, 0.14, 68, 292], [25.8, 2.5, 2.72, 0.16, 80, 280], [25.1, 2.42, 2.66, 0.18, 96, 264],
    ], { square: 2.2, sides: 20, thickness: 0.22 }),
    ...SIDES.map((side) =>
      softStrand('hat_flap', 'plain', [[side * 2.46, 27.5, -0.1], [side * 2.58, 26.3, -0.1], [side * 2.52, 25.1, -0.2], [side * 2.4, 24.1, -0.4], [side * 2.32, 23.7, -0.5]],
        [[1.15, 0.14], [1.1, 0.17], [0.9, 0.16], [0.42, 0.12], [0.12, 0.08]]),
    ),
    ...seams([...crown, [30.1, 0.01, 0.01, 0.2]], [0, Math.PI]),
    softLoft('hat_edge', 'plainShade', [[27.5, 2.46, 2.64, 0.12], [27.56, 2.58, 2.76, 0.12], [27.96, 2.6, 2.78, 0.12], [28.02, 2.48, 2.66, 0.12]], HEAD),
  ], [
    ...[-50, -25, 0, 25, 50].map((degrees) => {
      const turn = (degrees * Math.PI) / 180;
      return stud(Math.sin(turn) * 2.62, 27.76, 0.12 - Math.cos(turn) * 2.82);
    }),
    ...SIDES.flatMap((side) => [
      blob('hat_snap', 'gold', [side * 2.72, 26.2, -0.15], [0.14, 0.4, 0.4]),
      blob('hat_snap_middle', 'oldCopper', [side * 2.8, 26.2, -0.15], [0.13, 0.18, 0.18], {}, 8),
    ]),
  ]);
}

/** Pushed up on the forehead, so they look ahead and up. */
function goggles() {
  const strap = Array.from({ length: 17 }, (_, i) => {
    const turn = (i / 16) * Math.PI * 2;
    return [Math.sin(turn) * 2.5, 28 + Math.cos(turn) * 0.3, 0.2 - Math.cos(turn) * 2.68];
  });
  const lens = (side) => {
    const centre = [side * 0.98, 28.4, -2.45];
    /** A round piece from `start` to `end`, measured along where the goggles look. */
    const ring = (name, color, radius, start, end) => ({
      ...loft(name, color, [[start, radius - 0.06], [start + 0.05, radius], [end - 0.05, radius], [end, radius - 0.06]].map(([ahead, size]) => [centre[1] + ahead, size]), { x: centre[0], z: centre[2], sides: 14 }),
      origin: centre,
      rotation: [-70, 0, side * -8],
    });
    return [
      ring('hat_lens_cup', 'bronze', 0.82, -0.3, 0.45),
      ring('hat_lens_rim', 'brass', 0.94, 0.3, 0.62),
      ring('hat_lens_edge', 'boot', 0.72, 0.5, 0.67),
      ring('hat_lens', 'ninjaLens', 0.6, 0.5, 0.71),
    ];
  };
  return hat('goggles', [softStrand('hat_strap', 'plain', strap, [0.42, 0.1], { flat: true, steps: 1 })], [
    ...SIDES.flatMap(lens),
    box('hat_bridge', 'gold', [-0.3, 28.35, -2.95], [0.3, 28.68, -2.5]),
    ...SIDES.map((side) => box('hat_clip', 'gold', [side * 2.53 - 0.12, 27.56, -0.05], [side * 2.53 + 0.12, 28.46, 0.45])),
  ]);
}

/** Presses a crown together at the front, and lowers its middle. */
const pinch = (part) => ({
  ...part,
  points: part.points.map(([x, y, z]) => {
    const high = Math.max(0, Math.min(1, (y - 28.8) / 2));
    const ahead = Math.max(0, Math.min(1, (0.4 - z) / 2.2));
    return [x * (1 - 0.34 * high * ahead), y + 0.35 * high * ahead, z];
  }),
});

function fedora() {
  const brim = softLoft('hat_brim', 'plain', [
    [27.94, 2.2, 2.4, 0.1], [27.84, 3.8, 4.05, 0.1], [27.96, 3.98, 4.25, 0.1], [28.1, 3.8, 4.05, 0.1], [28.14, 2.2, 2.4, 0.1],
  ], HEAD);
  // The brim goes up at the sides and behind, and down over the eyes.
  const bent = curlSides(brim, 0.5, 4);
  const snapped = { ...bent, points: bent.points.map(([x, y, z]) => [x, y + (z < 0 ? -0.62 : 0.4) * (Math.abs(z) / 4.2) ** 2, z]) };
  return hat('fedora', [
    snapped,
    pinch(softLoft('hat_crown', 'plain', [
      [28, 2.48, 2.72, 0.1], [29.3, 2.4, 2.64, 0.1], [30.4, 2.2, 2.48, 0.12], [31, 1.94, 2.26, 0.14], [31.2, 1.6, 1.95, 0.14], [31.1, 1.2, 1.6, 0.14], [30.7, 0.45, 1, 0.14],
    ], HEAD)),
  ], [
    softLoft('hat_band', 'vest', [[28.06, 2.5, 2.74, 0.1], [28.12, 2.6, 2.84, 0.1], [28.95, 2.54, 2.78, 0.1], [29, 2.4, 2.64, 0.1]], HEAD),
    strand('hat_cord', 'gold', Array.from({ length: 25 }, (_, i) => {
      const turn = (i / 24) * Math.PI * 2;
      const bend = (value) => Math.sign(value) * Math.abs(value) ** (2 / HEAD.square);
      return [bend(Math.sin(turn)) * 2.56, 29, 0.1 - bend(Math.cos(turn)) * 2.8];
    }), 0.09, { steps: 1, sides: 5 }),
    // A bow and a little cog on the left.
    ...SIDES.map((side) => softBlob('hat_bow', 'vest', [-2.62, 28.55, 0.1 + side * 0.45], [0.14, 0.38, 0.46])),
    ...gear('brass', [-2.8, 28.55, 0.1], 0.42, 0.2, 8),
  ]);
}

/** The people around the open field have it as a hat. For the player it is a part of the hooded coat. */
export function hood() {
  return hat('hood', [
    softShell('hood', 'plain', [[22.2, 2.9, 2.5, 0.3, 34, 326], [23.6, 2.6, 2.5, 0.3, 40, 320], [26, 2.7, 2.9, 0.3, 46, 314], [28, 2.66, 2.95, 0.3, 40, 320], [28.8, 2.5, 2.75, 0.3, 14, 346]], { square: 2.2, sides: 20 }),
    softLoft('hood_top', 'plain', [[28.6, 2.55, 2.8, 0.3], [29.6, 2.1, 2.4, 0.4], [30.4, 1.2, 1.5, 0.7], [30.8, 0.4, 0.6, 1.1]], HEAD),
  ], []);
}

export function furHat() {
  return hat('furhat', [
    softLoft('hat_crown', 'plain', [[28.6, 2.5, 2.7, 0.1], [30, 2.5, 2.7, 0.1], [30.8, 1.9, 2.05, 0.1], [31, 0.9, 1, 0.1]], HEAD),
  ], [
    softLoft('hat_fur', 'shirt', [[27.5, 2.5, 2.7, 0.1], [27.8, 3.05, 3.25, 0.1], [28.9, 3.1, 3.3, 0.1], [29.2, 2.5, 2.7, 0.1]], HEAD),
    ...SIDES.map((side) => softBlob('hat_flap', 'shirt', [side * 2.55, 26.2, 0.2], [0.42, 1.7, 1.1])),
  ]);
}

export function rainHat() {
  return hat('rainhat', [
    softLoft('hat_brim', 'plain', [[28.2, 2.4, 2.6, 0.1], [27, 3.7, 4.3, 0.6], [26.9, 3.85, 4.5, 0.65], [28.3, 2.65, 2.85, 0.1]], HEAD),
    softLoft('hat_crown', 'plain', [[28, 2.6, 2.8, 0.1], [29.4, 2.4, 2.6, 0.1], [30.4, 1.6, 1.75, 0.1], [30.7, 0.6, 0.7, 0.1]], HEAD),
  ], []);
}

export function captainHat() {
  return hat('captain', [
    softLoft('hat_crown', 'plain', [[28.4, 2.55, 2.75, 0.1], [29.4, 3.1, 3.3, 0], [30, 3.15, 3.35, 0], [30.4, 2.5, 2.7, 0.1], [30.5, 1.2, 1.3, 0.1]], HEAD),
  ], [
    softLoft('hat_band', 'eye', [[27.8, 2.5, 2.7, 0.1], [27.95, 2.62, 2.82, 0.1], [28.7, 2.68, 2.88, 0.1]], HEAD),
    softBlob('hat_peak', 'eye', [0, 27.9, -2.7], [1.95, 0.17, 1.2], { rotation: [-14, 0, 0] }, 16),
    blob('hat_badge', 'gold', [0, 29, -3.1], [0.6, 0.55, 0.25]),
    softStrand('hat_cord', 'gold', [[-2.2, 28.2, -1.7], [0, 28.25, -2.95], [2.2, 28.2, -1.7]], 0.14),
  ]);
}

// The hats that only the player has.

/** The brim is folded up to three points. */
function tricorn() {
  const fold = (part) => ({
    ...part,
    points: part.points.map(([x, y, z]) => {
      const [out, turn] = [Math.hypot(x, z), Math.atan2(x, -z)];
      if (out < 2.75) return [x, y, z];
      // It stays low at the three points, and stands up between them.
      const up = ((1 - Math.cos(turn * 3)) / 2) ** 0.8;
      const reach = Math.min(1, (out - 2.75) / 1.6);
      const inwards = 1 - 0.3 * up * reach + 0.12 * (1 - up) * reach;
      return [x * inwards, y + 2.1 * up * reach + 0.25 * reach, z * inwards];
    }),
  });
  const brim = (name, color, out, thick) =>
    fold(softLoft(name, color, [[28, 2.3, 2.5, 0.1], [27.9, 3.1, 3.3, 0.1], [27.9, 3.7, 3.9, 0.1], [27.95, out, out + 0.2, 0.1], [28.02 + thick, out, out + 0.2, 0.1], [28.1 + thick, 3.6, 3.8, 0.1], [28.14, 2.3, 2.5, 0.1]], { ...HEAD, sides: 36 }));
  return hat('tricorn', [
    brim('hat_brim', 'plain', 4.35, 0),
    softLoft('hat_crown', 'plain', [[28, 2.48, 2.72, 0.1], [29.2, 2.4, 2.62, 0.1], [30.2, 2.05, 2.25, 0.1], [30.7, 1.3, 1.45, 0.1], [30.8, 0.4, 0.45, 0.1]], HEAD),
  ], [
    // Brass along the edge.
    fold(strand('hat_edge', 'gold', Array.from({ length: 49 }, (_, i) => {
      const turn = (i / 48) * Math.PI * 2;
      const bend = (value) => Math.sign(value) * Math.abs(value) ** (2 / HEAD.square);
      return [bend(Math.sin(turn)) * 4.38, 28, 0.1 - bend(Math.cos(turn)) * 4.58];
    }), 0.13, { steps: 1, sides: 5 })),
    ...gear('brass', [2.75, 29.5, -1.7], 0.6, 0.24, 8),
    softStrand('hat_feather', 'red', [[2.6, 29.3, -1.2], [3.1, 30.6, 0], [3.1, 31.3, 1.7], [2.6, 31, 3.4]], [[0.2, 0.1], [0.6, 0.12], [0.62, 0.12], [0.08, 0.06]]),
  ]);
}

function wideHat() {
  return hat('widehat', [
    softLoft('hat_brim', 'plain', [[27.94, 2.2, 2.4, 0.1], [27.8, 4.9, 5.1, 0.1], [27.92, 5.12, 5.32, 0.1], [28.06, 4.9, 5.1, 0.1], [28.14, 2.2, 2.4, 0.1]], { ...HEAD, sides: 28 }),
    softLoft('hat_crown', 'plain', [[28, 2.48, 2.72, 0.1], [29.4, 2.42, 2.66, 0.1], [30.3, 2.32, 2.54, 0.1], [30.55, 2.05, 2.25, 0.1], [30.6, 1, 1.1, 0.1]], HEAD),
  ], [
    softLoft('hat_band', 'strap', [[28.08, 2.5, 2.74, 0.1], [28.14, 2.59, 2.83, 0.1], [28.75, 2.57, 2.81, 0.1], [28.8, 2.42, 2.66, 0.1]], HEAD),
    box('hat_buckle', 'gold', [-0.5, 28.02, -2.98], [0.5, 28.88, -2.66]),
    box('hat_buckle_hole', 'boot', [-0.26, 28.22, -3.03], [0.26, 28.66, -2.7]),
  ]);
}

/** A helmet with its visor up, and a large feather. */
function plumedHelmet() {
  return hat('plumed', [
    loft('hat_dome', 'plain', [[27.5, 2.62, 2.84, 0.1], [28.6, 2.68, 2.9, 0.1], [29.8, 2.24, 2.46, 0.1], [30.7, 1.3, 1.45, 0.1], [31, 0.4, 0.45, 0.1]], HEAD),
    shell('hat_neck', 'plain', [[27.7, 2.62, 2.84, 0.1, 62, 298], [26, 2.62, 2.86, 0.16, 74, 286], [24.6, 2.75, 3.1, 0.3, 92, 268]], { square: 2.2, sides: 18, thickness: 0.24 }),
    // The visor, pushed up on the forehead.
    shell('hat_visor', 'plainShade', [[28, 2.86, 3.1, 0.06, -74, 74], [28.8, 2.98, 3.5, 0, -74, 74], [29.7, 2.7, 3.2, 0.1, -70, 70], [30.1, 2.4, 2.75, 0.1, -64, 64]], { square: 2, sides: 16, thickness: 0.22 }),
  ], [
    loft('hat_rim', 'gold', [[27.36, 2.62, 2.84, 0.1], [27.45, 2.78, 3, 0.1], [27.85, 2.78, 3, 0.1], [27.95, 2.62, 2.84, 0.1]], HEAD),
    ...[-34, -17, 0, 17, 34].map((degrees) => {
      const turn = (degrees * Math.PI) / 180;
      return box('hat_slit', 'gunmetal', [Math.sin(turn) * 2.98 - 0.09, 28.5, -Math.cos(turn) * 3.52 - 0.02], [Math.sin(turn) * 2.98 + 0.09, 29.3, -Math.cos(turn) * 3.52 + 0.3]);
    }),
    ...SIDES.map((side) => blob('hat_hinge', 'gold', [side * 2.86, 28.5, 0.1], [0.24, 0.46, 0.46], {}, 10)),
    blob('hat_socket', 'gold', [0, 31, 0.3], [0.4, 0.4, 0.4], {}, 8),
    softStrand('hat_plume', 'red', [[0, 31, 0.3], [0, 32.8, 0.7], [0, 33.4, 2.3], [0, 32, 4], [0, 29.4, 4.7], [0, 27.2, 4.6]], [[0.3, 0.3], [0.62, 0.6], [0.8, 0.8], [0.85, 0.82], [0.66, 0.6], [0.08, 0.08]], { around: [0, -9] }),
    ...[[33.2, 1.1, 0.4], [33.1, 3, 0.55], [31, 4.6, 0.6]].flatMap(([y, z, size]) => SIDES.map((side) => softBlob('hat_plume_side', 'crownRed', [side * 0.5, y, z], [size, size * 0.8, size], {}, 7))),
  ]);
}

/** Held by a clip, at an angle on top of the hair. */
function smallTopHat() {
  const centre = [0.95, 29.1, -0.35];
  const turned = { rotation: [-8, 0, -15] };
  const round = (name, color, levels) => ({ ...softLoft(name, color, levels.map(([y, size]) => [centre[1] + y, size]), { x: centre[0], z: centre[2], sides: 18 }), origin: centre, ...turned });
  return hat('smalltophat', [
    round('hat_brim', 'plain', [[0.1, 1.2], [0.08, 1.85], [0.16, 1.95], [0.26, 1.85], [0.28, 1.2]]),
    round('hat_crown', 'plain', [[0.1, 1.22], [1, 1.16], [1.9, 1.32], [2, 1.24], [1.96, 0.5]]),
  ], [
    round('hat_band', 'red', [[0.3, 1.2], [0.34, 1.28], [0.78, 1.25], [0.82, 1.12]]),
    ...gear('brass', [centre[0] - 0.15, centre[1] + 0.75, centre[2] - 1.35], 0.5, 0.2, 8, 'z'),
    softStrand('hat_feather', 'glove', [[2.1, 29.3, -0.2], [2.9, 30.7, 0.3], [3.1, 31.9, 1.2]], [[0.14, 0.08], [0.42, 0.1], [0.06, 0.05]]),
  ]);
}

/** Two horns of cloth with bells, one in the colour of the hat. */
function jesterCap() {
  const horn = (side, color) => softStrand('hat_horn', color, [[side * 0.9, 29, 0.1], [side * 2.3, 30.9, 0.1], [side * 4, 30.8, 0], [side * 4.9, 29, -0.2], [side * 4.9, 27.7, -0.3]], [[1.5, 1.7], [1.25, 1.3], [0.9, 0.9], [0.5, 0.5], [0.12, 0.12]], { around: [0, -30] });
  const half = (side, color) =>
    softShell('hat_half', color, [[27.7, 2.52, 2.74, 0.12, 0, side * 180], [28.6, 2.54, 2.76, 0.12, 0, side * 180], [29.6, 2, 2.2, 0.15, 0, side * 180], [30.4, 1, 1.1, 0.2, 0, side * 180], [30.55, 0.35, 0.4, 0.2, 0, side * 180]], { square: 2.2, sides: 14, thickness: 0.34 });
  return hat('jestercap', [half(-1, 'plain'), horn(-1, 'plain'), softStrand('hat_horn', 'plain', [[0, 29.4, 0.8], [0, 31, 2], [0, 30.6, 3.7], [0, 28.6, 4.6]], [[1.3, 1.1], [1.15, 1], [0.7, 0.7], [0.12, 0.12]], { around: [-9, 0] })], [
    half(1, 'red'),
    horn(1, 'red'),
    softLoft('hat_edge', 'canvas', [[27.44, 2.46, 2.66, 0.12], [27.5, 2.66, 2.88, 0.12], [28.1, 2.68, 2.9, 0.12], [28.16, 2.5, 2.7, 0.12]], HEAD),
    ...[[-4.9, 27.4, -0.3], [4.9, 27.4, -0.3], [0, 28.3, 4.7]].map((at) => blob('hat_bell', 'brass', at, 0.46, {}, 10)),
  ]);
}

/** A stiff helmet against the sun. */
function explorerHelmet() {
  const crown = [[28, 2.56, 2.8, 0.1], [29.2, 2.54, 2.78, 0.12], [30.2, 2.12, 2.34, 0.14], [30.9, 1.3, 1.44, 0.15], [31.15, 0.4, 0.45, 0.15]];
  const brim = softLoft('hat_brim', 'plain', [[28.1, 2.3, 2.5, 0.1], [27.5, 3.5, 3.95, 0.15], [27.52, 3.66, 4.12, 0.15], [27.72, 3.5, 3.95, 0.15], [28.4, 2.5, 2.7, 0.1]], { ...HEAD, sides: 24 });
  return hat('explorer', [brim, softLoft('hat_crown', 'plain', crown, HEAD), ...seams(crown, [0, 1, 2, 3, 4, 5].map((i) => (i / 6) * Math.PI * 2))], [
    softLoft('hat_band', 'strap', [[28.2, 2.56, 2.8, 0.1], [28.26, 2.68, 2.92, 0.1], [28.9, 2.66, 2.9, 0.12], [28.96, 2.5, 2.72, 0.12]], HEAD),
    blob('hat_top', 'gold', [0, 31.15, 0.15], [0.36, 0.26, 0.36], {}, 8),
    ...SIDES.map((side) => softBlob('hat_goggle_strap', 'boot', [side * 2.62, 28.6, 0.1], [0.14, 0.34, 0.6], {}, 8)),
  ]);
}

/** A helmet with a lamp. */
function minerHelmet() {
  return hat('miner', [
    loft('hat_dome', 'plain', [[27.8, 2.6, 2.84, 0.1], [28.8, 2.58, 2.82, 0.1], [29.9, 2.1, 2.3, 0.1], [30.6, 1.2, 1.32, 0.1], [30.8, 0.4, 0.44, 0.1]], HEAD),
    loft('hat_brim', 'plainShade', [[27.7, 2.4, 2.6, 0.05], [27.62, 3.05, 3.5, -0.05], [27.72, 3.16, 3.62, -0.05], [27.86, 3.05, 3.5, -0.05], [28, 2.5, 2.7, 0.05]], { ...HEAD, sides: 24 }),
    strand('hat_ridge', 'plainShade', [[0, 28.3, -2.72], [0, 29.9, -2.2], [0, 30.86, 0.1], [0, 29.9, 2.4], [0, 28.3, 2.94]], [0.34, 0.2], { flat: true, around: [0, -40] }),
  ], [
    box('hat_lamp_foot', 'gunmetal', [-0.5, 28.6, -3.05], [0.5, 29.5, -2.4]),
    drum('hat_lamp', 'brass', 'z', [0, 29.1, -3.3], 0.92, 0.8),
    torus('hat_lamp_ring', 'gold', 'z', [0, 29.1, -3.68], 0.8, 0.14, 0.14, { sides: 16 }),
    blob('glow_hat_lamp', 'inspectorLight', [0, 29.1, -3.66], [0.68, 0.68, 0.2], {}, 12),
    strand('hat_lamp_pipe', 'copper', [[0.7, 28.9, -3.1], [1.9, 28.6, -2.5], [2.7, 28.3, -0.6], [2.6, 28.3, 0.9]], 0.13),
    drum('hat_tank', 'copper', 'z', [2.62, 28.5, 1.1], 0.42, 1.1),
  ]);
}

/** The hats that everybody can have. */
export const hats = () => [topHat(), bowler(), flatCap(), aviatorCap(), goggles()];

export const playerHats = () => [
  ...hats(), fedora(), tricorn(), wideHat(), plumedHelmet(), smallTopHat(), jesterCap(), explorerHelmet(), minerHelmet(), rainHat(), captainHat(), furHat(), hood(),
];
