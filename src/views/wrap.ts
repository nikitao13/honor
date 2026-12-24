const LEAST = 40;
const SGR = /\u001b\[\d+m/g;

const visible = (text: string): number => text.replace(SGR, '').length;

/** Breaks lines that do not fit at spaces. Words, such as long paths, stay whole so they can be copied. */
export function wrap(text: string, columns: number): string {
  const most = Math.max(LEAST, columns);
  return text.split('\n').map((line) => (visible(line) <= most ? line : wrapLine(line, most))).join('\n');
}

function wrapLine(line: string, most: number): string {
  const leading = /^ */.exec(line)![0];
  // Rows of a table start near the edge; what follows them is indented further.
  const indent = leading.length >= 4 ? leading.slice(0, most / 2) : `${leading}    `;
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
