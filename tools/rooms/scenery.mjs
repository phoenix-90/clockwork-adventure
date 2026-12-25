/** Repeatable "random" numbers from 0 to 1. */
export function scatter(i, salt) {
  const n = Math.sin(i * 91.7 + salt * 37.3) * 43758.5453;
  return n - Math.floor(n);
}

/** A cloud, made of three balls. */
export function cloud(room, [x, y, z], size, more = {}) {
  room.ball([x, y, z], [17 * size, 5 * size, 10 * size], 'cloud', { ...more, solid: false });
  room.ball([x + 6 * size, y - size, z + 3 * size], [12 * size, 4 * size, 8 * size], 'cloud', { solid: false });
  room.ball([x - 5 * size, y + 1.4 * size, z - 2 * size], [9 * size, 4.4 * size, 7 * size], 'cloud', { solid: false });
}
