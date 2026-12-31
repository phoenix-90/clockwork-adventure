/** Collects the parts of a room and writes them as a room file, with one part on each line. */
export class RoomBuilder {
  /** `basics` holds everything in the file that is not a list, such as the spawn and the sky. */
  constructor(basics) {
    this.basics = basics;
    this.lists = {};
  }

  /** Adds a part to one of the lists in the room file. See src/world/roomData.ts. */
  add(list, part) {
    (this.lists[list] ??= []).push(part);
  }

  box(at, size, material, more = {}) {
    this.add('boxes', { ...more, at, size, material });
  }

  /** `at` is the middle of the underside. */
  post(at, radius, height, material, more = {}) {
    this.add('cylinders', { ...more, at, radius, height, material });
  }

  /** A lying pipe around its middle. `axis` is 'x' or 'z'. */
  pipe([x, y, z], length, axis, radius, material, more = {}) {
    const turn = axis === 'x' ? [0, 0, 90] : [90, 0, 0];
    this.add('cylinders', { ...more, at: [x, y - length / 2, z], radius, height: length, turn, material });
  }

  taper(at, size, top, material, more = {}) {
    this.add('tapers', { ...more, at, size, top, material });
  }

  ball(at, size, material, more = {}) {
    this.add('balls', { ...more, at, size, material });
  }

  cog(at, radius, teeth, spin, material, turn = [0, 0, 0]) {
    this.add('cogs', { at, radius, teeth, thickness: Math.max(0.2, radius * 0.12), turn, spin, material });
  }

  lamp(at, color, brightness, range) {
    this.add('lamps', { at, color, brightness, range });
  }

  /** `turn` 0 can be read by somebody who walks towards -Z. */
  sign(at, text, turn = 0, scale = undefined) {
    this.add('signs', { at, turn, scale, text });
  }

  /**
   * A wall from side to side with a doorway. `span` is [left, right], `heights` [bottom, top], and
   * the doorway stands on y = 0. What is below the doorway is the doorstep.
   */
  wallWithDoorway(z, span, heights, doorway, material, { note, thickness = 1, step = material } = {}) {
    const [left, right] = span;
    const [bottom, top] = heights;
    const { x = 0, width, height, floor = 0 } = doorway;
    const [doorLeft, doorRight] = [x - width / 2, x + width / 2];
    const piece = (from, to, low, high, of, more) => {
      if (to - from > 0.001 && high - low > 0.001) {
        this.box([(from + to) / 2, low, z], [to - from, high - low, thickness], of, more);
      }
    };
    piece(left, doorLeft, bottom, top, material, note ? { note } : {});
    piece(doorRight, right, bottom, top, material);
    piece(doorLeft, doorRight, bottom, floor, step);
    piece(doorLeft, doorRight, floor + height, top, material);
  }

  /** The wall around the door in front of the exit. The door slides into it. See src/level/ExitDoor.ts. */
  exitWall(span, heights, material, more = {}) {
    const { at: [x, floor, z], size: [width, height], turn = 0 } = this.basics.exit;
    const doorway = { x, width, height, floor };
    this.wallWithDoorway(z + (turn === 180 ? -0.7 : 0.7), span, heights, doorway, material, { ...more, thickness: 0.6 });
  }

  /** A part of a room as it is written in the file. */
  static write(part) {
    return inline(part);
  }

  toJson() {
    const lines = Object.entries(this.basics).map(([key, value]) => `  ${JSON.stringify(key)}: ${inline(value)}`);
    for (const [name, parts] of Object.entries(this.lists)) {
      lines.push(`\n  ${JSON.stringify(name)}: [\n${parts.map((part) => `    ${inline(part)}`).join(',\n')}\n  ]`);
    }
    return `{\n${lines.join(',\n')}\n}\n`;
  }
}

/** JSON on one line, with spaces like the files written by hand, and without long fractions. */
function inline(value) {
  if (typeof value === 'number') return String(Math.round(value * 1000) / 1000);
  if (Array.isArray(value)) return `[${value.map(inline).join(', ')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value).filter(([, each]) => each !== undefined);
    return `{ ${entries.map(([key, each]) => `${JSON.stringify(key)}: ${inline(each)}`).join(', ')} }`;
  }
  return JSON.stringify(value);
}
