import { describe, expect, test } from 'vitest';
import { check } from '../src/lint/check.ts';
import { applyIgnores, loadRc } from '../src/lint/config.ts';
import type { Diagnostic } from '../src/lint/types.ts';
import { compile } from '../src/core/compile.ts';
import { specs } from '../src/specs/index.ts';
import { type Case, inMemory } from './harness.ts';

const run = (files: Case['files'], c: Partial<Case> = {}) => {
  const { env, scenario } = inMemory({ files, expect: [], scope: 'repo', ...c });
  return check(env, specs, { root: scenario.root, scope: scenario.scope });
};
const only = (rule: string, found: Diagnostic[]) => found.filter((d) => d.rule === rule);

describe('an import that a .gitignore leaves out', () => {
  const files = { 'CLAUDE.md': '@notes/local.md\n', '.gitignore': 'local.md\n' };
  const here = { ...files, 'notes/local.md': '@gone.md\n' };

  test('gives the same answer with and without the file, and fails neither', () => {
    const [with_, without] = [run(here), run(files)];
    expect(with_.diagnostics).toEqual(without.diagnostics);
    expect(with_.atStart.map((r) => r.result.totals)).toEqual(without.atStart.map((r) => r.result.totals));
    expect(with_.diagnostics).toMatchObject([{ rule: 'HN204', severity: 'info', loss: false, path: 'CLAUDE.md', line: 1 }]);
  });
  test('loads when personal files count', () => {
    const all = run(here, { scope: 'all' });
    expect(all.atStart[0]!.result.units.find((u) => u.path === 'notes/local.md')?.status).toBe('LOADED');
    expect(only('HN201', all.diagnostics)).toHaveLength(1);
  });
  test('a pattern for folders does not leave out a file, and a later pattern can bring it back', () => {
    expect(only('HN201', run({ ...files, '.gitignore': 'local.md/\n' }).diagnostics)).toMatchObject([{ severity: 'error' }]);
    expect(only('HN201', run({ ...files, '.gitignore': '*.md\n!local.md\n' }).diagnostics)).toMatchObject([{ severity: 'error' }]);
  });
  test('is the same without shared work', () => {
    const { env, scenario } = inMemory({ files: here, expect: [], scope: 'repo' });
    const unit = compile(env, specs[0]!, scenario).units.find((u) => u.path === 'notes/local.md');
    expect(unit).toMatchObject({ status: 'DROPPED', reason: { code: 'gitignored', kind: 'by-design' } });
  });
});

test.each<[string, string]>([
  ['See @components/Button.tsx for the style.', 'info'],
  ['- Buttons: @components/Button.tsx', 'info'],
  ['@components/Button.tsx', 'error'],
  ['- @components/Button.tsx', 'error'],
  ['1. @components/Button.tsx @components/a.ts', 'error'],
  // Documents are what people import, wherever the reference stands.
  ['See @components/rules.md for the style.', 'error'],
])('%s is an %s', (text, severity) => {
  const found = run({ 'CLAUDE.md': `x\n${text}\n`, 'components/a.ts': '' }).diagnostics;
  expect(only('HN201', found)).toMatchObject([{ severity, line: 2 }]);
});

test.each<[string, string, boolean]>([
  ['app/(shop)/**', 'app/(shop)/x/CLAUDE.md', true],
  ['app/(shop)/*.md', 'app/(admin)/CLAUDE.md', false],
  ['app/[id]/**', 'app/[id]/CLAUDE.md', true],
  ['app/[id]/**', 'app/i/CLAUDE.md', true],
  ['**/(shop)/**/a*/**/*.md', 'app/(shop)/x/api/y/CLAUDE.md', true],
  ['app/@(shop|admin)/**', 'app/admin/CLAUDE.md', true],
  ['app/(.)photo/CLAUDE.md', 'app/(.)photo/CLAUDE.md', true],
])('the ignore path %s on %s', (path, at, ignored) => {
  const { env, scenario } = inMemory({ files: { '.honorrc.json': JSON.stringify({ ignore: [{ rule: 'HN201', path, reason: 'x' }] }) }, expect: [] });
  const { ignore } = loadRc(env.fs, scenario.root, [], []);
  expect(applyIgnores([{ rule: 'HN201', path: at } as Diagnostic], ignore).kept).toHaveLength(ignored ? 0 : 1);
});

test.each<[string, string, number[]]>([
  ['a comment and a description', '# not lib/** yet\ndescription: about lib/**\npaths:\n  - lib/**', [5]],
  ['a longer pattern before it', 'paths:\n  - lib/**/*.ts\n  - lib/**', [3, 4]],
  ['a comment in the list', 'paths:\n  # lib/** is old\n  - "lib/**" # lib', [4]],
  ['a list without indentation, and a key after it', 'paths:\n- src/**\n- lib/**\nnote: lib/**', [4]],
  ['one line', 'name: x\npaths: "src/**, lib/**"', [3]],
  ['a list in brackets', 'name: x\npaths: [lib/**, "none/**"]', [3, 3]],
])('the line of a dead pattern after %s', (_, frontmatter, expected) => {
  const found = run({ '.claude/rules/r.md': `---\n${frontmatter}\n---\nlib/**\n`, 'src/a.ts': '' }).diagnostics;
  expect(only('HN301', found).map((d) => d.line)).toEqual(expected);
});

test('the line of a key that is also in a comment', () => {
  const found = run({ '.claude/rules/r.md': '---\n# globs: were used before\nname: x\nglobs: src/**\n---\nR\n', 'src/a.ts': '' }).diagnostics;
  expect(only('HN303', found)).toMatchObject([{ line: 4 }]);
});
