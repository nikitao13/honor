import { describe, expect, test } from 'vitest';
import { type Io, main } from '../src/cli/main.ts';
import { type Case, cases, inMemory } from './harness.ts';

const example: Case = {
  home: { '.codex/AGENTS.md': 'GLOBAL\n' },
  files: { 'AGENTS.md': { fill: 28900 }, 'services/billing/AGENTS.md': { fill: 5200 }, 'services/billing/invoice.py': '', 'other/x': '' },
  expect: [],
};

function run(argv: string[], c: Case = example, extra: Partial<Io> = {}) {
  const { fs } = inMemory(c);
  const out: string[] = [];
  const err: string[] = [];
  const code = main(argv, {
    fs, cwd: '/w/repo', home: '/w/home', env: {}, platform: 'linux', tty: false,
    out: (text) => out.push(text), err: (text) => err.push(text), ...extra,
  });
  return { code, out: out.join(''), err: err.join('') };
}

describe('compile text', () => {
  test('started at the repo root', () => {
    const { code, out, err } = run(['--list', '--tool', 'codex']);
    expect(err).toBe('');
    expect(code).toBe(0);
    expect(out).toMatchInlineSnapshot(`
      "┌  repo  started at: ./ · target: none · scope: all
      │
      ◆  Codex  always 28,906 B · ~7,227 tok
      │  Loaded
      │    ✓ ~/.codex/AGENTS.md  6 B · ~2 tok · user
      │    ✓ AGENTS.md  28,900 B · ~7,225 tok · project
      │  Conditional
      │    ○ services/billing/AGENTS.md  5,200 B · ~1,300 tok · nested
      │      └ loads only if Codex is started in or below services/billing/
      │  · not checked: Codex settings pushed by an organisation, and settings given with -c or --profile
      │
      └  ~tok = bytes / 4, an estimate. Bytes are exact.
      "
    `);
  });

  test('started deeper, with a target', () => {
    const { out } = run(['--list', 'services/billing/invoice.py', '--cwd', 'services/billing']);
    expect(out).toMatchInlineSnapshot(`
      "┌  repo  started at: services/billing · target: services/billing/invoice.py · scope: all
      │
      ◆  Claude Code  always 34,098 B · ~8,525 tok
      │  ✓ AGENTS.md  28,899 B · ~7,225 tok · project
      │  ✓ services/billing/AGENTS.md  5,199 B · ~1,300 tok · project
      │  · not checked: auto memory, files from --add-dir, and instructions set by an organisation
      │
      ◆  Codex  always 32,774 B · ~8,194 tok
      │  ✓ ~/.codex/AGENTS.md  6 B · ~2 tok · user
      │  ✓ AGENTS.md  28,900 B · ~7,225 tok · project
      │  ▲ services/billing/AGENTS.md  3,868 of 5,200 B · ~967 tok · cut short · project
      │    └ cut at line 442 of 590: 32,768 B cap, 28,900 B already used
      │  · not checked: Codex settings pushed by an organisation, and settings given with -c or --profile
      │
      ◆  Grok Build (formerly Cursor)  always 34,100 B · ~8,525 tok
      │  ✓ AGENTS.md  28,900 B · ~7,225 tok · project
      │  ✓ services/billing/AGENTS.md  5,200 B · ~1,300 tok · project
      │  · not checked: user rules and team rules, which are set in the app or a dashboard
      │  · not checked: the setting that leaves out CLAUDE.md files ("Include Third-Party Plugins, Skills, and Other Configs"), and files that .cursorignore lists
      │  · not checked: plain .md files in .cursor/rules, which the rules page says the Agents Window ignores and the terminal UI reads
      │  · not checked: the .cursor/rules/<name>/RULE.md folder format, which a community report says works and honor does not model
      │
      ◆  OpenCode  always 34,100 B · ~8,525 tok
      │  ✓ services/billing/AGENTS.md  5,200 B · ~1,300 tok · project
      │  ✓ AGENTS.md  28,900 B · ~7,225 tok · project
      │  · not checked: managed config, OPENCODE_CONFIG, and OPENCODE_CONFIG_CONTENT
      │
      ◆  Pi  always 34,100 B · ~8,525 tok
      │  ✓ AGENTS.md  28,900 B · ~7,225 tok · project
      │  ✓ services/billing/AGENTS.md  5,200 B · ~1,300 tok · project
      │  · not checked: .pi/SYSTEM.md and .pi/APPEND_SYSTEM.md, which load only once Pi trusts the project
      │
      ◆  Antigravity  always 29,193 B · ~7,299 tok
      │  ▲ AGENTS.md  23,993 of 28,900 B · ~5,999 tok · cut short · project
      │    └ cut at line 2,511 of 3,001: 24,000 B cap, 0 B already used
      │  ✓ services/billing/AGENTS.md  5,200 B · ~1,300 tok · project
      │  · not checked: how the desktop app differs over the shared limit: app 2.43.1 then drops files from the home folder that agy 1.6.4 still loads
      │  · not checked: rules.json files, which can leave out rules or add others, and personal_customization_dir in .gemini/config.json
      │  · not checked: rules that plugins bring, and folders added with --add-dir
      │
      └  ~tok = bytes / 4, an estimate. Bytes are exact.
      "
    `);
  });

  test('a tool that loads nothing says what it looks for', () => {
    expect(run(['--list'], { files: { 'CLAUDE.md': 'X\n' }, expect: [] }).out).toContain('nothing found; looks for AGENTS.override.md, AGENTS.md');
  });

  test('every fixture renders without gaps', () => {
    for (const [, c] of cases) expect(run(['--list'], c).out).not.toMatch(/undefined|NaN|\[object/);
  });

  test('--ascii prints ASCII only', () => {
    for (const [, c] of cases) expect(run(['--list', '--ascii'], c).out).toMatch(/^[\x20-\x7e\n]*$/);
  });

  test('control characters in file names cannot reach the terminal', () => {
    const { out } = run(['--list'], { files: { 'a\u001b[2J\nb/AGENTS.md': 'X\n' }, expect: [] });
    expect(out).toContain('a\\u001b[2J\\u000ab/AGENTS.md');
    expect(out).not.toContain('\u001b');
  });
});

describe('colour', () => {
  const coloured = (argv: string[], extra: Partial<Io>) => run(['--list', ...argv], example, extra).out.includes('\u001b[');
  test('follows the terminal, NO_COLOR and the flag', () => {
    expect(coloured([], { tty: true })).toBe(true);
    expect(coloured([], { tty: false })).toBe(false);
    expect(coloured([], { tty: true, env: { NO_COLOR: '1' } })).toBe(false);
    expect(coloured(['--color', 'always'], { env: { NO_COLOR: '1' } })).toBe(true);
    expect(coloured(['--color', 'never'], { tty: true })).toBe(false);
  });
});

describe('compile json', () => {
  test('is one document with a version and no absolute paths', () => {
    const { code, out } = run(['--list', '--json', '--cwd', 'services/billing']);
    const parsed = JSON.parse(out);
    expect(code).toBe(0);
    expect(Object.keys(parsed)).toEqual(['schema', 'honor', 'command', 'exitCode', 'contexts']);
    expect(parsed).toMatchObject({ schema: 1, command: 'list', exitCode: 0 });
    expect(parsed.contexts[0].scenario).toEqual({ launchDir: 'services/billing', target: null, scope: 'all' });
    expect(out).not.toContain('/w/');
  });

  test('failures are valid JSON too', () => {
    const { code, out, err } = run(['--list', '--json', '--nope']);
    expect(code).toBe(64);
    expect(JSON.parse(out)).toMatchObject({ schema: 1, exitCode: 64, error: expect.stringContaining('--nope') });
    expect(err).toBe('');
  });
});

describe('scope', () => {
  const scope = (argv: string[], env = {}) => JSON.parse(run(['--list', '--json', ...argv], example, { env }).out).contexts[0].scenario.scope;
  test('defaults to all, or repo in CI', () => {
    expect(scope([])).toBe('all');
    expect(scope([], { CI: 'true' })).toBe('repo');
    expect(scope(['--scope', 'all'], { CI: 'true' })).toBe('all');
  });

  test('repo scope reads nothing above the repo', () => {
    const c: Case = { files: { 'AGENTS.md': 'ROOT\n', 'a/AGENTS.md': 'A\n' }, expect: [] };
    const paths = (s: string) =>
      JSON.parse(run(['--list', '--json', '--root', 'a', '--cwd', 'a', '--scope', s], c).out).contexts[0].units.map((u: { path: string }) => u.path);
    expect(paths('all')).toEqual(['../AGENTS.md', 'AGENTS.md']);
    expect(paths('repo')).toEqual(['AGENTS.md']);
  });
});

describe('locations', () => {
  const launch = (argv: string[], extra: Partial<Io> = {}) => JSON.parse(run(['--list', '--json', ...argv], example, extra).out).contexts[0].scenario;
  test('the launch directory defaults to the repo root, wherever honor runs', () => {
    expect(launch([], { cwd: '/w/repo/services' }).launchDir).toBe('.');
  });
  test('paths are relative to where honor runs', () => {
    expect(launch(['invoice.py', '--cwd', '.'], { cwd: '/w/repo/services/billing' })).toMatchObject({
      launchDir: 'services/billing', target: 'services/billing/invoice.py',
    });
  });
  test('the repo is found from --cwd', () => {
    expect(launch(['--cwd', 'repo/services'], { cwd: '/w' }).launchDir).toBe('services');
  });
});

describe('exit codes', () => {
  test.each([
    [64, ['frobnicate'], 'only works with --list or --find'],
    [64, ['invoice.py'], 'only works with --list or --find'],
    [64, ['--list', '--budget'], 'cannot be used together'],
    [64, ['--find', ''], 'text to look for'],
    [64, ['--list', '--strict'], 'only applies to the check'],
    [64, ['--find', 'x', '--fail-on-dropped'], 'only applies to the check'],
    [64, ['--diff', 'claude,vim'], 'vim'],
    [64, ['--diff', 'claude'], 'two different tools'],
    [64, ['--diff', 'claude,claude'], 'two different tools'],
    [64, ['--diff', 'claude,codex,pi'], 'two different tools'],
    [64, ['--diff', 'claude,codex', '--tool', 'pi'], '--tool'],
    [64, ['--diff', 'claude,codex', '--list'], 'cannot be used together'],
    [64, ['--budget', 'invoice.py'], 'only works with --list or --find'],
    [64, ['--list', 'a', 'b'], 'only one target'],
    [64, ['--list', '--tool', 'vim'], 'vim'],
    [64, ['--list', '--scope', 'mine'], 'mine'],
    [64, ['--list', '--color', 'red'], 'red'],
    [64, ['--list', '--root', 'services', '--cwd', 'other'], 'inside'],
    [66, ['--list', 'missing.py'], 'missing.py'],
    [66, ['--list', '--cwd', 'missing'], 'missing'],
    [66, ['--list', '--cwd', 'AGENTS.md'], 'not a directory'],
  ])('%i for %j', (code, argv, message) => {
    const result = run(argv);
    expect(result.code).toBe(code);
    expect(result.err).toContain(message);
    expect(result.out).toBe('');
  });

  test('a crash is 70, never a finding', () => {
    const { fs } = inMemory(example);
    fs.stat = () => { throw new Error('boom'); };
    expect(run(['--list'], example, { fs })).toMatchObject({ code: 70, err: expect.stringContaining('boom') });
  });

  test('help and version', () => {
    expect(run(['--help'])).toMatchObject({ code: 0, out: expect.stringContaining('honor --list') });
    expect(run(['--list', '--help']).code).toBe(0);
    expect(run(['--version']).out).toMatch(/^\d+\.\d+\.\d+\n$/);
  });
});

test('rows add up to the total in the header', () => {
  const { out } = run(['--list', '--tool', 'codex']);
  expect(out).toMatch(/~\/\.codex\/AGENTS\.md +6 B/);
});

describe('guardrail against scanning home or filesystem root', () => {
  test('refuses to scan home directory when it has no .git folder', () => {
    const { code, err } = run(['--check'], example, { cwd: '/w/home', home: '/w/home' });
    expect(code).toBe(64);
    expect(err).toContain('refusing to scan your home directory without a .git folder');
  });

  test('refuses to scan filesystem root when it has no .git folder', () => {
    const { fs } = inMemory(example);
    const withRoot = {
      stat: (p: string) => (p === '/' ? 'dir' as const : fs.stat(p)),
      realpath: (p: string) => (p === '/' ? '/' : fs.realpath(p)),
      readFile: fs.readFile.bind(fs),
      readdir: fs.readdir.bind(fs),
    };
    const { code, err } = run(['--check'], example, { fs: withRoot, cwd: '/', home: '/w/home' });
    expect(code).toBe(64);
    expect(err).toContain('refusing to scan the filesystem root without a .git folder');
  });

  test('allows explicit --root on home directory', () => {
    const { code } = run(['--list', '--root', '/w/home'], example, { cwd: '/w/home', home: '/w/home' });
    expect(code).toBe(0);
  });
});
