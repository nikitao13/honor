import { describe, expect, test } from 'vitest';
import { follow } from '../src/core/links.ts';
import { patternTest } from '../src/core/match.ts';
import { check } from '../src/lint/check.ts';
import { specs } from '../src/specs/index.ts';
import { type Case, inMemory, MemFs } from './harness.ts';

const run = (files: Case['files'], tool: string, more: Partial<Case> = {}) => {
  const { env, scenario } = inMemory({ files, expect: [], scope: 'repo', ...more });
  return check(env, specs.filter((s) => s.id === tool), { root: scenario.root, scope: scenario.scope }).diagnostics;
};

describe('rules that link out of the repo', () => {
  const home = { 'ext/r.md': 'R', 'ext/p.md': '---\npaths: "**/*.ts"\n---\nP' };
  const link = (name: string) => ({ link: `../../../home/ext/${name}` });

  test('one that waits for approval is a warning', () => {
    expect(run({ '.claude/rules/r.md': link('r.md') }, 'claude', { home })).toMatchObject([
      { rule: 'HN204', severity: 'warning', loss: false, path: '.claude/rules/r.md', message: expect.stringContaining('outside the repo') },
    ]);
  });
  test('one with paths is a loss', () => {
    expect(run({ '.claude/rules/p.md': link('p.md'), 'a.ts': '' }, 'claude', { home })).toMatchObject([
      { rule: 'HN406', severity: 'warning', loss: true, path: '.claude/rules/p.md' },
    ]);
  });
  test('a link that stays in the repo loads from the root, so it is no loss', () => {
    const found = run({ 'shared/p.md': home['ext/p.md'], '.claude/rules/p.md': { link: '../../shared/p.md' }, 'sub/CLAUDE.md': 'S\n', 'sub/a.ts': '' }, 'claude');
    expect(found.filter((d) => d.loss)).toEqual([]);
  });
});

test('a missing import in a linked file is looked for where the link leads', () => {
  const files = { 'CLAUDE.md': { link: 'docs/c.md' }, 'docs/c.md': 'C\n@i.md\n' };
  expect(run({ ...files, 'docs/i.md': 'I' }, 'claude')).toEqual([]);
  expect(run({ ...files, 'i.md': 'I' }, 'claude')).toMatchObject([{ rule: 'HN201', severity: 'error', line: 2 }]);
});

test('a glob for the top folder that matches nothing there says how to match everywhere', () => {
  const rule = (globs: string) => run({ '.cursor/rules/r.mdc': `---\nglobs: "${globs}"\n---\nR\n`, 'src/a.ts': '' }, 'grok-build');
  expect(rule('*.ts')).toMatchObject([{ rule: 'HN301', severity: 'warning', next: expect.stringContaining('**/*.ts') }]);
  expect(rule('**/*.ts')).toEqual([]);
});

test.each<[string, string, boolean]>([
  ['*.ts', 'a.ts', true], ['*.ts', 'src/a.ts', false], ['**/*.ts', 'src/a.ts', true], ['**/*.ts', 'a.ts', true],
  ['*', 'src/a.ts', false], ['src', 'src/a.ts', false], ['src/**', 'src/x/a.ts', true], ['docs/', 'docs/a.md', true], ['docs/', 'x/docs/a.md', false],
])('anchored: %s on %s', (pattern, path, matches) => {
  expect(patternTest([pattern], { anchored: true })(path)).toBe(matches);
});

test('follow keeps the spelling of a top folder that is reached through a link', () => {
  const fs = new MemFs();
  for (const [path, content] of Object.entries({
    '/private/r/docs/c.md': 'C', '/private/r/plain.md': 'P', '/private/r/in.md': { link: 'docs/c.md' }, '/private/r/out.md': { link: '../else/o.md' }, '/private/else/o.md': 'O', '/r': { link: 'private/r' },
  })) fs.add(path, content);
  const at = (path: string) => follow(fs, ['/r', null], path);
  expect(['/r/plain.md', '/r/in.md', '/r/out.md', '/private/else/o.md'].map(at)).toEqual(['/r/plain.md', '/r/docs/c.md', '/private/else/o.md', '/private/else/o.md']);
});
