import { describe, expect, test } from 'vitest';
import { type Io, main } from '../src/cli/main.ts';
import { displayPath, formatPath, groupByDir, middleTruncate } from '../src/views/style.ts';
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

describe('terminal formatting patterns', () => {
  test('dim directory, bold filename', () => {
    const styled = formatPath('src/config/settings.json', { ascii: false, colour: true });
    expect(styled).toBe('\u001b[90msrc/config/\u001b[0m\u001b[1msettings.json\u001b[0m');
    expect(plain(styled)).toBe('src/config/settings.json');
    expect(formatPath('AGENTS.md', { ascii: false, colour: true })).toBe('\u001b[1mAGENTS.md\u001b[0m');
    expect(formatPath('src/config/settings.json', { ascii: false, colour: true }, { line: 12 }))
      .toBe('\u001b[90msrc/config/\u001b[0m\u001b[1msettings.json\u001b[0m\u001b[36m:12\u001b[0m');
  });

  test('relative paths from cwd', () => {
    expect(displayPath('packages/api/AGENTS.md', { cwd: '/w/repo/packages/api', root: '/w/repo' })).toBe('AGENTS.md');
    expect(displayPath('AGENTS.md', { cwd: '/w/repo/packages/api', root: '/w/repo' })).toBe('../../AGENTS.md');
    expect(displayPath('/w/other/file.md', { cwd: '/w/repo', root: '/w/repo' })).toBe('../other/file.md');
    expect(displayPath('~/.claude/CLAUDE.md', { cwd: '/w/repo/packages/api', root: '/w/repo' })).toBe('~/.claude/CLAUDE.md');
  });

  test('middle-truncates directory path while keeping filename intact', () => {
    expect(middleTruncate('packages/services/billing/config.json', 25)).toBe('packages/…/config.json');
    expect(middleTruncate('packages/services/billing/config.json', 34)).toBe('packages/…/billing/config.json');
    expect(middleTruncate('packages/services/billing/config.json', 25, true)).toBe('packages/.../config.json');
    expect(middleTruncate('very-long-directory/config.json', 16)).toBe('…/config.json');
    expect(middleTruncate('AGENTS.md', 20)).toBe('AGENTS.md');
    expect(middleTruncate('a-very-long-filename.md', 12).length).toBeLessThanOrEqual(12);
  });

  test('groups 2+ files sharing a directory while keeping singletons inline', () => {
    const groups = groupByDir(
      ['AGENTS.md', '.claude/rules/api.md', 'packages/api/AGENTS.md', '.claude/rules/style.md'],
      (p) => p,
    );
    expect(groups).toEqual([
      { dir: null, items: ['AGENTS.md'] },
      { dir: '.claude/rules', items: ['.claude/rules/api.md', '.claude/rules/style.md'] },
      { dir: null, items: ['packages/api/AGENTS.md'] },
    ]);
  });

  test('--list groups multiple files in the same directory without repeating the prefix', () => {
    const { out } = run(['--list', '--tool', 'claude', '--scope', 'repo'], {}, {
      'AGENTS.md': 'root\n',
      '.claude/rules/api.md': 'api\n',
      '.claude/rules/style.md': 'style\n',
    });
    expect(out).toContain('.claude/rules/');
    expect(out).toContain('✓ api.md');
    expect(out).toContain('✓ style.md');
    expect(out.match(/\.claude\/rules\//g)).toHaveLength(1);
  });
});

describe('budget', () => {
  test('json', () => {
    const parsed = JSON.parse(run(['--budget', '--json', '--tool', 'codex']).out);
    expect(parsed).toMatchObject({
      command: 'budget', exitCode: 0, scenario: { launchDir: '.', scope: 'all' },
      budgets: [{ tool: 'codex', always: { bytes: 30_000 }, largest: { path: 'AGENTS.md', bytes: 30_000 }, caps: [{ max: 32_768, used: 30_000 }] }],
    });
  });
  test('an empty repo', () => {
    expect(run(['--budget'], {}, {}).out).toMatch(/○ Codex +0 B +~0 +0 B +~0 +loads nothing +0% of cap/);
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
    expect(out).toMatch(/✓ AGENTS\.md  loaded in both/);
    expect(out).toContain('Loaded by both: 1 file.');
  });
});

describe('narrow terminals', () => {
  test.each(commands)('fits 60 columns and preserves filenames: %s %s %s', (...argv) => {
    const args = argv.filter((a) => a !== undefined);
    const { out } = run(args, { tty: true, columns: 60 });
    const text = plain(out);
    if (args[0] !== '--help') expect(text).toContain('AGENTS.md');
    for (const line of text.split('\n')) {
      const oneWord = line.trim().split(/ +/).length <= 1;
      expect(line.length <= 60 || oneWord, line).toBe(true);
    }
  });
  test('middle-truncates deep paths in narrow TTY instead of overflowing', () => {
    const deep: Case['files'] = { 'packages/services/billing/internal/config/AGENTS.md': 'A\n' };
    const { out } = run(['--list', '--tool', 'codex', '--scope', 'repo'], { tty: true, columns: 60 }, deep);
    expect(plain(out)).toContain('packages/…/config/AGENTS.md');
  });
  test('piped output is never wrapped or truncated', () => {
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
  test('wrapped rail lines preserve active dim/gray colour state', () => {
    const line = `\u001b[90m│\u001b[0m  \u001b[90mnote: ${'longword '.repeat(12).trim()}\u001b[0m`;
    const wrapped = wrap(line, 50).split('\n');
    expect(wrapped.length).toBeGreaterThan(1);
    expect(wrapped[1]).toMatch(/^\u001b\[90m│\u001b\[0m  \u001b\[90m/);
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
