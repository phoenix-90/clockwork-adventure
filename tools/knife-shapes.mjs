// The knife at the end of the chain blade, after a picture: a blade of folded steel with a golden spine, a collar of brass
// with cogs, and a handle of walnut with a window.
// Measurements are in Blockbench units: 16 units are 1 metre.
// It points towards -Z and lies flat. Its edge is on the left and its spine on the right.
import { blob, drum, solid, strand } from './round-shapes.mjs';
import { colors, group } from './shapes.mjs';

const SIDES = [-1, 1];
/** Where the chain holds it. Everything else is measured from here to the tip. */
const START = -6.4;

/** The outline of the blade: [how far ahead, edge, spine, half of the thickness]. It has a sharp heel at the collar. */
const BLADE = [
  [4.8, -1.62, 0.72, 0.26],
  [5.05, -1.42, 0.73, 0.27],
  [5.4, -1.08, 0.74, 0.27],
  [5.9, -0.84, 0.76, 0.26],
  [6.6, -0.74, 0.77, 0.25],
  [7.6, -0.78, 0.74, 0.23],
  [8.6, -0.86, 0.6, 0.2],
  [9.6, -0.9, 0.32, 0.16],
  [10.5, -0.88, -0.06, 0.11],
  [11.2, -0.78, -0.4, 0.07],
  [11.8, -0.68, -0.65, 0.02],
];
/** The outline of the handle, from its broad end to the collar: [how far ahead, edge side, spine side]. */
const HANDLE = [[0.5, -1.08, 0.98], [0.8, -1, 0.98], [1.4, -0.84, 0.94], [2, -0.78, 0.86], [2.5, -0.8, 0.79], [2.9, -0.62, 0.74], [3.5, -0.58, 0.7]];
const COLLAR = [[3.3, -0.62, 0.74], [3.8, -0.66, 0.78], [4.3, -0.86, 0.8], [4.75, -1.06, 0.78]];
/** The window in the handle: its middle, half of its width and half of its length. */
const WINDOW = { ahead: 1.55, x: 0.08, wide: 0.34, long: 0.72 };

/** The numbers of an outline somewhere between two of its rows. */
function rowAt(rows, ahead) {
  const after = Math.max(1, rows.findIndex(([at]) => at >= ahead));
  const [a, b] = [rows[after - 1], rows[after]];
  const share = Math.min(1, Math.max(0, (ahead - a[0]) / (b[0] - a[0])));
  return a.map((value, i) => value + (b[i] - value) * share);
}

const at = (x, y, ahead) => [x, y, START - ahead];

/** Up to here the blade is thick, as a share of its width from the spine. Then it gets thin towards the edge. */
const RIDGE = 0.3;
const GRID = { along: 48, across: 9 };
/** The layers of the folded steel, as shares of one fold. */
const LAYERS = [
  ['damascusDark', 0, 0.46],
  ['damascusLight', 0.46, 0.76],
  ['damascus', 0.76, 1],
];

/** Which layer of the folded steel you see at a place. It flows along the blade, with a few eyes in it. */
function foldAt(x, ahead) {
  const bent = x + 0.16 * Math.sin(ahead * 1.9 + x * 1.4) + 0.07 * Math.sin(ahead * 4.3 - x * 3);
  const eyes = [[-0.2, 5.9, 1.9], [0.2, 7.2, -1.8], [-0.3, 8.6, 2], [-0.4, 10, -1.3]];
  const swirl = eyes.reduce((sum, [ex, ez, high]) => sum + high * Math.exp(-(((x - ex) / 0.42) ** 2) - ((ahead - ez) / 0.6) ** 2), 0);
  return 40 + bent * 3.4 + swirl;
}

/** The part of a polygon where `value` (the last number of a corner) is above or below a limit. */
function clip(polygon, limit, above) {
  const inside = (corner) => (above ? corner[3] >= limit : corner[3] <= limit);
  return polygon.flatMap((corner, i) => {
    const next = polygon[(i + 1) % polygon.length];
    const result = inside(corner) ? [corner] : [];
    if (inside(corner) !== inside(next)) {
      const share = (limit - corner[3]) / (next[3] - corner[3]);
      result.push(corner.map((value, axis) => value + (next[axis] - value) * share));
    }
    return result;
  });
}

/** Both flat sides of the blade, cut into the layers of its steel. One mesh for each colour. */
function foldedSteel() {
  const meshes = new Map(LAYERS.map(([color]) => [color, { points: [], faces: [], known: new Map() }]));
  const [from, to] = [BLADE[0][0], BLADE.at(-1)[0]];
  const corner = (i, j, side) => {
    const ahead = from + ((to - from) * i) / GRID.along;
    const [, edge, spine, thick] = rowAt(BLADE, ahead);
    const share = j / GRID.across;
    const x = spine + (edge - spine) * share;
    return [...at(x, side * thick * Math.min(1, (1 - share) / (1 - RIDGE)), ahead), foldAt(x, ahead) + (side > 0 ? 0 : 0.4)];
  };
  const add = ({ points, faces, known }, polygon, side) => {
    const face = polygon.map((each) => {
      const place = each.slice(0, 3).map((value) => Number(value.toFixed(4)));
      const key = `${side} ${place}`;
      if (!known.has(key)) known.set(key, points.push(place) - 1);
      return known.get(key);
    });
    const different = face.filter((point, i) => point !== face[(i + 1) % face.length]);
    if (new Set(different).size < 3) return;
    // Seen from above, the corners have to go around the other way than from below.
    const area = different.reduce((sum, point, i) => {
      const [a, b] = [points[point], points[different[(i + 1) % different.length]]];
      return sum + a[2] * b[0] - a[0] * b[2];
    }, 0);
    // Only faces with three or four corners can be edited in Blockbench.
    const turned = area * side > 0 ? different : different.toReversed();
    for (let i = 1; i < turned.length - 1; i++) faces.push([turned[0], turned[i], turned[i + 1]]);
  };
  for (const side of SIDES) {
    for (let i = 0; i < GRID.along; i++) {
      for (let j = 0; j < GRID.across; j++) {
        const [a, b, c, d] = [corner(i, j, side), corner(i + 1, j, side), corner(i + 1, j + 1, side), corner(i, j + 1, side)];
        for (const triangle of [[a, b, c], [a, c, d]]) {
          const values = triangle.map((each) => each[3]);
          for (let fold = Math.floor(Math.min(...values)); fold <= Math.max(...values); fold++) {
            for (const [color, low, high] of LAYERS) {
              const piece = clip(clip(triangle, fold + low, true), fold + high, false);
              if (piece.length > 2) add(meshes.get(color), piece, side);
            }
          }
        }
      }
    }
  }
  return [...meshes].map(([color, { points, faces }]) => ({
    name: 'tip_blade',
    color: colors[color],
    origin: at(0, 0, 8),
    points,
    faces,
    uvs: points.map(([x, , z]) => [0.2 + 0.5 * Math.abs(Math.sin(z)), 0.2 + 0.5 * Math.abs(Math.sin(x * 2))]),
  }));
}

/** A flat plate between two heights, with a sloped upper edge. `side` is up or down. */
const plate = (name, color, rows, side, [low, high], { grow = 0, slope = 0.08 } = {}) =>
  solid(name, color, rows.map(([ahead, left, right]) =>
    [[left - grow, low], [left - grow, high - slope], [left - grow + slope, high], [right + grow - slope, high], [right + grow, high - slope], [right + grow, low]].map(([x, y]) => at(x, side * y, ahead)),
  ));

/** The walnut on one side of the handle, with a window in it. */
function walnutSide(side, [low, high]) {
  const { ahead, x, wide, long } = WINDOW;
  const [first, last] = [HANDLE[0][0], HANDLE.at(-1)[0]];
  const count = 32;
  const rings = Array.from({ length: count + 1 }, (_, i) => {
    const angle = ((i % count) / count) * Math.PI * 2 + 0.01;
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    // From the window outwards until the handle ends.
    let reach = 0;
    const isInside = (far) => {
      const [px, pz] = [x + dx * far, ahead + dz * far];
      if (pz <= first || pz >= last) return false;
      const [, left, right] = rowAt(HANDLE, pz);
      return px > left && px < right;
    };
    while (isInside(reach + 0.01)) reach += 0.01;
    const bend = (value) => Math.sign(value) * Math.abs(value) ** 0.75;
    const [inX, inZ] = [x + bend(dx) * wide, ahead + bend(dz) * long];
    const out = (inwards) => [x + dx * (reach - inwards), ahead + dz * (reach - inwards)];
    const points = [[...out(0), low], [...out(0), high - 0.16], [...out(0.13), high], [inX + dx * 0.05, inZ + dz * 0.05, high], [inX, inZ, high - 0.06], [inX, inZ, low]];
    return points.map(([px, pz, y]) => at(px, side * y, pz));
  });
  return solid('matte_walnut', 'darkWalnut', rings);
}

/** A screw with a slot in its head. */
const screw = (x, ahead, y, side, radius, color = 'swordEdge') => [
  drum('screw', color, 'y', at(x, side * y, ahead), radius, 0.12),
  solid('matte_slot', 'clockDark', [-1, 1].map((end) => [[-0.025, 0.05], [0.025, 0.05], [0.025, 0.075], [-0.025, 0.075]].map(([wide, high]) =>
    at(x + end * radius * 0.6 + wide, side * (y + high), ahead + end * radius * 0.6 - wide)))),
];

/** A small cog with a spring that is wound up on it. */
function springCog(x, ahead, y, side, radius) {
  const teeth = 10;
  const outline = Array.from({ length: teeth * 4 }, (_, i) => {
    const angle = (i / (teeth * 4)) * Math.PI * 2;
    const reach = radius * (i % 4 < 2 ? 1 : 0.82);
    return [Math.cos(angle) * reach, Math.sin(angle) * reach];
  });
  const spring = Array.from({ length: 19 }, (_, i) => {
    const angle = (i / 8) * Math.PI * 2;
    const reach = radius * (0.1 + 0.56 * (i / 18));
    return at(x + Math.cos(angle) * reach, side * (y + 0.09), ahead + Math.sin(angle) * reach);
  });
  return [
    solid('cog', 'gunmetal', [y - 0.08, y + 0.06].map((high) => outline.map(([dx, dz]) => at(x + dx, side * high, ahead + dz)))),
    strand('cog_spring', 'swordEdge', spring, 0.035, { sides: 5, steps: 1, around: [999, 0] }),
  ];
}

/** A line of metal along one side of the handle. */
const liner = (name, color, column, y, thick) =>
  strand(name, color, HANDLE.map((row) => at(row[column], y, row[0])), thick, { sides: 6, around: [999, 0] });

export function chainKnife() {
  const spine = (ahead, out = 0) => rowAt(BLADE, ahead)[2] + out;
  const thickAt = (ahead) => rowAt(BLADE, ahead)[3];
  const ring = Array.from({ length: 15 }, (_, i) => [Math.cos((i / 14) * Math.PI * 2), Math.sin((i / 14) * Math.PI * 2)]);
  /** How far the gold comes onto the blade. It gets wider towards the tip, in waves. */
  const goldAt = (ahead) => 0.07 + 0.2 * Math.min(1, Math.max(0, (ahead - 6) / 3)) * Math.abs(Math.sin(ahead * 3.6)) * Math.min(1, (11.8 - ahead) / 1.4);
  const golden = Array.from({ length: 61 }, (_, i) => 5 + (6.8 * i) / 60);
  /** Half of the thickness of the blade, this far in from its spine. */
  const heightAt = (ahead, inwards) => {
    const [, edge, back, thick] = rowAt(BLADE, ahead);
    return thick * Math.min(1, Math.max(0, 1 - inwards / Math.max(0.01, back - edge)) / (1 - RIDGE));
  };
  const scallops = Array.from({ length: 8 }, (_, i) => (Math.PI * (i + 6)) / 3.6);
  return group('tip', [0, 0, START], [
    // The ring that the chain is tied to.
    strand('tip_ring', 'swordGold', ring.map(([y, z]) => [0, y * 0.42, START - 0.2 + z * 0.42]), 0.13, { sides: 6, steps: 1, around: [999, 0] }),

    ...foldedSteel(),
    // The golden spine, with scallops filed into it.
    solid('spine', 'swordGold', golden.map((ahead) => {
      const [inwards, thick] = [goldAt(ahead), thickAt(ahead)];
      const high = heightAt(ahead, inwards) + 0.025;
      return [[-inwards, high], [0, thick + 0.025], [0.06, thick * 0.6], [0.06, -thick * 0.6], [0, -thick - 0.025], [-inwards, -high]].map(([out, y]) => at(spine(ahead, out), y, ahead));
    })),
    // Beads of gold and copper between the waves.
    ...scallops.map((ahead, i) => blob('scallop', i % 3 === 1 ? 'copper' : 'swordEdge', at(spine(ahead, -0.06), 0, ahead), [0.12, thickAt(ahead) + 0.07, 0.12], undefined, 8)),

    // The handle: two plates of copper with a gap between them, and walnut on the outside.
    plate('handle_core', 'gunmetal', HANDLE, 1, [-0.12, 0.12], { grow: -0.16, slope: 0.02 }),
    ...[1, 2].flatMap((column) => SIDES.map((side) => liner('liner', 'copper', column, side * 0.24, 0.085))),
    ...[0.62, 2.2].flatMap((ahead) => [1, 2].map((column) => drum('spacer', 'swordGold', 'y', at(rowAt(HANDLE, ahead)[column] * 0.9, 0, ahead), 0.11, 0.42))),
    ...SIDES.flatMap((side) => [
      walnutSide(side, [0.2, 0.6]),
      plate('window_floor', 'clockDark', [[0.8, -0.3, 0.46], [2.3, -0.3, 0.46]], side, [0.1, 0.22], { slope: 0.02 }),
      // What you see through the window: a dark roller between golden ends.
      drum('roller', 'gunmetal', 'z', at(WINDOW.x, side * 0.4, 1.52), 0.17, 0.62),
      ...[1.12, 1.92].map((ahead) => drum('roller_end', 'swordEdge', 'z', at(WINDOW.x, side * 0.4, ahead), 0.2, 0.18)),
      ...[0.93, 2.13].map((ahead) => blob('roller_nut', 'copper', at(WINDOW.x, side * 0.38, ahead), [0.12, 0.12, 0.1], undefined, 6)),
      ...[[-0.8, 0.74], [0.74, 0.74], [-0.52, 2.42], [0.52, 2.42], [0.02, 3.02]].flatMap(([x, ahead]) => screw(x, ahead, 0.6, side, 0.12)),

      // The collar: polished brass with cogs, and a strip of copper with three screws where the blade begins.
      plate('collar', 'collarBrass', COLLAR, side, [0, 0.5]),
      ...springCog(0.34, 4.14, 0.52, side, 0.38),
      ...springCog(-0.28, 3.72, 0.52, side, 0.25),
      ...screw(-0.42, 4.28, 0.5, side, 0.13),
      drum('jewel', 'navy', 'y', at(0.24, side * 0.52, 3.58), 0.1, 0.1),
      plate('strip', 'copper', [[4.5, -1.02, 0.82], [5, -1.2, 0.8]], side, [0, 0.56], { slope: 0.06 }),
      ...[-0.86, -0.22, 0.44].flatMap((x) => screw(x, 4.75, 0.56, side, 0.13)),
    ]),
    // Small blocks on the spine side of the collar.
    ...[3.75, 4.3].map((ahead) => drum('collar_block', 'swordGold', 'z', at(0.86, 0, ahead), 0.17, 0.32)),
  ]);
}
