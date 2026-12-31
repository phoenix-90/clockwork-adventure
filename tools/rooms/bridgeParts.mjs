import { Euler, MathUtils, Quaternion, Vector3 } from 'three';

const SHOW_ONLY = { solid: false };
const BOTH_SIDES = [-1, 1];
const RAIL_HEIGHT = 1;

/** Metal plates on girders. `span` is [left, right] and `reach` [front, back], with front the smaller number. */
export function deck(room, [left, right], [front, back], more = {}) {
  const [x, z] = [(left + right) / 2, (front + back) / 2];
  const [width, length] = [right - left, back - front];
  room.box([x, -0.6, z], [width, 0.6, length], 'iron', more);
  // Only for the eye: girders below, which you see when you look over the edge.
  for (const side of BOTH_SIDES) room.box([x + side * (width / 2 - 0.35), -2.4, z], [0.7, 1.8, length], 'dark bronze', SHOW_ONLY);
  for (let at = front + 1.5; at < back; at += 4) room.box([x, -1.9, at], [width - 1, 1.3, 0.5], 'dark bronze', SHOW_ONLY);
}

/** Two rails on sleepers, along the middle. They are flat, so that nobody trips over them. */
export function track(room, [front, back], more = {}) {
  const [z, length] = [(front + back) / 2, back - front];
  for (const side of BOTH_SIDES) room.box([side * 0.9, 0, z], [0.16, 0.09, length], 'brass', { ...SHOW_ONLY, ...(side < 0 ? more : {}) });
  for (let at = front + 0.6; at < back; at += 1.4) room.box([0, 0, at], [2.9, 0.045, 0.45], 'dark wood', SHOW_ONLY);
}

/** A railing along the bridge that you can jump over. */
export function rail(room, x, [front, back], more = {}) {
  const [z, length] = [(front + back) / 2, back - front];
  room.box([x, RAIL_HEIGHT - 0.12, z], [0.16, 0.12, length], 'brass', more);
  room.box([x, 0.42, z], [0.08, 0.08, length], 'copper');
  const posts = Math.max(1, Math.round(length / 3));
  for (let i = 0; i <= posts; i++) room.box([x, 0, front + 0.12 + (i / posts) * (length - 0.24)], [0.24, RAIL_HEIGHT + 0.12, 0.24], 'dark bronze');
}

/** A post with a gas lamp. Only some of them really give light, because that costs time in every picture. */
export function gasLamp(room, [x, y, z], lit, more = {}) {
  room.post([x, y, z], 0.22, 0.5, 'dark bronze', more);
  room.post([x, y + 0.5, z], 0.08, 3, 'dark bronze');
  room.ball([x, y + 3.75, z], [0.5, 0.62, 0.5], 'lantern', SHOW_ONLY);
  room.taper([x, y + 4, z], [0.75, 0.35, 0.75], [0.15, 0.15], 'brass', SHOW_ONLY);
  if (lit) room.lamp([x, y + 3.75, z], '#ffc46a', 1.5, 20);
}

/** One of the thick ropes that carry the bridge, from one point to another, with thin ones down to the deck. */
export function cable(room, x, [fromY, fromZ], [toY, toZ], sag, more = {}) {
  const pieces = Math.max(4, Math.round(Math.abs(toZ - fromZ) / 5));
  const at = (share) => [MathUtils.lerp(fromY, toY, share) - sag * 4 * share * (1 - share), MathUtils.lerp(fromZ, toZ, share)];
  for (let i = 0; i < pieces; i++) {
    const [[y0, z0], [y1, z1]] = [at(i / pieces), at((i + 1) / pieces)];
    const length = Math.hypot(y1 - y0, z1 - z0) + 0.1;
    const turn = MathUtils.radToDeg(Math.atan2(z1 - z0, y1 - y0));
    room.post([x, (y0 + y1) / 2 - length / 2, (z0 + z1) / 2], 0.24, length, 'dark bronze', { ...(i === 0 ? more : {}), turn: [turn, 0, 0] });
    if (i > 0 && y0 > 1.6) room.post([x, 0, z0], 0.05, y0, 'iron', SHOW_ONLY);
  }
}

/** A tower that carries the cables: two legs, and beams with turning cogs between them. */
export function tower(room, z, { legs, width = 3.4, height = 22, foot = -30 }, more = {}) {
  const half = width / 2;
  BOTH_SIDES.forEach((side) => {
    const x = side * legs;
    room.box([x, foot, z], [width, height - foot, width], 'bronze plates', side < 0 ? more : {});
    for (const [cornerX, cornerZ] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      room.box([x + cornerX * half, foot, z + cornerZ * half], [0.4, height - foot, 0.4], 'dark bronze');
    }
    for (const y of [0, 5.5, 11, 16.5]) room.box([x, y, z], [width + 0.7, 0.6, width + 0.7], 'brass');
    for (const face of BOTH_SIDES) room.box([x, 2.4, z + face * (half + 0.03)], [0.9, 2, 0.08], 'porthole light', SHOW_ONLY);
    room.taper([x, height, z], [width + 1, 2.4, width + 1], [0.5, 0.5], 'dark bronze');
  });
  const inside = 2 * legs - width;
  room.box([0, height - 3, z], [inside, 1.4, width * 0.6], 'bronze plates');
  room.box([0, height - 7.6, z], [inside, 0.8, width * 0.5], 'dark bronze');
  for (const face of BOTH_SIDES) {
    const front = z + face * (width * 0.3 + 0.35);
    room.cog([0, height - 4.8, front], 2.5, 16, face * 14, 'brass', [0, 0, 0]);
    room.cog([3.9, height - 4.3, front], 1.5, 10, face * -22.4, 'copper', [0, 0, 0]);
    room.cog([-3.9, height - 5.3, front], 1.5, 10, face * -22.4, 'copper', [0, 0, 0]);
  }
}

/** A gatehouse across the bridge, and the gate of the arena in it. */
export function gatehouse(room, z, [left, right], gate, note) {
  const [width, height] = [6, 6];
  room.wallWithDoorway(z, [left, right], [-0.6, 13.4], { width, height }, 'bronze plates', { note, thickness: 1.8, step: 'iron' });
  room.box([(left + right) / 2, 13.4, z], [right - left + 1, 0.7, 2.6], 'brass');
  for (const side of BOTH_SIDES) {
    room.box([side * (width / 2 + 0.45), 0, z], [0.9, height + 0.6, 2.5], 'dark bronze');
    room.box([side * right, -3, z], [2.6, 19, 3], 'dark bronze');
    room.taper([side * right, 16, z], [3.4, 2.6, 3.6], [0.4, 0.4], 'brass');
    for (const face of BOTH_SIDES) room.box([side * (right * 0.62), 7.4, z + face * 0.92], [1.6, 2.6, 0.08], 'amber window', SHOW_ONLY);
  }
  room.box([0, height + 0.02, z], [width + 1.8, 0.58, 2.5], 'dark bronze');
  for (const face of BOTH_SIDES) {
    room.cog([0, 10, z + face * 1.1], 2.2, 14, face * 16, 'brass', [0, 0, 0]);
    room.cog([3.4, 9.4, z + face * 1.1], 1.3, 9, face * -24.9, 'copper', [0, 0, 0]);
  }
  room.add('doors', { note: `gate: ${note}`, at: [0, 0, z], size: [width, height, 0.5], material: 'brass', arena: gate });
}

/**
 * The wreck of a train car, 9 m long. `turn` is around the upright axis and `roll` over its side, in degrees.
 * `at` is the middle of its underside before it is turned.
 */
export function trainCar(room, at, { turn = 0, roll = 0, body = 'rose copper', engine = false }, more = {}) {
  const whole = new Quaternion().setFromEuler(new Euler(0, MathUtils.degToRad(turn), 0)).multiply(new Quaternion().setFromEuler(new Euler(0, 0, MathUtils.degToRad(roll))));
  const lift = Math.abs(Math.sin(MathUtils.degToRad(roll))) * 1.6;
  const place = (offset, extra = new Quaternion()) => {
    const { x, y, z } = new Vector3(...offset).applyQuaternion(whole);
    const angles = new Euler().setFromQuaternion(whole.clone().multiply(extra));
    return { middle: [at[0] + x, at[1] + lift + y, at[2] + z], turn: [angles.x, angles.y, angles.z].map(MathUtils.radToDeg) };
  };
  const block = (offset, size, material, extras = {}) => {
    const { middle: [x, y, z], turn: turned } = place(offset);
    room.box([x, y - size[1] / 2, z], size, material, { ...extras, turn: turned });
  };
  const round = (offset, radius, length, axis, material, extras = {}) => {
    const extra = new Quaternion().setFromEuler(axis === 'x' ? new Euler(0, 0, Math.PI / 2) : axis === 'z' ? new Euler(Math.PI / 2, 0, 0) : new Euler());
    const { middle: [x, y, z], turn: turned } = place(offset, extra);
    room.post([x, y - length / 2, z], radius, length, material, { ...extras, turn: turned });
  };

  block([0, 0.75, 0], [2.6, 0.5, 9], 'dark bronze', more);
  for (const z of [-3.2, -1.9, 1.9, 3.2]) {
    for (const side of BOTH_SIDES) round([side * 1.25, 0.5, z], 0.5, 0.2, 'x', 'iron', SHOW_ONLY);
  }
  if (engine) {
    round([0, 2.2, -1.3], 1.25, 6.2, 'z', body);
    for (const z of [-3.6, -1.4, 0.8]) round([0, 2.2, z], 1.33, 0.25, 'z', 'brass', SHOW_ONLY);
    round([0, 3.9, -3.4], 0.32, 1.3, 'y', 'dark bronze');
    round([0, 3.6, -0.6], 0.5, 0.7, 'y', 'brass');
    block([0, 2.5, 3.1], [2.9, 3.2, 2.6], 'dark bronze');
    block([0, 4.2, 3.1], [3.3, 0.25, 3.1], 'brass');
    for (const side of BOTH_SIDES) block([side * 1.47, 3, 3.1], [0.06, 1, 1.3], 'amber window', SHOW_ONLY);
    return;
  }
  block([0, 2.25, 0], [2.8, 2.5, 8.8], body);
  block([0, 3.62, 0], [3.1, 0.25, 9.2], 'dark bronze');
  for (const side of BOTH_SIDES) {
    block([side * 1.42, 1.35, 0], [0.08, 0.2, 8.9], 'brass', SHOW_ONLY);
    for (const z of [-3.2, -1.1, 1.1, 3.2]) block([side * 1.42, 2.65, z], [0.08, 0.95, 1.2], z === 1.1 ? 'amber window' : 'dark wood', SHOW_ONLY);
  }
}
