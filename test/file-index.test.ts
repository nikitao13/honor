import * as fc from 'fast-check';
import ignore from 'ignore';
import { describe, expect, test } from 'vitest';
import { cachedFs } from '../src/core/cached-fs.ts';
import { compile, emptyTrace } from '../src/core/compile.ts';
import { indexFiles, share } from '../src/core/file-index.ts';
import { patternEntries, readFrontmatter } from '../src/core/frontmatter.ts';
import type { Trace } from '../src/core/types.ts';
import { claude } from '../src/specs/claude.ts';
import { codex } from '../src/specs/codex.ts';
import { opencode } from '../src/specs/opencode.ts';
import { specs } from '../src/specs/index.ts';
import { quickTest } from '../src/lint/patterns.ts';
import { type Case, casesFor, inMemory } from './harness.ts';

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

test('compile gives the same result with shared work as without', () => {
  for (const spec of specs) {
    for (const [name, c] of casesFor[spec.id]!) {
      const { env, scenario, fs } = inMemory(c);
      expect(compile(env, spec, scenario, undefined, share(indexFiles(fs, scenario.root))), name).toEqual(compile(env, spec, scenario));
    }
  }
  const { env, scenario, fs } = repo({
    'opencode.json': '{"instructions":["**/*.md"]}', 'AGENTS.md': 'A\n', 'a/agents.md/x': '', 'a/b/AGENTS.md': 'B\n', 'a/b/CLAUDE.md': 'C\n', 'node_modules/p/AGENTS.md': 'P\n', '.claude/worktrees/w/CLAUDE.md': 'W\n', 'shut/AGENTS.md': 'S\n',
  });
  const list = fs.readdir.bind(fs);
  fs.readdir = (path) => { if (path === '/w/repo/shut') throw new Error('no access'); return list(path); };
  for (const spec of specs) {
    const shared = share(indexFiles(fs, scenario.root));
    for (const launchDir of ['/w/repo', '/w/repo/a', '/w/repo/a/b']) {
      const at = { ...scenario, launchDir };
      const plain = compile(env, spec, at);
      expect(compile(env, spec, at, undefined, shared)).toEqual(plain);
      expect(compile(env, spec, at, undefined, shared)).toEqual(plain);
      expect(plain.notes.join().includes('shut could not be listed')).toBe(launchDir === '/w/repo' || spec.id === 'opencode');
    }
  }
});

test('the quick test never rules out a file that the pattern matches', async () => {
  const part = fc.constantFrom('a', 'B', 'src', 'x.ts', '*', '**', '*.ts', 'a?', '[ab]', 'a b', 'é');
  const pattern = fc.tuple(fc.constantFrom('', '/'), fc.array(part, { minLength: 1, maxLength: 3 }), fc.constantFrom('', '/')).map(([start, parts, end]) => start + parts.join('/') + end);
  const path = fc.array(fc.constantFrom('a', 'A', 'b', 'src', 'x.ts', 'ab', 'a b', 'É'), { minLength: 1, maxLength: 4 }).map((parts) => parts.join('/'));
  await fc.assert(fc.property(pattern, path, (p, f) => !ignore({ ignorecase: true }).add(p).ignores(f) || quickTest(p)(f.toLowerCase())), { numRuns: 3000 });
});

test('the index lists files once, skips dependencies and finds broken links', () => {
  const { fs } = repo({ 'b/x.ts': '', 'a.md': '', 'node_modules/p/AGENTS.md': '', 'gone.md': { link: 'nowhere.md' }, 'ok.md': { link: 'a.md' }, loop: { link: 'b' } });
  expect(indexFiles(fs, '/w/repo')).toMatchObject({ dirs: ['.', 'b'], files: ['a.md', 'b/x.ts', 'ok.md'], brokenLinks: ['gone.md'] });
});

describe('frontmatter', () => {
  test('tells broken from missing', () => {
    expect(readFrontmatter('text').state).toBe('none');
    expect(readFrontmatter('---\npaths: *.ts\n---\n')).toMatchObject({ state: 'ok', fields: { paths: '*.ts' } });
    expect(readFrontmatter('---\npaths: [a\n  b: {\n---\n').state).toBe('bad');
    expect(readFrontmatter('---\npaths: src/**\n\n# Never closed\n').state).toBe('bad');
    expect(readFrontmatter('---\n\nA line above, not frontmatter.\n').state).toBe('none');
  });

  test('line endings make no difference', () => {
    for (const yaml of ['paths: {src,lib}/*.ts', 'note: {a}b\npaths: "*.ts"', "note: {a}b\npaths: '*.ts'", 'paths: *.ts\nnote: x']) {
      const text = `---\n${yaml}\n---\nx\n`;
      expect(readFrontmatter(text).state).toBe('ok');
      expect(readFrontmatter(text.replaceAll('\n', '\r\n'))).toEqual(readFrontmatter(text));
    }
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
    const trace = emptyTrace();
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
