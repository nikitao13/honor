import { describe, expect, test } from 'vitest';
import { check } from '../src/lint/check.ts';
import type { Diagnostic } from '../src/lint/types.ts';
import { specs } from '../src/specs/index.ts';
import { type Case, inMemory } from './harness.ts';

const run = (files: Case['files'], tools: string[]): Diagnostic[] => {
  const { env, scenario } = inMemory({ files, expect: [], scope: 'repo' });
  return check(env, specs.filter((s) => tools.includes(s.id)), { root: scenario.root, scope: 'repo' }).diagnostics;
};

describe('lint gaps', () => {
  test('an import with an unsupported ending is reported', () => {
    const found = run({ 'CLAUDE.md': 'x\n@docs/a.png\n', 'docs/a.png': 'x\n' }, ['claude']).filter((d) => d.rule === 'HN205');
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ path: 'CLAUDE.md', line: 2, loss: false });
    expect(found[0]!.message).toContain('@docs/a.png');
    expect(found[0]!.message).toContain('.png');
  });

  test('a backslash import is reported', () => {
    const found = run({ 'CLAUDE.md': 'x\n@docs\\guide.md\n', 'docs/guide.md': 'x\n' }, ['claude']).filter((d) => d.rule === 'HN201');
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ path: 'CLAUDE.md', line: 2, loss: true });
    expect(found[0]!.next).toContain('@docs/guide.md');
  });

  test('a forward slash import is not a backslash finding', () => {
    expect(run({ 'CLAUDE.md': '@docs/guide.md\n', 'docs/guide.md': 'x\n' }, ['claude']).filter((d) => d.rule === 'HN201')).toEqual([]);
  });

  test.each(['true', 'false'])('quoted alwaysApply "%s" is called out', (word) => {
    const files = { '.cursor/rules/r.mdc': `---\nalwaysApply: "${word}"\n---\nR\n`, 'src/a.ts': '' };
    const found = run(files, ['grok-build']).filter((d) => d.rule === 'HN305');
    expect(found).toHaveLength(1);
    expect(found[0]!.message).toContain('quoted');
    expect(found[0]!.next).toBe(`remove the quotes around ${word}`);
  });

  test('unquoted alwaysApply is not called out', () => {
    const files = { '.cursor/rules/r.mdc': '---\nalwaysApply: true\n---\nR\n', 'src/a.ts': '' };
    expect(run(files, ['grok-build']).filter((d) => d.message.includes('quoted'))).toEqual([]);
  });
});
