import { expect, test } from 'vitest';
import type { Fact } from '../src/core/types.ts';
import { diagnose } from '../src/lint/engine.ts';
import type { Finding } from '../src/lint/types.ts';

const seen: Fact = { claim: 'c', evidence: 'observed', ref: 'r' };
const assumed: Fact = { claim: 'c', evidence: 'assumed', ref: 'r', assumption: 'A-X-1' };
const docs: Fact = { claim: 'c', evidence: 'docs', ref: 'r' };
const finding = (more: Partial<Finding> = {}): Finding => ({
  rule: 'HN101', tool: 'a', path: 'x.md', line: 1, launchDir: '.', facts: [seen], message: 'lost', next: 'fix', ...more,
});
const order = ['a', 'b'];

test('only facts that were checked may support an error', () => {
  expect(diagnose([finding()], order)[0]).toMatchObject({ severity: 'error', assumptions: [] });
  expect(diagnose([finding({ facts: [seen, assumed] })], order)[0]).toMatchObject({ severity: 'warning', cappedBy: 'A-X-1', assumptions: ['A-X-1'] });
  expect(diagnose([finding({ facts: [docs] })], order)[0]).toMatchObject({ severity: 'warning', cappedBy: 'docs' });
  expect(diagnose([finding({ rule: 'HN103', facts: [assumed] })], order)[0]).not.toHaveProperty('cappedBy');
});

test('a finding without evidence is never an error', () => {
  expect(diagnose([finding({ facts: [] })], order)[0]).toMatchObject({ severity: 'warning', cappedBy: 'no evidence' });
  expect(diagnose([finding({ rule: 'HN501', facts: [] })], order)[0]).not.toHaveProperty('cappedBy');
});

test('tools with other numbers or other advice get their own finding', () => {
  for (const other of [{ message: 'all lost' }, { next: 'split' }, { detail: '5 B cap' }]) {
    const out = diagnose([finding(), finding({ tool: 'b', ...other })], order);
    expect(out.map((d) => d.tools).sort()).toEqual([['a'], ['b']]);
  }
});

test('why a finding is only a warning does not depend on the order', () => {
  const both = [finding({ facts: [docs] }), finding({ tool: 'b', facts: [assumed] })];
  expect(diagnose(both, order)).toEqual(diagnose(both.toReversed(), order));
  expect(diagnose(both, order)[0]).toMatchObject({ severity: 'warning', cappedBy: 'A-X-1' });
});

test('the same finding in two tools and two places is one finding', () => {
  const out = diagnose([finding({ tool: 'b', launchDir: 'p' }), finding({ launchDir: 'q' })], order);
  expect(out).toHaveLength(1);
  expect(out[0]).toMatchObject({ tools: ['a', 'b'], launchDirs: ['p', 'q'], message: 'lost when started in p or q' });
});

test('the most serious copy counts', () => {
  const out = diagnose([finding({ facts: [assumed] }), finding({ tool: 'b' })], order);
  expect(out[0]).toMatchObject({ severity: 'error', assumptions: [] });
  expect(out[0]).not.toHaveProperty('cappedBy');
});

test('launch directories are left out when they say nothing new', () => {
  const at = (...dirs: string[]) => diagnose(dirs.map((launchDir) => finding({ launchDir, detail: 'why' })), order)[0]!;
  expect(at('p', '.')).not.toHaveProperty('launchDirs');
  expect(at('p', '.').message).toBe('lost (why)');
  expect(at('p/q', 'p', 'pq').launchDirs).toEqual(['p', 'pq']);
  expect(at('a', 'b', 'c', 'd', 'e').message).toBe('lost when started in a, b, c or 2 more folders (why)');
});

test('sorted by severity, rule, path and line', () => {
  const out = diagnose([
    finding({ rule: 'HN501' }), finding({ rule: 'HN201', line: 20 }), finding({ rule: 'HN201', line: 3 }), finding({ rule: 'HN103' }),
    finding({ path: 'z' }), finding({ path: 'b' }),
  ], order);
  expect(out.map((d) => `${d.rule} ${d.path}:${d.line}`)).toEqual(['HN101 b:1', 'HN101 z:1', 'HN201 x.md:3', 'HN201 x.md:20', 'HN103 x.md:1', 'HN501 x.md:1']);
});
