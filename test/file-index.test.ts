import { describe, expect, test } from 'vitest';
import { cachedFs } from '../src/core/cached-fs.ts';
import { compile } from '../src/core/compile.ts';
import { indexFiles } from '../src/core/file-index.ts';
import { patternEntries, readFrontmatter } from '../src/core/frontmatter.ts';
import type { Trace } from '../src/core/types.ts';
import { claude } from '../src/specs/claude.ts';
import { codex } from '../src/specs/codex.ts';
import { opencode } from '../src/specs/opencode.ts';
import { type Case, inMemory } from './harness.ts';

const repo = (files: Case['files'], more: Partial<Case> = {}) => inMemory({ files, expect: [], ...more });

describe('cached filesystem', () => {
  test('asks the disk once for each path', () => {
    const { fs } = repo({ 'AGENTS.md': 'A\n' });
    const calls: string[] = [];
    const counted = cachedFs({
      stat: (p) => { calls.push(`stat ${p}`); return fs.stat(p); },
      readFile: (p) => { calls.push(`read ${p}`); return fs.readFile(p); },
      realpath: (p) => { calls.push(`real ${p}`); return fs.realpath(p); },
      readdir: (p) => { calls.push(`list ${p}`); return fs.readdir(p); },
    });
    for (let i = 0; i < 2; i++) {
      counted.stat('/w/repo/AGENTS.md');
      counted.stat('/w/repo/none');
      counted.readFile('/w/repo/AGENTS.md');
      counted.realpath('/w/repo');
      counted.readdir('/w/repo');
    }
    expect(calls).toHaveLength(5);
  });

  test('repeats an error, and callers cannot change what is remembered', () => {
    const { fs } = repo({ a: 'A', b: 'B', x: { unreadable: true } });
    const cached = cachedFs(fs);
    expect(() => cached.readFile('/w/repo/x')).toThrow('cannot read');
    expect(() => cached.readFile('/w/repo/x')).toThrow('cannot read');
    cached.readdir('/w/repo').length = 0;
    expect(cached.readdir('/w/repo').length).toBeGreaterThan(0);
  });
});

test('the index lists files once, skips dependencies and finds broken links', () => {
  const { fs } = repo({ 'b/x.ts': '', 'a.md': '', 'node_modules/p/AGENTS.md': '', 'gone.md': { link: 'nowhere.md' }, 'ok.md': { link: 'a.md' }, loop: { link: 'b' } });
  expect(indexFiles(fs, '/w/repo')).toEqual({ dirs: ['.', 'b'], files: ['a.md', 'b/x.ts', 'ok.md'], brokenLinks: ['gone.md'] });
});

describe('frontmatter', () => {
  test('tells broken from missing', () => {
    expect(readFrontmatter('text').state).toBe('none');
    expect(readFrontmatter('---\npaths: *.ts\n---\n')).toMatchObject({ state: 'ok', fields: { paths: '*.ts' } });
    expect(readFrontmatter('---\npaths: [a\n  b: {\n---\n').state).toBe('bad');
    expect(readFrontmatter('---\npaths: src/**\n\n# Never closed\n').state).toBe('bad');
    expect(readFrontmatter('---\n\nA line above, not frontmatter.\n').state).toBe('none');
  });

  test('keeps each pattern as it was written', () => {
    expect(patternEntries('src/**, *.{ts,tsx}')).toEqual([
      { raw: 'src/**', expanded: ['src'] },
      { raw: '*.{ts,tsx}', expanded: ['*.ts', '*.tsx'] },
    ]);
  });
});

describe('trace', () => {
  const traced = (spec: typeof claude, c: ReturnType<typeof repo>): Trace => {
    const trace: Trace = { imports: [], config: [] };
    compile(c.env, spec, c.scenario, trace);
    return trace;
  };
  test('records every import that leads to a file, cycles included', () => {
    const c = repo({ 'CLAUDE.md': 'x\n@a.md\n', 'a.md': '@CLAUDE.md\n' });
    expect(traced(claude, c).imports).toEqual([
      { from: 'CLAUDE.md', to: 'a.md', line: 2 },
      { from: 'a.md', to: 'CLAUDE.md', line: 1 },
    ]);
  });
  test('records config files that were not used', () => {
    const c = repo({ '.codex/config.toml': 'a = = 1' }, { scope: 'repo' });
    expect(traced(codex, c).config).toMatchObject([{ path: '.codex/config.toml', problem: 'could not be read' }]);
    const typed = repo({ 'opencode.json': '{"instructions":"a.md"}' }, { scope: 'repo' });
    expect(traced(opencode, typed).config).toMatchObject([{ path: 'opencode.json', problem: 'instructions has the wrong type' }]);
  });
});

test('a large file that would lose anyway is not a loss', () => {
  const c = repo({ 'AGENTS.md': 'A\n', 'CLAUDE.md': { fill: 600_000 } });
  expect(compile(c.env, opencode, c.scenario).units.map((u) => `${u.path} ${u.reason.code}`)).toEqual(['AGENTS.md on-walk', 'CLAUDE.md overridden']);
});
