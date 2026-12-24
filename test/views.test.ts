import { describe, expect, test } from 'vitest';
import { type Io, main } from '../src/cli/main.ts';
import { wrap } from '../src/views/wrap.ts';
import { type Case, inMemory } from './harness.ts';

const files: Case['files'] = {
  'AGENTS.md': { fill: 30_000 }, 'CLAUDE.md': '@docs/a.md\n@none.md\n', 'docs/a.md': 'A\n', 'services/billing/AGENTS.md': { fill: 5000 }, 'é/AGENTS.md': 'E\n',
};
function run(argv: string[], extra: Partial<Io> = {}, c: Case['files'] = files) {
  const { fs } = inMemory({ files: c, expect: [] });
  let out = '';
  const code = main(argv, { fs, cwd: '/w/repo', home: '/w/home', env: {}, platform: 'linux', tty: false, out: (t) => { out += t; }, err: (t) => { out += t; }, ...extra });
  return { code, out };
}
const commands = [['--list'], ['--diff', 'claude,codex'], ['--find', 'line 1'], [], ['--budget'], ['--help']];
const plain = (text: string): string => text.replace(/\u001b\[\d+m/g, '');
const words = (text: string): string[] => plain(text).split(/\s+/).filter(Boolean);

describe('budget', () => {
  test('json', () => {
    const parsed = JSON.parse(run(['--budget', '--json', '--tool', 'codex']).out);
    expect(parsed).toMatchObject({
      command: 'budget', exitCode: 0, scenario: { launchDir: '.', scope: 'all' },
      budgets: [{ tool: 'codex', always: { bytes: 30_000 }, largest: { path: 'AGENTS.md', bytes: 30_000 }, caps: [{ max: 32_768, used: 30_000 }] }],
    });
  });
  test('an empty repo', () => {
    expect(run(['--budget'], {}, {}).out).toMatch(/codex +0 B +~0 +0 B +~0 +loads nothing +0% of cap/);
  });
});

describe('diff', () => {
  test('json keeps the order of the tools', () => {
    const parsed = JSON.parse(run(['--diff', 'codex,claude', '--json']).out);
    expect(parsed.tools).toEqual(['codex', 'claude']);
    expect(parsed.files.find((f: { path: string }) => f.path === 'CLAUDE.md').statuses).toEqual([null, 'LOADED']);
    expect(parsed.loadedByBoth).toBe(0);
  });
  test('one file under two names is one row', () => {
    const { out } = run(['--diff', 'claude,opencode'], {}, { 'AGENTS.md': 'A\n' });
    expect(out).toMatch(/AGENTS\.md +● LOADED +● LOADED/);
    expect(out).toContain('Loaded by both: 1 file.');
  });
});

describe('narrow terminals', () => {
  test.each(commands)('nothing is lost at 60 columns: %s %s %s', (...argv) => {
    const args = argv.filter((a) => a !== undefined);
    const wide = run(args).out;
    const { out } = run(args, { tty: true, columns: 60 });
    // The check swaps its table for a list when the table does not fit, so there only the names have to stay.
    if (args.length > 0) expect(words(out)).toEqual(words(wide));
    else for (const name of words(wide).filter((w) => /\.md|^(Claude|Codex|Grok|app|CLI|OpenCode|Pi)$/.test(w))) expect(out).toContain(name);
    for (const line of plain(out).split('\n')) {
      const oneWord = line.trim().split(/ +/).length <= 1;
      expect(line.length <= 60 || oneWord, line).toBe(true);
    }
  });
  test('piped output is never wrapped', () => {
    for (const argv of commands) expect(run(argv, { columns: 60 }).out).toBe(run(argv).out);
  });
  test('json is never wrapped', () => {
    expect(run(['--json'], { tty: true, columns: 60 }).out).toBe(run(['--json']).out);
  });
  test('colour does not change the indent', () => {
    const line = `  assumed: ${'word '.repeat(20).trim()}`;
    expect(plain(wrap(`\u001b[2m${line}\u001b[0m`, 60))).toBe(wrap(line, 60));
    expect(wrap(line, 60)).toContain('\n      word');
  });
  test('colour does not count as width', () => {
    const line = '\u001b[31m' + 'word '.repeat(12).trim() + '\u001b[0m';
    expect(wrap(line, 60)).toBe(line);
  });
});

describe('ASCII', () => {
  const isAscii = (extra: Partial<Io>, argv = []) => /^[\x20-\x7e\n]*$/.test(plain(run(argv, extra).out));
  test('every command can do without other symbols', () => {
    for (const argv of commands) expect(run([...argv, '--ascii']).out, argv.join(' ')).toMatch(/^[\x20-\x7e\n]*$/);
  });
  test('is chosen for terminals that cannot show them', () => {
    expect(isAscii({ tty: true })).toBe(false);
    expect(isAscii({ tty: true, env: { TERM: 'dumb' } })).toBe(true);
    expect(isAscii({ tty: true, env: { LANG: 'C' } })).toBe(true);
    expect(isAscii({ tty: true, env: { LANG: 'en_US.UTF-8' } })).toBe(false);
    expect(isAscii({ tty: true, env: { LANG: 'C', LC_ALL: 'C.utf8' } })).toBe(false);
    expect(isAscii({ tty: true, env: { LANG: 'C' }, platform: 'win32' })).toBe(false);
    expect(isAscii({ tty: false, env: { LANG: 'C' } })).toBe(false);
  });
});
