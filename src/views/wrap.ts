const LEAST = 40;
const SGR = /\u001b\[\d+m/g;

const visible = (text: string): number => text.replace(SGR, '').length;

/** Tracks active SGR codes so wrapped continuation lines keep the same colour/dim state. */
function activeSgr(text: string): string {
  let codes: string[] = [];
  for (const [seq] of text.matchAll(SGR)) {
    if (seq === '\u001b[0m') codes = [];
    else codes.push(seq);
  }
  return codes.join('');
}

/** Breaks lines that do not fit at spaces, keeping any left Clack rail (`│` / `|`) and active SGR state intact on continuations. */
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
    const bodyIndent = Math.min(railSpaces!.length, Math.floor(most / 3));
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
  let state = activeSgr(firstPrefix);
  let started = false;
  for (const [, space, word] of rest.matchAll(/( *)([^ ]+)/g)) {
    if (started && visible(current) + space!.length + visible(word!) > most) {
      out.push(state ? `${current}\u001b[0m` : current);
      current = `${contPrefix}${state}${word!}`;
    } else {
      current += space! + word!;
    }
    state = activeSgr(`${state}${word!}`);
    started = true;
  }
  return [...out, current].join('\n');
}
