import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { specs } from '../src/specs/index.ts';

test.each(specs.map((s) => [s.id, s] as const))('%s: every behaviour cites evidence', (_, spec) => {
  const used = new Set<string>();
  JSON.stringify(spec, (key, value) => {
    if (key === 'fact' || key === 'caseFact' || key === 'sameFileFact' || key === 'brokenLinkFact') used.add(value);
    if (key === 'facts' && value.load) Object.values(value as Record<string, string>).forEach((id) => used.add(id));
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
