// The weapons of the Eva: unit zx: the giant katana, the reality dagger, the missile launcher, the laser and the rail gun.
// Measurements are in Blockbench units: 16 units are 1 metre.
// The guns hang along the forearms, so when an arm is raised they point forwards, and their front (-Z) becomes their upper
// side. The game folds them by squeezing them towards their pivot. The two blades hang down too, with their edge at the
// front. Their pivot is the middle of the right hand, and the left hand is about 34 units further up the handle.
import { blob, drum, gear, loft, panel, resize, slab, solid, strand } from './round-shapes.mjs';
import { box, group, rod } from './shapes.mjs';

export const ELBOW = [81, 241, 3];
export const WRIST = [84, 162, -2];
/** From the wrist to the middle of what the hand is closed around, for the right side. */
export const HOLLOW = [-4, -23, 0];

const SIDES = [-1, 1];
const rivet = (at, size = 1.5, color = 'evaSteel') => blob('rivet', color, at, size, {}, 6);
const mix = (a, b, share) => a + (b - a) * share;

/** The blades hang here, below the wrist. */
const GRIP = WRIST.map((value, i) => value + HOLLOW[i]);

/**
 * A blade with a ridge on both sides. `levels` go from the guard to the tip: how far below the grip, half of the thickness,
 * where the back, the ridge and the edge are, seen from the middle of the handle. The edge looks to -Z.
 */
function blade(name, color, levels) {
  const [x, y, z] = GRIP;
  const rings = levels.map(([down, thick, back, ridge, edge]) =>
    [[thick * 0.6, back], [-thick * 0.6, back], [-thick, ridge], [-0.12, edge], [0.12, edge], [thick, ridge]].map(([dx, dz]) => [x + dx, y - down, z + dz]),
  );
  return solid(name, color, rings);
}

/** Cords that are wound around a handle and cross on its sides, with the diamonds between them. */
function wrap(color, from, to, turns, [wide, deep]) {
  const [x, y, z] = GRIP;
  const step = (to - from) / turns;
  return Array.from({ length: turns }, (_, i) => {
    const [low, high] = [y + from + step * i, y + from + step * (i + 1)];
    return [
      ...SIDES.flatMap((side) => [
        rod('cord', color, [x + side * wide, low, z - deep * 0.8], [x + side * wide, high, z + deep * 0.8], 1.5, 2.6),
        rod('cord', color, [x + side * (wide + 0.2), high, z - deep * 0.8], [x + side * (wide + 0.2), low, z + deep * 0.8], 1.5, 2.6),
      ]),
      ...SIDES.map((side) => box('cord', color, [x - wide - 0.4, low - 1.3, z + side * deep - 0.8], [x + wide + 0.4, low + 1.3, z + side * deep + 0.8])),
    ];
  }).flat();
}

/** How far the katana bends back towards its spine, `share` of the way to its tip. */
const bend = (share) => 27 * share ** 1.9;

/** A katana as long as a house. */
export function sword() {
  const [x, y, z] = GRIP;
  const [start, length] = [26, 262];
  const body = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.88, 0.93];
  const at = (share) => {
    const thin = mix(1, 0.76, share);
    return { down: start + length * share, middle: bend(share), back: 7.4 * thin, edge: -10.4 * thin, thick: mix(3.5, 2.5, share) };
  };
  const levels = body.map((share) => {
    const { down, middle, back, edge, thick } = at(share);
    return [down, thick, middle + back, middle + back * 0.32, middle + edge];
  });
  // The point: the edge comes up to the spine in a short curve.
  const point = [[0.955, -5.6, 2.2], [0.978, -1.2, 1.8], [0.992, 2.6, 1.1], [1, 5.2, 0.2]].map(([share, edge, thick]) => {
    const middle = bend(share);
    return [start + length * share, thick, middle + 5.7, middle + mix(edge, 5.7, 0.62), middle + edge];
  });
  const all = [...levels, ...point];
  /** The hardened edge, a strip of light. */
  const glow = all.slice(0, -1).map(([down, thick, , , edge]) => [down, Math.min(1.5, thick * 0.6), edge + 3, edge + 2.2, edge - 0.7]);
  const lineAt = (share, side) => {
    const { down, middle, back, thick } = at(share);
    return [x + side * (thick + 0.05), y - down, z + middle + back * 0.48];
  };
  return group('right_sword', GRIP, [
    // The handle, for two hands.
    loft('grip', 'evaRustLight', [[y + 52, 3.9, 4.7], [y + 18, 3.5, 4.3], [y - 15, 4.1, 5]], { x, z, sides: 14 }),
    ...wrap('evaDark', -12, 49, 8, [3.9, 4.7]),
    loft('grip_collar', 'evaGold', [[y - 12, 4.9, 5.8], [y - 13, 5.4, 6.3], [y - 17, 5.4, 6.3]], { x, z, sides: 14 }),
    loft('grip_end', 'evaGold', [[y + 49, 4.9, 5.8], [y + 50, 5.5, 6.4], [y + 56, 5.2, 6], [y + 59, 3, 3.6]], { x, z, sides: 14 }),
    ...SIDES.map((side) => drum('glow_grip_stud', 'evaBlade', 'x', [x + side * 4.6, y + 16, z], 1.5, 1.4)),

    // The guard is a round plate with a golden rim, and four windows of light.
    drum('guard_barrel', 'evaDark', 'y', [x, y - 19.5, z], 18.4, 4),
    drum('guard_barrel_rim', 'evaGold', 'y', [x, y - 19.5, z], 19.8, 2.2),
    drum('guard_barrel_hub', 'evaRust', 'y', [x, y - 19.5, z], 10.4, 5.6),
    ...[45, 135, 225, 315].map((degrees) => {
      const angle = (degrees * Math.PI) / 180;
      return drum('glow_guard', 'evaBlade', 'y', [x + Math.cos(angle) * 14, y - 19.5, z + Math.sin(angle) * 14], 2.2, 4.8);
    }),
    slab('blade_collar', 'evaGold', [[y - 21, 4.6, 9.6, -1.4], [y - 34, 4.3, 9.4, -1.4]], { x, z, cut: 0.5 }),

    blade('blade', 'evaBladeSteel', all),
    blade('glow_blade_edge', 'evaBlade', glow),
    // A groove with light in it on both sides, below the spine.
    ...SIDES.flatMap((side) =>
      [0.05, 0.16, 0.27, 0.38, 0.49, 0.6].map((share) => rod('glow_blade_line', 'evaBlade', lineAt(share, side), lineAt(share + 0.11, side), 0.5, 1.3)),
    ),
  ]);
}

/**
 * The dagger that cuts reality. Its blade is black like the space between two worlds, with a crack of white light through
 * its middle, and pieces of what it has cut float around it.
 */
export function dagger() {
  const [x, y, z] = GRIP;
  const half = (side) => {
    // Two halves that do not quite touch.
    const outline = [[17, 6.4], [34, 12.5], [52, 10.4], [78, 9.4], [100, 7.2], [118, 3.4]];
    return outline.map(([down, wide], i) => {
      const inner = 1.5 + (i % 2) * 0.9;
      const bowed = 5 * (down / 130) ** 2;
      const thick = i === outline.length - 1 ? 1 : 3.2 - i * 0.24;
      return [[-thick, inner], [thick, inner], [thick * 0.75, wide * 0.66], [0.15, wide], [-0.15, wide], [-thick * 0.75, wide * 0.66]].map(([dx, out]) => [x + dx, y - down, z + side * out + bowed]);
    });
  };
  const edge = (side) =>
    [[25, 9.8], [34, 12.7], [52, 10.6], [78, 9.6], [100, 7.4], [119, 3]].map(([down, wide]) => [x, y - down, z + side * wide + 5 * (down / 130) ** 2]);
  const crack = [[16, 0], [40, 0.8], [58, -0.5], [78, 1.2], [98, 1.8], [116, 3], [138, 5.4]].map(([down, dz]) => [x, y - down, z + dz + 1.2]);
  const shards = [[44, 17, 5], [66, -16, -4], [86, 14, -5], [104, -11, 4], [124, 9, 3], [132, -3, -4]];
  return group('right_dagger', GRIP, [
    loft('grip', 'evaVoid', [[y + 47, 3.7, 4.5], [y + 16, 3.4, 4.1], [y - 13, 4, 4.8]], { x, z, sides: 14 }),
    ...wrap('evaPale', -10, 44, 7, [3.8, 4.5]),
    loft('grip_end', 'evaBladeSteel', [[y + 44, 4.8, 5.6], [y + 46, 5.4, 6.2], [y + 52, 4, 4.8], [y + 60, 0.4, 0.4]], { x, z, sides: 8 }),
    // The guard: two crescents around a light.
    drum('guard_barrel', 'evaBladeSteel', 'y', [x, y - 15, z], 7.4, 4.6),
    ...SIDES.flatMap((side) => [
      strand('guard_crescent', 'evaVoid', [[x, y - 15, z + side * 5], [x, y - 14, z + side * 14], [x, y - 20, z + side * 22], [x, y - 33, z + side * 25]], [[4, 5], [3.8, 4.6], [3, 3.6], [0.4, 0.6]], { sides: 6, around: [x - 50, z] }),
      strand('glow_guard', 'evaRift', [[x, y - 18.6, z + side * 8], [x, y - 18.4, z + side * 14], [x, y - 23.4, z + side * 20.4], [x, y - 32, z + side * 23.6]], 0.8, { sides: 5, around: [x - 50, z] }),
      drum('glow_core', 'evaRift', 'x', [x + side * 4.4, y - 15, z], 3.2, 7),
    ]),
    ...SIDES.map((side) => solid('blade_half', 'evaVoid', half(side))),
    ...SIDES.map((side) => strand('glow_edge', 'evaRift', edge(side), [0.7, 0.9, 0.8, 0.8, 0.7, 0.3], { sides: 5, steps: 2, around: [x - 50, z] })),
    strand('glow_crack', 'evaRift', crack, [[1.4, 1.2], [1.6, 1.6], [1.4, 1.4], [1.5, 1.5], [1.3, 1.3], [1.2, 1.2], [0.1, 0.1]], { sides: 6, steps: 1, around: [x - 50, z] }),
    group('dagger_shards', [x, y - 80, z], shards.flatMap(([down, dz, dx], i) => {
      const [cx, cy, cz] = [x + dx, y - down, z + dz];
      const long = 5.4 - (i % 3) * 1.1;
      return [
        strand('shard', 'evaVoid', [[cx, cy + long, cz], [cx + 0.6, cy, cz + 0.4], [cx, cy - long, cz + 1]], [[0.2, 0.2], [1.8, 1], [0.1, 0.1]], { sides: 4, steps: 1 }),
        strand('glow_shard', 'evaRift', [[cx + 1.4, cy + long * 0.8, cz], [cx + 2, cy, cz + 0.6], [cx + 1.3, cy - long * 0.8, cz + 1]], [0.15, 0.5, 0.1], { sides: 4, steps: 1 }),
      ];
    })),
  ]);
}

/** Eight tubes in an armored pod on the left forearm. A missile in a tube is gone after its shot. */
export function missiles() {
  const [ex, ey] = [-ELBOW[0], ELBOW[1]];
  const [top, bottom, z] = [ey - 12, ey - 58, -26];
  const tubes = [0, 1].flatMap((row) => [0, 1, 2, 3].map((i) => [ex - 12.3 + i * 8.2, z + 4.1 - row * 8.2]));
  const cut = 0.2;
  return group('left_missiles', [ex, top, z + 9], [
    slab('launcher', 'evaSteel', [[top + 1, 12, 6], [top - 5, 17, 9.6], [bottom + 6, 17, 9.6], [bottom + 2, 18, 10.4], [bottom, 17.4, 9.8]], { x: ex, z, cut }),
    // Plates over it, with a gap between them.
    ...[[top - 7, top - 21], [top - 24, bottom + 9]].map(([high, low], i) => slab('launcher_plate', i ? 'evaRust' : 'evaRustDark', [[high, 17.6, 10.4], [high - 1.4, 19, 11.6], [low + 1.4, 19, 11.6], [low, 17.6, 10.4]], { x: ex, z, cut })),
    box('launcher_gap', 'evaDark', [ex - 17.8, top - 24.4, z - 10.4], [ex + 17.8, top - 20.6, z + 10.4]),
    // Air vents and a warning stripe on the upper side.
    ...[0, 1, 2, 3].map((i) => box('launcher_vent', 'evaDark', [ex - 8, top - 10 - i * 2.6, z - 12.1], [ex + 8, top - 11.4 - i * 2.6, z - 11])),
    box('launcher_stripe', 'evaHazard', [ex - 13, top - 30, z - 12.1], [ex + 13, top - 27, z - 11]),
    ...SIDES.flatMap((side) => [
      // Clamps along both sides, and the little lamps that say that it is loaded.
      box('launcher_rail', 'evaDark', [ex + side * 19.4 - 1.6, bottom + 7, z - 2.6], [ex + side * 19.4 + 1.6, top - 9, z + 2.6]),
      ...[top - 14, bottom + 14].map((y) => box('launcher_clamp', 'evaRustLight', [ex + side * 19.8 - 1.9, y - 2.4, z - 4], [ex + side * 19.8 + 1.9, y + 2.4, z + 4])),
      ...[[top - 9.4, -8], [bottom + 11, -8], [top - 9.4, 8]].map(([y, dz]) => rivet([ex + side * 19, y, z + dz * 0.6], 1.2)),
      box('glow_launcher_lamp', 'evaEmber', [ex + side * 14.6 - 1, bottom + 11, z - 12.2], [ex + side * 14.6 + 1, bottom + 15, z - 11.2]),
      strand('matte_hose', 'evaHose', [[ex + side * 9, top - 3, z + 4], [ex + side * 14, top + 4, z + 9], [ex + side * 9, top + 5, z + 17]], 1.9),
    ]),
    box('launcher_mount', 'evaDark', [ex - 9, bottom + 8, z + 9], [ex + 9, top - 4, z + 16]),
    ...tubes.flatMap(([x, tz], i) => [
      drum('tube_rim', 'evaPale', 'y', [x, bottom - 0.6, tz], 4, 2.4),
      drum('tube', 'evaDark', 'y', [x, bottom - 1.2, tz], 3.3, 2.6),
      group(`missile_${i + 1}`, [x, bottom, tz], [
        drum('missile', 'evaPale', 'y', [x, bottom - 1, tz], 2.7, 4),
        drum('missile_ring', 'evaDark', 'y', [x, bottom - 2.4, tz], 2.85, 0.9),
        loft('missile_tip', 'evaWarning', [[bottom - 2.8, 2.6], [bottom - 5, 2.1], [bottom - 7, 1.2], [bottom - 8.2, 0.2]], { x, z: tz, sides: 10 }),
      ]),
    ]),
  ]);
}

/** The guns are drawn larger than they are on its arms. */
const LASER_SIZE = 0.72;
const RAIL_SIZE = 0.7;

/** A long barrel with cooling rings around a core of light, and three prongs around a lens. */
export function laser() {
  const [ex, ey] = [-ELBOW[0], ELBOW[1]];
  const z = -27;
  const [top, lens] = [ey - 6, 92];
  const pivot = [ex, top, z + 10];
  const gun = group('left_laser', pivot, [
    slab('laser_body', 'evaSteel', [[top + 2, 8, 7], [top - 3, 12, 11], [top - 14, 14.4, 13.4], [top - 50, 13.4, 12.4], [top - 60, 14.6, 13.4], [top - 66, 14.6, 13.4], [top - 72, 9, 8.4]], { x: ex, z, cut: 0.42 }),
    // A long plate on its upper side, and one on each flank.
    panel('laser_plate', 'evaRust', [[ex - 7, top - 5, z - 12.4], [ex + 7, top - 5, z - 12.4], [ex + 8.4, top - 30, z - 13.4], [ex + 4, top - 56, z - 13], [ex - 4, top - 56, z - 13], [ex - 8.4, top - 30, z - 13.4]], { thick: 3, rise: 2.4, inset: 0.3 }),
    ...SIDES.flatMap((side) => [
      panel('laser_plate', 'evaRustDark', [[ex + side * 13.6, top - 10, z - 6], [ex + side * 13.6, top - 10, z + 6], [ex + side * 14, top - 40, z + 7.6], [ex + side * 13.6, top - 56, z], [ex + side * 14, top - 40, z - 7.6]], { out: [side, 0, 0], thick: 3, rise: 2, inset: 0.3 }),
      rod('glow_laser_line', 'evaLaser', [ex + side * 9.8, top - 14, z - 11.6], [ex + side * 9.2, top - 50, z - 11], 1.5, 1.5),
      strand('matte_hose', 'evaHose', [[ex + side * 11, top - 8, z + 9], [ex + side * 19, top - 28, z + 9], [ex + side * 17, top - 56, z + 4], [ex + side * 9, top - 72, z + 3]], 2.2),
      rivet([ex + side * 16, top - 16, z], 1.4),
    ]),
    box('laser_mount', 'evaDark', [ex - 10, top - 56, z + 10], [ex + 10, top - 6, z + 20]),
    // The core glows between thin rings.
    drum('glow_laser_core', 'evaLaser', 'y', [ex, 136, z], 5.6, 62),
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => drum('laser_ring', i % 4 === 0 ? 'evaRust' : 'evaSteel', 'y', [ex, 163 - i * 6.6, z], (i % 4 === 0 ? 12.6 : 10.4) - i * 0.22, i % 4 === 0 ? 4.4 : 2.6)),
    ...[0, 1, 2, 3].map((i) => {
      const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const [dx, dz] = [Math.cos(angle) * 9, Math.sin(angle) * 9];
      return rod('laser_strut', 'evaDark', [ex + dx, 168, z + dz], [ex + dx, 104, z + dz], 2.6);
    }),
    loft('laser_mouth', 'evaSteel', [[lens + 15, 9], [lens + 9, 13], [lens + 3, 13.6], [lens, 12]], { x: ex, z, sides: 16 }),
    drum('laser_mouth_ring', 'evaGold', 'y', [ex, lens + 6, z], 14.3, 2.2),
    drum('glow_laser_lens', 'evaLaser', 'y', [ex, lens, z], 8.8, 5),
    ...[0, 1, 2].flatMap((i) => {
      const angle = (i / 3) * Math.PI * 2 - Math.PI / 2;
      const at = (out, y) => [ex + Math.cos(angle) * out, y, z + Math.sin(angle) * out];
      return [
        strand('laser_prong', 'evaRustLight', [at(12, lens + 18), at(18.5, lens + 6), at(18, lens - 8), at(10, lens - 25)], [[3.2, 4], [4.2, 4.6], [3.4, 3.8], [0.5, 0.6]], { sides: 6 }),
        strand('glow_laser_prong', 'evaLaser', [at(14.6, lens + 2), at(14.8, lens - 8), at(9.6, lens - 21)], [1, 1, 0.3], { sides: 5 }),
      ];
    }),
  ]);
  return resize(gun, pivot, LASER_SIZE);
}

/** Two long rails with coils between them, on the right forearm. */
export function rail() {
  const [ex, ey] = ELBOW;
  const z = -30;
  const [top, end] = [ey - 2, 20];
  const pivot = [ex, top, z + 12];
  const across = (name, color, side, levels) =>
    slab(name, color, levels.map(([y, w, d]) => [y, w, d, 0, side * 12.4]), { x: ex, z, cut: 0.36 });
  const gun = group('right_rail', pivot, [
    slab('rail_body', 'evaSteel', [[top + 2, 11, 9], [top - 5, 16, 14], [top - 18, 18.6, 16], [top - 58, 17.4, 15], [top - 70, 19, 15.6], [top - 78, 18.4, 15], [top - 84, 14, 11]], { x: ex, z, cut: 0.34 }),
    panel('rail_cover', 'evaRust', [[ex - 9, top - 7, z - 14.6], [ex + 9, top - 7, z - 14.6], [ex + 12, top - 24, z - 16], [ex + 9, top - 56, z - 15.2], [ex - 9, top - 56, z - 15.2], [ex - 12, top - 24, z - 16]], { thick: 3, rise: 2.8, inset: 0.28 }),
    box('rail_stripe', 'evaHazard', [ex - 13, top - 65, z - 16.4], [ex + 13, top - 61, z - 14]),
    box('rail_mount', 'evaDark', [ex - 11, top - 60, z + 12], [ex + 11, top - 6, z + 23]),
    // A barrel on each side stores the power, with a window that shows it.
    ...SIDES.flatMap((side) => [
      drum('power_barrel', 'evaDark', 'y', [ex + side * 20.5, top - 34, z + 2], 6, 38),
      ...[top - 16, top - 34, top - 52].map((y) => drum('power_barrel_ring', 'evaGold', 'y', [ex + side * 20.5, y, z + 2], 6.9, 2.6)),
      box('glow_power', 'evaRail', [ex + side * 25.6 - 1, top - 49, z + 0.6], [ex + side * 25.6 + 1, top - 19, z + 3.4]),
      strand('matte_hose', 'evaHose', [[ex + side * 20, top - 54, z + 4], [ex + side * 24, top - 72, z + 7], [ex + side * 15, top - 88, z + 5]], 2.4),
      // The rails, with a groove of light on the inside.
      across('rail', 'evaDark', side, [[top - 60, 4.4, 8], [top - 84, 4.6, 8.6], [end + 40, 4, 7.4], [end + 6, 3.4, 6]]),
      box('glow_rail', 'evaRail', [ex + side * 7.8 - 0.8, end + 4, z - 2.2], [ex + side * 7.8 + 0.8, top - 80, z + 2.2]),
      panel('rail_plate', 'evaRust', [[ex + side * 16.4, top - 86, z - 5.6], [ex + side * 16.4, top - 86, z + 5.6], [ex + side * 16.2, end + 44, z + 4.6], [ex + side * 15.4, end + 26, z], [ex + side * 16.2, end + 44, z - 4.6]], { out: [side, 0, 0], thick: 2, rise: 1.8, inset: 0.24 }),
      strand('rail_tip', 'evaRustLight', [[ex + side * 12.4, end + 10, z], [ex + side * 14.4, end - 6, z], [ex + side * 9, end - 20, z]], [[4.4, 7], [3.8, 5.6], [0.6, 1.2]], { sides: 6 }),
    ]),
    ...[0, 1, 2, 3, 4].map((i) => {
      const y = top - 88 - i * 22;
      return group(`coil_${i + 1}`, [ex, y, z], [
        slab('coil', 'evaSteel', [[y + 5, 17.6, 10], [y + 3, 20, 12], [y - 3, 20, 12], [y - 5, 17.6, 10]], { x: ex, z, cut: 0.34 }),
        ...SIDES.flatMap((side) => [
          box('glow_coil', 'evaRail', [ex - 12, y - 1.5, z + side * 12.2 - 1], [ex + 12, y + 1.5, z + side * 12.2 + 1]),
          rivet([ex + side * 20, y, z], 1.6, 'evaGold'),
        ]),
      ]);
    }),
    ...gear('evaGold', [ex, top - 72, z + 15.6], 7, 2.6, 10, 'z'),
  ]);
  return resize(gun, pivot, RAIL_SIZE);
}
