import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import { describe, expect, test } from 'vitest';
import { options } from '../scripts/esbuild.mjs';
import { main } from '../src/cli/main.ts';
import { compile } from '../src/core/compile.ts';
import { check } from '../src/lint/check.ts';
import type { Diagnostic } from '../src/lint/types.ts';
import { specs } from '../src/specs/index.ts';
import { type Case, inMemory } from './harness.ts';

const run = (files: Case['files'], tools?: string[]): Diagnostic[] => {
  const { env, scenario } = inMemory({ files, expect: [], scope: 'repo' });
  return check(env, specs.filter((s) => !tools || tools.includes(s.id)), { root: scenario.root, scope: 'repo' }).diagnostics;
};
const cli = (files: Case['files'], ...argv: string[]) => {
  const { fs } = inMemory({ files, expect: [] });
  let out = '';
  const code = main(argv, { fs, cwd: '/w/repo', home: '/w/home', env: {}, platform: 'linux', tty: false, out: (t) => { out += t; }, err: (t) => { out += t; } });
  return { code, out };
};

describe('a nested AGENTS.md that Claude skips', () => {
  const files = { 'CLAUDE.md': '@AGENTS.md\n', 'AGENTS.md': 'root\n', 'packages/api/AGENTS.md': 'api\n' };

  test('is a loss, and fails a strict check', () => {
    expect(run(files).filter((d) => d.rule === 'HN406')).toMatchObject([{ severity: 'warning', loss: true, tools: ['claude'], path: 'packages/api/AGENTS.md' }]);
    expect(cli(files, '--fail-on-dropped').code).toBe(1);
    expect(cli(files, '--strict').code).toBe(2);
    expect(cli(files).out).toContain('All 5 tools load the same instructions at the start, but not everything arrives: see above');
  });

  test('a count of no errors has no error mark', () => {
    expect(cli(files).out).toMatch(/^0 errors {2}▲ 1 warning /m);
    expect(cli({ 'CLAUDE.md': '@none.md\n' }).out).toMatch(/^✖ 1 error /m);
  });

  test('`honor check` says to run honor on its own', () => {
    expect(cli(files, 'check')).toMatchObject({ code: 64, out: 'honor: there is no check command; run honor without it to check\n' });
  });

  test.each<[string, Case['files']]>([
    ['a CLAUDE.md beside it imports it', { ...files, 'packages/api/CLAUDE.md': '@AGENTS.md\n' }],
    ['a CLAUDE.md beside it differs, which HN402 reports', { ...files, 'packages/api/CLAUDE.md': 'other\n' }],
    ['it is blank', { ...files, 'packages/api/AGENTS.md': ' \n' }],
    ['it is a link to a file that loads', { ...files, 'packages/api/AGENTS.md': { link: '../../AGENTS.md' } }],
    ['the root file imports it', { ...files, 'CLAUDE.md': '@AGENTS.md\n@packages/api/AGENTS.md\n' }],
    ['no CLAUDE.md exists', { 'AGENTS.md': 'root\n', 'packages/api/AGENTS.md': 'api\n' }],
  ])('is not reported when %s', (_, given) => {
    expect(run(given).filter((d) => d.rule === 'HN406')).toEqual([]);
  });
});

describe('a link that was checked out as text', () => {
  test('is an error for the tools that read it', () => {
    const found = run({ 'CLAUDE.md': 'AGENTS.md', 'AGENTS.md': 'root rules\n' });
    expect(found.filter((d) => d.rule === 'HN403')).toMatchObject([{ severity: 'error', loss: true, path: 'CLAUDE.md' }]);
    expect(found.filter((d) => d.rule === 'HN402')).toEqual([]);
  });

  test('is not confused with text', () => {
    for (const text of ['AGENTS.md\nmore\n', 'missing.md', '../../outside.md', 'docs', '@AGENTS.md']) {
      expect(run({ 'CLAUDE.md': text, 'AGENTS.md': 'x\n', 'docs/a': '' }).filter((d) => d.rule === 'HN403'), text).toEqual([]);
    }
  });
});

test('a broken import inside an imported file that has paths', () => {
  const found = run({ '.claude/rules/r.md': '@../../docs/a.md\n', 'docs/a.md': '---\npaths: src/**\n---\n@none.md\n', 'src/a.ts': '' }, ['claude']);
  expect(found.filter((d) => d.rule === 'HN201')).toMatchObject([{ severity: 'error', loss: true, path: 'docs/a.md', line: 4 }]);
});

describe('what an excluded rule imports', () => {
  const files = (head: string): Case['files'] => ({
    '.claude/settings.json': '{"claudeMdExcludes":["**/r.md"]}', '.claude/rules/r.md': `${head}@../../docs/a.md\n@none.md\n`, 'docs/a.md': 'a\n', 'src/a.ts': '',
  });

  test.each([['with paths', '---\npaths: src/**\n---\n'], ['without paths', '']])('does not load, %s', (_, head) => {
    for (const target of [[], ['src/a.ts']]) {
      const { contexts } = JSON.parse(cli(files(head), '--list', ...target, '--tool', 'claude', '--scope', 'repo', '--json').out);
      expect(contexts[0].units.map((u: { path: string; status: string }) => `${u.status} ${u.path}`)).toEqual(['DROPPED .claude/rules/r.md']);
    }
    expect(run(files(head), ['claude']).filter((d) => d.rule === 'HN201')).toEqual([]);
  });
});

test('--tool can be given more than once', () => {
  const files = { 'CLAUDE.md': '@none.md\n' };
  expect(cli(files, '--tool', 'claude', '--tool', 'codex').code).toBe(1);
  expect(JSON.parse(cli(files, '--tool', 'claude', '--tool', 'codex,pi', '--json').out).tools).toEqual(['claude', 'codex', 'pi']);
});

test('importing a document of a type that does not load is a loss, and importing a picture is not', () => {
  const found = (ending: string) => run({ 'CLAUDE.md': `@docs/a.${ending}\n`, [`docs/a.${ending}`]: 'x\n' }, ['claude']);
  expect(found('mdx')).toMatchObject([{ rule: 'HN205', severity: 'warning', loss: true }]);
  expect(found('png')).toMatchObject([{ rule: 'HN205', severity: 'info', loss: false }]);
});

test('a failing check still fails when the reader of its output goes away', async () => {
  const code = (await build({ ...options, write: false })).outputFiles![0]!.text;
  const base = mkdtempSync(join(tmpdir(), 'honor-pipe-'));
  try {
    const file = join(base, 'honor.mjs');
    writeFileSync(file, code);
    // Far more output than a pipe holds.
    writeFileSync(join(base, 'CLAUDE.md'), Array.from({ length: 5000 }, (_, i) => `@none${i}.md`).join('\n'));
    const child = spawn(process.execPath, [file, '--root', '.', '--json'], { cwd: base, stdio: ['ignore', 'pipe', 'ignore'] });
    child.stdout.destroy();
    expect(await new Promise((done) => { child.on('exit', done); })).toBe(1);
  } finally {
    rmSync(base, { recursive: true, force: true, maxRetries: 5 });
  }
}, 30_000);

describe('OpenCode instruction globs on Windows', () => {
  const listed = (platform: 'linux' | 'win32', pattern: string) => {
    const { env, scenario } = inMemory({ files: { 'docs/Up.MD': 'up\n', 'opencode.json': JSON.stringify({ instructions: [pattern] }) }, expect: [] }, platform);
    return compile(env, specs.find((s) => s.id === 'opencode')!, scenario).units.map((u) => u.path);
  };

  test.each(['docs/*.md', 'DOC*/up.md'])('%s ignores case there, and only there', (pattern) => {
    expect(listed('win32', pattern)).toEqual(['docs/Up.MD']);
    expect(listed('linux', pattern)).toEqual([]);
  });
});
