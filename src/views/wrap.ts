const LEAST = 40;
const SGR = /\u001b\[\d+m/g;

const visible = (text: string): number => text.replace(SGR, '').length;

/** Breaks lines that do not fit at spaces. Words, such as long paths, stay whole so they can be copied. */
export function wrap(text: string, columns: number): string {
  const most = Math.max(LEAST, columns);
  return text.split('\n').map((line) => (visible(line) <= most ? line : wrapLine(line, most))).join('\n');
}

function wrapLine(line: string, most: number): string {
  // Colour codes may come before the spaces. They stay on the first line but add no width.
  const [leading, spaces] = /^(?:\u001b\[\d+m)*( *)/.exec(line)! as unknown as [string, string];
  // Rows of a table start near the edge; what follows them is indented further.
  const indent = spaces.length >= 4 ? spaces.slice(0, most / 2) : `${spaces}    `;
  const out: string[] = [];
  let current = leading;
  let started = false;
  for (const [, space, word] of line.slice(leading.length).matchAll(/( *)([^ ]+)/g)) {
    if (started && visible(current) + space!.length + visible(word!) > most) {
      out.push(current);
      current = indent + word;
    } else {
      current += space! + word!;
    }
    started = true;
  }
  return [...out, current].join('\n');
}
