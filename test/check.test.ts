import { describe, expect, test } from 'vitest';
import { type Io, main } from '../src/cli/main.ts';
import { type Case, ignoringCase, inMemory } from './harness.ts';
import { compile } from '../src/core/compile.ts';
import { grokBuild } from '../src/specs/grok-build.ts';

function run(files: Case['files'], argv: string[] = [], extra: Partial<Io> = {}) {
  const { fs } = inMemory({ files, expect: [] });
  let out = '';
  let err = '';
  const code = main([...argv], {
    fs, cwd: '/w/repo', home: '/w/home', env: {}, platform: 'linux', tty: false, out: (t) => { out += t; }, err: (t) => { err += t; }, ...extra,
  });
  return { code, out, err };
}
const rc = (value: unknown): Case['files'] => ({ '.honorrc.json': typeof value === 'string' ? value : JSON.stringify(value) });
const rules = (files: Case['files'], argv: string[] = []): string[] =>
  JSON.parse(run(files, ['--json', ...argv]).out).diagnostics.map((d: { rule: string }) => d.rule);

const broken: Case['files'] = { 'CLAUDE.md': '@none.md\n' };
const warned: Case['files'] = { 'CLAUDE.md': 'C\n', '.claude/rules/r.md': '---\nglobs: a/**\n---\nR\n' };
const weakLoss: Case['files'] = { 'a/CLAUDE.md': { fill: 200_001 } };
const byDesign: Case['files'] = { 'AGENTS.override.md': 'O\n', 'AGENTS.md': 'A\n', 'CLAUDE.md': '@AGENTS.md\n' };

describe('exit codes', () => {
  test.each([
    ['clean', 0, { 'AGENTS.md': 'A\n' }, []],
    ['skipped by design', 0, byDesign, ['--strict', '--fail-on-dropped']],
    ['error', 1, broken, []],
    ['error beats warning', 1, { ...broken, ...warned, 'CLAUDE.md': '@none.md\n' }, ['--strict']],
    ['warning', 0, warned, []],
    ['warning, strict', 2, warned, ['--strict']],
    ['warning that is no loss', 0, warned, ['--fail-on-dropped']],
    ['loss that is only a warning', 0, weakLoss, ['--tool', 'claude']],
    ['loss that is only a warning, counted', 1, weakLoss, ['--tool', 'claude', '--fail-on-dropped']],
    ['empty repo', 0, {}, ['--strict']],
  ] as [string, number, Case['files'], string[]][])('%s: %i', (_, code, files, argv) => {
    expect(run(files, argv).code).toBe(code);
    expect(JSON.parse(run(files, ['--json', ...argv]).out).exitCode).toBe(code);
  });
});

describe('settings file', () => {
  test('chooses tools, and the flag beats it', () => {
    const files = { 'AGENTS.md': { fill: 30_000 }, ...rc({ tools: ['claude'] }) };
    expect(rules(files)).toEqual(['HN501']);
    expect(rules(files, ['--tool', 'codex'])).toEqual(['HN103', 'HN501']);
  });

  test('ignores a finding by rule and path', () => {
    const files = { 'CLAUDE.md': '@none.md\n', 'p/CLAUDE.md': '@none.md\n' };
    const ignoring = (path?: string) => run({ ...files, ...rc({ ignore: [{ rule: 'HN201', ...(path && { path }), reason: 'made by the build' }] }) });
    expect(ignoring('p/**')).toMatchObject({ code: 1, out: expect.stringContaining('1 ignored') });
    expect(ignoring('p/**').out).not.toContain('p/CLAUDE.md:1');
    expect(ignoring().code).toBe(0);
  });

  test('a path with brackets matches itself', () => {
    const files = { 'app/[id]/CLAUDE.md': '@none.md\n', ...rc({ ignore: [{ rule: 'HN201', path: 'app/[id]/CLAUDE.md', reason: 'x' }] }) };
    expect(run(files).code).toBe(0);
  });

  test('says when an entry is no longer needed', () => {
    const { code, out } = run({ 'AGENTS.md': 'A\n', ...rc({ ignore: [{ rule: 'HN301', path: 'x.md', reason: 'old' }] }) });
    expect(code).toBe(0);
    expect(out).toContain('ignoring HN301 in x.md matches no finding');
  });

  test('does not call an entry unneeded when only part of the repo was checked', () => {
    const files = { ...warned, 'a/x.ts': '', ...rc({ ignore: [{ rule: 'HN303', path: '.claude/rules/r.md', reason: 'x' }] }) };
    for (const argv of [[], ['--tool', 'codex'], ['--cwd', 'a']]) expect(run(files, argv).out).not.toContain('matches no finding');
  });

  test.each([
    ['{', 'not valid JSON'],
    ['[]', 'must be a JSON object'],
    [{ tool: ['claude'] }, 'unknown key "tool"'],
    [{ tools: ['vim'] }, 'unknown tool "vim"'],
    [{ tools: [] }, 'at least one tool'],
    [{ tools: 'claude' }, 'must be a list'],
    [{ ignore: {} }, 'ignore must be a list'],
    [{ ignore: ['HN101'] }, 'ignore entry 1 must be an object'],
    [{ ignore: [{ rule: 'HN999', reason: 'x' }] }, 'unknown rule "HN999"'],
    [{ ignore: [{ rule: 'HN101' }] }, 'a reason is missing'],
    [{ ignore: [{ rule: 'HN101', reason: 'x', line: 3 }] }, 'unknown key "line"'],
    [{ ignore: [{ rule: 'HN101', reason: 'x', path: 3 }] }, 'path must be text'],
  ])('a mistake stops the check: %j', (value, message) => {
    const { code, out, err } = run(rc(value));
    expect([code, out]).toEqual([66, '']);
    expect(err).toContain('.honorrc.json');
    expect(err).toContain(message);
  });

  test('only check reads it', () => {
    const { fs } = inMemory({ files: rc('{'), expect: [] });
    expect(main(['--list'], { fs, cwd: '/w/repo', home: null, env: {}, platform: 'linux', tty: false, out: () => {}, err: () => {} })).toBe(0);
  });
});

test('json', () => {
  const { out } = run({ 'AGENTS.md': { fill: 30_000 }, 'a/AGENTS.md': { fill: 5000 } }, ['--json', '--tool', 'codex']);
  const parsed = JSON.parse(out);
  expect(Object.keys(parsed)).toEqual(['schema', 'honor', 'command', 'exitCode', 'scope', 'tools', 'launchDirs', 'summary', 'diagnostics', 'notes', 'budget', 'differences']);
  expect(parsed).toMatchObject({ scope: 'repo', tools: ['codex'], launchDirs: ['.', 'a'], summary: { errors: 1, warnings: 1, info: 2, ignored: 0 } });
  expect(parsed.diagnostics[0]).toMatchObject({ rule: 'HN101', severity: 'error', tools: ['codex'], path: 'a/AGENTS.md', launchDirs: ['a'] });
  expect(out).not.toContain('/w/');
});

test('scope defaults to the repo, so personal files do not matter', () => {
  const files = { 'AGENTS.md': 'A\n', 'CLAUDE.local.md': 'L\n' };
  expect(rules(files)).toEqual([]);
  expect(rules(files, ['--scope', 'all'])).toContain('HN404');
});

test('file names cannot control the terminal', () => {
  const { out } = run({ 'a\u001b[2J\nb/CLAUDE.md': '@none\u0007.md\n' });
  expect(out).toContain('a\\u001b[2J\\u000ab/CLAUDE.md:1');
  expect(out).not.toMatch(/[\u001b\u0007]/);
});

test('many findings of one kind are counted, not listed', () => {
  const files = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`p${i}/AGENTS.md`, 'A\n']));
  const { out } = run(files);
  expect(out.match(/HN502 launch-path-only/g)).toHaveLength(10);
  expect(out).toContain('HN502 20 more; --json lists them all');
  expect(rules(files)).toHaveLength(30);
});

test('--ascii prints ASCII only', () => {
  for (const files of [broken, warned, { 'é/CLAUDE.md': '@none.md\n' }, { 'AGENTS.md': 'A\n' }] as Case['files'][]) {
    expect(run(files, ['--ascii']).out).toMatch(/^[\x20-\x7e\n]*$/);
  }
});

test('the order of a folder listing does not matter', () => {
  const { env, fs } = inMemory({ files: { 'CLAUDE.md': '@none.md\n', 'b/AGENTS.md': 'B\n', 'a/AGENTS.md': 'A\n', 'a/CLAUDE.md': 'C\n' }, expect: [] });
  const show = () => {
    let out = '';
    main(['--json'], { ...env, cwd: '/w/repo', tty: false, out: (t) => { out += t; }, err: () => {} });
    return out;
  };
  const before = show();
  fs.reversed = true;
  expect(show()).toBe(before);
});

test('every mode lists each folder once, whatever the number of tools', () => {
  for (const argv of [[], ['--list'], ['--budget'], ['--diff', 'claude,opencode'], ['--find', 'A']]) {
    const { fs } = inMemory({ files: { 'opencode.json': '{"instructions":["**/*.md"]}', 'AGENTS.md': 'A\n', 'a/b/AGENTS.md': 'B\n', 'c/x.ts': '' }, expect: [] });
    const listed: string[] = [];
    const counted = { stat: fs.stat.bind(fs), readFile: fs.readFile.bind(fs), realpath: fs.realpath.bind(fs), readdir: (path: string) => { listed.push(path); return fs.readdir(path); } };
    run({}, argv, { fs: counted });
    expect(listed.length, argv.join(' ')).toBeGreaterThan(0);
    expect(listed.length, argv.join(' ')).toBe(new Set(listed).size);
  }
});

test('on a disk that ignores case, Grok Build finds files below the launch folder only by their exact names', () => {
  const files = { 'AGENTS.md': 'A\n', 'docs/cli/agents.md': 'docs\n', 'p/CLAUDE.md': 'C\n', 'q/claude.local.md': 'L\n' };
  const units = (cwd?: string, target?: string) => {
    const { env, scenario } = inMemory({ files, expect: [], ...(cwd && { cwd }), ...(target && { target }) });
    const result = compile({ ...env, fs: ignoringCase(env.fs) }, grokBuild, scenario);
    return result.units.map((u) => `${u.status} ${u.path} ${u.reason.code}`);
  };
  expect(units()).toEqual([
    'LOADED AGENTS.md on-walk',
    'CONDITIONAL docs/cli/agents.md needs-launch-dir',
    'CONDITIONAL p/CLAUDE.md on-read',
    'CONDITIONAL q/claude.local.md needs-launch-dir',
  ]);
  expect(units(undefined, 'docs/cli/x.md')).toContain('DROPPED docs/cli/agents.md not-on-launch-path');
  expect(units('docs/cli')).toContain('LOADED docs/cli/agents.md on-walk');
});

test('on a disk that ignores case, a file has one name in every tool', () => {
  const { fs } = inMemory({ files: { 'AGENTS.md': 'Use tabs\n@docs/readme.md\n', 'CLAUDE.md': '@agents.md\n', 'docs/README.md': 'R\n' }, expect: [] });
  const show = (...argv: string[]) => run({}, ['--json', '--scope', 'repo', ...argv], { fs: ignoringCase(fs) }).out;
  const { matches } = JSON.parse(show('--find', 'tabs'));
  expect(matches.map((m: { path: string }) => m.path)).toEqual(['AGENTS.md']);
  expect(JSON.parse(show('--diff', 'opencode,codex')).loadedByBoth).toBe(1);
  expect(show()).not.toMatch(/Agents\.md|agents\.md|"docs\/readme\.md"/);
});
