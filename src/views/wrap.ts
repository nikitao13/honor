const LEAST = 40;
const SGR = /\u001b\[\d+m/g;

const visible = (text: string): number => text.replace(SGR, '').length;

/** Breaks lines that do not fit at spaces, keeping any left Clack rail (`│` / `|`) intact on continuations. */
export function wrap(text: string, columns: number): string {
  const most = Math.max(LEAST, columns);
  return text.split('\n').map((line) => (visible(line) <= most ? line : wrapLine(line, most))).join('\n');
}

function wrapLine(line: string, most: number): string {
  // Detect a left Clack rail (`│` / `|`) or section node (`◆` / `◇` / `*` / `o` / `┌` / `+`), keeping `│` on continuations.
  const railMatch = /^((?:\u001b\[\d+m)*)([│|◆◇┌*o+])((?:\u001b\[\d+m)*)( +)/.exec(line);
  if (railMatch) {
    const [, openSgr, glyph, closeSgr, railSpaces] = railMatch;
    const isAscii = glyph === '|' || glyph === '*' || glyph === 'o' || glyph === '+';
    const hasColour = openSgr !== '' || closeSgr !== '';
    const barChar = isAscii ? '|' : '│';
    const barToken = hasColour ? `\u001b[90m${barChar}\u001b[0m` : barChar;
    const body = line.slice(railMatch[0].length);
    const bodyIndent = Math.min(railSpaces!.length + 2, Math.floor(most / 3));
    const contPrefix = `${barToken}${' '.repeat(bodyIndent)}`;
    return wrapWords(body, railMatch[0], contPrefix, most);
  }
  // Colour codes may come before the spaces. They stay on the first line but add no width.
  const [leading, spaces] = /^(?:\u001b\[\d+m)*( *)/.exec(line)! as unknown as [string, string];
  // Rows of a table start near the edge; what follows them is indented further.
  const indent = spaces.length >= 4 ? spaces.slice(0, most / 2) : `${spaces}    `;
  return wrapWords(line.slice(leading.length), leading, indent, most);
}

function wrapWords(rest: string, firstPrefix: string, contPrefix: string, most: number): string {
  const out: string[] = [];
  let current = firstPrefix;
  let started = false;
  for (const [, space, word] of rest.matchAll(/( *)([^ ]+)/g)) {
    if (started && visible(current) + space!.length + visible(word!) > most) {
      out.push(current);
      current = contPrefix + word;
    } else {
      current += space! + word!;
    }
    started = true;
  }
  return [...out, current].join('\n');
}
