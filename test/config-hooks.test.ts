import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import type { ReadOnlyFs } from '../src/core/types.ts';
import { RcError, loadOwnLayout, loadRc, tryLoadOwnLayout } from '../src/lint/config.ts';
import { RULES } from '../src/lint/types.ts';
import { specs } from '../src/specs/index.ts';

const layouts = ['table', 'list', 'tools'];
const tools = specs.map((spec) => spec.id);

function fsWith(content: string | null, unreadable = false): ReadOnlyFs {
  return {
    stat: (path) => (content !== null && path.endsWith('.honorrc.json') ? 'file' : null),
    readFile: () => {
      if (unreadable) throw new Error('EACCES');
      return new TextEncoder().encode(content ?? '');
    },
    realpath: (path) => path,
    readdir: () => [],
  };
}

const rc = (value: unknown) => fsWith(JSON.stringify(value));
const root = (value: unknown) => loadRc(rc(value), '/r', tools, layouts);
const own = (value: unknown) => loadOwnLayout(rc(value), '/h', layouts);

describe('$schema', () => {
  test('is allowed in both files', () => {
    expect(root({ $schema: 'x.json', layout: 'list' }).layout).toBe('list');
    expect(own({ $schema: 'x.json', layout: 'tools' })).toBe('tools');
  });
  test.each([1, '', '  ', null])('rejects %j', (bad) => {
    expect(() => root({ $schema: bad })).toThrow(RcError);
    expect(() => own({ $schema: bad })).toThrow('$schema must be a non-empty string');
  });
});

describe('tryLoadOwnLayout', () => {
  test('returns the layout when fine', () => {
    expect(tryLoadOwnLayout(rc({ layout: 'list' }), '/h', layouts)).toEqual({ layout: 'list', note: null });
    expect(tryLoadOwnLayout(fsWith(null), '/h', layouts)).toEqual({ layout: null, note: null });
  });
  test.each([
    ['unreadable', fsWith('{}', true)],
    ['invalid JSON', fsWith('{')],
    ['invalid keys', rc({ tools: ['claude'] })],
  ])('falls back when %s', (_name, fs) => {
    const result = tryLoadOwnLayout(fs, '/h', layouts);
    expect(result.layout).toBeNull();
    expect(result.note).toMatch(/^~\/\.honorrc\.json: .*; using default layout$/);
  });
});

describe('published files', () => {
  test('schema matches the code', () => {
    const schema = JSON.parse(readFileSync('honorrc.schema.json', 'utf8'));
    expect(schema.additionalProperties).toBe(false);
    expect(schema.properties.tools.items.enum).toEqual(tools);
    expect(schema.properties.layout.enum).toEqual(layouts);
    expect(schema.properties.ignore.items.properties.rule.enum).toEqual(Object.keys(RULES));
    expect(schema.properties.ignore.items.required).toEqual(['rule', 'reason']);
  });
  test('pre-commit hook is defined', () => {
    const [hook] = parse(readFileSync('.pre-commit-hooks.yaml', 'utf8'));
    expect(hook).toMatchObject({ id: 'honor', name: 'honor agent instructions', entry: 'honor --check', language: 'node', pass_filenames: false });
    const files = new RegExp(hook.files);
    for (const path of ['AGENTS.md', 'a/AGENTS.override.md', 'CLAUDE.local.md', 'x/y.mdc', '.claude/rules/a.md', '.cursor/rules/a.md', '.cursorrules', 'opencode.jsonc', '.codex/config.toml', '.honorrc.json', 'GEMINI.md', 'a/.agents/GEMINI.md', '.agents/rules/a.md', '.agent/rules/a.md', 'a/_agents/rules/a.md']) {
      expect(files.test(path), path).toBe(true);
    }
    expect(files.test('src/index.ts')).toBe(false);
  });
});
