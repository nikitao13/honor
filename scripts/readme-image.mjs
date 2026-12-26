// Draws the terminal picture in the README from what honor really prints about a small repo. Run `npm run build` first.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const FILES = {
  '.git/HEAD': 'ref: refs/heads/main\n',
  'AGENTS.md': '# Acme API\n\nRun the tests before you commit.\n',
  'CLAUDE.md': '@AGENTS.md\n@docs/style.md\n',
  'packages/api/AGENTS.md': '# API\n\nEvery route needs a schema.\n',
};
const OUT = '.github/assets/terminal.svg';

const work = mkdtempSync(join(tmpdir(), 'honor-image-'));
const repo = join(work, 'acme-api');
let printed;
try {
  for (const [path, text] of Object.entries(FILES)) {
    mkdirSync(dirname(join(repo, path)), { recursive: true });
    writeFileSync(join(repo, path), text);
  }
  printed = spawnSync(process.execPath, [resolve('dist/honor.mjs'), '--color', 'always'], { cwd: repo, encoding: 'utf8' }).stdout;
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 5 });
}
if (!printed) throw new Error('honor printed nothing; run npm run build first');

const [CELL, LINE, SIZE, PAD, BAR] = [8.4, 21, 14, 24, 40];
const COLOURS = { 31: '#ff7b72', 32: '#7ee787', 33: '#e3b341', 36: '#79c0ff', 90: '#8b949e', 93: '#f2cc60', 95: '#d2a8ff', 96: '#79c0ff' };
const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Fonts differ in how wide symbols are, so every piece of text is put in its own column. */
function draw(line, row) {
  const out = [];
  let [column, fg, bold] = [0, 0, false];
  for (const part of line.split(/(\x1b\[\d+m)/)) {
    const change = /^\x1b\[(\d+)m$/.exec(part);
    if (change) {
      const code = Number(change[1]);
      if (code === 0) [fg, bold] = [0, false];
      else if (code === 1) bold = true;
      else fg = code;
      continue;
    }
    for (const { 0: word, index } of part.matchAll(/─+|[┌│└◆◇✓✗●○✖▲✔·→…]|[^\s┌│└◆◇✓✗●○✖▲✔·→…─]+(?: [^\s┌│└◆◇✓✗●○✖▲✔·→…─]+)*/g)) {
      const x = PAD + (column + index) * CELL;
      const y = BAR + PAD + row * LINE;
      if (word[0] === '─') {
        out.push(`<path d="M${x.toFixed(1)} ${y - 4}h${(word.length * CELL).toFixed(1)}" stroke="#30363d"/>`);
        continue;
      }
      if (word === '●' || word === '○') {
        const paint = word === '●' ? `fill="${COLOURS[fg] ?? '#8b949e'}"` : `fill="none" stroke="${COLOURS[fg] ?? '#8b949e'}" stroke-width="1.6"`;
        out.push(`<circle cx="${(x + CELL / 2).toFixed(1)}" cy="${y - 5}" r="4.5" ${paint}/>`);
        continue;
      }
      const look = `${COLOURS[fg] ? ` fill="${COLOURS[fg]}"` : fg === 2 ? ' fill="#8b949e"' : ''}${bold ? ' font-weight="700"' : ''}`;
      const fit = word.length > 1 ? ` textLength="${(word.length * CELL).toFixed(1)}"` : '';
      out.push(`<text x="${x.toFixed(1)}" y="${y}"${fit}${look}>${escape(word)}</text>`);
    }
    column += part.length;
  }
  return out;
}

const lines = ['\x1b[32m$\x1b[0m honor', '', ...printed.trimEnd().split('\n')];
const longest = Math.max(...lines.map((line) => line.replace(/\x1b\[\d+m/g, '').length));
const width = Math.ceil(longest * CELL + PAD * 2);
const height = BAR + PAD + lines.length * LINE;
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Output of honor for a small repo">`,
  `<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="10" fill="#0d1117" stroke="#30363d"/>`,
  ...['#ff5f57', '#febc2e', '#28c840'].map((colour, i) => `<circle cx="${22 + i * 20}" cy="21" r="6" fill="${colour}"/>`),
  `<g font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,'DejaVu Sans Mono',monospace" font-size="${SIZE}" fill="#e6edf3">`,
  ...lines.flatMap(draw),
  '</g>', '</svg>', '',
].join('\n'));
console.log(`${OUT}: ${width} x ${height}`);
