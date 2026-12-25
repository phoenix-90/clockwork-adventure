import { Euler, Quaternion, Vector3 } from 'three';

const RAIL = 1;
const HULL_HEIGHT = 4.9;
/** From the deck down to the row of portholes, and how wide the hull still is there. */
const PORTHOLES = { below: 2.3, width: 0.95 };
const SHOW_ONLY = { solid: false };
const SIDEWAYS = [0, 90, 0];
const BOTH_SIDES = [-1, 1];

/** What the two kinds of ships in the fleet are made of. */
const STYLES = {
  bronze: { hull: 'bronze plates', trim: 'dark bronze', cabin: 'bronze plates', bag: 'bronze plates', ribs: 'dark bronze', ribCount: 14, ribSize: 0.13 },
  amber: { hull: 'rose copper', trim: 'brass', cabin: 'rose copper', bag: 'amber canvas', ribs: 'copper', ribCount: 10, ribSize: 0.17 },
};

/**
 * An airship that flies towards -Z, with its deck at height `y`. `style` is 'bronze' for a plated
 * warship with a metal gas bag, or 'amber' for a steamer under glowing cloth.
 *
 * `gaps` are openings in the railing: { side: 'left' | 'right', from, to } along the ship, and
 * `openStern` one at its back. `chimneys` is where they stand along the ship, if not on the engines.
 * Only give a ship a `bowsprit` or a `sternPropeller` where nobody has to jump past it.
 */
export function airship(room, ship) {
  const { note, x, y, z, width, length, style, gaps = [], openStern = false, clearance = 8 } = ship;
  const look = STYLES[style];
  const [back, front] = [z + length / 2, z - length / 2];

  room.box([x, y - 0.5, z], [width, 0.5, length], 'planks', { note: `${note}: deck, bow and hull` });
  // A box standing on its corner makes a pointed bow. Slightly lower, or both decks would flicker.
  const corner = width / Math.SQRT2;
  room.box([x, y - 0.52, front], [corner, 0.5, corner], 'planks', { turn: [0, 45, 0] });
  const bow = width / 2 + 0.7;
  room.add('hulls', {
    at: [x, y - 0.08 - HULL_HEIGHT, z], size: [width + 0.5, HULL_HEIGHT, length + 0.5], bow, material: look.hull, trim: look.trim,
  });

  for (const side of ['left', 'right']) {
    const at = x + (side === 'left' ? -1 : 1) * (width / 2 - 0.1);
    const openings = gaps.filter((gap) => gap.side === side).sort((a, b) => b.from - a.from);
    let from = back;
    for (const gap of [...openings, { from: front, to: front }]) {
      rail(room, [at, y, (from + gap.from) / 2], from - gap.from, 'z', style === 'amber');
      from = gap.to;
    }
  }
  const sternParts = openStern ? [[-1, width / 2 - 1.6], [1, width / 2 - 1.6]] : [[0, width]];
  for (const [side, long] of sternParts) {
    rail(room, [x + side * (width / 2 - long / 2), y, back - 0.1], long, 'x', style === 'amber');
  }

  const high = 9;
  const bag = { x, y: y + clearance + high / 2, z, width: width * 1.25, high, length: length * 1.18 };
  room.add('balloons', {
    note: `${note}: balloon`, at: [x, bag.y, z], size: [bag.width, high, bag.length],
    material: look.bag, ribs: look.ribs, ribCount: look.ribCount, ribSize: look.ribSize,
  });
  for (const share of [-0.34, 0, 0.34]) {
    for (const side of BOTH_SIDES) room.post([x + side * width * 0.46, y, z + share * length], 0.07, clearance + 2.4, 'iron');
  }
  for (const side of BOTH_SIDES) {
    for (const [from, to] of [[0.46, 0.3], [0.2, 0.36], [-0.2, -0.36], [-0.46, -0.3]]) {
      const below = [x + side * (width / 2), y, z + from * length];
      rod(room, below, [x + side * bag.width * 0.42, bag.y - high * 0.22, z + to * length], 0.035, 'iron');
    }
  }

  sideEngines(room, ship);
  portholes(room, ship);
  hullPipes(room, ship);
  if (ship.sternPropeller) sternPropeller(room, [x, y - 2.7, back]);
  if (style === 'bronze') {
    bagTurbines(room, bag);
    bagMachinery(room, bag);
    keel(room, ship);
    fins(room, bag, 6, 'dark bronze');
  } else {
    sideCogs(room, ship);
    cargoPlatform(room, [x, y, z + length * 0.05]);
    fins(room, bag, 4, 'copper');
  }
  if (ship.bowsprit) bowsprit(room, [x, y, front - bow], bag);
}

/** A ship that is too far away to reach, so it is not solid. */
export function distantShip(room, [x, y, z], style, more) {
  const look = STYLES[style];
  const bag = { x, y: y + 9, z, width: 11, high: 9, length: 28 };
  room.add('balloons', {
    ...more, ...SHOW_ONLY, at: [x, bag.y, z], size: [bag.width, bag.high, bag.length],
    material: look.bag, ribs: look.ribs, ribCount: look.ribCount, ribSize: look.ribSize,
  });
  room.add('hulls', { ...SHOW_ONLY, at: [x, y - 3, z], size: [6, 3.4, 14], bow: 5, material: look.hull, trim: look.trim });
  room.box([x, y + 0.4, z + 3], [3.4, 2, 4], look.cabin, SHOW_ONLY);
  for (const side of BOTH_SIDES) {
    turbine(room, [x + side * 3.8, y - 1, z + 4], { radius: 1, length: 3, spin: side * 160, more: SHOW_ONLY });
    for (const share of [-5, 5]) rod(room, [x + side * 2.6, y, z + share], [x + side * 3.4, y + 6.5, z + share], 0.07, 'iron');
  }
  fins(room, bag, style === 'bronze' ? 6 : 4, look.trim);
}

/** A house on deck, with lit windows and a door painted on the side that `facing` (1: +Z) names. */
export function cabin(room, [x, y, z], [width, height, depth], style, facing = 1) {
  room.box([x, y, z], [width, height, depth], STYLES[style].cabin);
  room.taper([x, y + height, z], [width + 0.7, 0.9, depth + 0.7], [width * 0.6, depth * 0.6], style === 'bronze' ? 'dark bronze' : 'copper');
  for (const side of BOTH_SIDES) {
    room.box([x + side * (width / 2), y + 1, z], [0.08, 1.1, depth * 0.6], 'paper window');
    room.box([x + side * width * 0.32, y + 1, z + facing * (depth / 2)], [width * 0.2, 1.1, 0.08], 'paper window');
    for (const end of BOTH_SIDES) {
      room.box([x + side * (width / 2), y, z + end * (depth / 2)], [0.22, height, 0.22], 'brass', SHOW_ONLY);
    }
    room.pipe([x + side * (width / 2 + 0.1), y + height - 0.3, z], depth, 'z', 0.09, 'copper', SHOW_ONLY);
  }
  room.box([x, y, z + facing * (depth / 2)], [1.2, 2.1, 0.12], 'brass');
}

/** A barrel with a fan at both ends, and cyan light behind the blades. `at` is its middle. */
function turbine(room, [x, y, z], { radius, length, spin, more = {} }) {
  room.pipe([x, y, z], length, 'z', radius, 'bronze plates', more);
  for (const share of [-0.32, 0, 0.32]) {
    room.pipe([x, y, z + share * length], 0.22, 'z', radius + 0.07, 'brass', SHOW_ONLY);
  }
  // One long lamp through the whole barrel, that looks out at both ends.
  room.pipe([x, y, z], length + 0.1, 'z', radius * 0.84, 'turbine light', SHOW_ONLY);
  for (const end of BOTH_SIDES) turbineFace(room, [x, y, z + end * (length / 2 + 0.05)], radius, end, spin);
}

/** The blades and the rim in front of a round lamp. */
function turbineFace(room, [x, y, z], radius, end, spin) {
  room.add('rings', { at: [x, y, z], radius: radius * 0.96, thickness: radius * 0.13, material: 'brass' });
  room.add('propellers', { at: [x, y, z + end * radius * 0.08], radius: radius * 0.86, blades: 7, spin, material: 'dark bronze' });
}

function sideEngines(room, { x, y, z, width, length, engineRadius = 1.15, engineDepth = 1.9, chimneys }) {
  const back = z + length / 2;
  const long = engineRadius * 3.8;
  for (const side of BOTH_SIDES) {
    const at = [x + side * (width / 2 + engineRadius * 0.95), y - engineDepth, back - 0.7 - long / 2];
    turbine(room, at, { radius: engineRadius, length: long, spin: side * 160 });
    // Pipes that bring the steam from the hull.
    for (const offset of [-0.25, 0.1]) {
      const from = [at[0], at[1] + engineRadius * 0.9, at[2] + offset * long];
      rod(room, from, [x + side * (width / 2 + 0.1), y - 0.4, from[2] - 0.7], 0.13, 'copper');
    }
    const places = chimneys ?? [at[2] + long * 0.1, at[2] - long * 0.2];
    if (chimneys) {
      const middle = (chimneys[0] + chimneys[1]) / 2;
      room.pipe([at[0], at[1], middle], 3, 'z', 0.6, 'copper');
      for (const end of BOTH_SIDES) room.pipe([at[0], at[1], middle + end * 1.1], 0.2, 'z', 0.66, 'brass', SHOW_ONLY);
    }
    places.forEach((place, i) => chimney(room, [at[0], at[1] + 0.4, place], engineDepth + 2.3 - i * 0.7, 0.24));
  }
}

/** A chimney with a brass top, and the steam that comes out of it. */
function chimney(room, [x, y, z], height, radius, push = [0, 2.6, 5]) {
  room.post([x, y, z], radius, height, 'copper');
  for (const [at, high] of [[height - radius, radius], [height * 0.55, radius * 0.6]]) {
    room.post([x, y + at, z], radius * 1.35, high, 'brass', SHOW_ONLY);
  }
  room.add('smoke', { at: [x, y + height, z], push, size: radius * 2.2 });
}

function portholes(room, { x, y, z, width, length }) {
  // Behind them are the engines, and the hull gets narrower in front of them.
  const count = Math.floor((length * 0.62) / 2.6);
  for (let i = 0; i < count; i++) {
    const place = z + length * 0.16 - i * 2.6;
    for (const side of BOTH_SIDES) {
      const at = [x + side * (width / 2 + 0.25) * PORTHOLES.width, y - PORTHOLES.below, place];
      room.pipe(at, 0.16, 'x', 0.42, 'porthole light', SHOW_ONLY);
      room.add('rings', { at: [at[0] + side * 0.06, at[1], at[2]], radius: 0.46, thickness: 0.12, turn: SIDEWAYS, material: 'brass' });
    }
  }
  // Three more in the stern.
  for (const share of [-0.28, 0, 0.28]) {
    const at = [x + share * width, y - 1.45, z + length / 2 + 0.27];
    room.pipe(at, 0.12, 'z', 0.5, 'porthole light', SHOW_ONLY);
    room.add('rings', { at: [at[0], at[1], at[2] + 0.05], radius: 0.56, thickness: 0.14, material: 'brass' });
  }
}

function hullPipes(room, { x, y, z, width, length }) {
  for (const side of BOTH_SIDES) {
    const at = x + side * (width / 2 + 0.42);
    for (const [below, radius, share, material] of [[0.85, 0.15, 0.62, 'copper'], [1.2, 0.09, 0.5, 'brass']]) {
      const middle = z - length * 0.1;
      room.pipe([at, y - below, middle], length * share, 'z', radius, material, SHOW_ONLY);
      for (const end of BOTH_SIDES) {
        const from = [at, y - below, middle + (end * length * share) / 2];
        rod(room, from, [at - side * 0.6, from[1] - 0.5, from[2]], radius, material);
      }
    }
  }
}

/** A big slow propeller behind the ship. `z` is the stern. */
function sternPropeller(room, [x, y, z]) {
  room.pipe([x, y, z + 0.5], 2.2, 'z', 0.4, 'copper', SHOW_ONLY);
  room.pipe([x, y, z + 0.6], 0.3, 'z', 0.62, 'brass', SHOW_ONLY);
  room.add('propellers', { at: [x, y, z + 1.7], radius: 2.5, blades: 8, spin: 200, material: 'brass' });
}

/** Cogs that turn each other, on both sides of the hull. */
function sideCogs(room, { x, y, z, width, length }) {
  const middle = z - length * 0.1;
  for (const side of BOTH_SIDES) {
    const at = x + side * (width / 2 + 0.72);
    const wheels = [[0, 1.9, 1.35, 18, 'brass'], [-1.75, 1.05, 0.72, 9, 'copper'], [1.5, 3.25, 0.8, 10, 'copper']];
    wheels.forEach(([along, below, radius, teeth, material], i) => {
      const spin = (i === 0 ? 1 : -1) * side * (30 * 18) / teeth;
      room.cog([at, y - below, middle + along], radius, teeth, spin, material, SIDEWAYS);
      room.pipe([at - side * 0.3, y - below, middle + along], 1, 'x', radius * 0.2, 'iron', SHOW_ONLY);
    });
  }
}

/** Cargo on a small platform that hangs below the ship. */
function cargoPlatform(room, [x, y, z]) {
  const floor = y - 8.4;
  room.box([x, floor, z], [2.8, 0.2, 2.8], 'planks');
  for (const [dx, dz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    rod(room, [x + dx * 1.3, floor, z + dz * 1.3], [x + dx * 0.6, y - 4.6, z + dz * 0.6], 0.05, 'iron');
  }
  for (const side of BOTH_SIDES) rail(room, [x + side * 1.3, floor + 0.2, z], 2.8, 'z');
  room.box([x - 0.4, floor + 0.2, z], [1.1, 1.1, 1.1], 'brass');
  room.cog([x, y - 5.1, z], 0.7, 10, 24, 'copper', SIDEWAYS);
}

/** Pipes and spikes below a bronze ship. */
function keel(room, { x, y, z, width, length }) {
  for (const side of BOTH_SIDES) {
    room.pipe([x + side * 1.1, y - 5.1, z + 0.5], length * 0.6, 'z', 0.38, 'copper', SHOW_ONLY);
    for (const share of [-0.2, 0, 0.2]) {
      room.pipe([x + side * 1.1, y - 5.1, z + 0.5 + share * length], 0.25, 'z', 0.46, 'brass', SHOW_ONLY);
    }
    // Flat spikes that stand out from the stern.
    const at = new Vector3(x + side * (width / 2 + 0.3), y - 3.6, z + length * 0.42);
    fin(room, at, { angle: side * -105, height: 3.2, length: 3, material: 'dark bronze' });
  }
  for (const share of [-0.25, 0.05, 0.3]) {
    room.taper([x, y - 6.9, z + share * length], [0.06, 2.1, 0.06], [0.3, 0.3], 'dark bronze', SHOW_ONLY);
  }
}

/** A pole that sticks out in front, with ropes to the gas bag. The point is the tip of the bow. */
function bowsprit(room, [x, y, z], bag) {
  const tip = [x, y + 1.5, z - 5];
  rod(room, [x, y - 0.9, z + 2.4], tip, 0.2, 'dark bronze');
  rod(room, [x, y - 2.6, z + 2.2], [x, y + 0.6, z - 2.4], 0.1, 'brass');
  for (const side of BOTH_SIDES) {
    rod(room, tip, [x + side * bag.width * 0.2, bag.y - bag.high * 0.2, bag.z - bag.length * 0.44], 0.035, 'iron');
  }
}

/** Caps with a turbine on both ends of a gas bag. */
function bagTurbines(room, { x, y, z, high, length }) {
  const radius = high * 0.13;
  for (const end of BOTH_SIDES) {
    const face = z + end * (length / 2 + 0.45);
    room.pipe([x, y, face - end * 0.7], 1.4, 'z', radius, 'dark bronze', SHOW_ONLY);
    room.pipe([x, y, face - end * 1.2], 0.3, 'z', radius * 1.5, 'brass', SHOW_ONLY);
    room.pipe([x, y, face], 0.2, 'z', radius * 0.84, 'turbine light', SHOW_ONLY);
    turbineFace(room, [x, y, face + end * 0.1], radius, end, 160);
  }
}

/** Boilers, windows and chimneys on both sides of a metal gas bag. */
function bagMachinery(room, { x, y, z, width, high, length }) {
  const long = length * 0.34;
  for (const side of BOTH_SIDES) {
    const at = [x + side * (width / 2 + 0.3), y - high * 0.1, z + length * 0.04];
    room.pipe(at, long, 'z', 0.85, 'bronze plates', SHOW_ONLY);
    for (const share of [-0.5, -0.2, 0.2, 0.5]) {
      room.pipe([at[0], at[1], at[2] + share * long], 0.24, 'z', 0.94, 'brass', SHOW_ONLY);
    }
    for (const share of [-0.35, 0, 0.35]) {
      const lamp = [at[0] + side * 0.8, at[1], at[2] + share * long];
      room.pipe(lamp, 0.24, 'x', 0.42, 'turbine light', SHOW_ONLY);
      room.add('rings', { at: [lamp[0] + side * 0.08, lamp[1], lamp[2]], radius: 0.48, thickness: 0.13, turn: SIDEWAYS, material: 'brass' });
    }
    [2.6, 3.4, 2.9, 2].forEach((height, i) => {
      const place = [x + side * (width / 2 + 0.12), at[1] + 0.5, at[2] + (0.3 - i * 0.14) * long];
      if (i === 1) chimney(room, place, height, 0.26, [0, 2.4, 6]);
      else room.post(place, 0.2, height, i % 2 ? 'dark bronze' : 'copper', SHOW_ONLY);
    });
    // A gondola with a row of windows in front of the boilers.
    const gondola = [x + side * width * 0.49, y - high * 0.02, z - length * 0.24];
    room.box(gondola, [1.7, 1.5, 4.2], 'bronze plates', SHOW_ONLY);
    room.taper([gondola[0], gondola[1] + 1.5, gondola[2]], [1.9, 0.5, 4.5], [0.8, 3], 'dark bronze', SHOW_ONLY);
    room.taper([gondola[0], gondola[1] - 0.8, gondola[2]], [0.6, 0.8, 2.6], [1.7, 4.2], 'dark bronze', SHOW_ONLY);
    room.box([gondola[0] + side * 0.85, gondola[1] + 0.5, gondola[2]], [0.08, 0.7, 3.6], 'paper window', SHOW_ONLY);
    room.pipe([x + side * width * 0.45, y - high * 0.3, z - length * 0.02], length * 0.5, 'z', 0.16, 'copper', SHOW_ONLY);
  }
}

/** Pointed fins around the back of a gas bag. */
function fins(room, bag, count, material) {
  const share = 0.8;
  const narrow = (1 - share ** 2.3) ** 0.62;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * 360;
    const radians = (angle * Math.PI) / 180;
    const foot = new Vector3(
      bag.x - (Math.sin(radians) * narrow * bag.width) / 2,
      bag.y + (Math.cos(radians) * narrow * bag.high) / 2,
      bag.z + (share * bag.length) / 2,
    );
    fin(room, foot, { angle, height: 3.6, length: 4.4, material });
  }
}

/** A flat fin that leans back. `angle` turns it around the ship, and 0 is upright. */
function fin(room, foot, { angle, height, length, material }) {
  const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), (angle * Math.PI) / 180);
  turn.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.6));
  const middle = foot.clone().add(new Vector3(0, height * 0.42, 0).applyQuaternion(turn));
  room.taper([middle.x, middle.y - height / 2, middle.z], [0.26, height, length], [0.08, length * 0.12], material, { turn: degrees(turn), ...SHOW_ONLY });
}

/** A thin round rod between two points, only for show. */
function rod(room, from, to, radius, material) {
  const [start, end] = [new Vector3(...from), new Vector3(...to)];
  const length = start.distanceTo(end);
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), end.clone().sub(start).normalize());
  const middle = start.lerp(end, 0.5);
  room.post([middle.x, middle.y - length / 2, middle.z], radius, length, material, { turn: degrees(turn), ...SHOW_ONLY });
}

function degrees(turn) {
  const { x, y, z } = new Euler().setFromQuaternion(turn);
  return [x, y, z].map((angle) => (angle * 180) / Math.PI);
}

/** A handrail around its middle. `lattice` fills it with crossed rods. */
function rail(room, [x, y, z], length, axis, lattice = false) {
  if (length < 0.3) return;
  const size = (thick, high, long) => (axis === 'x' ? [long, high, thick] : [thick, high, long]);
  room.box([x, y + RAIL - 0.12, z], size(0.16, 0.12, length), 'brass');
  room.box([x, y + 0.4, z], size(0.06, 0.08, length), 'iron');
  const count = Math.max(1, Math.round(length / 2.5));
  const place = (i) => {
    const offset = (i / count - 0.5) * (length - 0.16);
    return [x + (axis === 'x' ? offset : 0), z + (axis === 'z' ? offset : 0)];
  };
  for (let i = 0; i <= count; i++) {
    const [postX, postZ] = place(i);
    room.box([postX, y, postZ], [0.14, RAIL - 0.12, 0.14], 'brass');
    if (!lattice || i === 0) continue;
    const [beforeX, beforeZ] = place(i - 1);
    const [low, high] = [y + 0.06, y + RAIL - 0.12];
    rod(room, [beforeX, low, beforeZ], [postX, high, postZ], 0.035, 'brass');
    rod(room, [beforeX, high, beforeZ], [postX, low, postZ], 0.035, 'brass');
  }
}
