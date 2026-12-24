import { expect, test } from 'vitest';
import { readFrontmatter } from '../src/core/frontmatter.ts';
import { findImports } from '../src/core/markdown.ts';
import { check } from '../src/lint/check.ts';
import { claude } from '../src/specs/claude.ts';
import { inMemory } from './harness.ts';

/** Far more than any of these needs, and far less than each took when its cost grew faster than the text. */
const LIMIT_MS = 1000;
const quick = <T>(work: () => T): T => {
  const start = performance.now();
  const result = work();
  expect(performance.now() - start).toBeLessThan(LIMIT_MS);
  return result;
};

test('blank CRLF lines after an opening marker that is never closed', () => {
  expect(quick(() => readFrontmatter(`---\r\n${'\r\n'.repeat(24)}Hello there\r\n`)).state).toBe('none');
});

test('a long run of dots after an import', () => {
  expect(quick(() => findImports(`@a${'.'.repeat(60_000)}x\n`))).toHaveLength(1);
});

test('a file with thousands of imports', () => {
  const text = Array.from({ length: 15_000 }, (_, i) => `@none${i}.md`).join('\n');
  const { env, scenario } = inMemory({ files: { 'CLAUDE.md': text }, expect: [], scope: 'repo' });
  const { diagnostics } = quick(() => check(env, [claude], { root: scenario.root, scope: 'repo' }));
  expect(diagnostics.filter((d) => d.rule === 'HN201').map((d) => d.line)).toEqual(Array.from({ length: 15_000 }, (_, i) => i + 1));
});

test('a comment in a file with thousands of CRLF lines', () => {
  const text = `<!-- x -->\r\n${'word\r\n'.repeat(30_000)}@none.md\r\n`;
  const { env, scenario } = inMemory({ files: { 'CLAUDE.md': text }, expect: [], scope: 'repo' });
  expect(quick(() => check(env, [claude], { root: scenario.root, scope: 'repo' })).diagnostics.map((d) => `${d.rule} ${d.line}`)).toEqual(['HN201 30002', 'HN501 null']);
});
