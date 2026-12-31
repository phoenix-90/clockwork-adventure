import { flipped, movePart } from '../../src/world/shuffle.ts';
import { RoomBuilder } from './RoomBuilder.mjs';

/**
 * One piece of a level with random rooms. `builds` place it wherever its numbers say, and here everything is moved, so
 * that you come in at [0, 0, 0]. `from` is where you come in, `to` where the next piece begins, `opens` the switches
 * that the end of the level needs, and `exit` belongs to the last piece. If it was built the other way around, or as in a
 * mirror, `flip` puts it right.
 */
export function piece({ from = [0, 0, 0], to = from, opens, exit, flip }, ...builds) {
  const placed = new RoomBuilder({ exit });
  for (const build of builds) build(placed);
  const back = flipped(from.map((value) => -value), flip);
  const moved = new RoomBuilder({ end: flipped(to.map((value, i) => value - from[i]), flip), ...(opens ? { opens } : {}), ...(exit ? { exit: movePart('exit', exit, back) } : {}) });
  for (const [list, parts] of Object.entries(placed.lists)) for (const part of parts) moved.add(list, movePart(list, part, back, flip));
  return moved;
}
