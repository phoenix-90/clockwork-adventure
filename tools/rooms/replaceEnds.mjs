/** The note of the first generated part in each list. Everything after it in that list is generated too. */
const MARK = 'LEVEL SAMPLES from here on, made by tools/rooms/samples.mjs';

/**
 * Puts the parts of a RoomBuilder at the ends of the lists in a room file, instead of those from
 * the last time. The rest of the file stays as it is, with its empty lines.
 */
export function replaceEnds(json, room) {
  const lines = json.trimEnd().split('\n');
  for (const [name, parts] of Object.entries(room.lists)) {
    const [first, ...others] = parts;
    const { note, ...rest } = first;
    const marked = { note: note ? `${MARK}. ${note}` : MARK, ...rest };
    const added = [marked, ...others].map((part) => `    ${room.constructor.write(part)}`);

    let start = lines.indexOf(`  ${JSON.stringify(name)}: [`);
    if (start < 0) {
      // A new list, in front of the bracket that closes the file.
      lines[lines.length - 2] += ',';
      start = lines.length;
      lines.splice(lines.length - 1, 0, '', `  ${JSON.stringify(name)}: [`, '  ]');
    }
    const end = lines.findIndex((line, i) => i > start && /^ {2}\]/.test(line));
    const markedAt = lines.findIndex((line, i) => i > start && i < end && line.includes(MARK));
    const kept = lines.slice(start + 1, markedAt < 0 ? end : markedAt);
    while (kept.at(-1) === '') kept.pop();
    if (kept.length > 0) {
      kept[kept.length - 1] = `${kept.at(-1).replace(/,$/, '')},`;
      kept.push('');
    }
    lines.splice(start + 1, end - start - 1, ...kept, ...added.map((line, i) => (i < added.length - 1 ? `${line},` : line)));
  }
  return `${lines.join('\n')}\n`;
}
