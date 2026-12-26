import { describe, expect, test } from 'vitest';
import { check } from '../src/lint/check.ts';
import type { Diagnostic } from '../src/lint/types.ts';
import { specs } from '../src/specs/index.ts';
import { type Case, inMemory } from './harness.ts';

const run = (files: Case['files'], tools: string[]): Diagnostic[] => {
  const { env, scenario } = inMemory({ files, expect: [], scope: 'repo' });
  return check(env, specs.filter((s) => tools.includes(s.id)), { root: scenario.root, scope: 'repo' }).diagnostics;
};
const rule = (found: Diagnostic[], id: string) => found.filter((d) => d.rule === id);

describe('HN601 html-comment-mismatch', () => {
  const files = { 'AGENTS.md': 'Intro\n\n<!-- hidden note -->\n\nBody\n' };
  test('fires when Claude and Codex read the same file', () => {
    const found = rule(run({ ...files, 'CLAUDE.md': '@AGENTS.md\n' }, ['claude', 'codex']), 'HN601');
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ path: 'AGENTS.md', line: 3, severity: 'warning' });
    expect(found[0]!.message).toContain('Claude Code');
  });
  test('silent when only Claude reads it', () => {
    expect(rule(run({ 'CLAUDE.md': 'Intro\n\n<!-- x -->\n\nBody\n' }, ['claude', 'codex']), 'HN601')).toEqual([]);
  });
  test('silent when the comment is in a code fence', () => {
    const fenced = { 'AGENTS.md': 'Intro\n\n```\n<!-- x -->\n```\n', 'CLAUDE.md': '@AGENTS.md\n' };
    expect(rule(run(fenced, ['claude', 'codex']), 'HN601')).toEqual([]);
  });
});

describe('HN602 remote-instruction-url', () => {
  test('fires for a URL in opencode.json', () => {
    const found = rule(run({ 'opencode.json': '{"instructions":["https://example.com/rules.md"]}', 'AGENTS.md': 'A\n' }, ['opencode']), 'HN602');
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ path: 'https://example.com/rules.md', severity: 'warning' });
  });
  test('silent for local entries', () => {
    expect(rule(run({ 'opencode.json': '{"instructions":["docs.md"]}', 'docs.md': 'D\n' }, ['opencode']), 'HN602')).toEqual([]);
  });
});

describe('HN603 invisible-unicode', () => {
  test.each([['\u202e', 'U+202E'], ['\u200b', 'U+200B']])('fires for %j', (char, code) => {
    const found = rule(run({ 'AGENTS.md': `ok\nbad${char}line\n` }, ['codex']), 'HN603');
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ path: 'AGENTS.md', line: 2, severity: 'warning' });
    expect(found[0]!.message).toContain(code);
    expect(found[0]!.next).toBe('remove hidden Unicode characters from this instruction file');
  });
  test('a leading BOM is allowed', () => {
    expect(rule(run({ 'AGENTS.md': '\ufeffok\n' }, ['codex']), 'HN603')).toEqual([]);
  });
  test('a later BOM is not', () => {
    expect(rule(run({ 'AGENTS.md': 'ok\n\ufeffx\n' }, ['codex']), 'HN603')).toHaveLength(1);
  });
});

describe('broadened HN402', () => {
  const copy = 'one\ntwo\nthree\nfour\nfive\n';
  const near = 'one\ntwo\nthree\nfour\nsix\n';
  const tools = ['claude', 'codex', 'grok-build'];
  test('AGENTS.override.md copy of AGENTS.md', () => {
    const found = rule(run({ 'AGENTS.md': copy, 'AGENTS.override.md': near }, tools), 'HN402');
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ path: 'AGENTS.override.md', severity: 'warning' });
  });
  test('.claude/CLAUDE.md copy of CLAUDE.md', () => {
    const found = rule(run({ 'CLAUDE.md': copy, '.claude/CLAUDE.md': near }, tools), 'HN402');
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ path: '.claude/CLAUDE.md', severity: 'warning' });
  });
  test('Grok Build rule that copies AGENTS.md warns, a distinct one is silent', () => {
    const found = rule(run({
      'AGENTS.md': copy, '.cursor/rules/copy.mdc': `---\nalwaysApply: true\n---\n${near}`, '.cursor/rules/other.mdc': '---\nalwaysApply: true\n---\nalpha\nbeta\n',
    }, tools), 'HN402');
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ path: '.cursor/rules/copy.mdc', severity: 'warning' });
  });
});
