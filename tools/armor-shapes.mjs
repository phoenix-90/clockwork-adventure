// The armor for the limbs and the chest of the player. Measurements are in Blockbench units: 16 units are 1 metre.
// Each group goes on the part of the player with the same name, and its pivot is the same joint. So
// everything is where it would be on a player who stands straight.
import { CHEST, FEMALE_CHEST, MALE_CHEST } from './body-basics.mjs';
import { blob, drum, gear, loft, loftSurface, shell, shift, soft, strand } from './round-shapes.mjs';
import { box, degrees, group } from './shapes.mjs';

const SIDES = [-1, 1];
const nameOf = (side) => (side < 0 ? 'left' : 'right');
/** The middle of a leg, and its joints. As in player-shapes.mjs. */
const LEG_X = 2;
const JOINT_X = 2.1;
const HIP = 12.8;
const KNEE = 7.2;
const ANKLE = 1.6;

/** A ring of metal with softened edges around a leg. */
const ring = (name, color, x, y, half, radius, depth = radius, z = 0) =>
  loft(name, color, [
    [y - half, radius - 0.1, depth - 0.1, z], [y - half * 0.6, radius, depth, z], [y + half * 0.6, radius, depth, z], [y + half, radius - 0.1, depth - 0.1, z],
  ], { x, sides: 14 });

/** A plate that covers the front of a leg. */
const plate = (name, color, x, levels) => shift(shell(name, color, levels, { sides: 12, thickness: 0.28 }), [x, 0, 0]);

/** A coiled spring that stands upright. */
function spring(name, color, [x, y, z], radius, height, turns) {
  const steps = turns * 8;
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (i / 8) * Math.PI * 2;
    return [x + Math.cos(angle) * radius, y + (height * i) / steps, z + Math.sin(angle) * radius];
  });
  return strand(name, color, points, 0.13, { around: [x, z], steps: 1, sides: 5 });
}

/** Brass boots with a spring at the heel, and a nozzle on the outside that blows steam at the floor. */
export function jumpBootsParts() {
  return SIDES.flatMap((side) => {
    const x = side * LEG_X;
    const nozzle = [x + side * 1.62, 0, 0.75];
    const at = (dy) => [nozzle[0], dy, nozzle[2]];
    return [
      group(`armor_${nameOf(side)}_shin`, [side * JOINT_X, KNEE, 0], [
        loft('shaft', 'brass', [
          [1.9, 1.3, 1.4, 0.1], [2.3, 1.42, 1.52, 0.1], [3.4, 1.5, 1.62, 0.15], [4.3, 1.66, 1.8, 0.18], [4.45, 1.55, 1.7, 0.18],
        ], { x, sides: 14 }),
        ring('shaft_rim', 'gold', x, 4.35, 0.24, 1.82, 1.96, 0.18),
        ring('shaft_ring', 'bronze', x, 2.75, 0.2, 1.6, 1.72, 0.12),
        ...[-0.75, 0, 0.75].map((dx) => blob('rivet', 'gold', [x + dx, 3.5, -1.42 + Math.abs(dx) * 0.22], [0.16, 0.16, 0.12], undefined, 6)),
        // The spring sits between two cups.
        drum('spring_cup', 'gunmetal', 'y', [x, 3.95, 2.3], 0.58, 0.3),
        drum('spring_cup', 'gunmetal', 'y', [x, 1.75, 2.3], 0.58, 0.3),
        drum('spring_rod', 'steel', 'y', [x, 2.85, 2.3], 0.16, 2),
        spring('spring', 'copper', [x, 1.9, 2.3], 0.42, 1.9, 4),
        // Steam comes down from here.
        drum('tank', 'copper', 'y', [nozzle[0], 3.1, nozzle[2] - 0.35], 0.5, 1.6),
        drum('tank_cap', 'gold', 'y', [nozzle[0], 3.98, nozzle[2] - 0.35], 0.4, 0.24),
      ]),
      group(`armor_${nameOf(side)}_foot`, [side * JOINT_X, ANKLE, 0], [
        // The cap covers the toes, and the plate behind it the rest.
        loft('foot_plate', 'bronze', [
          [0.45, 1.34, 2.5, -0.75], [1, 1.34, 2.45, -0.75], [1.5, 1.24, 2.05, -0.5], [2, 1.14, 1.45, -0.05], [2.3, 1, 1.2, 0.1],
        ], { x, square: 2.3, sides: 14 }),
        shift(loft('toe_cap', 'brass', [
          [0.4, 1.42, 1.25], [1, 1.42, 1.2], [1.5, 1.25, 0.95, 0.2], [1.85, 0.85, 0.6, 0.45], [1.95, 0.3, 0.25, 0.5],
        ], { square: 2.4, sides: 14 }), [x, 0, -2.2]),
        loft('sole', 'gunmetal', [[0.02, 1.36, 2.6, -0.8], [0.12, 1.48, 2.74, -0.8], [0.5, 1.48, 2.74, -0.8], [0.58, 1.38, 2.6, -0.8]], { x, square: 2.5, sides: 14 }),
        drum('nozzle_pipe', 'copper', 'y', at(1.5), 0.3, 1.2),
        // It is bolted to the side of the foot.
        box('nozzle_mount', 'gunmetal', [Math.min(x + side * 0.7, nozzle[0]), 1, 0.45], [Math.max(x + side * 0.7, nozzle[0]), 1.7, 1.05]),
        loft('nozzle', 'brass', [[0.25, 0.62], [0.35, 0.66], [0.95, 0.42], [1.15, 0.38]], { x: nozzle[0], z: nozzle[2], sides: 10 }),
        drum('glow_nozzle', 'gauntletGlow', 'y', at(0.27), 0.45, 0.14),
        ...gear('gold', [x + side * 1.4, 1.35, -0.55], 0.55, 0.3, 8),
      ]),
    ];
  });
}

/** Copper plates over the thighs, knees and shins, with a piston behind the thigh and a jet at the calf. */
export function dashLegsParts() {
  return SIDES.flatMap((side) => {
    const x = side * LEG_X;
    return [
      group(`armor_${nameOf(side)}_leg`, [side * JOINT_X, HIP, 0], [
        plate('thigh_plate', 'copper', x, [
          [8.1, 1.72, 1.85, -0.12, -78, 78], [8.4, 1.82, 1.98, -0.12, -82, 82], [10.4, 2.14, 2.3, -0.1, -84, 84], [11.2, 2.1, 2.26, -0.05, -70, 70], [11.5, 1.98, 2.12, -0.05, -56, 56],
        ]),
        plate('thigh_edge', 'gold', x, [[8.05, 1.86, 2.02, -0.12, -84, 84], [8.45, 1.94, 2.1, -0.12, -84, 84]]),
        strand('thigh_ridge', 'brass', [[x, 11.4, -2.15], [x, 10.4, -2.42], [x, 8.3, -2.12]], [0.24, 0.12], { around: [x, 0], flat: true }),
        ring('thigh_strap', 'gunmetal', x, 9.4, 0.22, 1.76, 1.92, -0.08),
        // The piston behind the thigh.
        drum('piston', 'gunmetal', 'y', [x, 10, 2.25], 0.56, 2.3),
        drum('piston_cap', 'brass', 'y', [x, 11.2, 2.25], 0.66, 0.36),
        drum('piston_cap', 'brass', 'y', [x, 8.8, 2.25], 0.66, 0.3),
        drum('piston_rod', 'steel', 'y', [x, 8.2, 2.2], 0.24, 1.2),
      ]),
      group(`armor_${nameOf(side)}_shin`, [side * JOINT_X, KNEE, 0], [
        blob('knee', 'copper', [x, KNEE + 0.05, -1.2], [1.25, 1.2, 0.85]),
        drum('knee_bolt', 'gold', 'z', [x, KNEE + 0.05, -2.05], 0.42, 0.24),
        plate('shin_plate', 'copper', x, [
          [4.6, 1.72, 1.9, 0.12, -62, 62], [4.85, 1.82, 2.02, 0.12, -80, 80], [6.3, 1.98, 2.14, 0.05, -84, 84], [6.75, 1.9, 2.05, 0.05, -70, 70],
        ]),
        plate('shin_edge', 'gold', x, [[4.55, 1.86, 2.04, 0.12, -72, 72], [4.9, 1.92, 2.12, 0.12, -80, 80]]),
        ring('shin_strap', 'gunmetal', x, 5.5, 0.22, 1.74, 1.9, 0.12),
        // The jet at the calf blows down and back.
        ...[
          loft('jet', 'brass', [[4.35, 0.62], [4.5, 0.7], [5.1, 0.5], [5.4, 0.62], [6.5, 0.62], [6.8, 0.35]], { x, z: 2.5, sides: 12 }),
          drum('glow_jet', 'furnace', 'y', [x, 4.42, 2.5], 0.5, 0.16),
          drum('jet_ring', 'gunmetal', 'y', [x, 5.95, 2.5], 0.72, 0.3),
        ],
        box('jet_mount', 'gunmetal', [x - 0.35, 5.2, 1.4], [x + 0.35, 6.2, 2.2]),
      ]),
    ];
  });
}

/** The middle of the left forearm, as in player-shapes.mjs. */
const ARM_X = -5.4;
const ELBOW = 17.5;
/** The launcher is on the outside and a bit to the front, where you see it from behind and in first person. */
const OUTWARDS = [-0.78, -0.62];

/** A point `out` from the middle of the arm, and `along` to the side of that. */
const onArm = (out, y, along = 0) => [ARM_X + OUTWARDS[0] * out - OUTWARDS[1] * along, y, OUTWARDS[1] * out + OUTWARDS[0] * along];
/** Turns something that looks along X, so that it lies across the arm. */
const ACROSS = degrees(Math.atan2(-OUTWARDS[0], -OUTWARDS[1]));

/** A drum that lies across the arm. */
const reel = (name, color, centre, radius, length) => ({ ...drum(name, color, 'z', centre, radius, length), rotation: [90, ACROSS + 90, 0] });

/** A brass launcher on the left forearm: a reel of black rope at the elbow, and a barrel with the claw in its mouth. */
export function grappleLauncherParts() {
  const x = ARM_X;
  const BARREL = 2.15;
  const barrel = onArm(BARREL, 0);
  const round = (name, color, levels, sides = 14) => loft(name, color, levels, { x: barrel[0], z: barrel[2], sides });
  const mouth = 13.5;
  const hub = onArm(2.3, 17.1);
  const gearAt = onArm(2.3, 17.1, 0.98);
  return [
    group('armor_left_forearm', [x, ELBOW, 0], [
      // Two clamps hold it on the bracer.
      ...[14.55, 15.75].flatMap((y) => [
        loft('clamp', 'gunmetal', [[y - 0.24, 1.2, 1.26], [y - 0.14, 1.32, 1.38], [y + 0.14, 1.32, 1.38], [y + 0.24, 1.2, 1.26]], { x, sides: 14 }),
        blob('clamp_bolt', 'gold', onArm(-1.36, y), [0.2, 0.2, 0.2], undefined, 6),
        drum('mount', 'gunmetal', 'y', onArm(1.35, y), 0.55, 0.5),
      ]),
      round('barrel', 'brass', [[mouth, 0.66], [mouth + 0.12, 0.74], [15.9, 0.74], [16.3, 0.6], [16.5, 0.4]]),
      round('barrel_mouth', 'gold', [[mouth - 0.12, 0.74], [mouth, 0.88], [mouth + 0.32, 0.88], [mouth + 0.44, 0.76]]),
      round('barrel_ring', 'bronze', [[14.4, 0.76], [14.46, 0.83], [14.66, 0.83], [14.72, 0.76]]),
      round('barrel_ring', 'bronze', [[15.6, 0.76], [15.66, 0.83], [15.86, 0.83], [15.92, 0.76]]),
      drum('barrel_inside', 'gunmetal', 'y', [barrel[0], mouth - 0.1, barrel[2]], 0.6, 0.14),
      // The steam that shoots it, with a pipe into the barrel.
      drum('tank', 'copper', 'y', onArm(1.85, 15.1, 1.15), 0.42, 1.7),
      drum('tank_cap', 'gold', 'y', onArm(1.85, 16, 1.15), 0.33, 0.24),
      drum('tank_cap', 'gold', 'y', onArm(1.85, 14.2, 1.15), 0.33, 0.24),
      strand('steam_pipe', 'copper', [onArm(1.85, 16, 1.15), onArm(2, 16.5, 0.9), onArm(2.1, 16.3, 0.35)], 0.13, { around: [x, 0], sides: 6 }),
      // The reel.
      reel('rope', 'hose', hub, 0.72, 1.1),
      reel('reel_side', 'brass', onArm(2.3, 17.1, -0.62), 0.98, 0.2),
      reel('reel_side', 'brass', onArm(2.3, 17.1, 0.62), 0.98, 0.2),
      reel('reel_axle', 'gunmetal', hub, 0.2, 1.9),
      reel('gear', 'gold', gearAt, 0.62, 0.22),
      reel('gear_hub', 'oldCopper', gearAt, 0.26, 0.4),
      ...Array.from({ length: 8 }, (_, i) => {
        const [gx, gy, gz] = gearAt;
        return box('gear_tooth', 'gold', [gx - 0.1, gy + 0.5, gz - 0.1], [gx + 0.1, gy + 0.78, gz + 0.1], { origin: gearAt, rotation: [i * 45, ACROSS, 0] });
      }),
      // The game hides it while the hook is out.
      group('launcher_claw', [barrel[0], mouth, barrel[2]], [
        loft('claw_socket', 'steel', [[mouth, 0.42], [mouth - 0.5, 0.5], [mouth - 0.62, 0.4]], { x: barrel[0], z: barrel[2], sides: 8 }),
        ...[45, 135, 225, 315].map((angle) => {
          const [dx, dz] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
          const at = (out, down) => [barrel[0] + dx * out, mouth - down, barrel[2] + dz * out];
          return strand('claw_finger', 'steel', [at(0.4, 0.4), at(0.78, 0.95), at(0.66, 1.6), at(0.1, 2.15)], [0.17, 0.17, 0.14, 0.04], { around: [barrel[0], barrel[2]], sides: 6 });
        }),
      ]),
    ]),
  ];
}

const WRIST = 13.9;
/** Where the four fingers are, from the little one to the one next to the thumb. */
const FINGERS = [0.78, 0.27, -0.27, -0.78];

/**
 * Leather gloves without fingertips, with brass over the knuckles. Two pistons on the back of each
 * hand push them forwards. The cuff goes on the forearm, so that the wrist can bend.
 */
export function powerGlovesParts() {
  return SIDES.flatMap((side) => {
    const x = side * -ARM_X;
    /** A point `out` from the middle of the arm on the back of the hand. */
    const back = (out, y, z = 0) => [x + side * out, y, z];
    // The right arm of the player already has a thick gauntlet, and the left one the launcher.
    const cuff = side < 0 ? 1.24 : 1.5;
    const band = (name, color, y, half, radius) =>
      loft(name, color, [[y - half, radius - 0.1], [y - half * 0.6, radius], [y + half * 0.6, radius], [y + half, radius - 0.1]], { x, sides: 16 });
    return [
      group(`armor_${nameOf(side)}_forearm`, [x, ELBOW, 0], [
        band('cuff', 'copper', 14.05, 0.42, cuff),
        band('cuff_rim', 'gold', 13.68, 0.14, cuff + 0.12),
        ...[-0.55, 0.55].map((z) => blob('cuff_rivet', 'gold', back(cuff - 0.1, 14.12, z), [0.18, 0.16, 0.16], undefined, 6)),
      ]),
      group(`armor_${nameOf(side)}_hand`, [x, WRIST, 0], [
        soft(blob)('glove', 'leather', [x, 13.05, -0.02], [0.74, 1.12, 1.2]),
        blob('hand_plate', 'brass', back(0.62, 13.05), [0.42, 0.72, 1.1]),
        // The pistons end in the bar over the knuckles.
        ...[-0.42, 0.42].flatMap((z) => [
          drum('piston', 'gunmetal', 'y', back(1.12, 13.35, z), 0.27, 0.8),
          drum('piston_cap', 'gold', 'y', back(1.12, 13.75, z), 0.33, 0.18),
          drum('piston_rod', 'steel', 'y', back(1.1, 12.85, z), 0.13, 0.5),
        ]),
        strand('knuckle_bar', 'brass', [back(0.72, 12.6, 1.12), back(0.95, 12.6, 0.4), back(0.95, 12.6, -0.4), back(0.72, 12.6, -1.12)], [0.3, 0.26], { around: [x, 0], flat: true }),
        ...FINGERS.flatMap((z) => [
          blob('knuckle', 'gold', back(1.1 - Math.abs(z) * 0.12, 12.58, z * 1.05), [0.32, 0.32, 0.25], undefined, 8),
          blob('finger_plate', 'brass', back(0.5, 12.05, z), [0.22, 0.38, 0.27], undefined, 8),
        ]),
        // A lamp that says that there is pressure.
        drum('lamp_ring', 'gunmetal', 'x', back(1.02, 13.32), 0.22, 0.3),
        blob('glow_lamp', 'monocle', back(1.2, 13.32), [0.12, 0.15, 0.15], undefined, 8),
      ]),
    ];
  });
}

/** The size of the body at a height: [half width, half depth, forwards]. */
function sizeAt(levels, y) {
  const at = levels.findIndex(([height]) => height >= y);
  const [below, above] = [levels[at - 1], levels[at]];
  const share = (y - below[0]) / (above[0] - below[0]);
  return [1, 2, 3].map((i) => (below[i] ?? 0) + ((above[i] ?? 0) - (below[i] ?? 0)) * share);
}

/** A cuirass for one of the two bodies, this far in front of the vest. */
function cuirass(gender, body) {
  const OUT = 0.5;
  /** Follows the body. `rows` are [height, how far around it goes to each side, further out]. */
  const over = (name, color, rows, middle = 0) =>
    shell(name, color, rows.map(([y, around, extra = 0]) => {
      const [width, depth, ahead] = sizeAt(body, y);
      return [y, width + OUT + extra, depth + OUT + extra, ahead, middle - around, middle + around];
    }), { square: CHEST, sides: 18, thickness: 0.3 });
  const on = (px, y, side, out = 0) => [px, y, loftSurface(body, CHEST, y, px, side) + side * (OUT + out)];
  const BACK = 180;
  const strapX = body.at(-3)[1] - 0.75;
  const shoulderX = strapX * 0.86;
  /** Close around the vest, below the plates. */
  const belt = (y) => {
    const [width, depth, ahead] = sizeAt(body, y);
    return [y, width + 0.3, depth + 0.2, ahead];
  };
  return group(`${gender}_cuirass`, [0, 13, 0], [
    // In front: two copper bands over the belly, and the big plate on top of them.
    over('belly_plate', 'copper', [[15, 52], [15.2, 60, 0.04], [16.2, 62, 0.04], [16.4, 60]]),
    over('belly_plate', 'copper', [[16.1, 56, 0.08], [16.3, 62, 0.14], [17.3, 62, 0.14], [17.5, 60, 0.06]]),
    over('breast_plate', 'brass', [[17.1, 50, 0.2], [17.4, 58, 0.26], [18.4, 60, 0.26], [19.6, 58, 0.24], [20.8, 50, 0.24], [21.5, 40, 0.24], [21.8, 32, 0.16]]),
    over('breast_edge', 'gold', [[17.02, 58, 0.3], [17.12, 60, 0.36], [17.4, 60, 0.36], [17.5, 58, 0.3]]),
    over('breast_edge', 'gold', [[21.45, 41, 0.26], [21.55, 40, 0.34], [21.8, 34, 0.34], [21.9, 32, 0.24]]),
    ...SIDES.flatMap((side) => [
      blob('rivet', 'gold', on(side * strapX * 0.98, 17.95, -1, 0.26), [0.2, 0.2, 0.16], undefined, 6),
      ...[15.7, 16.85].map((y) => blob('rivet', 'gold', on(side * 1.9, y, -1, 0.12), [0.16, 0.16, 0.14], undefined, 6)),
    ]),
    // The gauge in the middle, with a pipe to each side.
    drum('gauge', 'gunmetal', 'z', on(0, 19.2, -1, 0.35), 1.12, 0.6),
    drum('gauge_rim', 'gold', 'z', on(0, 19.2, -1, 0.62), 1.02, 0.24),
    drum('glow_dial', 'monocle', 'z', on(0, 19.2, -1, 0.72), 0.78, 0.12),
    (() => {
      const [gx, gy, gz] = on(0, 19.2, -1, 0.8);
      return box('needle', 'gunmetal', [gx - 0.07, gy - 0.12, gz - 0.06], [gx + 0.07, gy + 0.62, gz + 0.04], { origin: [gx, gy, gz], rotation: [0, 0, -38] });
    })(),
    ...SIDES.map((side) => strand('pipe', 'copper', [on(side * 0.9, 18.9, -1, 0.42), on(side * 1.7, 18.4, -1, 0.46), on(side * 2.1, 17.8, -1, 0.4), on(side * 2.1, 17.2, -1, 0.3)], 0.17, { sides: 6 })),
    // Behind: a plate that ends below the hair, with a cog on it.
    over('back_plate', 'copper', [[15, 50], [15.3, 58, 0.06], [16.8, 60, 0.06], [17.2, 58, 0.02]], BACK),
    over('back_plate', 'brass', [[16.9, 50, 0.1], [17.2, 58, 0.16], [19.2, 58, 0.16], [20.6, 50, 0.16], [20.9, 44, 0.08]], BACK),
    over('back_edge', 'gold', [[16.8, 57, 0.18], [16.92, 59, 0.26], [17.2, 59, 0.26], [17.3, 57, 0.18]], BACK),
    ...gear('gold', on(0, 18.9, 1, 0.34), 1.15, 0.34, 10, 'z'),
    ...SIDES.map((side) => blob('rivet', 'gold', on(side * strapX * 0.92, 18.1, 1, 0.18), [0.2, 0.2, 0.16], undefined, 6)),
    // Leather straps over the shoulders and around the sides hold both together.
    ...SIDES.flatMap((side) => [
      // Its flat side lies on the shoulder.
      soft(strand)('strap', 'leather', [
        on(side * strapX * 0.8, 21.2, -1, 0.2), [side * shoulderX, 22.3, -1.35], [side * shoulderX, 22.75, -0.6], [side * shoulderX, 22.75, 0.7], [side * shoulderX, 22.2, 1.6], on(side * strapX * 0.8, 20.5, 1, -0.15),
      ], [0.5, 0.17], { around: [side * shoulderX, 0], steps: 1, flat: true }),
      blob('buckle', 'gold', on(side * strapX * 0.8, 21.25, -1, 0.42), [0.42, 0.34, 0.16], undefined, 8),
    ]),
    soft(loft)('side_strap', 'leather', [belt(16), belt(16.8)], { square: CHEST, sides: 18 }),
  ]);
}

/** Armor for the chest, in the shape of both bodies. The game shows the one that fits. */
export function chestPlateParts() {
  return [group('armor_body', [0, 13, 0], [cuirass('male', MALE_CHEST), cuirass('female', FEMALE_CHEST)])];
}

/** Six feathers of brass and cloth on each side, one behind the other. `WingParts.ts` spreads them like a fan. */
const FEATHER_LENGTHS = [23, 22.4, 20.8, 18.4, 15.4, 12];
/** Where the wings turn, behind the shoulder blades. */
const HUB = { x: 1.5, y: 20.2, z: 3.5 };

/** One feather that hangs straight down. Its rib is on the side of the front edge. */
function feather(side, i) {
  const length = FEATHER_LENGTHS[i];
  const z = HUB.z + 0.16 * i;
  const x = side * HUB.x;
  const at = (share) => HUB.y - length * share;
  const wide = 0.115 * length + 0.7;
  const cloth = [[0.99, 0.35], [0.95, 0.75], [0.8, 0.97], [0.6, 0.86], [0.35, 0.56], [0.1, 0.22]];
  const rib = side * wide * 0.1;
  return group(`feather_${nameOf(side)}_${i}`, [x, HUB.y, HUB.z], [
    soft(loft)('cloth', i % 2 ? 'canvas' : 'strap', cloth.map(([share, width]) => [at(share), wide * width, 0.05]), { x, z, sides: 8 }),
    strand('rib', 'brass', [[x, at(0.02), z], [x + rib * 0.6, at(0.5), z + 0.08], [x + rib, at(1), z]], [0.26, 0.2, 0.12], { around: [x, z - 1], steps: 2, sides: 6 }),
    drum('rib_ring', 'gold', 'y', [x + rib * 0.45, at(0.42), z + 0.06], 0.3, 0.5),
    blob('rib_tip', 'gold', [x + rib, at(1), z], [0.26, 0.4, 0.26], undefined, 6),
  ]);
}

/** Wings of cloth on brass ribs. They hang folded on the back, on a plate with two straps. */
export function gliderWingsParts() {
  const strap = (side) => soft(strand)('strap', 'leather', [
    [side * 1.5, 20.4, 2.9], [side * 2.2, 22.5, 1.6], [side * 2.2, 22.9, 0.3], [side * 2.2, 22.3, -1.5], [side * 2.3, 20.4, -2.75], [side * 3.2, 18.4, -2], [side * 4.25, 17.6, 0.1], [side * 3, 17.6, 2.3], [side * 1.2, 17.8, 2.9],
  ], [0.42, 0.14], { around: [side * 2.4, 0.2], steps: 2, flat: true });
  return [group('armor_body', [0, 13, 0], [
    slabBack('back_plate', 'brass', 17.2, 21.4),
    ...gear('gold', [0, 19.6, 3.3], 1.05, 0.4, 10, 'z'),
    drum('gear_hub', 'gunmetal', 'z', [0, 19.6, 3.45], 0.42, 0.6),
    ...SIDES.map(strap),
    ...SIDES.map((side) => blob('buckle', 'gold', [side * 2.3, 20.4, -2.85], [0.5, 0.4, 0.2], undefined, 8)),
    ...SIDES.map((side) => group(`wing_${nameOf(side)}`, [side * HUB.x, HUB.y, HUB.z], [
      drum('hub', 'copper', 'z', [side * HUB.x, HUB.y, HUB.z + 0.3], 0.85, 1.5),
      drum('hub_cap', 'gold', 'z', [side * HUB.x, HUB.y, HUB.z + 1.12], 0.55, 0.3),
      ...FEATHER_LENGTHS.map((_, i) => feather(side, i)),
    ])),
  ])];
}

/** A flat plate on the back, from one height to another. */
function slabBack(name, color, from, to) {
  return loft(name, color, [[from, 1.5, 0.4], [from + 0.3, 1.9, 0.5], [to - 0.5, 2.3, 0.5], [to, 1.9, 0.4]], { z: 2.85, sides: 16, square: 4 });
}

/** A belt with a coil in its buckle, and a small one at each hip. */
export function shockBeltParts() {
  const Y = 13.2;
  const FRONT = -2.95;
  const around = (name, color, half, out, y = Y) =>
    loft(name, color, [[y - half, 3.86 + out, 2.36 + out], [y - half * 0.7, 3.94 + out, 2.44 + out], [y + half * 0.7, 3.94 + out, 2.44 + out], [y + half, 3.86 + out, 2.36 + out]], { square: CHEST, sides: 20 });
  const windings = [0.62, 0.86, 1.1].map((radius, i) => {
    const ring = Array.from({ length: 17 }, (_, step) => {
      const angle = (step / 16) * Math.PI * 2;
      return [Math.cos(angle) * radius, Y + Math.sin(angle) * radius, FRONT - 0.52 + i * 0.12];
    });
    return strand('winding', 'copper', ring, 0.11, { around: [0, 6], steps: 1, sides: 5 });
  });
  const hip = (side) => {
    const x = side * 4.15;
    return [
      drum('hip_core', 'gunmetal', 'y', [x, Y, 0.2], 0.5, 2.3),
      spring('hip_coil', 'copper', [x, Y - 0.85, 0.2], 0.62, 1.7, 5),
      ...[-1.15, 1.15].map((dy) => drum('hip_cap', 'gold', 'y', [x, Y + dy, 0.2], 0.72, 0.3)),
      strand('wire', 'copper', [[side * 3.5, Y + 0.95, -1.5], [side * 2.7, Y + 0.8, -2.5], [side * 1.4, Y + 0.5, FRONT - 0.1]], 0.15, { sides: 6 }),
    ];
  };
  const coil = (state, core, bead) => group(`coil_${state}`, [0, Y, FRONT], [
    blob(core, bead, [0, Y, FRONT - 0.42], [0.46, 0.46, 0.34], undefined, 12),
    ...SIDES.map((side) => blob(core, bead, [side * 4.15, Y + 1.5, 0.2], [0.26, 0.3, 0.26], undefined, 8)),
  ]);
  return [group('armor_body', [0, 13, 0], [
    soft((...rest) => around(...rest))('band', 'leather', 0.72, 0.06),
    around('band_edge', 'brass', 0.13, 0.14, Y + 0.72),
    around('band_edge', 'brass', 0.13, 0.14, Y - 0.72),
    drum('buckle', 'gunmetal', 'z', [0, Y, FRONT], 1.35, 0.5),
    drum('buckle_rim', 'gold', 'z', [0, Y, FRONT + 0.02], 1.55, 0.34),
    ...windings,
    ...[45, 135, 225, 315].map((angle) => blob('rivet', 'gold', [Math.cos(degreesToRadians(angle)) * 1.42, Y + Math.sin(degreesToRadians(angle)) * 1.42, FRONT - 0.2], [0.18, 0.18, 0.16], undefined, 6)),
    ...SIDES.flatMap(hip),
    coil('charged', 'glow_bead', 'gauntletGlow'),
    coil('empty', 'bead', 'gunmetal'),
  ])];
}

const degreesToRadians = (angle) => (angle * Math.PI) / 180;
