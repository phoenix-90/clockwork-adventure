import { Euler, MathUtils, Quaternion, Vector3 } from 'three';

// What the places around the open field are made with.

/** The top of the ground between the places. It is a bit lower than the field. */
export const LOWLAND = -0.6;

/** Repeatable "random" numbers from 0 to 1. */
export function scatter(i, salt) {
  const n = Math.sin(i * 78.233 + salt * 41.17) * 43758.5453;
  return n - Math.floor(n);
}
export const between = (i, salt, from, to) => from + (to - from) * scatter(i, salt);
export const flat = { solid: false };
export const plus = ([x, y, z], dx, dy, dz) => [x + dx, y + dy, z + dz];

/** The `turn` of a room file that brings a part from pointing along `from` to pointing along `to`. */
export function turnTo(from, to) {
  return inDegrees(new Quaternion().setFromUnitVectors(new Vector3(...from).normalize(), new Vector3(...to).normalize()));
}
/** First tilted towards its own +Z, then turned around the vertical axis. */
export function tilted(yaw, tilt) {
  const quaternion = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), MathUtils.degToRad(yaw));
  return inDegrees(quaternion.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), MathUtils.degToRad(tilt))));
}
export function inDegrees(quaternion) {
  const { x, y, z } = new Euler().setFromQuaternion(quaternion, 'XYZ');
  return [x, y, z].map(MathUtils.radToDeg);
}

/** A round beam from one point to another. */
export function rod(room, from, to, radius, material, more = {}) {
  const way = to.map((value, i) => value - from[i]);
  const length = Math.hypot(...way);
  const middle = from.map((value, i) => (value + to[i]) / 2);
  room.post(plus(middle, 0, -length / 2, 0), radius, length, material, { ...more, turn: turnTo([0, 1, 0], way) });
}

/** A round place to land on, with a sign and a checkpoint next to it. */
export function landingPlace(room, { name, landing }, sign) {
  const [x, y, z] = landing;
  room.post([x, y - 0.4, z], 11, 0.5, 'hazard', { ...flat, note: `landing place: ${name}` });
  room.post([x, y - 0.4, z], 9.8, 0.54, 'iron', flat);
  room.post([x, y - 0.4, z], 3.6, 0.58, 'grate', flat);
  room.sign([x + 13, y, z], `${name}\n${sign}`, 90);
  room.add('checkpoints', { at: [x, y, z], radius: 14 });
}

/**
 * Places parts of something that is turned as a whole, such as a wreck. Everything is measured from its origin, and
 * unlike in a room file, `middle` is the real middle of a part.
 */
export class Frame {
  /** `turn` in degrees, as in a room file. */
  constructor(room, origin, turn = [0, 0, 0]) {
    this.room = room;
    this.origin = new Vector3(...origin);
    this.quaternion = toQuaternion(turn);
  }

  /** Where a point is in the room. */
  place(point) {
    return new Vector3(...point).applyQuaternion(this.quaternion).add(this.origin).toArray();
  }

  turned(turn = [0, 0, 0]) {
    return inDegrees(this.quaternion.clone().multiply(toQuaternion(turn)));
  }

  box(middle, size, material, { turn, ...more } = {}) {
    this.room.box(plus(this.place(middle), 0, -size[1] / 2, 0), size, material, { ...more, turn: this.turned(turn) });
  }

  taper(middle, size, top, material, { turn, ...more } = {}) {
    this.room.taper(plus(this.place(middle), 0, -size[1] / 2, 0), size, top, material, { ...more, turn: this.turned(turn) });
  }

  post(middle, radius, height, material, { turn, ...more } = {}) {
    this.room.post(plus(this.place(middle), 0, -height / 2, 0), radius, height, material, { ...more, turn: this.turned(turn) });
  }

  ball(middle, size, material, { turn, ...more } = {}) {
    this.room.ball(this.place(middle), size, material, { ...more, turn: this.turned(turn) });
  }

  rod(from, to, radius, material, more = {}) {
    rod(this.room, this.place(from), this.place(to), radius, material, more);
  }

  ring(middle, radius, thickness, material, turn) {
    this.room.add('rings', { at: this.place(middle), radius, thickness, material, turn: this.turned(turn) });
  }

  cog(middle, radius, teeth, spin, material, turn) {
    this.room.cog(this.place(middle), radius, teeth, spin, material, this.turned(turn));
  }
}

function toQuaternion(turn) {
  return new Quaternion().setFromEuler(new Euler(...turn.map(MathUtils.degToRad)));
}
