import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { RULES } from '../src/lint/types.ts';
import { specs } from '../src/specs/index.ts';

test.each(specs.map((s) => [s.id, s] as const))('%s: every behaviour cites evidence', (_, spec) => {
  const used = new Set<string>();
  JSON.stringify(spec, (key, value) => {
    if (key === 'fact' || key === 'caseFact' || key === 'sameFileFact' || key === 'brokenLinkFact' || key === 'insideRepo') used.add(value);
    if (key === 'facts' && value.load) Object.values(value as Record<string, string>).forEach((id) => used.add(id));
    if (key === 'linkedOutside') Object.values(value as Record<string, string>).forEach((id) => used.add(id));
    return value;
  });
  expect(used.size).toBeGreaterThan(0);
  for (const id of used) expect(spec.facts, `fact ${id}`).toHaveProperty([id]);
  expect(Object.keys(spec.facts).filter((id) => !used.has(id)), 'unused facts').toEqual([]);
  for (const fact of Object.values(spec.facts)) {
    expect(fact.ref).not.toBe('');
    if (fact.evidence === 'assumed') expect(fact.assumption).toMatch(/^A-/);
  }
});

test('the engine knows no tool by name', () => {
  for (const file of readdirSync('src/core')) {
    expect(readFileSync(`src/core/${file}`, 'utf8'), file).not.toMatch(/codex|claude|cursor|opencode|\bpi\b|AGENTS/i);
  }
});

test('every assumed fact is explained in ASSUMPTIONS.md', () => {
  const doc = readFileSync('ASSUMPTIONS.md', 'utf8');
  const headings = new Set([...doc.matchAll(/^## (A-[A-Z]+-\d+)$/gm)].map((m) => m[1]!));
  const ids = specs.flatMap((s) => Object.values(s.facts).flatMap((f) => (f.assumption ? [f.assumption] : [])));
  expect(ids.length).toBeGreaterThan(0);
  for (const id of ids) expect(headings, id).toContain(id);
  expect([...headings].filter((h) => !ids.includes(h)), 'explained but no longer assumed').toEqual([]);
});

test('the README lists every rule', () => {
  const listed = [...readFileSync('README.md', 'utf8').matchAll(/^\| (HN\d+) (\S+) \|/gm)].map((m) => `${m[1]} ${m[2]}`);
  expect(listed).toEqual(Object.entries(RULES).map(([id, { name }]) => `${id} ${name}`));
});
