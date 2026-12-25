import { expect, test } from 'vitest';
import { readFrontmatter } from '../src/core/frontmatter.ts';
import { blockComments, findImports } from '../src/core/markdown.ts';
import { check } from '../src/lint/check.ts';
import { claude } from '../src/specs/claude.ts';
import { onlyPoints } from '../src/views/summary.ts';
import { inMemory } from './harness.ts';

const GROWTH = 8;
/** Below this, a measurement says more about the machine than about the code. */
const NOISE_MS = 50;

const time = (work: () => unknown): number => {
  const start = performance.now();
  work();
  return performance.now() - start;
};

/**
 * Text that is 8 times as long may take about 8 times as long, and 64 times when the cost is quadratic. Comparing the two
 * on one machine works however slow it is. A pause can only make a measurement longer, so the fastest of a few counts.
 */
function expectSteadyGrowth(size: number, work: (size: number) => unknown, noise = NOISE_MS): void {
  const fastest = (n: number, tries: number): number => Math.min(...Array.from({ length: tries }, () => time(() => work(n))));
  const small = fastest(size, 5);
  const allowed = Math.max(small * GROWTH * 2, noise);
  let large = Infinity;
  for (let i = 0; i < 3 && large > allowed; i++) large = Math.min(large, time(() => work(size * GROWTH)));
  expect(large, `${size} took ${small} ms, ${size * GROWTH} took ${large} ms`).toBeLessThanOrEqual(allowed);
}

const checkFile = (text: string) => {
  const { env, scenario } = inMemory({ files: { 'CLAUDE.md': text }, expect: [], scope: 'repo' });
  return check(env, [claude], { root: scenario.root, scope: 'repo' }).diagnostics;
};

test('blank CRLF lines after an opening marker that is never closed', () => {
  const read = (lines: number) => readFrontmatter(`---\r\n${'\r\n'.repeat(lines)}Hello there\r\n`);
  expect(read(3).state).toBe('none');
  // Each line doubled the time, so 24 of them already took seconds.
  expectSteadyGrowth(3, read);
}, 60_000);

test('a long run of dots after an import', () => {
  const find = (dots: number) => findImports(`@a${'.'.repeat(dots)}x\n`);
  expect(find(1000)).toHaveLength(1);
  expectSteadyGrowth(5000, find);
}, 60_000);

test('a file with thousands of imports', () => {
  const found = (imports: number) => checkFile(Array.from({ length: imports }, (_, i) => `@none${i}.md`).join('\n'));
  expect(found(1000).filter((d) => d.rule === 'HN201').map((d) => d.line)).toEqual(Array.from({ length: 1000 }, (_, i) => i + 1));
  expectSteadyGrowth(5000, found);
}, 60_000);

test('a comment in a file with thousands of CRLF lines', () => {
  const found = (lines: number) => checkFile(`<!-- x -->\r\n${'word\r\n'.repeat(lines)}@none.md\r\n`);
  expect(found(1000).map((d) => `${d.rule} ${d.line}`)).toEqual(['HN201 1002']);
  // A shared Windows runner once took 8 ms for 2500 lines and 138 ms for 20000. Quadratic cost would take about 500 ms.
  expectSteadyGrowth(2500, found, 250);
}, 60_000);

test('a line of many @ signs in a file that may only point to others', () => {
  const points = (signs: number) => onlyPoints(`${'@a'.repeat(signs)} x`);
  expect(points(2)).toBe(false);
  expect(onlyPoints('# Rules\r\n\r\n@a.md @b.md\r\n')).toBe(true);
  expectSteadyGrowth(3, points);
}, 60_000);

test('a comment followed by many that never end', () => {
  const comments = (open: number) => blockComments(`<!-- x -->${'<!--'.repeat(open)}`);
  expect(comments(2)).toEqual([[0, 10]]);
  expectSteadyGrowth(8000, comments);
}, 60_000);

test('a long word of @ signs written as entities', () => {
  const find = (signs: number) => findImports(`${'&#64;x'.repeat(signs)} @a.md`);
  expect(find(2)).toEqual([{ path: 'x@x', offset: 0 }, { path: 'a.md', offset: 13 }]);
  expectSteadyGrowth(1500, find);
}, 60_000);

test('frontmatter with thousands of keys', () => {
  const read = (keys: number) => readFrontmatter(`---\n${Array.from({ length: keys }, (_, i) => `k${i}: 1`).join('\n')}\n---\nx\n`);
  expect(Object.keys(read(1000).fields)).toHaveLength(1000);
  expectSteadyGrowth(3000, read);
}, 60_000);

test('a key that is there twice still makes frontmatter invalid', () => {
  const state = (yaml: string) => readFrontmatter(`---\n${yaml}\n---\nx\n`).state;
  expect(['paths: a\npaths: b', 'a:\n  b: 1\n  b: 2', 'a:\n  - { b: 1, b: 2 }', 'a:\n  - b: 1\n    b: 2'].map(state)).toEqual(['bad', 'bad', 'bad', 'bad']);
  // The last one is not valid either, but it is once its value is quoted.
  expect(['a: { b: 1 }\nc: { b: 1 }', 'a: 1\n"1": 2\n1: 3', 'a: { b: 1, b: 2 }'].map(state)).toEqual(['ok', 'ok', 'ok']);
});
