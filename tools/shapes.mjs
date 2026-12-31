// Simple shapes made of boxes, and all colours.
// Measurements are in Blockbench units: 16 units are 1 metre.
// Models look towards -Z. x is right, y is up.

export const colors = {
  brass: [206, 156, 70],
  copper: [184, 102, 66],
  iron: [104, 106, 116],
  darkIron: [58, 58, 68],
  steel: [150, 154, 172],
  legSteel: [58, 60, 70],
  legBrass: [128, 92, 40],
  legCopper: [112, 58, 38],
  agedBrass: [104, 72, 38],
  bronze: [136, 88, 40],
  agedCopper: [112, 54, 34],
  gold: [176, 134, 56],
  /** For the big plates of the sword. */
  swordCopper: [136, 60, 24],
  swordGold: [172, 126, 34],
  swordEdge: [224, 178, 62],
  gunmetal: [62, 62, 70],
  /** The knife of the chain blade: the layers of its folded steel, and its collar. */
  damascusDark: [62, 69, 82],
  damascus: [92, 101, 116],
  damascusLight: [134, 145, 162],
  collarBrass: [206, 172, 104],
  darkWalnut: [82, 46, 28],
  walnut: [118, 72, 42],
  /** The revolver: old brass, its dark frame, and its grip. */
  antiqueBrass: [150, 112, 58],
  antiqueDark: [92, 68, 44],
  rosewood: [104, 32, 28],
  rosewoodDark: [58, 18, 18],
  hose: [40, 36, 36],
  glass: [30, 44, 60],
  leather: [96, 58, 36],
  wood: [122, 76, 44],
  vest: [52, 44, 46],
  vestLight: [74, 60, 58],
  trousers: [44, 38, 42],
  shirt: [214, 206, 188],
  boot: [58, 38, 30],
  strap: [128, 78, 42],
  armBrass: [138, 106, 52],
  eye: [40, 30, 30],
  lips: [168, 84, 76],
  white: [226, 214, 190],
  red: [190, 52, 40],
  canvas: [176, 146, 100],
  swordLaser: [70, 215, 235],
  rifleLaser: [120, 200, 255],
  enemyLaser: [255, 60, 44],
  gauntletGlow: [120, 214, 255],
  furnace: [255, 74, 30],
  fireInner: [255, 196, 96],
  fireMiddle: [255, 128, 40],
  fireOuter: [255, 70, 34],
  droneBrass: [112, 86, 28],
  dronePipe: [104, 46, 38],
  tankGreen: [96, 255, 88],
  mineCloth: [168, 44, 34],
  navy: [38, 52, 92],
  /** The captains of the sky fleet. */
  coat: [64, 58, 56],
  coatEdge: [96, 80, 68],
  oldCopper: [150, 96, 64],
  darkCopper: [98, 62, 44],
  weathered: [206, 160, 132],
  weatheredShade: [170, 122, 98],
  beard: [222, 218, 208],
  beardShade: [178, 172, 162],
  stripes: [158, 148, 130],
  stripesShade: [98, 90, 80],
  monocle: [255, 190, 70],
  potion: [255, 46, 78],
  /** The clockwork samurai. */
  samuraiTeal: [22, 82, 92],
  samuraiSea: [44, 102, 116],
  samuraiPale: [116, 158, 160],
  samuraiNavy: [20, 38, 60],
  samuraiGold: [150, 102, 42],
  samuraiBrass: [176, 128, 58],
  samuraiBronze: [98, 66, 38],
  samuraiBrown: [70, 45, 32],
  samuraiMask: [108, 70, 44],
  samuraiDark: [42, 38, 42],
  samuraiCloth: [34, 30, 34],
  samuraiGlove: [26, 24, 28],
  samuraiSash: [92, 32, 28],
  samuraiGlow: [48, 240, 204],
  samuraiBlade: [128, 255, 230],
  /** The clockwork ninja. */
  ninjaCloth: [34, 44, 52],
  ninjaShade: [24, 31, 38],
  ninjaHood: [46, 57, 66],
  ninjaFold: [60, 72, 82],
  ninjaLeather: [92, 48, 32],
  ninjaLeatherShade: [66, 34, 25],
  ninjaStrap: [48, 29, 23],
  ninjaGlove: [28, 26, 30],
  ninjaBrass: [198, 146, 56],
  ninjaGold: [158, 108, 40],
  ninjaBronze: [104, 68, 34],
  ninjaDark: [38, 35, 38],
  ninjaLens: [116, 152, 168],
  ninjaDial: [226, 204, 150],
  ninjaGoggle: [255, 184, 70],
  /** The rusty diver and the clockwork gull. */
  diverBrass: [158, 112, 52],
  diverCanvas: [112, 92, 66],
  diverFold: [84, 68, 50],
  diverIron: [72, 70, 74],
  diverLight: [120, 236, 214],
  verdigris: [78, 142, 122],
  gullBrass: [186, 140, 66],
  gullPale: [204, 184, 142],
  gullCanvas: [208, 190, 156],
  gullBeak: [214, 128, 48],
  gullDark: [70, 60, 56],
  /** The tall clock and the windup mouse. */
  clockWood: [92, 50, 30],
  clockWoodDark: [62, 34, 23],
  clockWoodLight: [124, 72, 40],
  clockDark: [36, 27, 25],
  clockBrass: [186, 138, 58],
  clockCream: [244, 226, 180],
  clockHeart: [255, 136, 40],
  clockEye: [255, 74, 36],
  mouseBrass: [192, 146, 72],
  mousePale: [208, 172, 108],
  mouseCopper: [156, 88, 56],
  mouseEar: [206, 128, 112],
  mouseNose: [196, 84, 84],
  mouseEye: [255, 96, 60],
  mouseDark: [52, 42, 40],
  mouseTooth: [236, 226, 202],
  /** The ticket inspector and the snapping suitcase. */
  inspectorCoat: [38, 48, 88],
  inspectorCoatLight: [60, 74, 122],
  inspectorTrousers: [34, 34, 44],
  inspectorDark: [34, 30, 34],
  inspectorBrass: [190, 142, 62],
  inspectorGold: [220, 176, 84],
  inspectorCopper: [160, 90, 56],
  inspectorSteel: [148, 152, 166],
  inspectorLight: [255, 236, 196],
  inspectorEye: [255, 250, 232],
  caseLeather: [134, 82, 46],
  caseStrap: [70, 42, 30],
  caseBrass: [188, 142, 64],
  caseTooth: [226, 190, 112],
  caseLining: [142, 34, 40],
  caseTongue: [206, 62, 66],
  caseEye: [255, 196, 70],
  caseTeal: [62, 118, 116],
  /** The Furnace Colossus. */
  colossusBrass: [186, 164, 86],
  colossusGold: [146, 106, 48],
  colossusSteel: [104, 106, 120],
  colossusCopper: [156, 84, 46],
  colossusPipe: [124, 54, 38],
  colossusDark: [44, 42, 50],
  colossusClaw: [72, 44, 36],
  colossusEye: [255, 40, 30],
  crackEdge: [20, 12, 12],
  crackGlow: [255, 66, 8],
  crackHeart: [255, 176, 48],
  /** The Hourkeeper. */
  hourSkin: [226, 218, 218],
  hourSkinShade: [176, 166, 180],
  hourCloth: [90, 76, 138],
  hourClothDark: [60, 50, 98],
  hourClothLight: [118, 102, 168],
  hourGold: [206, 148, 58],
  hourOrange: [216, 122, 38],
  hourCopper: [190, 100, 60],
  hourCopperLight: [222, 136, 88],
  hourCopperDark: [104, 54, 38],
  hourHair: [250, 248, 252],
  hourHairShade: [214, 212, 230],
  hourWrap: [208, 194, 172],
  hourRed: [184, 52, 40],
  hourLeather: [62, 40, 42],
  hourSteel: [66, 60, 82],
  hourDial: [240, 222, 178],
  hourBlade: [255, 104, 34],
  hourBladeHot: [255, 214, 150],
  hourEye: [255, 206, 104],
  hourHeart: [255, 186, 70],
  /** The Eva: unit zx. */
  evaRust: [80, 37, 26],
  evaRustDark: [54, 27, 21],
  evaRustLight: [98, 48, 32],
  evaPipe: [138, 66, 48],
  evaCloth: [84, 68, 112],
  evaSteel: [78, 83, 92],
  evaPale: [106, 113, 122],
  evaDark: [42, 36, 40],
  evaHose: [54, 50, 56],
  evaBone: [214, 188, 150],
  evaHazard: [222, 164, 36],
  evaWarning: [206, 48, 34],
  evaLight: [232, 244, 255],
  evaEye: [255, 236, 196],
  evaEmber: [255, 104, 30],
  evaSeat: [120, 236, 210],
  evaBlade: [255, 132, 44],
  evaLaser: [255, 58, 64],
  evaRail: [110, 206, 255],
  evaGold: [168, 118, 48],
  evaBladeSteel: [142, 148, 160],
  /** The Crown Engine, and the hat of its baron. The game colors its lights, which are white here. */
  crownGold: [146, 104, 48],
  crownBronze: [104, 70, 36],
  crownPale: [184, 144, 80],
  crownSilver: [164, 166, 176],
  crownSteel: [126, 128, 138],
  crownIron: [70, 68, 76],
  crownDark: [44, 42, 50],
  crownPipe: [128, 66, 44],
  crownDial: [238, 230, 208],
  crownRed: [150, 40, 36],
  crownLight: [255, 255, 255],
  crownEmber: [255, 138, 48],
  crownHat: [40, 32, 46],
  /** The dagger that cuts reality: the space between two worlds, and the light that comes through. */
  evaVoid: [22, 20, 36],
  evaRift: [206, 238, 255],
  /** The game gives these parts their real colour. */
  plain: [255, 255, 255],
  plainShade: [212, 206, 206],
  plainMid: [194, 194, 196],
  /** The gloves of the butler. */
  glove: [236, 232, 224],
  /** The cheeks of the porcelain doll. */
  rouge: [226, 140, 130],
};

/**
 * A box from corner to corner. Names starting with "glow" are fully lit in the game. Names
 * starting with "matte" do not shine on models that are made of metal.
 */
export function box(name, color, from, to, turn) {
  return { name, color: colors[color], from, to, ...turn };
}

/** Boxes that move together around `pivot`. Can contain more groups, such as a shin. */
export function group(name, pivot, boxes) {
  return { name, pivot, boxes };
}

/** A cog made of crossed bars, facing along X or Z. */
export function cog(color, centre, radius, thickness, axis) {
  const [x, y, z] = centre;
  const t = thickness / 2;
  const w = radius * 0.42;
  const from = axis === 'x' ? [x - t, y - radius, z - w] : [x - w, y - radius, z - t];
  const to = axis === 'x' ? [x + t, y + radius, z + w] : [x + w, y + radius, z + t];
  return [0, 45, 90, 135].map((angle) =>
    box('cog', color, from, to, {
      origin: centre,
      rotation: axis === 'x' ? [angle, 0, 0] : [0, 0, angle],
    }),
  );
}

export const degrees = (radians) => (radians * 180) / Math.PI;

/** A straight bar between two points. */
export function rod(name, color, start, end, width, height = width) {
  const middle = start.map((value, i) => (value + end[i]) / 2);
  const [dx, dy, dz] = end.map((value, i) => value - start[i]);
  const length = Math.hypot(dx, dy, dz);
  const half = [width / 2, height / 2, length / 2];
  return box(name, color, middle.map((v, i) => v - half[i]), middle.map((v, i) => v + half[i]), {
    origin: middle,
    rotation: [degrees(-Math.asin(dy / length)), degrees(Math.atan2(dx, dz)), 0],
  });
}

/**
 * A round part made of `bars` crossed bars. It looks along Z, and `tilt` (in degrees) lifts
 * its back end. 4 bars make a smooth barrel. More and thinner bars make the teeth of a cog.
 */
export function round(name, color, centre, radius, length, { tilt = 0, bars = 4, barWidth = 0.414, stagger = 0 } = {}) {
  const lift = (-tilt * Math.PI) / 180;
  return Array.from({ length: bars }, (_, i) => {
    const half = [radius * barWidth, radius, length / 2 - i * stagger];
    const turn = (i * Math.PI) / bars;
    // First turned around its own axis, then tilted. Written as turns around x, y and z.
    const rotation = [
      Math.atan2(Math.sin(lift) * Math.cos(turn), Math.cos(lift)),
      Math.asin(-Math.sin(lift) * Math.sin(turn)),
      Math.atan2(Math.cos(lift) * Math.sin(turn), Math.cos(turn)),
    ].map(degrees);
    const from = centre.map((value, axis) => value - half[axis]);
    const to = centre.map((value, axis) => value + half[axis]);
    return box(name, color, from, to, { origin: centre, rotation });
  });
}

/** Each bar of a round part is this much shorter, or their flat ends would flicker. */
export const STAGGER = 0.025;

/** Like `round`, with ends that look clean from close by. */
export const tube = (name, color, centre, radius, length) =>
  round(name, color, centre, radius, length, { stagger: STAGGER });

/** Like `tube`, for parts that look along X or Y. */
export function wheel(name, color, axis, centre, radius, length) {
  return [0, 45, 90, 135].map((angle, i) => {
    const long = length / 2 - i * STAGGER;
    const half = axis === 'x' ? [long, radius, radius * 0.414] : [radius * 0.414, long, radius];
    const from = centre.map((value, side) => value - half[side]);
    const to = centre.map((value, side) => value + half[side]);
    const rotation = axis === 'x' ? [angle, 0, 0] : [0, angle, 0];
    return box(name, color, from, to, { origin: centre, rotation });
  });
}

/** A ball made of round slices. */
export function ball(name, color, centre, radius) {
  return [15, 35, 55, 75].flatMap((angle) => {
    const turn = (angle * Math.PI) / 180;
    return tube(name, color, centre, radius * Math.cos(turn), 2 * radius * Math.sin(turn));
  });
}

/** Straight bars from point to point. */
export function pipe(name, color, points, width) {
  return points.slice(1).map((point, i) => rod(name, color, points[i], point, width));
}

/** Evenly spaced points on a circle, as [x, y]. */
export function around(count, radius) {
  return Array.from({ length: count }, (_, i) => {
    const angle = ((i + 0.5) / count) * Math.PI * 2;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
}

/**
 * A curl of metal in the plane that you see from the side. It starts at `startDegrees` (0 is
 * the back, 90 the top) and winds inwards. `direction` is 1 or -1.
 */
export function scroll(name, color, [x, y, z], radius, startDegrees, direction) {
  const steps = 9;
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const angle = ((startDegrees + direction * i * 50) * Math.PI) / 180;
    const reach = radius * (1 - (0.75 * i) / steps);
    return [x, y + Math.sin(angle) * reach, z + Math.cos(angle) * reach];
  });
  return pipe(name, color, points, 0.24);
}

/** Cloth, leather, skin and hair do not shine. */
export const cloth = (name, color, from, to, turn) => box(`matte_${name}`, color, from, to, turn);
