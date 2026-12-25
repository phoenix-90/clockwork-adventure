/** From one direction to another by the shortest way, in radians. */
export function turnBetween(from: number, to: number): number {
  const turn = (to - from) % (2 * Math.PI);
  if (turn > Math.PI) return turn - 2 * Math.PI;
  return turn < -Math.PI ? turn + 2 * Math.PI : turn;
}

/** Turns smoothly towards a direction by the shortest way. A higher `speed` is quicker. */
export function dampTurn(from: number, to: number, speed: number, seconds: number): number {
  return from + turnBetween(from, to) * (1 - Math.exp(-speed * seconds));
}
