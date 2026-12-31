// The steam revolver after a picture, with its coins and the pouch for them: an engraved barrel of brass with copper rings,
// a copper cylinder, a pressure gauge, cogs, and a grip of dark red wood.
// Measurements are in Blockbench units: 16 units are 1 metre.
// It points towards -Z, with the middle of the hand at the centre. x is right, y is up.
// The game moves the groups, so their names and pivots have to stay.
import { blob, drum, solid, strand } from './round-shapes.mjs';
import { box, group } from './shapes.mjs';
import { band, toothed, turned } from './weapon-shapes.mjs';

const SIDES = [-1, 1];
const TAU = Math.PI * 2;
const circle = (count, radius, start = 0) =>
  Array.from({ length: count }, (_, i) => [Math.cos(start + (i / count) * TAU) * radius, Math.sin(start + (i / count) * TAU) * radius]);

/** A strand in the plane that you see from the side. `sizes` are half the width, or [half width, half thickness]. */
function bent(name, color, points, sizes, options = {}) {
  const swapped = Array.isArray(sizes) ? sizes.map((size) => (Array.isArray(size) ? size.toReversed() : size)) : sizes;
  return strand(name, color, points, swapped, { around: [999, 0], ...options });
}

/** A plate with soft edges, seen from the side. `outline` goes around it: [z, y]. It has to bulge everywhere. */
function plate(name, color, outline, half, { x = 0, soft = 0.12 } = {}) {
  const middle = [0, 1].map((i) => outline.reduce((sum, point) => sum + point[i], 0) / outline.length);
  const ring = (at, inset) =>
    outline.map(([z, y]) => {
      const [dz, dy] = [middle[0] - z, middle[1] - y];
      const length = Math.hypot(dz, dy) || 1;
      return [x + at, y + (dy / length) * inset, z + (dz / length) * inset];
    });
  return solid(name, color, [ring(-half, soft), ring(-half + soft, 0), ring(half - soft, 0), ring(half, soft)]);
}

/** An engraved curl on something. `surface` tells how far to the side it is at a height. It winds inwards. */
function curl(color, side, surface, [z, y], radius, startDegrees, direction, thick = 0.045) {
  const steps = 11;
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const angle = ((startDegrees + direction * i * 48) * Math.PI) / 180;
    const reach = radius * (1 - (0.8 * i) / steps);
    const up = y + Math.sin(angle) * reach;
    return [side * surface(up), up, z + Math.cos(angle) * reach];
  });
  return bent('curl', color, points, thick, { sides: 5, steps: 1 });
}

/** The axis of the cylinder, and of the barrel, which is in line with the chamber on top. */
const CYLINDER = [0, 2.3];
const CHAMBER_REACH = 0.76;
const BARREL = [0, CYLINDER[1] + CHAMBER_REACH];
const BARREL_RADIUS = 0.72;
const onBarrel = (y) => Math.sqrt(Math.max(0, (BARREL_RADIUS + 0.02) ** 2 - (y - BARREL[1]) ** 2));

/** The way of the grip, from its top to its end: [y, z] of a curve with three points. */
const GRIP = [[1.5, -0.7], [-0.6, -0.1], [-3.1, 2.2]];
/** [place on that way, half width, half depth]. */
const GRIP_SIZES = [[0, 0.6, 0.86], [0.18, 0.62, 0.84], [0.36, 0.58, 0.8], [0.6, 0.64, 0.92], [0.84, 0.72, 1.1], [0.96, 0.68, 1.06], [1, 0.46, 0.8]];

/** The middle of the grip at a place on its way, the direction there, and its size. */
function gripAt(t) {
  const [a, b, c] = GRIP;
  const point = [0, 1].map((i) => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * b[i] + t * t * c[i]);
  const way = [0, 1].map((i) => (1 - t) * (b[i] - a[i]) + t * (c[i] - b[i]));
  const length = Math.hypot(...way);
  const after = Math.max(1, GRIP_SIZES.findIndex(([at]) => at >= t));
  const [from, to] = [GRIP_SIZES[after - 1], GRIP_SIZES[after]];
  const share = (t - from[0]) / (to[0] - from[0]);
  const [wide, deep] = [1, 2].map((i) => from[i] + (to[i] - from[i]) * share);
  // Across the way, towards the back.
  return { point, across: [-way[1] / length, way[0] / length].map((value) => -value), wide, deep };
}

/** A point on the side of the grip. `s` goes from -1 (front) to 1 (back). */
function onGrip(side, t, s, out = 0) {
  const { point, across, wide, deep } = gripAt(t);
  const back = across[1] > 0 ? 1 : -1;
  return [side * (wide * (1 - Math.abs(s) ** 2.4) ** (1 / 2.4) + out), point[0] + across[0] * s * deep * back, point[1] + across[1] * s * deep * back];
}

/** The grip of red wood, with a pattern cut into its sides, a diamond, and a golden skull. */
function gripParts() {
  const rings = Array.from({ length: 15 }, (_, i) => {
    const t = i / 14;
    const { point, across, wide, deep } = gripAt(t);
    return circle(16, 1, Math.PI / 16).map(([a, b]) => {
      const bend = (value) => Math.sign(value) * Math.abs(value) ** (2 / 2.4);
      return [bend(a) * wide, point[0] + across[0] * bend(b) * deep, point[1] + across[1] * bend(b) * deep];
    });
  });
  const line = (side, from, to) =>
    bent('matte_cut', 'rosewoodDark', [0, 0.25, 0.5, 0.75, 1].map((share) => onGrip(side, from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, 0.005)), 0.032, { sides: 5, steps: 1 });
  /** Slanted lines in a field on the side, cut off at its edges. */
  const [top, bottom, edge] = [0.42, 0.86, 0.62];
  const slanted = (side, direction) =>
    Array.from({ length: 11 }, (_, i) => {
      const middle = top - 0.16 + i * 0.076;
      const at = (s) => middle + direction * s * 0.21;
      const cut = (s) => {
        const t = Math.min(bottom, Math.max(top, at(s)));
        return [t, Math.min(edge, Math.max(-edge, ((t - middle) * direction) / 0.21))];
      };
      const [from, to] = [cut(-edge), cut(edge)];
      return Math.abs(from[1] - to[1]) > 0.12 ? [line(side, from, to)] : [];
    }).flat();
  return [
    solid('matte_grip', 'rosewood', rings),
    // The golden strap along its back.
    bent('grip_strap', 'agedBrass', [0.02, 0.2, 0.4, 0.6, 0.8, 0.94].map((t) => onGrip(1, t, 1).map((value, axis) => (axis === 0 ? 0 : value))), [0.26, 0.07], { sides: 8, steps: 2, flat: true, around: [0, -999] }),
    ...SIDES.flatMap((side) => {
      const [, y, z] = onGrip(side, 0.64, 0);
      const x = Math.abs(onGrip(side, 0.64, 0)[0]);
      const diamond = (name, color, size, out) =>
        solid(name, color, [x - 0.12, x + out].map((at) => [[-0.42, 0], [0, 0.62], [0.42, 0], [0, -0.62]].map(([a, b]) => [side * at, y + b * size * 0.88 - a * size * 0.47, z - a * size * 0.88 - b * size * 0.47])));
      const field = [[top, -edge], [top, edge], [bottom, edge], [bottom, -edge], [top, -edge]];
      return [
        ...slanted(side, 1),
        ...slanted(side, -1),
        ...field.slice(1).map((corner, i) => line(side, field[i], corner)),
        diamond('diamond', 'swordEdge', 1, 0.05),
        diamond('matte_diamond', 'rosewoodDark', 0.62, 0.075),
        drum('screw', 'swordEdge', 'x', [side * (x + 0.04), y, z], 0.13, 0.14),
        ...skull(side, onGrip(side, 0.17, 0)),
      ];
    }),
  ];
}

/** A golden coin with a skull in the wood. */
function skull(side, [x, y, z]) {
  const at = (out, up, back) => [x + side * out, y + up, z + back];
  return [
    drum('medal', 'swordGold', 'x', at(-0.02, 0, 0), 0.47, 0.18),
    drum('medal_ground', 'agedBrass', 'x', at(0.02, 0, 0), 0.38, 0.14),
    blob('skull', 'swordEdge', at(0.08, 0.06, 0), [0.1, 0.23, 0.23]),
    box('skull_jaw', 'swordEdge', at(side > 0 ? 0 : 0.14, -0.27, -0.11).map((value) => value), at(side > 0 ? 0.14 : 0, -0.08, 0.11)),
    ...SIDES.map((which) => blob('matte_socket', 'eye', at(0.15, 0.04, which * 0.095), [0.05, 0.07, 0.062], undefined, 6)),
    blob('matte_socket', 'eye', at(0.16, -0.08, 0), [0.04, 0.045, 0.03], undefined, 6),
    ...[-0.045, 0.045].map((back) => box('matte_teeth', 'eye', at(side > 0 ? 0.1 : 0.155, -0.27, back - 0.012), at(side > 0 ? 0.155 : 0.1, -0.16, back + 0.012))),
  ];
}

/** The frame around the cylinder, full of engraved curls. */
function frameParts() {
  const back = [[-2.55, 3.72], [-1.5, 3.72], [-0.75, 3.3], [-0.05, 2.5], [0.3, 1.75], [0.05, 1.25], [-0.9, 0.85], [-2.55, 0.62]];
  const side = () => 0.8;
  return [
    plate('frame', 'antiqueDark', back, 0.78),
    plate('frame_low', 'antiqueDark', [[-5.75, 1], [-2.3, 1], [-2.3, 0.5], [-3, 0.42], [-5.4, 0.55], [-5.75, 0.75]], 0.6),
    plate('frame_strap', 'antiqueDark', [[-5.75, 3.95], [-1.7, 3.95], [-1.4, 3.6], [-5.75, 3.6]], 0.46, { soft: 0.08 }),
    plate('frame_front', 'antiqueDark', [[-5.85, 3.9], [-5.3, 3.9], [-5.3, 0.62], [-5.85, 0.72]], 0.72),
    // The round shield behind the cylinder.
    turned('shield', 'agedBrass', 'z', CYLINDER, [[-2.62, 1.22], [-2.5, 1.3], [-2.2, 1.24], [-2, 0.9]], { sides: 20 }),
    ...SIDES.flatMap((which) => [
      curl('gold', which, side, [-1.75, 1.55], 0.48, 100, 1),
      curl('gold', which, side, [-0.62, 1.68], 0.42, 80, -1),
      curl('gold', which, side, [-2.15, 1.05], 0.24, 200, -1),
      bent('curl', 'gold', [[-2.3, 1.95], [-1.7, 2.1], [-1, 2.2], [-0.35, 2.05]].map(([z, y]) => [which * 0.8, y, z]), 0.045, { sides: 5 }),
      ...[-4.9, -4.1, -3.3].map((z, i) => curl('gold', which, () => 0.62, [z, 0.76], 0.17, 90, i % 2 ? 1 : -1, 0.035)),
      ...[[-2.25, 3.35], [-0.35, 1.45], [-2.3, 0.82]].map(([z, y]) => blob('screw', 'steel', [which * 0.8, y, z], [0.07, 0.15, 0.15], undefined, 8)),
      ...[1.4, 3.3].map((y) => blob('screw', 'steel', [which * 0.74, y, -5.58], [0.06, 0.13, 0.13], undefined, 8)),
      // The large cog at the back of the cylinder.
      group(which < 0 ? 'cog_left' : 'cog_right', [which * 0.92, 2.72, -1.55], toothed('swordGold', 'swordCopper', 'x', [which * 0.92, 2.72, -1.55], 0.72, 0.22, 12)),
    ]),
    // The guard around the trigger.
    bent('guard', 'swordGold', [[0, 0.62, -3.75], [0, -0.35, -3.72], [0, -1.05, -3.05], [0, -1.12, -2.1], [0, -0.55, -1.3], [0, 0.35, -1]], [[0.3, 0.13], [0.26, 0.12], [0.28, 0.12], [0.28, 0.12], [0.24, 0.12], [0.26, 0.13]], { sides: 8, steps: 4 }),
    group('trigger', [0, 0.6, -2.3], [
      bent('trigger', 'steel', [[0, 0.75, -2.35], [0, 0.2, -2.55], [0, -0.25, -2.45], [0, -0.68, -2.68]], [[0.15, 0.24], [0.15, 0.2], [0.14, 0.15], [0.11, 0.07]], { sides: 8, steps: 3 }),
    ]),
    // The hammer. It bends back like a tail.
    group('cock', [0, 2.6, -1.1], [
      bent('cock', 'swordCopper', [[0, 2.5, -1.15], [0, 3.4, -1.1], [0, 4.05, -0.75], [0, 4.45, -0.2], [0, 4.4, 0.2]], [[0.24, 0.42], [0.22, 0.34], [0.2, 0.22], [0.26, 0.13], [0.2, 0.07]], { sides: 8, steps: 3 }),
      blob('cock_nose', 'steel', [0, 3.35, -1.5], [0.14, 0.15, 0.26], undefined, 8),
      drum('cock_pin', 'swordGold', 'x', [0, 2.6, -1.1], 0.2, 1.72),
    ]),
  ];
}

/** Six chambers of copper around an axle. The game turns them, and swings them out to the left to reload. */
function cylinderParts() {
  const [x, y] = CYLINDER;
  const chambers = circle(6, CHAMBER_REACH, Math.PI / 2).map(([a, b]) => [x + a, y + b]);
  return group('crane', [-0.45, 0.95, -5.2], [
    bent('crane_arm', 'steel', [[-0.45, 0.95, -5.24], [-0.3, 1.6, -5.24], [0, 2.3, -5.24]], [0.16, 0.18, 0.2], { sides: 6, around: [0, 999] }),
    group('cylinder', [x, y, -4], [
      turned('core', 'gunmetal', 'z', CYLINDER, [[-5.1, 0.7], [-5, 0.86], [-3, 0.86], [-2.9, 0.7]], { sides: 18 }),
      ...chambers.map((at) => turned('chamber', 'swordCopper', 'z', at, [[-5.16, 0.3], [-5.02, 0.41], [-4.7, 0.47], [-3.3, 0.47], [-3, 0.42], [-2.84, 0.4]], { sides: 12 })),
      ...chambers.map((at) => drum('matte_hole', 'eye', 'z', [...at, -5.17], 0.24, 0.05)),
      band('cylinder_band', 'swordGold', 'z', CYLINDER, -3.05, 0.16, 1.27, 1.27, { sides: 24 }),
      band('cylinder_band', 'swordGold', 'z', CYLINDER, -4.62, 0.07, 1.25, 1.25, { sides: 24 }),
      ...circle(6, 1.24, Math.PI / 2 + Math.PI / 6).map(([a, b]) => blob('cylinder_stud', 'steel', [x + a * 0.92, y + b * 0.92, -3.9], [0.13, 0.13, 0.42], undefined, 6)),
      turned('axle', 'swordGold', 'z', CYLINDER, [[-5.3, 0.16], [-5.2, 0.24], [-2.75, 0.24], [-2.7, 0.18]], { sides: 10 }),
      // What you see of the six rounds from behind.
      ...chambers.map((at, i) =>
        group(`round_${i + 1}`, [...at, -3], [
          turned('round', 'swordGold', 'z', at, [[-4.6, 0.12], [-4.3, 0.26], [-3.9, 0.31], [-2.86, 0.31], [-2.84, 0.38], [-2.72, 0.38], [-2.7, 0.3]], { sides: 10 }),
          drum('round_cap', 'swordCopper', 'z', [...at, -2.7], 0.13, 0.05),
        ]),
      ),
    ]),
  ]);
}

/** Turns a point around the middle of the gauge, so that its face looks up, back and to the right. */
const GAUGE = [0.12, 5.28, -5.15];
export const GAUGE_FACE = [0.55, 0.5, 0.67].map((value) => value / Math.hypot(0.55, 0.5, 0.67));
function towardsFace([a, b, out]) {
  const [nx, ny, nz] = GAUGE_FACE;
  const flat = Math.hypot(nx, nz);
  const right = [nz / flat, 0, -nx / flat];
  const up = [-(ny * nx) / flat, flat, -(ny * nz) / flat];
  return GAUGE.map((value, axis) => value + right[axis] * a + up[axis] * b + GAUGE_FACE[axis] * out);
}

/** The pressure gauge with its pipe, and two cogs on top of the frame. */
function gaugeParts() {
  const lathe = (name, color, profile, sides = 18) => solid(name, color, profile.map(([out, radius]) => circle(sides, radius).map(([a, b]) => towardsFace([a, b, out]))));
  const flat = (name, color, points, out) => solid(name, color, [out - 0.02, out + 0.02].map((at) => points.map(([a, b]) => towardsFace([a, b, at]))));
  return [
    lathe('gauge', 'swordCopper', [[-0.42, 0.5], [-0.34, 0.74], [-0.05, 0.86], [0.14, 0.9]]),
    strand('gauge_ring', 'swordGold', Array.from({ length: 25 }, (_, i) => towardsFace([Math.cos((i / 24) * TAU) * 0.88, Math.sin((i / 24) * TAU) * 0.88, 0.22])), 0.11, { sides: 7, steps: 1, around: [GAUGE[0] + 60 * GAUGE_FACE[0], GAUGE[2] + 60 * GAUGE_FACE[2]] }),
    lathe('matte_dial', 'white', [[0.1, 0.8], [0.2, 0.8]]),
    ...Array.from({ length: 9 }, (_, i) => {
      const angle = ((225 - i * 33.75) * Math.PI) / 180;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      return flat('matte_mark', i > 6 ? 'red' : 'eye', [[0.52, -0.025], [0.66, -0.025], [0.66, 0.025], [0.52, 0.025]].map(([r, w]) => [c * r - s * w, s * r + c * w]), 0.21);
    }),
    group('needle', towardsFace([0, 0, 0.22]), [
      flat('matte_needle', 'eye', [[-0.05, -0.16], [0.05, -0.16], [0.02, 0.56], [-0.02, 0.56]], 0.25),
      lathe('needle_hub', 'swordCopper', [[0.2, 0.09], [0.31, 0.09]], 8),
    ]),
    // The pipe goes from the frame up to the gauge, and in a loop ahead to the barrel.
    bent('pipe', 'copper', [[0, 3.8, -3.75], [0, 4.45, -3.8], [0, 4.8, -4.15], [0, 4.95, -4.6]], 0.15, { sides: 8, steps: 4 }),
    bent('pipe', 'copper', [[0, 4.95, -5.75], [0, 4.95, -6.3], [0, 4.7, -6.75], [0, 4.25, -6.75], [0, 4.02, -6.4], [0, 3.95, -5.7]], 0.17, { sides: 8, steps: 4 }),
    turned('gauge_foot', 'swordCopper', 'y', [0, -5.15], [[3.85, 0.42], [4, 0.44], [4.15, 0.24], [4.6, 0.24]], { sides: 10 }),
    ...[[0, 4.72, -6.72], [0, 4.92, -5.95]].map((at) => blob('pipe_joint', 'swordGold', at, 0.25, undefined, 8)),
    turned('pipe_nut', 'swordGold', 'y', [0, -3.75], [[3.9, 0.3], [3.96, 0.34], [4.14, 0.34], [4.2, 0.3]], { sides: 6 }),
    group('cog_top', [0, 4.62, -2.55], toothed('swordGold', 'swordCopper', 'x', [0, 4.62, -2.55], 0.74, 0.2, 13)),
    group('cog_small', [0.02, 4.32, -3.36], toothed('swordGold', 'iron', 'x', [0.02, 4.32, -3.36], 0.46, 0.18, 9)),
    ...SIDES.map((side) => plate('cog_holder', 'agedBrass', [[-2.9, 3.85], [-2.2, 3.85], [-2.38, 4.72], [-2.72, 4.72]], 0.05, { x: side * 0.2, soft: 0.02 })),
    // The sight at the back, a small screw.
    ...SIDES.map((side) => plate('sight_back', 'steel', [[-1.95, 3.9], [-1.55, 3.9], [-1.62, 4.22], [-1.88, 4.22]], 0.09, { x: side * 0.2, soft: 0.03 })),
  ];
}

/** The long barrel, with a rail with slots on top and a tube below. */
function barrelParts() {
  const at = BARREL;
  const low = [0, 1.72];
  return [
    turned('barrel', 'antiqueBrass', 'z', at, [[-10.7, BARREL_RADIUS - 0.08], [-10.5, BARREL_RADIUS], [-6.1, BARREL_RADIUS], [-5.8, BARREL_RADIUS + 0.12], [-5.5, BARREL_RADIUS + 0.12]], { sides: 20 }),
    band('barrel_ring', 'swordCopper', 'z', at, -6.12, 0.12, 0.83, 0.83, { sides: 20 }),
    turned('muzzle', 'steel', 'z', at, [[-11.36, 0.5], [-11.3, 0.58], [-11.1, 0.62], [-10.6, 0.64]], { sides: 18 }),
    drum('matte_bore', 'eye', 'z', [...at, -11.36], 0.38, 0.06),
    // Three rings of copper that go around the tube as well.
    ...[-9.35, -9.95, -10.55].flatMap((z) => [
      band('copper_ring', 'swordCopper', 'z', at, z, 0.2, 0.93, 0.93, { sides: 20 }),
      band('copper_ring', 'swordCopper', 'z', low, z, 0.2, 0.52, 0.52, { sides: 14 }),
      ...SIDES.map((side) => blob('ring_screw', 'swordGold', [side * 0.62, 2.18, z], [0.12, 0.14, 0.14], undefined, 6)),
    ]),
    // The rail. The slots glow after a shot.
    plate('rail', 'agedBrass', [[-10.3, 3.72], [-10.15, 4.06], [-5.9, 4.06], [-5.75, 3.72], [-5.75, 3.4], [-10.3, 3.4]], 0.3, { soft: 0.06 }),
    ...[-6.55, -7.35, -8.15, -8.95].flatMap((z) => [
      box('matte_slot', 'eye', [-0.13, 3.95, z - 0.28], [0.13, 4.075, z + 0.28]),
      ...SIDES.map((side) => box('glow_slot', 'fireMiddle', [Math.min(side * 0.26, side * 0.31), 3.8, z - 0.2], [Math.max(side * 0.26, side * 0.31), 3.9, z + 0.2])),
    ]),
    bent('sight', 'red', [[0, 4, -9.6], [0, 4.42, -10], [0, 4.44, -10.3], [0, 4, -10.45]], [[0.1, 0.1], [0.1, 0.12], [0.1, 0.12], [0.1, 0.1]], { sides: 6, steps: 2 }),
    // Curls at its back, and long grooves at its front.
    ...SIDES.flatMap((side) => [
      curl('agedBrass', side, onBarrel, [-6.75, 3.05], 0.36, 90, 1),
      curl('agedBrass', side, onBarrel, [-7.5, 3.1], 0.36, 270, 1),
      curl('agedBrass', side, onBarrel, [-8.15, 3.04], 0.26, 90, 1, 0.04),
      ...[2.72, 3.02, 3.32].map((y) => box('matte_groove', 'eye', [Math.min(side * (onBarrel(y) - 0.06), side * (onBarrel(y) + 0.005)), y - 0.045, -9.1], [Math.max(side * (onBarrel(y) - 0.06), side * (onBarrel(y) + 0.005)), y + 0.045, -8.45])),
    ]),
    // The tube below, with bands of brass.
    turned('tube', 'swordCopper', 'z', low, [[-11, 0.2], [-10.9, 0.34], [-6, 0.36], [-5.7, 0.42]], { sides: 14 }),
    plate('tube_holder', 'gunmetal', [[-8.6, 2.6], [-5.8, 2.6], [-5.8, 1.7], [-8.2, 1.7]], 0.26, { soft: 0.05 }),
    ...[-6.5, -7, -7.5].map((z) => band('tube_band', 'swordGold', 'z', low, z, 0.16, 0.5, 0.5, { sides: 14 })),
    turned('tube_end', 'steel', 'z', low, [[-11.2, 0.14], [-11.15, 0.24], [-10.9, 0.26]], { sides: 8 }),
    ...SIDES.map((side) => strand('side_pipe', 'copper', [[side * 0.6, 1.35, -5.7], [side * 0.62, 1.3, -6.6], [side * 0.55, 1.35, -8.4], [side * 0.36, 1.6, -9.2]], 0.11, { sides: 7, steps: 3, around: [999, 0] })),
  ];
}

export const revolverParts = () => [...frameParts(), cylinderParts(), ...barrelParts(), ...gaugeParts(), ...gripParts()];

/** A golden coin that shows its faces to the front and the back, with a cog on one and a skull on the other. */
function coin([x, y, z], radius, name = 'coin') {
  return [
    turned(name, 'swordGold', 'z', [x, y], [[z - 0.1 * radius, radius * 0.94], [z - 0.06 * radius, radius], [z + 0.06 * radius, radius], [z + 0.1 * radius, radius * 0.94]], { sides: 20 }),
    drum(`${name}_ground`, 'agedBrass', 'z', [x, y, z], radius * 0.8, radius * 0.215),
  ];
}

/** Its middle is the origin, because it flies. */
export function coinParts() {
  return [
    ...coin([0, 0, 0], 1),
    ...circle(20, 0.89).map(([x, y]) => blob('coin_bead', 'swordEdge', [x, y, 0], [0.05, 0.05, 0.13], undefined, 6)),
    ...SIDES.flatMap((side) => [
      ...toothed('swordEdge', 'swordGold', 'z', [0, 0, side * 0.1], 0.62, 0.09, 10),
      blob('coin_skull', 'swordEdge', [0, 0.05, side * 0.15], [0.24, 0.24, 0.09]),
      box('coin_jaw', 'swordEdge', [-0.12, -0.28, side > 0 ? 0.1 : -0.21], [0.12, -0.1, side > 0 ? 0.21 : -0.1]),
      ...SIDES.map((which) => blob('matte_socket', 'eye', [which * 0.1, 0.04, side * 0.215], [0.06, 0.07, 0.04], undefined, 6)),
    ]),
  ];
}

/** Hangs on the belt. Its top is the origin, its back is at z = 0, and it looks towards -Z. */
export function pouchParts() {
  const middle = -0.95;
  const bag = (name, color, axis, profile, options) => turned(name, color, axis, [0, middle], profile, options);
  const places = [[-0.55, -0.3, -0.15, 0.5], [0.5, -0.25, 0.1, -0.4], [0.02, -0.05, -0.35, 0.1], [-0.1, 0.02, 0.35, -0.2], [-0.7, 0.1, 0.25, 0.8], [0.65, 0.12, -0.3, -0.7]];
  return [
    bag('matte_bag', 'leather', 'y', [[-3.6, 0.7, 0.5], [-3.4, 1.15, 0.8], [-2.5, 1.4, 1], [-1.6, 1.28, 0.92], [-0.9, 0.98, 0.72], [-0.6, 1.02, 0.76], [-0.15, 1.2, 0.9], [-0.1, 1.06, 0.76], [-0.5, 0.8, 0.55]], { sides: 16, square: 2.6 }),
    bag('matte_inside', 'eye', 'y', [[-0.7, 0.8, 0.55], [-0.5, 0.95, 0.68]], { sides: 14 }),
    // A cord, a golden cog, and a loop for the belt.
    bag('matte_cord', 'strap', 'y', [[-0.95, 1, 0.74], [-0.9, 1.08, 0.82], [-0.72, 1.08, 0.82], [-0.67, 1, 0.74]], { sides: 16 }),
    ...SIDES.map((side) => strand('matte_cord', 'strap', [[side * 0.1, -0.85, middle - 0.82], [side * 0.3, -1.3, middle - 0.98], [side * 0.36, -1.75, middle - 1.02]], 0.07, { sides: 5 })),
    ...SIDES.map((side) => blob('cord_bead', 'swordGold', [side * 0.36, -1.82, middle - 1.02], 0.13, undefined, 6)),
    ...toothed('swordGold', 'swordCopper', 'z', [0, -2.5, middle - 1.02], 0.52, 0.14, 9),
    box('matte_loop', 'strap', [-0.5, -1.2, -0.2], [0.5, 0.35, 0.05]),
    // The game shows as many as you have.
    ...places.map(([x, y, z, lean], i) =>
      group(`coin_${i + 1}`, [x, y, middle + z], coin([0, 0, 0], 0.55, 'pouch_coin').map((part) => tip(part, [x, y, middle + z], lean))),
    ),
  ];
}

/** Moves a coin from the origin to its place, leaning back and to one side. */
function tip(part, to, lean) {
  const pitch = 1.05;
  const turn = ([x, y, z]) => {
    const [y1, z1] = [y * Math.cos(pitch) - z * Math.sin(pitch), y * Math.sin(pitch) + z * Math.cos(pitch)];
    return [x * Math.cos(lean) - y1 * Math.sin(lean) + to[0], x * Math.sin(lean) + y1 * Math.cos(lean) + to[1], z1 + to[2]];
  };
  // A drum is upright and turned by its rotation. Here its points are turned at once.
  const lying = part.rotation ? ([x, y, z]) => [x, -z, y] : (point) => point;
  return { ...part, rotation: undefined, origin: to, points: part.points.map((point) => turn(lying(point))) };
}
